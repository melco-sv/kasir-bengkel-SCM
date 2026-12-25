<?php

namespace App\Services;

use App\Exceptions\BusinessException;
use App\Exceptions\InsufficientStockException;
use App\Exceptions\InvalidTransactionException;
use App\Models\Product;
use App\Models\ProductBatch;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\SaleItemBatch;
use App\Models\Service;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Session;

class SaleService
{
    private const CART_SESSION_KEY = 'pos_carts';
    private const ACTIVE_CART_KEY  = 'pos_active_cart';
    private const CHECKOUT_ATTEMPTS = 10;

    // -------------------------------------------------------
    // MULTI-CART MANAGEMENT
    // -------------------------------------------------------

    public function getAllCarts(): array
    {
        return Session::get(self::CART_SESSION_KEY, []);
    }

    public function getActiveCartId(): string
    {
        $carts = $this->getAllCarts();
        $activeId = Session::get(self::ACTIVE_CART_KEY);
        if ($activeId && isset($carts[$activeId])) return $activeId;
        if (!empty($carts)) {
            $firstId = array_key_first($carts);
            Session::put(self::ACTIVE_CART_KEY, $firstId);
            return $firstId;
        }
        return $this->createNewCart();
    }

    public function createNewCart(): string
    {
        $cartId = 'cart_' . uniqid();
        $carts  = $this->getAllCarts();
        $carts[$cartId] = $this->emptyCart($cartId);
        Session::put(self::CART_SESSION_KEY, $carts);
        Session::put(self::ACTIVE_CART_KEY, $cartId);
        return $cartId;
    }

    public function switchCart(string $cartId): void
    {
        $carts = $this->getAllCarts();
        if (isset($carts[$cartId])) {
            Session::put(self::ACTIVE_CART_KEY, $cartId);
        }
    }

    public function deleteCart(string $cartId): void
    {
        $carts = $this->getAllCarts();
        unset($carts[$cartId]);
        Session::put(self::CART_SESSION_KEY, $carts);

        // Pindah ke cart lain jika aktif dihapus
        if (Session::get(self::ACTIVE_CART_KEY) === $cartId) {
            $newActive = array_key_first($carts);
            if ($newActive) {
                Session::put(self::ACTIVE_CART_KEY, $newActive);
            } else {
                $this->createNewCart();
            }
        }
    }

    public function renameCart(string $cartId, string $label): void
    {
        $carts = $this->getAllCarts();
        if (isset($carts[$cartId])) {
            $carts[$cartId]['label'] = $label;
            Session::put(self::CART_SESSION_KEY, $carts);
        }
    }

    private function emptyCart(string $cartId, string $label = ''): array
    {
        return [
            'id'              => $cartId,
            'label'           => $label ?: 'Order Baru',
            'items'           => [],
            'customer_id'     => null,
            'customer_name'   => null,
            'vehicle_id'      => null,
            'discount_amount' => 0,
            'tax_percentage'  => 0,
            'payment_method'  => 'cash',
            'notes'           => '',
        ];
    }

    public function getCart(): array
    {
        $cartId = $this->getActiveCartId();
        $carts  = $this->getAllCarts();
        return $carts[$cartId] ?? $this->emptyCart($cartId);
    }

    public function saveCart(array $cart): void
    {
        $carts = $this->getAllCarts();
        $carts[$cart['id']] = $cart;
        Session::put(self::CART_SESSION_KEY, $carts);
    }

    public function clearCart(): void
    {
        $cartId = $this->getActiveCartId();
        $this->deleteCart($cartId);
    }

    // -------------------------------------------------------
    // CART OPERATIONS (Products & Services)
    // -------------------------------------------------------

    /**
     * Tambah produk ke keranjang via barcode scan.
     *
     * @throws \App\Exceptions\ProductNotFoundException
     */
    public function addProductByCode(string $code, int $quantity = 1): array
    {
        $product = app(ProductService::class)->findByCode($code);
        return $this->addProductToCart($product->id, $quantity);
    }

    /**
     * Tambah produk ke keranjang.
     */
    public function addProductToCart(int $productId, int $quantity = 1, ?float $customPrice = null): array
    {
        $product = Product::findOrFail($productId);
        $cart    = $this->getCart();
        $key     = "product_{$productId}";

        $currentQty = $cart['items'][$key]['quantity'] ?? 0;
        $newQty     = $currentQty + $quantity;

        if ($product->stock < $newQty) {
            throw new InsufficientStockException($product->name, $newQty, $product->stock);
        }

        // Harga nego yang sudah diisi kasir tetap dipakai saat produk ditambah lagi
        $existing = $cart['items'][$key] ?? null;
        if ($customPrice === null && ($existing['is_custom_price'] ?? false)) {
            $customPrice = (float) $existing['price'];
        }

        $price = $customPrice ?? (float) $product->selling_price;

        $cart['items'][$key] = [
            'key'           => $key,
            'type'          => 'product',
            'id'            => $product->id,
            'name'          => $product->name,
            'code'          => $product->code,
            'unit'          => $product->unit,
            'price'         => $price,
            'original_price' => (float) $product->selling_price,
            'modal_price'   => (float) $product->purchase_price,
            'quantity'      => $newQty,
            'subtotal'      => $price * $newQty,
            'max_stock'     => $product->stock,
            'is_custom_price' => $customPrice !== null,
        ];

        $this->saveCart($cart);
        return $this->getCartWithTotals();
    }

    public function updateCartItemPrice(string $key, float $newPrice): array
    {
        $cart = $this->getCart();

        if (!isset($cart['items'][$key])) {
            throw new BusinessException("Item tidak ditemukan di keranjang.");
        }

        $item                            = $cart['items'][$key];
        $cart['items'][$key]['price']    = $newPrice;
        $cart['items'][$key]['subtotal'] = $newPrice * $item['quantity'];
        $cart['items'][$key]['is_custom_price'] = true;

        $this->saveCart($cart);
        return $this->getCartWithTotals();
    }
    /**
     * Tambah jasa ke keranjang.
     */
    public function addServiceToCart(int $serviceId, int $quantity = 1): array
    {
        $service = Service::findOrFail($serviceId);
        $cart    = $this->getCart();
        $key     = "service_{$serviceId}";

        $currentQty = $cart['items'][$key]['quantity'] ?? 0;
        $newQty     = $currentQty + $quantity;

        $cart['items'][$key] = [
            'key'             => $key,
            'type'            => 'service',
            'id'              => $service->id,
            'name'            => $service->name,
            'price'           => (float) $service->price,
            'original_price'  => (float) $service->price,
            'modal_price'     => 0,
            'quantity'        => $newQty,
            'subtotal'        => (float) $service->price * $newQty,
            'is_custom_price' => false,
        ];

        $this->saveCart($cart);
        return $this->getCartWithTotals();
    }

    /**
     * Update quantity item di keranjang.
     *
     * @throws InsufficientStockException
     */
    public function updateCartItemQuantity(string $key, int $quantity): array
    {
        $cart = $this->getCart();

        if (!isset($cart['items'][$key])) {
            throw new \App\Exceptions\BusinessException("Item tidak ditemukan di keranjang.");
        }

        if ($quantity <= 0) {
            return $this->removeCartItem($key);
        }

        $item = $cart['items'][$key];

        // Validasi stok untuk produk
        if ($item['type'] === 'product') {
            $product = Product::find($item['id']);
            if ($product && $product->stock < $quantity) {
                throw new InsufficientStockException($product->name, $quantity, $product->stock);
            }
        }

        $cart['items'][$key]['quantity'] = $quantity;
        $cart['items'][$key]['subtotal'] = $item['price'] * $quantity;

        $this->saveCart($cart);
        return $this->getCartWithTotals();
    }

    /**
     * Hapus item dari keranjang.
     */
    public function removeCartItem(string $key): array
    {
        $cart = $this->getCart();
        unset($cart['items'][$key]);
        $this->saveCart($cart);
        return $this->getCartWithTotals();
    }

    /**
     * Update metadata keranjang (customer, diskon, pajak, dll).
     */
    public function updateCartMeta(array $meta): array
    {
        $cart = $this->getCart();
        foreach (['customer_id', 'customer_name', 'vehicle_id', 'discount_amount', 'tax_percentage', 'payment_method', 'notes'] as $field) {
            if (array_key_exists($field, $meta)) $cart[$field] = $meta[$field];
        }
        // Update label cart dengan nama customer jika ada
        if (isset($meta['customer_name']) && $meta['customer_name']) {
            $cart['label'] = $meta['customer_name'];
        }
        $this->saveCart($cart);
        return $this->getCartWithTotals();
    }

    /**
     * Hitung total keranjang dan sertakan semua cart untuk tab.
     */
    public function getCartWithTotals(): array
    {
        $cart     = $this->getCart();
        $allCarts = $this->getAllCarts();
        $subtotal = collect($cart['items'])->sum('subtotal');

        $discountAmount = min(max(0, (float) ($cart['discount_amount'] ?? 0)), $subtotal);
        $afterDiscount  = $subtotal - $discountAmount;
        $taxPercentage  = max(0, (float) ($cart['tax_percentage'] ?? 0));
        $taxAmount      = round($afterDiscount * ($taxPercentage / 100), 2);
        $total          = $afterDiscount + $taxAmount;

        // Pastikan semua item punya field yang dibutuhkan
        $items = array_map(function ($item) {
            return array_merge([
                'modal_price'     => 0,
                'original_price'  => $item['price'] ?? 0,
                'is_custom_price' => false,
            ], $item);
        }, $cart['items']);

        $cartSummaries = [];
        foreach ($allCarts as $id => $c) {
            $cartSummaries[] = [
                'id'            => $id,
                'label'         => $c['label'],
                'item_count'    => count($c['items']),
                'total'         => collect($c['items'])->sum('subtotal'),
                'customer_name' => $c['customer_name'] ?? null,
                'is_active'     => $id === $this->getActiveCartId(),
            ];
        }

        return array_merge($cart, [
            'subtotal'        => round($subtotal, 2),
            'discount_amount' => round($discountAmount, 2),
            'tax_percentage'  => $taxPercentage,
            'tax_amount'      => round($taxAmount, 2),
            'total'           => round($total, 2),
            'items'           => array_values($items),
            'all_carts'       => $cartSummaries,
            'active_cart_id'  => $this->getActiveCartId(),
        ]);
    }

    // -------------------------------------------------------
    // CHECKOUT (Core FIFO logic) – tidak berubah
    // -------------------------------------------------------

    /**
     * Proses transaksi penjualan dengan FIFO stock deduction.
     *
     * @throws InsufficientStockException
     * @throws InvalidTransactionException
     */
    public function checkout(array $checkoutData, int $userId): Sale
    {
        $cart = $this->getCartWithTotals();

        if (empty($cart['items'])) {
            throw new InvalidTransactionException('Keranjang kosong.');
        }

        $paymentMethod = $checkoutData['payment_method'];
        $amountPaid    = (float) $checkoutData['amount_paid'];

        if ($paymentMethod === 'cash' && $amountPaid < $cart['total']) {
            throw new InvalidTransactionException(
                'Uang pembayaran kurang. Total: ' . number_format($cart['total'], 0, ',', '.') .
                    ', Dibayar: ' . number_format($amountPaid, 0, ',', '.')
            );
        }

        $process = fn() => DB::transaction(function () use ($cart, $checkoutData, $amountPaid, $paymentMethod, $userId) {
            // Validasi semua stok produk sebelum proses (atomic check)
            foreach ($cart['items'] as $item) {
                if ($item['type'] === 'product') {
                    $product = Product::lockForUpdate()->find($item['id']);
                    if (!$product || $product->stock < $item['quantity']) {
                        throw new InsufficientStockException(
                            $product?->name ?? "ID:{$item['id']}",
                            $item['quantity'],
                            $product?->stock ?? 0
                        );
                    }
                }
            }

            $totalCogs = 0;

            // Buat transaksi penjualan
            $sale = Sale::create([
                'invoice_number'  => $this->generateSaleInvoice(),
                'date'            => now(),
                'customer_id'     => $cart['customer_id'] ?: null,
                'vehicle_id'      => $cart['vehicle_id'] ?: null,
                'user_id'         => $userId,
                'subtotal'        => $cart['subtotal'],
                'discount_amount' => $cart['discount_amount'],
                'tax_percentage'  => $cart['tax_percentage'],
                'tax_amount'      => $cart['tax_amount'],
                'total'           => $cart['total'],
                'total_cogs'      => 0, // akan diupdate setelah hitung HPP
                'gross_profit'    => 0,
                'amount_paid'     => $paymentMethod === 'cash' ? $amountPaid : $cart['total'],
                'change_amount'   => $paymentMethod === 'cash' ? max(0, $amountPaid - $cart['total']) : 0,
                'payment_method'  => $paymentMethod,
                'status'          => 'completed',
                'notes'           => $checkoutData['notes'] ?? null,
            ]);

            // Proses setiap item
            foreach ($cart['items'] as $item) {
                if ($item['type'] === 'product') {
                    [$saleItem, $itemCogs] = $this->processSaleProductItem($sale, $item);
                    $totalCogs += $itemCogs;
                } else {
                    $this->processSaleServiceItem($sale, $item);
                    // Jasa tidak punya HPP
                }
            }

            // Laba kotor = penjualan setelah diskon - HPP (pajak bukan laba)
            $grossProfit = $cart['subtotal'] - $cart['discount_amount'] - $totalCogs;
            $sale->update([
                'total_cogs'   => $totalCogs,
                'gross_profit' => $grossProfit,
            ]);

            $this->clearCart();

            return $sale->load('items.product', 'items.service', 'customer', 'vehicle', 'user');
        });

        // Kasir lain bisa memakai nomor invoice yang sama lebih dulu: ulangi dengan nomor berikutnya
        return retry(
            self::CHECKOUT_ATTEMPTS,
            $process,
            fn() => random_int(10, 50),
            fn($e) => $e instanceof UniqueConstraintViolationException
        );
    }

    /**
     * Proses item produk: FIFO stock deduction + catat HPP.
     *
     * @return array [SaleItem, totalCogs]
     * @throws InsufficientStockException
     */
    private function processSaleProductItem(Sale $sale, array $item): array
    {
        $product         = Product::lockForUpdate()->find($item['id']);
        $quantityNeeded  = $item['quantity'];
        $totalCogs       = 0;

        // Ambil batch FIFO: dari yang paling lama (batch_date ASC, id ASC)
        $batches = ProductBatch::where('product_id', $product->id)
            ->where('remaining_quantity', '>', 0)
            ->orderBy('batch_date')
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        if ($batches->sum('remaining_quantity') < $quantityNeeded) {
            throw new InsufficientStockException($product->name, $quantityNeeded, $product->stock);
        }

        // Buat sale item dulu
        $saleItem = SaleItem::create([
            'sale_id'    => $sale->id,
            'item_type'  => 'product',
            'product_id' => $product->id,
            'item_name'  => $product->name,
            'quantity'   => $item['quantity'],
            'unit_price' => $item['price'],
            'subtotal'   => $item['subtotal'],
            'cogs'       => 0, // akan diupdate
        ]);

        // FIFO deduction: kurangi dari batch paling lama
        $remaining = $quantityNeeded;
        foreach ($batches as $batch) {
            if ($remaining <= 0) break;

            $useFromBatch = min($remaining, $batch->remaining_quantity);
            $batchCost    = $useFromBatch * (float) $batch->purchase_price;
            $totalCogs   += $batchCost;

            // Catat penggunaan batch ini
            SaleItemBatch::create([
                'sale_item_id'    => $saleItem->id,
                'product_batch_id' => $batch->id,
                'quantity_used'   => $useFromBatch,
                'unit_cost'       => $batch->purchase_price,
                'total_cost'      => $batchCost,
            ]);

            // Kurangi remaining batch
            $batch->decrement('remaining_quantity', $useFromBatch);
            $remaining -= $useFromBatch;
        }

        // Update HPP di sale item
        $saleItem->update(['cogs' => $totalCogs]);

        // Kurangi stok produk
        $product->decrement('stock', $quantityNeeded);

        return [$saleItem, $totalCogs];
    }

    /**
     * Proses item jasa (tidak ada HPP / stok).
     */
    private function processSaleServiceItem(Sale $sale, array $item): SaleItem
    {
        return SaleItem::create([
            'sale_id'    => $sale->id,
            'item_type'  => 'service',
            'service_id' => $item['id'],
            'item_name'  => $item['name'],
            'quantity'   => $item['quantity'],
            'unit_price' => $item['price'],
            'subtotal'   => $item['subtotal'],
            'cogs'       => 0,
        ]);
    }

    /**
     * Generate invoice number untuk penjualan.
     * Format: INV-YYYYMMDD-XXXX
     */
    public function generateSaleInvoice(): string
    {
        $date   = now()->format('Ymd');
        $prefix = "INV-{$date}-";

        $last = Sale::withTrashed()
            ->where('invoice_number', 'like', "{$prefix}%")
            ->orderByDesc('invoice_number')
            ->value('invoice_number');

        $seq = $last ? (intval(substr($last, -4)) + 1) : 1;

        return $prefix . str_pad($seq, 4, '0', STR_PAD_LEFT);
    }
}

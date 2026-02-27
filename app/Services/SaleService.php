<?php

namespace App\Services;

use App\Exceptions\InsufficientStockException;
use App\Exceptions\InvalidTransactionException;
use App\Models\Product;
use App\Models\ProductBatch;
use App\Models\Sale;
use App\Models\SaleItem;
use App\Models\SaleItemBatch;
use App\Models\Service;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Session;

class SaleService
{
    private const CART_SESSION_KEY = 'pos_cart';

    // -------------------------------------------------------
    // CART MANAGEMENT (Session-based)
    // -------------------------------------------------------

    public function getCart(): array
    {
        return Session::get(self::CART_SESSION_KEY, [
            'items'          => [],
            'customer_id'    => null,
            'vehicle_id'     => null,
            'discount_amount' => 0,
            'tax_percentage' => 0,
            'payment_method' => 'cash',
            'notes'          => '',
        ]);
    }

    public function clearCart(): void
    {
        Session::forget(self::CART_SESSION_KEY);
    }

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
    public function addProductToCart(int $productId, int $quantity = 1): array
    {
        $product = Product::findOrFail($productId);

        $cart = $this->getCart();
        $key  = "product_{$productId}";

        $currentQty = $cart['items'][$key]['quantity'] ?? 0;
        $newQty     = $currentQty + $quantity;

        // Validasi stok sementara (pre-checkout check)
        if ($product->stock < $newQty) {
            throw new InsufficientStockException($product->name, $newQty, $product->stock);
        }

        $cart['items'][$key] = [
            'key'       => $key,
            'type'      => 'product',
            'id'        => $product->id,
            'name'      => $product->name,
            'code'      => $product->code,
            'unit'      => $product->unit,
            'price'     => (float) $product->selling_price,
            'quantity'  => $newQty,
            'subtotal'  => (float) $product->selling_price * $newQty,
            'max_stock' => $product->stock,
        ];

        Session::put(self::CART_SESSION_KEY, $cart);
        return $this->getCartWithTotals();
    }

    /**
     * Tambah jasa ke keranjang.
     */
    public function addServiceToCart(int $serviceId, int $quantity = 1): array
    {
        $service = Service::findOrFail($serviceId);

        $cart = $this->getCart();
        $key  = "service_{$serviceId}";

        $currentQty = $cart['items'][$key]['quantity'] ?? 0;
        $newQty     = $currentQty + $quantity;

        $cart['items'][$key] = [
            'key'      => $key,
            'type'     => 'service',
            'id'       => $service->id,
            'name'     => $service->name,
            'price'    => (float) $service->price,
            'quantity' => $newQty,
            'subtotal' => (float) $service->price * $newQty,
        ];

        Session::put(self::CART_SESSION_KEY, $cart);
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

        Session::put(self::CART_SESSION_KEY, $cart);
        return $this->getCartWithTotals();
    }

    /**
     * Hapus item dari keranjang.
     */
    public function removeCartItem(string $key): array
    {
        $cart = $this->getCart();
        unset($cart['items'][$key]);
        Session::put(self::CART_SESSION_KEY, $cart);
        return $this->getCartWithTotals();
    }

    /**
     * Update metadata keranjang (customer, diskon, pajak, dll).
     */
    public function updateCartMeta(array $meta): array
    {
        $cart = $this->getCart();
        $cart = array_merge($cart, array_intersect_key($meta, array_flip([
            'customer_id',
            'vehicle_id',
            'discount_amount',
            'tax_percentage',
            'payment_method',
            'notes',
        ])));
        Session::put(self::CART_SESSION_KEY, $cart);
        return $this->getCartWithTotals();
    }

    /**
     * Hitung total keranjang.
     */
    public function getCartWithTotals(): array
    {
        $cart     = $this->getCart();
        $subtotal = collect($cart['items'])->sum('subtotal');

        $discountAmount = min((float) ($cart['discount_amount'] ?? 0), $subtotal);
        $afterDiscount  = $subtotal - $discountAmount;

        $taxPercentage = (float) ($cart['tax_percentage'] ?? 0);
        $taxAmount     = round($afterDiscount * ($taxPercentage / 100), 2);
        $total         = $afterDiscount + $taxAmount;

        return array_merge($cart, [
            'subtotal'       => round($subtotal, 2),
            'discount_amount' => round($discountAmount, 2),
            'tax_percentage' => $taxPercentage,
            'tax_amount'     => round($taxAmount, 2),
            'total'          => round($total, 2),
            'items'          => array_values($cart['items']),
        ]);
    }

    // -------------------------------------------------------
    // CHECKOUT (Core FIFO logic)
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

        return DB::transaction(function () use ($cart, $checkoutData, $amountPaid, $paymentMethod, $userId) {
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

            // Update total HPP dan laba kotor
            $grossProfit = $cart['subtotal'] - $totalCogs;
            $sale->update([
                'total_cogs'   => $totalCogs,
                'gross_profit' => $grossProfit,
            ]);

            $this->clearCart();

            return $sale->load('items.product', 'items.service', 'customer', 'vehicle', 'user');
        });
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

        $last = Sale::where('invoice_number', 'like', "{$prefix}%")
            ->orderByDesc('invoice_number')
            ->value('invoice_number');

        $seq = $last ? (intval(substr($last, -4)) + 1) : 1;

        return $prefix . str_pad($seq, 4, '0', STR_PAD_LEFT);
    }
}

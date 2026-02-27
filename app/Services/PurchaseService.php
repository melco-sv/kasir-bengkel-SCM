<?php

namespace App\Services;

use App\Models\Product;
use App\Models\ProductBatch;
use App\Models\Purchase;
use App\Models\PurchaseItem;
use Illuminate\Support\Facades\DB;

class PurchaseService
{
    /**
     * Catat pembelian baru.
     * Setiap item akan membuat batch baru untuk FIFO.
     */
    public function create(array $data, int $userId): Purchase
    {
        return DB::transaction(function () use ($data, $userId) {
            // Hitung total
            $total = collect($data['items'])->sum(fn($item) => $item['quantity'] * $item['purchase_price']);

            $purchase = Purchase::create([
                'invoice_number' => $data['invoice_number'],
                'date'           => $data['date'],
                'supplier_id'    => $data['supplier_id'],
                'total'          => $total,
                'notes'          => $data['notes'] ?? null,
                'status'         => 'confirmed',
                'user_id'        => $userId,
            ]);

            foreach ($data['items'] as $itemData) {
                $subtotal = $itemData['quantity'] * $itemData['purchase_price'];

                $purchaseItem = PurchaseItem::create([
                    'purchase_id'    => $purchase->id,
                    'product_id'     => $itemData['product_id'],
                    'quantity'       => $itemData['quantity'],
                    'purchase_price' => $itemData['purchase_price'],
                    'subtotal'       => $subtotal,
                ]);

                // Buat batch FIFO baru
                ProductBatch::create([
                    'product_id'         => $itemData['product_id'],
                    'purchase_item_id'   => $purchaseItem->id,
                    'initial_quantity'   => $itemData['quantity'],
                    'remaining_quantity' => $itemData['quantity'],
                    'purchase_price'     => $itemData['purchase_price'],
                    'batch_date'         => $data['date'],
                ]);

                // Update stok dan harga beli terakhir produk
                $product = Product::findOrFail($itemData['product_id']);
                $product->increment('stock', $itemData['quantity']);
                $product->update(['purchase_price' => $itemData['purchase_price']]);
            }

            return $purchase->load('supplier', 'items.product');
        });
    }

    /**
     * Generate invoice number otomatis.
     * Format: INV-YYYYMMDD-XXXX
     */
    public function generateInvoiceNumber(): string
    {
        $date   = now()->format('Ymd');
        $prefix = "PO-{$date}-";

        $last = Purchase::where('invoice_number', 'like', "{$prefix}%")
            ->orderByDesc('invoice_number')
            ->value('invoice_number');

        $seq = $last ? (intval(substr($last, -4)) + 1) : 1;

        return $prefix . str_pad($seq, 4, '0', STR_PAD_LEFT);
    }
}

<?php

namespace App\Services;

use App\Exceptions\ProductNotFoundException;
use App\Models\Product;
use App\Models\ProductBatch;
use Illuminate\Http\UploadedFile;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class ProductService
{
    /**
     * Ambil daftar produk dengan filter & pagination.
     */
    public function getProducts(array $filters = []): LengthAwarePaginator
    {
        return Product::with('category')
            ->when($filters['search'] ?? null, function ($q, $search) {
                $q->where(function ($q) use ($search) {
                    $q->whereLike('name', "%{$search}%")
                        ->orWhereLike('code', "%{$search}%");
                });
            })
            ->when($filters['category_id'] ?? null, fn($q, $v) => $q->where('category_id', $v))
            ->when(isset($filters['low_stock']) && $filters['low_stock'], fn($q) => $q->whereColumn('stock', '<=', 'minimum_stock'))
            ->latest()
            ->paginate(15)
            ->withQueryString();
    }

    /**
     * Cari produk by barcode untuk POS.
     *
     * @throws ProductNotFoundException
     */
    public function findByCode(string $code): Product
    {
        // Cek di kolom code (barcode utama)
        $product = Product::where('code', $code)
            ->where('is_active', true)
            ->first();

        // Kalau tidak ketemu, cek di tabel product_barcodes
        if (!$product) {
            $barcode = \App\Models\ProductBarcode::where('barcode', $code)
                ->with('product')
                ->first();
            $product = $barcode?->product;
        }

        if (!$product || !$product->is_active) {
            throw new ProductNotFoundException($code);
        }

        return $product;
    }

    /**
     * Buat produk baru.
     */
    public function create(array $data): Product
    {
        return DB::transaction(function () use ($data) {
            if (isset($data['image']) && $data['image'] instanceof UploadedFile) {
                $data['image'] = $data['image']->store('products', 'public');
            }

            $stock = (int) ($data['stock'] ?? 0);

            // Hapus field tambahan
            unset($data['stock_adjustment'], $data['stock_set'], $data['stock_mode'], $data['_method']);
            $data['stock'] = $stock;

            $product = Product::create($data);

            // Buat batch awal jika ada stok
            if ($stock > 0) {
                \App\Models\ProductBatch::create([
                    'product_id'         => $product->id,
                    'purchase_item_id'   => null,
                    'initial_quantity'   => $stock,
                    'remaining_quantity' => $stock,
                    'purchase_price'     => $data['purchase_price'] ?? 0,
                    'batch_date'         => now()->toDateString(),
                ]);
            }

            return $product;
        });
    }

    /**
     * Update produk.
     */
    public function update(Product $product, array $data): Product
    {
        return DB::transaction(function () use ($product, $data) {
            if (isset($data['image']) && $data['image'] instanceof \Illuminate\Http\UploadedFile) {
                if ($product->image) Storage::disk('public')->delete($product->image);
                $data['image'] = $data['image']->store('products', 'public');
            }

            // Kunci produk agar stok tidak berubah oleh kasir selama dihitung
            $product = Product::lockForUpdate()->findOrFail($product->id);

            // Hitung stok
            $stockMode = $data['stock_mode'] ?? 'add';
            if ($stockMode === 'add') {
                $adj = (int) ($data['stock_adjustment'] ?? 0);
                if ($adj > 0) {
                    $data['stock'] = $product->stock + $adj;
                    \App\Models\ProductBatch::create([
                        'product_id'         => $product->id,
                        'purchase_item_id'   => null,
                        'initial_quantity'   => $adj,
                        'remaining_quantity' => $adj,
                        'purchase_price'     => $data['purchase_price'] ?? $product->purchase_price,
                        'batch_date'         => now()->toDateString(),
                    ]);
                } else {
                    unset($data['stock']);
                }
            } elseif ($stockMode === 'set') {
                $data['stock'] = (int) ($data['stock_set'] ?? $product->stock);
                $this->syncBatchesToStock(
                    $product,
                    $data['stock'],
                    $data['purchase_price'] ?? $product->purchase_price
                );
            }

            // Simpan barcode tambahan
            $extraBarcodes = $data['extra_barcodes'] ?? [];
            if (is_string($extraBarcodes)) $extraBarcodes = json_decode($extraBarcodes, true) ?? [];
            foreach ($extraBarcodes as $code) {
                if ($code) {
                    \App\Models\ProductBarcode::updateOrCreate(
                        ['barcode'    => $code],
                        ['product_id' => $product->id]
                    );
                }
            }

            // Hapus barcode yang diremove
            $removeBarcodes = $data['remove_barcodes'] ?? [];
            if (is_string($removeBarcodes)) $removeBarcodes = json_decode($removeBarcodes, true) ?? [];
            if (!empty($removeBarcodes)) {
                \App\Models\ProductBarcode::where('product_id', $product->id)
                    ->whereIn('barcode', $removeBarcodes)
                    ->delete();
            }

            // Hapus field yang tidak perlu
            unset(
                $data['stock_adjustment'],
                $data['stock_set'],
                $data['stock_mode'],
                $data['_method'],
                $data['extra_barcodes'],
                $data['remove_barcodes']
            );

            $product->update($data);
            return $product->fresh('category');
        });
    }

    /**
     * Samakan total sisa batch dengan stok hasil hitung fisik.
     * Kelebihan dicatat sebagai batch baru, kekurangan diambil dari batch terlama (FIFO).
     */
    private function syncBatchesToStock(Product $product, int $stock, $purchasePrice): void
    {
        $batches = ProductBatch::where('product_id', $product->id)
            ->where('remaining_quantity', '>', 0)
            ->orderBy('batch_date')
            ->orderBy('id')
            ->lockForUpdate()
            ->get();

        $difference = $stock - (int) $batches->sum('remaining_quantity');

        if ($difference > 0) {
            ProductBatch::create([
                'product_id'         => $product->id,
                'purchase_item_id'   => null,
                'initial_quantity'   => $difference,
                'remaining_quantity' => $difference,
                'purchase_price'     => $purchasePrice,
                'batch_date'         => now()->toDateString(),
            ]);
            return;
        }

        $excess = -$difference;
        foreach ($batches as $batch) {
            if ($excess <= 0) break;

            $reduce = min($excess, $batch->remaining_quantity);
            $batch->decrement('remaining_quantity', $reduce);
            $excess -= $reduce;
        }
    }

    /**
     * Hapus produk (soft delete).
     */
    public function delete(Product $product): void
    {
        if ($product->stock > 0) {
            // Tetap hapus - cukup soft delete; batch tetap ada untuk riwayat
        }
        $product->delete();
    }

    /**
     * Ambil produk untuk dropdown/select (POS).
     */
    public function getActiveProductsForSelect(string $search = ''): array
    {
        return Product::where('is_active', true)
            ->when($search, fn($q) => $q->where(function ($q) use ($search) {
                $q->whereLike('name', "%{$search}%")
                    ->orWhereLike('code', "%{$search}%");
            }))
            ->orderBy('name')
            ->limit(20)
            ->get(['id', 'name', 'code', 'selling_price', 'stock', 'unit'])
            ->toArray();
    }
}

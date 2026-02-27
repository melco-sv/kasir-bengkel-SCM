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
                    $q->where('name', 'like', "%{$search}%")
                        ->orWhere('code', 'like', "%{$search}%");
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
        $product = Product::with('category')
            ->where('code', $code)
            ->where('is_active', true)
            ->first();

        if (!$product) {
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
            if (isset($data['image']) && $data['image'] instanceof UploadedFile) {
                if ($product->image) {
                    Storage::disk('public')->delete($product->image);
                }
                $data['image'] = $data['image']->store('products', 'public');
            }

            // Hitung stok baru
            $stockMode = $data['stock_mode'] ?? 'add';
            if ($stockMode === 'add') {
                $adjustment = (int) ($data['stock_adjustment'] ?? 0);
                if ($adjustment > 0) {
                    $data['stock'] = $product->stock + $adjustment;

                    // Buat batch baru untuk FIFO jika ada penambahan stok
                    \App\Models\ProductBatch::create([
                        'product_id'         => $product->id,
                        'purchase_item_id'   => null,
                        'initial_quantity'   => $adjustment,
                        'remaining_quantity' => $adjustment,
                        'purchase_price'     => $product->purchase_price,
                        'batch_date'         => now()->toDateString(),
                    ]);
                } else {
                    unset($data['stock']);
                }
            } elseif ($stockMode === 'set') {
                $data['stock'] = (int) ($data['stock_set'] ?? $product->stock);
            }

            // Hapus field yang tidak perlu
            unset($data['stock_adjustment'], $data['stock_set'], $data['stock_mode'], $data['_method']);

            $product->update($data);
            return $product->fresh('category');
        });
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
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('code', 'like', "%{$search}%");
            }))
            ->orderBy('name')
            ->limit(20)
            ->get(['id', 'name', 'code', 'selling_price', 'stock', 'unit'])
            ->toArray();
    }
}

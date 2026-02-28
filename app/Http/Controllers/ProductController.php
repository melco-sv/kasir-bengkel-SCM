<?php

namespace App\Http\Controllers;

use App\Exceptions\BusinessException;
use App\Http\Requests\ProductRequest;
use App\Models\Category;
use App\Models\Product;
use App\Services\ProductService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ProductController extends Controller
{
    public function __construct(private ProductService $productService) {}

    public function index(Request $request): Response
    {
        return Inertia::render('Products/Index', [
            'products'   => $this->productService->getProducts($request->only('search', 'category_id', 'low_stock')),
            'categories' => Category::orderBy('name')->get(['id', 'name']),
            'filters'    => $request->only('search', 'category_id', 'low_stock'),
        ]);
    }
    public function updateBarcode(\Illuminate\Http\Request $request): \Illuminate\Http\RedirectResponse
    {
        $request->validate([
            'product_id' => 'required|exists:products,id',
            'codes'      => 'required|array|min:1',
            'codes.*'    => 'required|string|max:100',
        ]);

        foreach ($request->codes as $code) {
            // Cek barcode sudah dipakai produk lain
            $existing = \App\Models\ProductBarcode::where('barcode', $code)->first();
            if ($existing && $existing->product_id != $request->product_id) {
                return back()->withErrors(['error' => "Barcode {$code} sudah dipakai produk lain."]);
            }

            \App\Models\ProductBarcode::updateOrCreate(
                ['barcode'    => $code],
                ['product_id' => $request->product_id]
            );
        }

        return back()->with('success', 'Barcode berhasil di-assign.');
    }

    public function create(): Response
    {
        return Inertia::render('Products/Form', [
            'categories'       => \App\Models\Category::orderBy('name')->get(['id', 'name']),
            'existingBarcodes' => [],
        ]);
    }

    public function store(ProductRequest $request): \Illuminate\Http\RedirectResponse
    {
        try {
            $data    = $request->validated();
            $product = $this->productService->create($data);

            // Simpan extra barcodes jika ada
            $extraBarcodes = $request->input('extra_barcodes', []);
            foreach ($extraBarcodes as $code) {
                if ($code) {
                    \App\Models\ProductBarcode::updateOrCreate(
                        ['barcode'    => $code],
                        ['product_id' => $product->id]
                    );
                }
            }

            return redirect()->route('products.index')
                ->with('success', 'Produk berhasil ditambahkan.')
                ->with('new_product_id', $product->id);
        } catch (\Exception $e) {
            return back()->withErrors(['error' => $e->getMessage()]);
        }
    }
    public function edit(Product $product): Response
    {
        return Inertia::render('Products/Form', [
            'product'          => $product->load('category', 'barcodes'),
            'categories'       => \App\Models\Category::orderBy('name')->get(['id', 'name']),
            'existingBarcodes' => $product->barcodes->pluck('barcode')->toArray(),
        ]);
    }

    public function update(ProductRequest $request, Product $product): RedirectResponse
    {
        try {
            $this->productService->update($product, $request->validated());
            return redirect()->route('products.index')->with('success', 'Produk berhasil diperbarui.');
        } catch (BusinessException $e) {
            return back()->withErrors(['error' => $e->getUserMessage()]);
        }
    }

    public function destroy(Product $product): RedirectResponse
    {
        try {
            $this->productService->delete($product);
            return redirect()->route('products.index')->with('success', 'Produk berhasil dihapus.');
        } catch (BusinessException $e) {
            return back()->withErrors(['error' => $e->getUserMessage()]);
        }
    }
}

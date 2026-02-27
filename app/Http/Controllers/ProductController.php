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

    public function create(): Response
    {
        return Inertia::render('Products/Form', [
            'categories' => Category::orderBy('name')->get(['id', 'name']),
        ]);
    }

    public function store(ProductRequest $request): RedirectResponse
    {
        try {
            $this->productService->create($request->validated());
            return redirect()->route('products.index')->with('success', 'Produk berhasil ditambahkan.');
        } catch (BusinessException $e) {
            return back()->withErrors(['error' => $e->getUserMessage()]);
        }
    }

    public function edit(Product $product): Response
    {
        return Inertia::render('Products/Form', [
            'product'    => $product->load('category'),
            'categories' => Category::orderBy('name')->get(['id', 'name']),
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

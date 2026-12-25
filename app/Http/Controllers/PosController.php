<?php

namespace App\Http\Controllers;

use App\Exceptions\BusinessException;
use App\Http\Requests\CheckoutRequest;
use App\Models\Category;
use App\Models\Service;
use App\Services\ProductService;
use App\Services\SaleService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PosController extends Controller
{
    public function __construct(
        private SaleService    $saleService,
        private ProductService $productService,
    ) {}

    /**
     * Halaman utama POS.
     */
    public function index(): Response
    {
        return Inertia::render('POS/Index', [
            'cart'       => $this->saleService->getCartWithTotals(),
            'categories' => \App\Models\Category::orderBy('name')->get(['id', 'name']),
            'services'   => \App\Models\Service::where('is_active', true)->orderBy('name')->get(['id', 'name', 'price']),
            'products'   => \App\Models\Product::where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'code', 'selling_price', 'stock', 'unit', 'category_id']),
        ]);
    }
    /**
     * Scan barcode → tambah ke keranjang.
     */
    public function addByScan(Request $request): RedirectResponse
    {
        $request->validate(['barcode' => 'required|string']);

        try {
            $this->saleService->addProductByCode($request->barcode);
            return back()->with('cart_updated', true);
        } catch (BusinessException $e) {
            return back()->withErrors(['scan_error' => $e->getUserMessage()]);
        }
    }

    public function updatePrice(\Illuminate\Http\Request $request): RedirectResponse
    {
        $request->validate([
            'key'   => 'required|string',
            'price' => 'required|numeric|min:0',
        ]);

        try {
            $this->saleService->updateCartItemPrice(
                $request->key,
                (float) $request->price
            );
            return redirect()->route('pos.index');
        } catch (BusinessException $e) {
            return back()->withErrors(['cart_error' => $e->getUserMessage()]);
        }
    }

    /**
     * Tambah produk manual.
     */
    public function addProduct(Request $request): RedirectResponse
    {
        $request->validate(['product_id' => 'required|integer', 'quantity' => 'integer|min:1']);

        try {
            $this->saleService->addProductToCart($request->product_id, $request->quantity ?? 1);
            return back()->with('cart_updated', true);
        } catch (BusinessException $e) {
            return back()->withErrors(['cart_error' => $e->getUserMessage()]);
        }
    }

    /**
     * Tambah jasa manual.
     */
    public function addService(Request $request): RedirectResponse
    {
        $request->validate(['service_id' => 'required|integer', 'quantity' => 'integer|min:1']);

        $this->saleService->addServiceToCart($request->service_id, $request->quantity ?? 1);
        return back()->with('cart_updated', true);
    }

    /**
     * Update quantity item.
     */
    public function updateItem(Request $request): RedirectResponse
    {
        $request->validate(['key' => 'required|string', 'quantity' => 'required|integer|min:0']);

        try {
            $this->saleService->updateCartItemQuantity($request->key, $request->quantity);
            return back();
        } catch (BusinessException $e) {
            return back()->withErrors(['cart_error' => $e->getUserMessage()]);
        }
    }
    public function newCart(): RedirectResponse
    {
        $this->saleService->createNewCart();
        return redirect()->route('pos.index');
    }

    public function switchCart(Request $request): RedirectResponse
    {
        $this->saleService->switchCart($request->cart_id);
        return redirect()->route('pos.index');
    }

    public function deleteCart(Request $request): RedirectResponse
    {
        $this->saleService->deleteCart($request->cart_id);
        return redirect()->route('pos.index');
    }

    public function renameCart(Request $request): RedirectResponse
    {
        $this->saleService->renameCart($request->cart_id, $request->label);
        return redirect()->route('pos.index');
    }

    /**
     * Hapus item.
     */
    public function removeItem(Request $request): RedirectResponse
    {
        $request->validate(['key' => 'required|string']);
        $this->saleService->removeCartItem($request->key);
        return back();
    }

    /**
     * Update metadata (customer, diskon, pajak).
     */
    public function updateMeta(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'customer_id'     => 'nullable|integer|exists:customers,id',
            'vehicle_id'      => 'nullable|integer|exists:vehicles,id',
            'discount_amount' => 'nullable|numeric|min:0',
            'tax_percentage'  => 'nullable|numeric|min:0|max:100',
            'payment_method'  => 'nullable|in:cash,qris,debit',
            'notes'           => 'nullable|string|max:500',
        ], [
            'discount_amount.min' => 'Diskon tidak boleh negatif.',
            'tax_percentage.min'  => 'Pajak tidak boleh negatif.',
            'tax_percentage.max'  => 'Pajak maksimal 100%.',
        ]);

        $this->saleService->updateCartMeta($data);
        return back();
    }

    /**
     * Produk search untuk modal tambah manual.
     */
    public function searchProducts(Request $request)
    {
        return response()->json(
            $this->productService->getActiveProductsForSelect($request->q ?? '')
        );
    }

    /**
     * Checkout → proses transaksi.
     */
    public function checkout(CheckoutRequest $request): RedirectResponse
    {
        try {
            $sale = $this->saleService->checkout($request->validated(), auth()->id());
            return redirect()->route('pos.receipt', $sale)->with('success', 'Transaksi berhasil!');
        } catch (BusinessException $e) {
            return back()->withErrors(['checkout_error' => $e->getUserMessage()]);
        }
    }

    /**
     * Struk transaksi.
     */
    public function receipt(\App\Models\Sale $sale): Response
    {
        return Inertia::render('POS/Receipt', [
            'sale' => $sale->load('items.product', 'items.service', 'customer', 'vehicle', 'user'),
        ]);
    }

    /**
     * Bersihkan keranjang.
     */
    public function clearCart(): RedirectResponse
    {
        $this->saleService->clearCart();
        return back()->with('success', 'Keranjang berhasil dikosongkan.');
    }
}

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
            'categories' => Category::orderBy('name')->get(['id', 'name']),
            'services'   => Service::where('is_active', true)->orderBy('name')->get(['id', 'name', 'price']),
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
        $this->saleService->updateCartMeta($request->only([
            'customer_id',
            'vehicle_id',
            'discount_amount',
            'tax_percentage',
            'payment_method',
            'notes',
        ]));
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

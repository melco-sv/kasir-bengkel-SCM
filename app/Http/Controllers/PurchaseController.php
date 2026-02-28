<?php

namespace App\Http\Controllers;

use App\Exceptions\BusinessException;
use App\Http\Requests\PurchaseRequest;
use App\Models\Category;
use App\Models\Product;
use App\Models\Purchase;
use App\Models\Supplier;
use App\Services\PurchaseService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class PurchaseController extends Controller
{
    public function __construct(private PurchaseService $purchaseService) {}

    public function index(Request $request): Response
    {
        $purchases = Purchase::with('supplier', 'user')
            ->when($request->search, fn($q, $s) => $q->where('invoice_number', 'like', "%{$s}%"))
            ->when($request->supplier_id, fn($q, $v) => $q->where('supplier_id', $v))
            ->latest('date')
            ->paginate(15)
            ->withQueryString();

        return Inertia::render('Purchases/Index', [
            'purchases' => $purchases,
            'suppliers' => Supplier::orderBy('name')->get(['id', 'name']),
            'filters'   => $request->only('search', 'supplier_id'),
        ]);
    }

    public function create(): Response
    {
        return Inertia::render('Purchases/Form', [
            'suppliers'   => Supplier::orderBy('name')->get(['id', 'name']),
            'categories'  => Category::orderBy('name')->get(['id', 'name']),
            'products'    => Product::where('is_active', true)
                ->orderBy('name')
                ->get(['id', 'name', 'code', 'unit', 'purchase_price', 'selling_price', 'category_id']),
            'nextInvoice' => $this->purchaseService->generateInvoiceNumber(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $request->validate([
            'invoice_number' => 'required|string|unique:purchases,invoice_number',
            'date'           => 'required|date',
            'supplier_id'    => 'required|exists:suppliers,id',
            'notes'          => 'nullable|string',
            'items'          => 'required|array|min:1',
            'items.*.product_id'     => 'required|exists:products,id',
            'items.*.quantity'       => 'required|integer|min:1',
            'items.*.purchase_price' => 'required|numeric|min:0',
        ], [
            'invoice_number.required' => 'Nomor invoice wajib diisi.',
            'invoice_number.unique'   => 'Nomor invoice sudah digunakan.',
            'date.required'           => 'Tanggal wajib diisi.',
            'supplier_id.required'    => 'Supplier wajib dipilih.',
            'items.required'          => 'Minimal 1 item pembelian.',
            'items.*.product_id.required'     => 'Produk wajib dipilih.',
            'items.*.quantity.min'            => 'Quantity minimal 1.',
            'items.*.purchase_price.required' => 'Harga beli wajib diisi.',
        ]);

        try {
            $purchase = $this->purchaseService->create($request->all(), auth()->id());
            return redirect()->route('purchases.show', $purchase)
                ->with('success', 'Pembelian berhasil dicatat. Stok telah diperbarui.');
        } catch (BusinessException $e) {
            return back()->withErrors(['error' => $e->getUserMessage()]);
        } catch (\Exception $e) {
            return back()->withErrors(['error' => 'Terjadi kesalahan: ' . $e->getMessage()]);
        }
    }

    public function show(Purchase $purchase): Response
    {
        return Inertia::render('Purchases/Show', [
            'purchase' => $purchase->load('supplier', 'user', 'items.product'),
        ]);
    }

    public function updateBarcode(Request $request): \Illuminate\Http\JsonResponse
    {
        $request->validate([
            'product_id' => 'required|exists:products,id',
            'codes'      => 'required|array|min:1',
            'codes.*'    => 'required|string|max:100',
        ]);

        foreach ($request->codes as $code) {
            // Cek apakah barcode sudah dipakai produk lain
            $existing = \App\Models\ProductBarcode::where('barcode', $code)->first();
            if ($existing && $existing->product_id !== $request->product_id) {
                return response()->json([
                    'success' => false,
                    'message' => "Barcode {$code} sudah dipakai produk lain."
                ], 422);
            }

            // Simpan ke product_barcodes
            \App\Models\ProductBarcode::updateOrCreate(
                ['barcode' => $code],
                ['product_id' => $request->product_id]
            );
        }

        return response()->json(['success' => true]);
    }
}

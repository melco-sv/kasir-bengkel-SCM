<?php

namespace App\Http\Controllers;

use App\Exceptions\BusinessException;
use App\Http\Requests\PurchaseRequest;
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
            'suppliers'       => Supplier::orderBy('name')->get(['id', 'name']),
            'products'        => Product::where('is_active', true)->orderBy('name')->get(['id', 'name', 'code', 'unit', 'purchase_price']),
            'invoice_number'  => $this->purchaseService->generateInvoiceNumber(),
        ]);
    }

    public function store(PurchaseRequest $request): RedirectResponse
    {
        try {
            $purchase = $this->purchaseService->create($request->validated(), auth()->id());
            return redirect()->route('purchases.show', $purchase)->with('success', 'Pembelian berhasil dicatat.');
        } catch (BusinessException $e) {
            return back()->withErrors(['error' => $e->getUserMessage()]);
        }
    }

    public function show(Purchase $purchase): Response
    {
        return Inertia::render('Purchases/Show', [
            'purchase' => $purchase->load('supplier', 'user', 'items.product'),
        ]);
    }
}

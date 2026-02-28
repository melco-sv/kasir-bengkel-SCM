<?php

namespace App\Http\Controllers;

use App\Models\Sale;
use Illuminate\Http\JsonResponse;
use Inertia\Inertia;
use Inertia\Response;

class SaleController extends Controller
{
    public function show(Sale $sale): JsonResponse
    {
        $sale->load([
            'items' => function ($q) {
                $q->orderBy('item_type')->orderBy('id');
            },
            'items.product',
            'items.service',
            'customer',
            'vehicle',
            'user',
        ]);

        return response()->json([
            'id'             => $sale->id,
            'invoice_number' => $sale->invoice_number,
            'date'           => $sale->date,
            'status'         => $sale->status,
            'payment_method' => $sale->payment_method,
            'subtotal'       => $sale->subtotal,
            'discount_amount' => $sale->discount_amount,
            'tax_percentage' => $sale->tax_percentage,
            'tax_amount'     => $sale->tax_amount,
            'total'          => $sale->total,
            'total_cogs'     => $sale->total_cogs,
            'gross_profit'   => $sale->gross_profit,
            'amount_paid'    => $sale->amount_paid,
            'change_amount'  => $sale->change_amount,
            'notes'          => $sale->notes,
            'customer'       => $sale->customer ? [
                'name'  => $sale->customer->name,
                'phone' => $sale->customer->phone,
            ] : null,
            'vehicle'        => $sale->vehicle ? [
                'plate_number' => $sale->vehicle->plate_number,
                'brand'        => $sale->vehicle->brand,
                'model'        => $sale->vehicle->model,
            ] : null,
            'user'           => ['name' => $sale->user->name],
            'items'          => $sale->items->map(fn($item) => [
                'id'        => $item->id,
                'item_type' => $item->item_type,
                'item_name' => $item->item_name,
                'quantity'  => $item->quantity,
                'unit_price' => $item->unit_price,
                'subtotal'  => $item->subtotal,
                'cogs'      => $item->cogs,
                'unit'      => $item->product?->unit ?? '',
            ]),
        ]);
    }

    public function receipt(Sale $sale): Response
    {
        $sale->load('items.product', 'items.service', 'customer', 'vehicle', 'user');
        return Inertia::render('POS/Receipt', ['sale' => $sale]);
    }
}

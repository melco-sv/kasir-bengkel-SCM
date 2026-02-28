<?php

namespace App\Http\Controllers;

use App\Models\Category;
use App\Services\ReportService;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ReportController extends Controller
{
    public function __construct(private ReportService $reportService) {}

    public function sales(Request $request): Response
    {
        $filters = $request->only('start_date', 'end_date', 'payment_method');

        // Default: bulan ini
        $filters['start_date'] = $filters['start_date'] ?? now()->startOfMonth()->format('Y-m-d');
        $filters['end_date']   = $filters['end_date'] ?? now()->format('Y-m-d');

        return Inertia::render('Reports/Sales', [
            'data'    => $this->reportService->getSalesReport($filters),
            'filters' => $filters,
        ]);
    }

    public function profitLoss(Request $request): Response
    {
        $month = $request->month ?? now()->format('Y-m');

        return Inertia::render('Reports/ProfitLoss', [
            'data'  => $this->reportService->getProfitLossReport($month),
            'month' => $month,
        ]);
    }

    public function stock(Request $request): Response
    {
        return Inertia::render('Reports/Stock', [
            'data'       => $this->reportService->getStockReport($request->only('category_id', 'low_stock')),
            'categories' => Category::orderBy('name')->get(['id', 'name']),
            'filters'    => $request->only('category_id', 'low_stock'),
        ]);
    }
    public function cashflow(Request $request): Response
    {
        return Inertia::render('Reports/Cashflow', [
            'data'    => $this->reportService->getCashflowReport($request->only('start_date', 'end_date')),
            'filters' => $request->only('start_date', 'end_date'),
        ]);
    }
}

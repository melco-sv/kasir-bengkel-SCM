<?php

namespace App\Services;

use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use App\Models\Purchase;


class ReportService
{
    /**
     * Data dashboard - di-cache 5 menit.
     */
    public function getDashboardStats(): array
    {
        // Untuk production, ganti 0 kembali ke 300
        return Cache::remember('dashboard_stats', 0, function () {
            $today    = Carbon::today();
            $todayEnd = Carbon::today()->endOfDay();

            $todaySales = Sale::whereBetween('date', [$today, $todayEnd])
                ->where('status', 'completed')
                ->selectRaw('COUNT(*) as count, COALESCE(SUM(total), 0) as revenue, COALESCE(SUM(gross_profit), 0) as profit')
                ->first();

            $salesChart = Sale::where('status', 'completed')
                ->where('date', '>=', now()->subDays(6)->startOfDay())
                ->selectRaw("DATE(date) as sale_date, COUNT(*) as transactions, COALESCE(SUM(total), 0) as revenue, COALESCE(SUM(gross_profit), 0) as profit")
                ->groupBy('sale_date')
                ->orderBy('sale_date')
                ->get()
                ->keyBy('sale_date'); // ganti dari 'date' ke 'sale_date'

            $chartData = [];
            for ($i = 6; $i >= 0; $i--) {
                $d           = now()->subDays($i)->format('Y-m-d');
                $chartData[] = [
                    'date'         => $d,
                    'label'        => Carbon::parse($d)->isoFormat('D MMM'),
                    'transactions' => (int) ($salesChart[$d]->transactions ?? 0),
                    'revenue'      => (float) ($salesChart[$d]->revenue ?? 0),
                    'profit'       => (float) ($salesChart[$d]->profit ?? 0),
                ];
            }

            $topProducts = SaleItem::where('item_type', 'product')
                ->where('created_at', '>=', now()->subDays(30))
                ->selectRaw('product_id, item_name, SUM(quantity) as total_qty, SUM(subtotal) as total_revenue')
                ->groupBy('product_id', 'item_name')
                ->orderByDesc('total_qty')
                ->limit(5)
                ->get();

            $topServices = SaleItem::where('item_type', 'service')
                ->where('created_at', '>=', now()->subDays(30))
                ->selectRaw('service_id, item_name, SUM(quantity) as total_qty, SUM(subtotal) as total_revenue')
                ->groupBy('service_id', 'item_name')
                ->orderByDesc('total_qty')
                ->limit(5)
                ->get();

            $lowStockProducts = Product::whereColumn('stock', '<=', 'minimum_stock')
                ->where('is_active', true)
                ->with('category')
                ->orderBy('stock')
                ->limit(10)
                ->get();

            return [
                'today_transactions' => (int) $todaySales->count,
                'today_revenue'      => (float) $todaySales->revenue,
                'today_profit'       => (float) $todaySales->profit,
                'total_products'     => Product::where('is_active', true)->count(),
                'total_services'     => \App\Models\Service::where('is_active', true)->count(),
                'sales_chart'        => $chartData,
                'top_products'       => $topProducts,
                'top_services'       => $topServices,
                'low_stock_products' => $lowStockProducts,
            ];
        });
    }

    /**
     * Laporan penjualan harian/bulanan.
     */
    public function getSalesReport(array $filters): array
    {
        $query = Sale::with('customer', 'user')
            ->where('status', 'completed')
            ->when($filters['start_date'] ?? null, fn($q, $v) => $q->where('date', '>=', Carbon::parse($v)->startOfDay()))
            ->when($filters['end_date'] ?? null, fn($q, $v) => $q->where('date', '<=', Carbon::parse($v)->endOfDay()))
            ->when($filters['payment_method'] ?? null, fn($q, $v) => $q->where('payment_method', $v));

        $summary = $query->clone()
            ->selectRaw('COUNT(*) as total_transactions, SUM(total) as total_revenue, SUM(total_cogs) as total_cogs, SUM(gross_profit) as gross_profit')
            ->first();

        // Grafik per hari (dalam rentang filter)
        $dailyChart = $query->clone()
            ->selectRaw("DATE(date) as date, COUNT(*) as transactions, SUM(total) as revenue, SUM(gross_profit) as profit")
            ->groupBy(DB::raw('DATE(date)'))
            ->orderBy('date')
            ->get();

        $sales = $query->latest('date')->paginate(20)->withQueryString();

        return [
            'summary'     => $summary,
            'daily_chart' => $dailyChart,
            'sales'       => $sales,
        ];
    }

    /**
     * Laporan laba rugi.
     */
    public function getProfitLossReport(string $month): array
    {
        $start = Carbon::parse($month)->startOfMonth();
        $end   = Carbon::parse($month)->endOfMonth();

        $sales = Sale::where('status', 'completed')
            ->whereBetween('date', [$start, $end])
            ->selectRaw('SUM(subtotal) as gross_sales, SUM(discount_amount) as total_discount, SUM(tax_amount) as total_tax, SUM(total) as net_sales, SUM(total_cogs) as total_cogs, SUM(gross_profit) as gross_profit, COUNT(*) as transactions')
            ->first();

        // Rincian per jenis item
        $productRevenue = SaleItem::where('item_type', 'product')
            ->whereHas('sale', fn($q) => $q->whereBetween('date', [$start, $end])->where('status', 'completed'))
            ->selectRaw('SUM(subtotal) as revenue, SUM(cogs) as cogs, SUM(subtotal - cogs) as profit')
            ->first();

        $serviceRevenue = SaleItem::where('item_type', 'service')
            ->whereHas('sale', fn($q) => $q->whereBetween('date', [$start, $end])->where('status', 'completed'))
            ->selectRaw('SUM(subtotal) as revenue')
            ->first();

        return [
            'period'          => $start->isoFormat('MMMM YYYY'),
            'sales'           => $sales,
            'product_revenue' => $productRevenue,
            'service_revenue' => $serviceRevenue,
        ];
    }

    /**
     * Laporan stok.
     */
    public function getStockReport(array $filters): array
    {
        $products = Product::with('category')
            ->where('is_active', true)
            ->when($filters['category_id'] ?? null, fn($q, $v) => $q->where('category_id', $v))
            ->when(isset($filters['low_stock']) && $filters['low_stock'], fn($q) => $q->whereColumn('stock', '<=', 'minimum_stock'))
            ->orderBy('name')
            ->paginate(20)
            ->withQueryString();

        $summary = Product::where('is_active', true)
            ->selectRaw('COUNT(*) as total, SUM(CASE WHEN stock <= minimum_stock THEN 1 ELSE 0 END) as low_stock_count, SUM(stock * purchase_price) as total_value')
            ->first();

        return [
            'products' => $products,
            'summary'  => $summary,
        ];
    }
    public function getCashflowReport(array $filters): array
    {
        $startDate = Carbon::parse($filters['start_date'] ?? now()->startOfMonth());
        $endDate   = Carbon::parse($filters['end_date'] ?? now()->endOfMonth())->endOfDay();

        // Uang masuk dari penjualan
        $salesIn = Sale::where('status', 'completed')
            ->whereBetween('date', [$startDate, $endDate])
            ->selectRaw('DATE(date) as tgl, SUM(total) as total, SUM(gross_profit) as profit, COUNT(*) as count')
            ->groupBy('tgl')
            ->orderBy('tgl')
            ->get();

        // Uang keluar dari pembelian stok
        $purchasesOut = Purchase::whereBetween('date', [$startDate, $endDate])
            ->selectRaw('DATE(date) as tgl, SUM(total) as total, COUNT(*) as count')
            ->groupBy('tgl')
            ->orderBy('tgl')
            ->get();

        // Summary
        $totalIn    = $salesIn->sum('total');
        $totalOut   = $purchasesOut->sum('total');
        $netCashflow = $totalIn - $totalOut;

        // Gabungkan per hari untuk chart
        $allDates = collect();
        $current  = $startDate->copy();
        while ($current <= $endDate) {
            $allDates->push($current->format('Y-m-d'));
            $current->addDay();
        }

        // Batasi ke 90 hari untuk performa
        if ($allDates->count() > 90) {
            $allDates = $allDates->take(90);
        }

        $salesByDate    = $salesIn->keyBy('tgl');
        $purchaseByDate = $purchasesOut->keyBy('tgl');

        $chartData = $allDates->map(function ($date) use ($salesByDate, $purchaseByDate) {
            return [
                'date'     => $date,
                'label'    => Carbon::parse($date)->isoFormat('D MMM'),
                'cash_in'  => (float) ($salesByDate[$date]->total ?? 0),
                'cash_out' => (float) ($purchaseByDate[$date]->total ?? 0),
                'net'      => (float) ($salesByDate[$date]->total ?? 0) - (float) ($purchaseByDate[$date]->total ?? 0),
            ];
        })->values();

        // Detail transaksi gabungan
        $salesDetail = Sale::with('customer', 'user')
            ->where('status', 'completed')
            ->whereBetween('date', [$startDate, $endDate])
            ->orderByDesc('date')
            ->get()
            ->map(fn($s) => [
                'id'             => $s->id,
                'date'           => $s->date,
                'type'           => 'in',
                'description'    => 'Penjualan ' . $s->invoice_number,
                'reference'      => $s->invoice_number,
                'party'          => $s->customer?->name ?? 'Umum',
                'amount'         => (float) $s->total,
                'payment_method' => $s->payment_method,
            ]);

        $purchaseDetail = Purchase::with('supplier', 'user')
            ->whereBetween('date', [$startDate, $endDate])
            ->orderByDesc('date')
            ->get()
            ->map(fn($p) => [
                'id'             => $p->id,
                'date'           => $p->date,
                'type'           => 'out',
                'description'    => 'Pembelian Stok ' . $p->invoice_number,
                'reference'      => $p->invoice_number,
                'party'          => $p->supplier?->name ?? '-',
                'amount'         => (float) $p->total,  // ← ganti dari total_amount
                'payment_method' => '-',
            ]);

        $transactions = $salesDetail->concat($purchaseDetail)
            ->sortByDesc('date')
            ->values();

        return [
            'summary' => [
                'total_cash_in'   => $totalIn,
                'total_cash_out'  => $totalOut,
                'net_cashflow'    => $netCashflow,
                'total_sales'     => $salesIn->sum('count'),
                'total_purchases' => $purchasesOut->sum('count'),
                'gross_profit'    => $salesIn->sum('profit'),
            ],
            'chart_data'   => $chartData,
            'transactions' => $transactions,
            'filters'      => [
                'start_date' => $startDate->format('Y-m-d'),
                'end_date'   => $endDate->format('Y-m-d'),
            ],
        ];
    }
}

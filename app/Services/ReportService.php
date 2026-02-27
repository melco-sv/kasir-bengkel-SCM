<?php

namespace App\Services;

use App\Models\Product;
use App\Models\Sale;
use App\Models\SaleItem;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;

class ReportService
{
    /**
     * Data dashboard - di-cache 5 menit.
     */
    public function getDashboardStats(): array
    {
        return Cache::remember('dashboard_stats', 300, function () {
            $today     = Carbon::today();
            $todayEnd  = Carbon::today()->endOfDay();

            // Statistik hari ini
            $todaySales = Sale::whereBetween('date', [$today, $todayEnd])
                ->where('status', 'completed')
                ->selectRaw('COUNT(*) as count, COALESCE(SUM(total), 0) as revenue, COALESCE(SUM(gross_profit), 0) as profit')
                ->first();

            // Grafik 7 hari terakhir
            $salesChart = Sale::where('status', 'completed')
                ->where('date', '>=', now()->subDays(6)->startOfDay())
                ->selectRaw("DATE(date) as date, COUNT(*) as transactions, SUM(total) as revenue, SUM(gross_profit) as profit")
                ->groupBy(DB::raw('DATE(date)'))
                ->orderBy('date')
                ->get()
                ->keyBy('date');

            // Isi tanggal yang kosong
            $chartData = [];
            for ($i = 6; $i >= 0; $i--) {
                $d          = now()->subDays($i)->format('Y-m-d');
                $chartData[] = [
                    'date'         => $d,
                    'label'        => Carbon::parse($d)->isoFormat('D MMM'),
                    'transactions' => $salesChart[$d]->transactions ?? 0,
                    'revenue'      => (float) ($salesChart[$d]->revenue ?? 0),
                    'profit'       => (float) ($salesChart[$d]->profit ?? 0),
                ];
            }

            // Produk & jasa terlaris (30 hari)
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

            // Stok menipis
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
}

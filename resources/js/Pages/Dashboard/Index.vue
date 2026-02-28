<template>
    <AppLayout title="Dashboard">
        <!-- Stats Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <StatCard
                label="Transaksi Hari Ini"
                :value="stats.today_transactions"
                format="number"
                color="blue"
                icon="receipt"
            />
            <StatCard
                label="Pendapatan Hari Ini"
                :value="stats.today_revenue"
                format="currency"
                color="green"
                icon="cash"
            />
            <StatCard
                label="Laba Kotor Hari Ini"
                :value="stats.today_profit"
                format="currency"
                color="purple"
                icon="trending-up"
            />
            <StatCard
                label="Total Produk Aktif"
                :value="stats.total_products"
                format="number"
                color="orange"
                icon="cube"
            />
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <!-- Sales Chart -->
            <div
                class="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
            >
                <h2 class="text-base font-semibold text-gray-900 mb-4">
                    Penjualan 7 Hari Terakhir
                </h2>
                <div class="h-64">
                    <canvas ref="chartRef" />
                </div>
            </div>

            <!-- Low Stock -->
            <div
                class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
            >
                <div class="flex items-center justify-between mb-4">
                    <h2 class="text-base font-semibold text-gray-900">
                        Stok Menipis
                    </h2>
                    <Link
                        :href="route('reports.stock', { low_stock: 1 })"
                        class="text-sm text-blue-600 hover:underline"
                    >
                        Lihat semua
                    </Link>
                </div>
                <div
                    v-if="stats.low_stock_products.length === 0"
                    class="text-sm text-gray-400 text-center py-8"
                >
                    Semua stok aman ✓
                </div>
                <div v-else class="space-y-3">
                    <div
                        v-for="product in stats.low_stock_products"
                        :key="product.id"
                        class="flex items-center justify-between"
                    >
                        <div class="min-w-0 flex-1">
                            <p
                                class="text-sm font-medium text-gray-800 truncate"
                            >
                                {{ product.name }}
                            </p>
                            <p class="text-xs text-gray-400">
                                {{ product.category?.name }}
                            </p>
                        </div>
                        <div class="ml-3 text-right">
                            <span
                                class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium"
                                :class="
                                    product.stock === 0
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-orange-100 text-orange-700'
                                "
                            >
                                {{ product.stock }} {{ product.unit }}
                            </span>
                        </div>
                    </div>
                </div>
            </div>
        </div>

        <!-- Top Products & Services -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mt-6">
            <!-- Top Products -->
            <div
                class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
            >
                <h2 class="text-base font-semibold text-gray-900 mb-4">
                    Produk Terlaris (30 Hari)
                </h2>
                <div class="space-y-3">
                    <div
                        v-for="(item, i) in stats.top_products"
                        :key="item.product_id"
                        class="flex items-center gap-3"
                    >
                        <div
                            class="w-7 h-7 rounded-lg bg-blue-50 flex items-center justify-center text-blue-600 text-xs font-bold"
                        >
                            {{ i + 1 }}
                        </div>
                        <div class="flex-1 min-w-0">
                            <p
                                class="text-sm font-medium text-gray-800 truncate"
                            >
                                {{ item.item_name }}
                            </p>
                        </div>
                        <div class="text-right">
                            <p class="text-sm font-semibold text-gray-900">
                                {{ item.total_qty }} unit
                            </p>
                            <p class="text-xs text-gray-400">
                                {{ formatCurrency(item.total_revenue) }}
                            </p>
                        </div>
                    </div>
                    <p
                        v-if="!stats.top_products.length"
                        class="text-sm text-gray-400 text-center py-4"
                    >
                        Belum ada data penjualan
                    </p>
                </div>
            </div>

            <!-- Top Services -->
            <div
                class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
            >
                <h2 class="text-base font-semibold text-gray-900 mb-4">
                    Jasa Terlaris (30 Hari)
                </h2>
                <div class="space-y-3">
                    <div
                        v-for="(item, i) in stats.top_services"
                        :key="item.service_id"
                        class="flex items-center gap-3"
                    >
                        <div
                            class="w-7 h-7 rounded-lg bg-green-50 flex items-center justify-center text-green-600 text-xs font-bold"
                        >
                            {{ i + 1 }}
                        </div>
                        <div class="flex-1 min-w-0">
                            <p
                                class="text-sm font-medium text-gray-800 truncate"
                            >
                                {{ item.item_name }}
                            </p>
                        </div>
                        <div class="text-right">
                            <p class="text-sm font-semibold text-gray-900">
                                {{ item.total_qty }}x
                            </p>
                            <p class="text-xs text-gray-400">
                                {{ formatCurrency(item.total_revenue) }}
                            </p>
                        </div>
                    </div>
                    <p
                        v-if="!stats.top_services.length"
                        class="text-sm text-gray-400 text-center py-4"
                    >
                        Belum ada data penjualan
                    </p>
                </div>
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { Link } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import StatCard from "@/Components/shared/StatCard.vue";
import Chart from "chart.js/auto";

const props = defineProps({
    stats: Object,
});

const chartRef = ref(null);

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v);

onMounted(() => {
    if (!chartRef.value) return;

    const revenues = props.stats.sales_chart.map((d) => d.revenue);
    const profits = props.stats.sales_chart.map((d) => d.profit);
    const maxVal = Math.max(...revenues, ...profits, 1000); // minimal 1000 agar tidak 0

    new Chart(chartRef.value, {
        type: "line",
        data: {
            labels: props.stats.sales_chart.map((d) => d.label),
            datasets: [
                {
                    label: "Pendapatan",
                    data: revenues,
                    borderColor: "#3B82F6",
                    backgroundColor: "rgba(59,130,246,0.08)",
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: "#3B82F6",
                    pointRadius: 4,
                },
                {
                    label: "Laba Kotor",
                    data: profits,
                    borderColor: "#10B981",
                    backgroundColor: "rgba(16,185,129,0.05)",
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: "#10B981",
                    pointRadius: 4,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "top",
                    labels: { boxWidth: 12, font: { size: 12 } },
                },
                tooltip: {
                    callbacks: {
                        label: (ctx) => formatCurrency(ctx.raw),
                    },
                },
            },
            scales: {
                y: {
                    min: 0, // paksa sumbu Y mulai dari 0
                    suggestedMax: maxVal * 1.2,
                    grid: { color: "rgba(0,0,0,0.04)" },
                    ticks: {
                        callback: (v) => {
                            if (v >= 1000000)
                                return "Rp " + (v / 1000000).toFixed(1) + "jt";
                            if (v >= 1000)
                                return "Rp " + (v / 1000).toFixed(0) + "rb";
                            return "Rp " + v;
                        },
                    },
                },
                x: { grid: { display: false } },
            },
        },
    });
});
</script>

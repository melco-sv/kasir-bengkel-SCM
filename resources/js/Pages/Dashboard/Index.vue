<template>
    <AppLayout title="Dashboard">
        <!-- Header -->
        <div class="flex items-center justify-between mb-6">
            <div>
                <h1 class="text-xl font-bold text-gray-900">
                    Selamat datang 👋
                </h1>
                <p class="text-sm text-gray-400 mt-0.5">
                    {{ todayFormatted }} · Pantau performa bengkel Anda
                </p>
            </div>
            <Link
                :href="route('pos.index')"
                class="flex items-center gap-2 px-4 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-2xl hover:bg-blue-700 transition-colors shadow-sm shadow-blue-200"
            >
                <svg
                    class="w-4 h-4"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 11h.01M12 11h.01M15 11h.01M4 19h16a2 2 0 002-2V7a2 2 0 00-2-2H4a2 2 0 00-2 2v10a2 2 0 002 2z"
                    />
                </svg>
                Buka POS
            </Link>
        </div>

        <!-- Stats Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div
                class="relative overflow-hidden bg-gradient-to-br from-blue-500 to-blue-600 rounded-3xl p-5 shadow-lg shadow-blue-100"
            >
                <div
                    class="absolute -top-4 -right-4 w-24 h-24 bg-white/10 rounded-full"
                />
                <div
                    class="absolute -bottom-6 -left-4 w-20 h-20 bg-white/10 rounded-full"
                />
                <div class="relative">
                    <div
                        class="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center mb-3"
                    >
                        <svg
                            class="w-5 h-5 text-white"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                            />
                        </svg>
                    </div>
                    <p
                        class="text-blue-100 text-xs font-semibold uppercase tracking-wider"
                    >
                        Transaksi Hari Ini
                    </p>
                    <p class="text-white text-3xl font-bold mt-1">
                        {{ stats.today_transactions }}
                    </p>
                </div>
            </div>

            <div
                class="relative overflow-hidden bg-gradient-to-br from-emerald-500 to-green-600 rounded-3xl p-5 shadow-lg shadow-emerald-100"
            >
                <div
                    class="absolute -top-4 -right-4 w-24 h-24 bg-white/10 rounded-full"
                />
                <div
                    class="absolute -bottom-6 -left-4 w-20 h-20 bg-white/10 rounded-full"
                />
                <div class="relative">
                    <div
                        class="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center mb-3"
                    >
                        <svg
                            class="w-5 h-5 text-white"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
                            />
                        </svg>
                    </div>
                    <p
                        class="text-emerald-100 text-xs font-semibold uppercase tracking-wider"
                    >
                        Pendapatan Hari Ini
                    </p>
                    <p class="text-white text-xl font-bold mt-1">
                        {{ formatCurrencyShort(stats.today_revenue) }}
                    </p>
                </div>
            </div>

            <div
                class="relative overflow-hidden bg-gradient-to-br from-violet-500 to-purple-600 rounded-3xl p-5 shadow-lg shadow-violet-100"
            >
                <div
                    class="absolute -top-4 -right-4 w-24 h-24 bg-white/10 rounded-full"
                />
                <div
                    class="absolute -bottom-6 -left-4 w-20 h-20 bg-white/10 rounded-full"
                />
                <div class="relative">
                    <div
                        class="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center mb-3"
                    >
                        <svg
                            class="w-5 h-5 text-white"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M13 7h8m0 0v8m0-8l-8 8-4-4-6 6"
                            />
                        </svg>
                    </div>
                    <p
                        class="text-violet-100 text-xs font-semibold uppercase tracking-wider"
                    >
                        Laba Kotor Hari Ini
                    </p>
                    <p class="text-white text-xl font-bold mt-1">
                        {{ formatCurrencyShort(stats.today_profit) }}
                    </p>
                </div>
            </div>

            <div
                class="relative overflow-hidden bg-gradient-to-br from-orange-500 to-amber-500 rounded-3xl p-5 shadow-lg shadow-orange-100"
            >
                <div
                    class="absolute -top-4 -right-4 w-24 h-24 bg-white/10 rounded-full"
                />
                <div
                    class="absolute -bottom-6 -left-4 w-20 h-20 bg-white/10 rounded-full"
                />
                <div class="relative">
                    <div
                        class="w-9 h-9 bg-white/20 rounded-xl flex items-center justify-center mb-3"
                    >
                        <svg
                            class="w-5 h-5 text-white"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                            />
                        </svg>
                    </div>
                    <p
                        class="text-orange-100 text-xs font-semibold uppercase tracking-wider"
                    >
                        Produk Aktif
                    </p>
                    <p class="text-white text-3xl font-bold mt-1">
                        {{ stats.total_products }}
                    </p>
                </div>
            </div>
        </div>

        <!-- Chart + Low Stock -->
        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            <!-- Chart -->
            <div
                class="lg:col-span-2 bg-white rounded-3xl p-6 shadow-sm border border-gray-100"
            >
                <div class="flex items-center justify-between mb-6">
                    <div>
                        <h2 class="text-sm font-bold text-gray-800">
                            Penjualan 7 Hari Terakhir
                        </h2>
                        <p class="text-xs text-gray-400 mt-0.5">
                            Pendapatan & laba kotor harian
                        </p>
                    </div>
                    <div class="flex items-center gap-4 text-xs text-gray-400">
                        <span class="flex items-center gap-1.5">
                            <span
                                class="w-3 h-3 rounded-full bg-blue-500 inline-block"
                            />Pendapatan
                        </span>
                        <span class="flex items-center gap-1.5">
                            <span
                                class="w-3 h-3 rounded-full bg-emerald-500 inline-block"
                            />Laba
                        </span>
                    </div>
                </div>
                <div class="h-56">
                    <canvas ref="chartRef" />
                </div>
            </div>

            <!-- Low Stock -->
            <div
                class="bg-white rounded-3xl p-6 shadow-sm border border-gray-100"
            >
                <div class="flex items-center justify-between mb-5">
                    <div>
                        <h2 class="text-sm font-bold text-gray-800">
                            Stok Menipis
                        </h2>
                        <p class="text-xs text-gray-400 mt-0.5">
                            Perlu restock segera
                        </p>
                    </div>
                    <Link
                        :href="route('reports.stock', { low_stock: 1 })"
                        class="text-xs font-semibold text-blue-600 hover:text-blue-700 bg-blue-50 px-2.5 py-1 rounded-xl"
                    >
                        Lihat semua
                    </Link>
                </div>

                <div
                    v-if="stats.low_stock_products.length === 0"
                    class="flex flex-col items-center justify-center py-8 text-center"
                >
                    <div
                        class="w-12 h-12 bg-emerald-50 rounded-2xl flex items-center justify-center mb-2"
                    >
                        <svg
                            class="w-6 h-6 text-emerald-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M5 13l4 4L19 7"
                            />
                        </svg>
                    </div>
                    <p class="text-sm font-medium text-gray-600">
                        Semua stok aman
                    </p>
                    <p class="text-xs text-gray-400 mt-0.5">
                        Tidak ada produk menipis
                    </p>
                </div>

                <div v-else class="space-y-2.5">
                    <div
                        v-for="product in stats.low_stock_products"
                        :key="product.id"
                        class="flex items-center gap-3 p-2.5 rounded-2xl hover:bg-gray-50 transition-colors"
                    >
                        <div
                            class="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                            :class="
                                product.stock === 0
                                    ? 'bg-red-100'
                                    : 'bg-orange-100'
                            "
                        >
                            <svg
                                class="w-4 h-4"
                                :class="
                                    product.stock === 0
                                        ? 'text-red-500'
                                        : 'text-orange-500'
                                "
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    stroke-width="2"
                                    d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                                />
                            </svg>
                        </div>
                        <div class="flex-1 min-w-0">
                            <p
                                class="text-xs font-semibold text-gray-800 truncate"
                            >
                                {{ product.name }}
                            </p>
                            <p class="text-xs text-gray-400">
                                {{ product.category?.name }}
                            </p>
                        </div>
                        <span
                            class="text-xs font-bold px-2 py-0.5 rounded-lg flex-shrink-0"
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

        <!-- Top Products & Services -->
        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <!-- Top Products -->
            <div
                class="bg-white rounded-3xl p-6 shadow-sm border border-gray-100"
            >
                <div class="flex items-center justify-between mb-5">
                    <div>
                        <h2 class="text-sm font-bold text-gray-800">
                            Produk Terlaris
                        </h2>
                        <p class="text-xs text-gray-400 mt-0.5">
                            30 hari terakhir
                        </p>
                    </div>
                    <div
                        class="w-8 h-8 bg-blue-50 rounded-xl flex items-center justify-center"
                    >
                        <svg
                            class="w-4 h-4 text-blue-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4"
                            />
                        </svg>
                    </div>
                </div>

                <div v-if="!stats.top_products.length" class="text-center py-8">
                    <p class="text-sm text-gray-400">
                        Belum ada data penjualan
                    </p>
                </div>

                <div v-else class="space-y-3">
                    <div
                        v-for="(item, i) in stats.top_products"
                        :key="item.product_id"
                        class="flex items-center gap-3"
                    >
                        <div
                            class="w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0"
                            :class="[
                                i === 0
                                    ? 'bg-yellow-100 text-yellow-700'
                                    : i === 1
                                      ? 'bg-gray-100 text-gray-600'
                                      : i === 2
                                        ? 'bg-orange-100 text-orange-600'
                                        : 'bg-blue-50 text-blue-500',
                            ]"
                        >
                            {{
                                i === 0
                                    ? "🥇"
                                    : i === 1
                                      ? "🥈"
                                      : i === 2
                                        ? "🥉"
                                        : i + 1
                            }}
                        </div>
                        <div class="flex-1 min-w-0">
                            <p
                                class="text-xs font-semibold text-gray-800 truncate"
                            >
                                {{ item.item_name }}
                            </p>
                            <div
                                class="mt-1 h-1.5 bg-gray-100 rounded-full overflow-hidden"
                            >
                                <div
                                    class="h-full bg-gradient-to-r from-blue-400 to-blue-600 rounded-full transition-all duration-700"
                                    :style="{
                                        width:
                                            getBarWidth(
                                                item.total_qty,
                                                stats.top_products[0].total_qty,
                                            ) + '%',
                                    }"
                                />
                            </div>
                        </div>
                        <div class="text-right flex-shrink-0">
                            <p class="text-xs font-bold text-gray-900">
                                {{ item.total_qty }} unit
                            </p>
                            <p class="text-xs text-gray-400">
                                {{ formatCurrencyShort(item.total_revenue) }}
                            </p>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Top Services -->
            <div
                class="bg-white rounded-3xl p-6 shadow-sm border border-gray-100"
            >
                <div class="flex items-center justify-between mb-5">
                    <div>
                        <h2 class="text-sm font-bold text-gray-800">
                            Jasa Terlaris
                        </h2>
                        <p class="text-xs text-gray-400 mt-0.5">
                            30 hari terakhir
                        </p>
                    </div>
                    <div
                        class="w-8 h-8 bg-emerald-50 rounded-xl flex items-center justify-center"
                    >
                        <svg
                            class="w-4 h-4 text-emerald-500"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                            />
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                            />
                        </svg>
                    </div>
                </div>

                <div v-if="!stats.top_services.length" class="text-center py-8">
                    <p class="text-sm text-gray-400">
                        Belum ada data penjualan
                    </p>
                </div>

                <div v-else class="space-y-3">
                    <div
                        v-for="(item, i) in stats.top_services"
                        :key="item.service_id"
                        class="flex items-center gap-3"
                    >
                        <div
                            class="w-7 h-7 rounded-xl flex items-center justify-center text-xs font-bold flex-shrink-0"
                            :class="[
                                i === 0
                                    ? 'bg-yellow-100 text-yellow-700'
                                    : i === 1
                                      ? 'bg-gray-100 text-gray-600'
                                      : i === 2
                                        ? 'bg-orange-100 text-orange-600'
                                        : 'bg-emerald-50 text-emerald-500',
                            ]"
                        >
                            {{
                                i === 0
                                    ? "🥇"
                                    : i === 1
                                      ? "🥈"
                                      : i === 2
                                        ? "🥉"
                                        : i + 1
                            }}
                        </div>
                        <div class="flex-1 min-w-0">
                            <p
                                class="text-xs font-semibold text-gray-800 truncate"
                            >
                                {{ item.item_name }}
                            </p>
                            <div
                                class="mt-1 h-1.5 bg-gray-100 rounded-full overflow-hidden"
                            >
                                <div
                                    class="h-full bg-gradient-to-r from-emerald-400 to-emerald-600 rounded-full transition-all duration-700"
                                    :style="{
                                        width:
                                            getBarWidth(
                                                item.total_qty,
                                                stats.top_services[0].total_qty,
                                            ) + '%',
                                    }"
                                />
                            </div>
                        </div>
                        <div class="text-right flex-shrink-0">
                            <p class="text-xs font-bold text-gray-900">
                                {{ item.total_qty }}x
                            </p>
                            <p class="text-xs text-gray-400">
                                {{ formatCurrencyShort(item.total_revenue) }}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { ref, onMounted } from "vue";
import { Link } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import Chart from "chart.js/auto";

const props = defineProps({ stats: Object });
const chartRef = ref(null);

const todayFormatted = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
});

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const formatCurrencyShort = (v) => {
    if (!v) return "Rp 0";
    if (v >= 1000000) return "Rp " + (v / 1000000).toFixed(1) + "jt";
    if (v >= 1000) return "Rp " + (v / 1000).toFixed(0) + "rb";
    return formatCurrency(v);
};

const getBarWidth = (val, max) => (max ? Math.round((val / max) * 100) : 0);

onMounted(() => {
    if (!chartRef.value) return;

    const revenues = props.stats.sales_chart.map((d) => d.revenue);
    const profits = props.stats.sales_chart.map((d) => d.profit);
    const maxVal = Math.max(...revenues, ...profits, 1000);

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
                    pointHoverRadius: 6,
                    borderWidth: 2.5,
                },
                {
                    label: "Laba Kotor",
                    data: profits,
                    borderColor: "#10B981",
                    backgroundColor: "rgba(16,185,129,0.06)",
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: "#10B981",
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    borderWidth: 2.5,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            plugins: {
                legend: { display: false },
                tooltip: {
                    backgroundColor: "rgba(17,24,39,0.9)",
                    padding: 12,
                    cornerRadius: 12,
                    callbacks: {
                        label: (ctx) =>
                            ` ${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`,
                    },
                },
            },
            scales: {
                y: {
                    min: 0,
                    suggestedMax: maxVal * 1.2,
                    grid: { color: "rgba(0,0,0,0.04)" },
                    border: { dash: [4, 4] },
                    ticks: {
                        font: { size: 11 },
                        callback: (v) => {
                            if (v >= 1000000)
                                return "Rp " + (v / 1000000).toFixed(1) + "jt";
                            if (v >= 1000)
                                return "Rp " + (v / 1000).toFixed(0) + "rb";
                            return "Rp " + v;
                        },
                    },
                },
                x: { grid: { display: false }, ticks: { font: { size: 11 } } },
            },
        },
    });
});
</script>

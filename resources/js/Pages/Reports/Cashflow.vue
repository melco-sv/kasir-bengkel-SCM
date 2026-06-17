<template>
    <AppLayout title="Laporan Arus Kas">
        <!-- Filter Bar -->
        <div class="flex flex-wrap items-center gap-3 mb-6">
            <div
                class="flex items-center gap-2 bg-white border border-gray-200 rounded-2xl px-4 py-2.5 shadow-sm"
            >
                <svg
                    class="w-4 h-4 text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                >
                    <path
                        stroke-linecap="round"
                        stroke-linejoin="round"
                        stroke-width="2"
                        d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                </svg>
                <input
                    type="date"
                    :value="localFilters.start_date"
                    class="text-sm text-gray-700 focus:outline-none bg-transparent"
                    @change="applyFilter('start_date', $event.target.value)"
                />
                <span class="text-gray-300">→</span>
                <input
                    type="date"
                    :value="localFilters.end_date"
                    class="text-sm text-gray-700 focus:outline-none bg-transparent"
                    @change="applyFilter('end_date', $event.target.value)"
                />
            </div>
            <button
                @click="resetFilter"
                class="flex items-center gap-2 px-4 py-2.5 bg-white border border-gray-200 rounded-2xl text-sm text-gray-500 hover:bg-gray-50 shadow-sm transition-colors"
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
                        d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
                    />
                </svg>
                Reset
            </button>

            <!-- Loading indicator -->
            <div
                v-if="isLoading"
                class="flex items-center gap-2 text-xs text-blue-500"
            >
                <svg
                    class="w-4 h-4 animate-spin"
                    fill="none"
                    viewBox="0 0 24 24"
                >
                    <circle
                        class="opacity-25"
                        cx="12"
                        cy="12"
                        r="10"
                        stroke="currentColor"
                        stroke-width="4"
                    />
                    <path
                        class="opacity-75"
                        fill="currentColor"
                        d="M4 12a8 8 0 018-8v8H4z"
                    />
                </svg>
                Memuat data...
            </div>
        </div>

        <!-- Summary Cards -->
        <div class="grid grid-cols-1 md:grid-cols-3 gap-5 mb-6">
            <!-- Uang Masuk -->
            <div
                class="relative overflow-hidden bg-gradient-to-br from-emerald-500 to-green-600 rounded-3xl p-6 shadow-lg shadow-emerald-100 transition-all duration-500"
            >
                <div
                    class="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-8 translate-x-8"
                />
                <div
                    class="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full translate-y-6 -translate-x-6"
                />
                <div class="relative">
                    <div class="flex items-center justify-between mb-4">
                        <div
                            class="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center"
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
                                    d="M7 11l5-5m0 0l5 5m-5-5v12"
                                />
                            </svg>
                        </div>
                        <span
                            class="text-xs font-semibold text-emerald-100 bg-white/20 px-2.5 py-1 rounded-full"
                        >
                            {{ data.summary?.total_sales ?? 0 }} transaksi
                        </span>
                    </div>
                    <p
                        class="text-emerald-100 text-xs font-semibold uppercase tracking-widest mb-1"
                    >
                        Uang Masuk
                    </p>
                    <p
                        class="text-white text-2xl font-bold transition-all duration-300"
                    >
                        {{ formatCurrency(data.summary?.total_cash_in) }}
                    </p>
                    <p class="text-emerald-100 text-xs mt-2">
                        dari penjualan periode ini
                    </p>
                </div>
            </div>

            <!-- Uang Keluar -->
            <div
                class="relative overflow-hidden bg-gradient-to-br from-rose-500 to-red-600 rounded-3xl p-6 shadow-lg shadow-rose-100 transition-all duration-500"
            >
                <div
                    class="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-8 translate-x-8"
                />
                <div
                    class="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full translate-y-6 -translate-x-6"
                />
                <div class="relative">
                    <div class="flex items-center justify-between mb-4">
                        <div
                            class="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center"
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
                                    d="M17 13l-5 5m0 0l-5-5m5 5V6"
                                />
                            </svg>
                        </div>
                        <span
                            class="text-xs font-semibold text-rose-100 bg-white/20 px-2.5 py-1 rounded-full"
                        >
                            {{ data.summary?.total_purchases ?? 0 }} pembelian
                        </span>
                    </div>
                    <p
                        class="text-rose-100 text-xs font-semibold uppercase tracking-widest mb-1"
                    >
                        Uang Keluar
                    </p>
                    <p
                        class="text-white text-2xl font-bold transition-all duration-300"
                    >
                        {{ formatCurrency(data.summary?.total_cash_out) }}
                    </p>
                    <p class="text-rose-100 text-xs mt-2">
                        untuk pembelian stok
                    </p>
                </div>
            </div>

            <!-- Arus Kas Bersih -->
            <div
                class="relative overflow-hidden rounded-3xl p-6 shadow-lg transition-all duration-500"
                :class="
                    data.summary?.net_cashflow >= 0
                        ? 'bg-gradient-to-br from-blue-500 to-indigo-600 shadow-blue-100'
                        : 'bg-gradient-to-br from-orange-500 to-amber-600 shadow-orange-100'
                "
            >
                <div
                    class="absolute top-0 right-0 w-32 h-32 bg-white/10 rounded-full -translate-y-8 translate-x-8"
                />
                <div
                    class="absolute bottom-0 left-0 w-24 h-24 bg-white/10 rounded-full translate-y-6 -translate-x-6"
                />
                <div class="relative">
                    <div class="flex items-center justify-between mb-4">
                        <div
                            class="w-10 h-10 bg-white/20 rounded-2xl flex items-center justify-center"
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
                                    d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z"
                                />
                            </svg>
                        </div>
                        <span
                            class="text-xs font-semibold bg-white/20 px-2.5 py-1 rounded-full text-white"
                        >
                            {{
                                data.summary?.net_cashflow >= 0
                                    ? "✓ Positif"
                                    : "⚠ Negatif"
                            }}
                        </span>
                    </div>
                    <p
                        class="text-white/80 text-xs font-semibold uppercase tracking-widest mb-1"
                    >
                        Arus Kas Bersih
                    </p>
                    <p
                        class="text-white text-2xl font-bold transition-all duration-300"
                    >
                        {{ data.summary?.net_cashflow >= 0 ? "+" : ""
                        }}{{ formatCurrency(data.summary?.net_cashflow) }}
                    </p>
                    <p class="text-white/70 text-xs mt-2">
                        Laba Kotor:
                        {{ formatCurrency(data.summary?.gross_profit) }}
                    </p>
                </div>
            </div>
        </div>

        <!-- Progress Bar -->
        <div
            class="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 mb-6"
        >
            <div class="flex items-center justify-between mb-4">
                <h3 class="text-sm font-bold text-gray-800">Komposisi Kas</h3>
                <div class="flex items-center gap-4 text-xs text-gray-500">
                    <span class="flex items-center gap-1.5"
                        ><span
                            class="w-3 h-3 rounded-full bg-emerald-500 inline-block"
                        />Masuk</span
                    >
                    <span class="flex items-center gap-1.5"
                        ><span
                            class="w-3 h-3 rounded-full bg-rose-500 inline-block"
                        />Keluar</span
                    >
                </div>
            </div>
            <div class="space-y-3">
                <div>
                    <div
                        class="flex justify-between text-xs text-gray-500 mb-1.5"
                    >
                        <span>Uang Masuk</span>
                        <span class="font-semibold text-emerald-600">{{
                            formatCurrency(data.summary?.total_cash_in)
                        }}</span>
                    </div>
                    <div class="h-3 bg-gray-100 rounded-full overflow-hidden">
                        <div
                            class="h-full bg-gradient-to-r from-emerald-400 to-green-500 rounded-full transition-all duration-700"
                            :style="{ width: cashInPercent + '%' }"
                        />
                    </div>
                </div>
                <div>
                    <div
                        class="flex justify-between text-xs text-gray-500 mb-1.5"
                    >
                        <span>Uang Keluar</span>
                        <span class="font-semibold text-rose-500">{{
                            formatCurrency(data.summary?.total_cash_out)
                        }}</span>
                    </div>
                    <div class="h-3 bg-gray-100 rounded-full overflow-hidden">
                        <div
                            class="h-full bg-gradient-to-r from-rose-400 to-red-500 rounded-full transition-all duration-700"
                            :style="{ width: cashOutPercent + '%' }"
                        />
                    </div>
                </div>
            </div>
        </div>

        <!-- Chart -->
        <div
            class="bg-white rounded-3xl border border-gray-100 shadow-sm p-6 mb-6"
        >
            <div class="flex items-center justify-between mb-6">
                <div>
                    <h3 class="text-sm font-bold text-gray-800">
                        Arus Kas Harian
                    </h3>
                    <p class="text-xs text-gray-400 mt-0.5">
                        Perbandingan uang masuk & keluar per hari
                    </p>
                </div>
                <div class="flex gap-2">
                    <button
                        v-for="period in periods"
                        :key="period.value"
                        @click="applyPeriod(period.value)"
                        class="px-3 py-1.5 text-xs font-semibold rounded-xl transition-all"
                        :class="
                            activePeriod === period.value
                                ? 'bg-blue-600 text-white shadow-sm'
                                : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
                        "
                    >
                        {{ period.label }}
                    </button>
                </div>
            </div>
            <div class="h-72 relative">
                <div
                    v-if="isLoading"
                    class="absolute inset-0 flex items-center justify-center bg-white/70 rounded-xl z-10"
                >
                    <svg
                        class="w-8 h-8 animate-spin text-blue-400"
                        fill="none"
                        viewBox="0 0 24 24"
                    >
                        <circle
                            class="opacity-25"
                            cx="12"
                            cy="12"
                            r="10"
                            stroke="currentColor"
                            stroke-width="4"
                        />
                        <path
                            class="opacity-75"
                            fill="currentColor"
                            d="M4 12a8 8 0 018-8v8H4z"
                        />
                    </svg>
                </div>
                <canvas ref="chartRef" />
            </div>
        </div>

        <!-- Transactions Table -->
        <div
            class="bg-white rounded-3xl border border-gray-100 shadow-sm overflow-hidden"
        >
            <div
                class="flex items-center justify-between px-6 py-5 border-b border-gray-100"
            >
                <div>
                    <h3 class="text-sm font-bold text-gray-800">
                        Detail Transaksi
                    </h3>
                    <p class="text-xs text-gray-400 mt-0.5">
                        {{ filteredTransactions.length }} transaksi ditemukan
                    </p>
                </div>
                <div class="flex gap-1.5 bg-gray-100 rounded-2xl p-1">
                    <button
                        v-for="f in typeFilters"
                        :key="f.value"
                        @click="typeFilter = f.value"
                        class="px-3 py-1.5 text-xs font-semibold rounded-xl transition-all"
                        :class="
                            typeFilter === f.value
                                ? 'bg-white text-gray-800 shadow-sm'
                                : 'text-gray-500 hover:text-gray-700'
                        "
                    >
                        {{ f.label }}
                    </button>
                </div>
            </div>

            <div class="divide-y divide-gray-50">
                <div
                    v-if="filteredTransactions.length === 0"
                    class="py-16 text-center"
                >
                    <div
                        class="w-16 h-16 bg-gray-100 rounded-full flex items-center justify-center mx-auto mb-3"
                    >
                        <svg
                            class="w-8 h-8 text-gray-300"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="1.5"
                                d="M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2"
                            />
                        </svg>
                    </div>
                    <p class="text-sm text-gray-400">Tidak ada transaksi</p>
                </div>

                <div
                    v-for="tx in filteredTransactions"
                    :key="tx.type + tx.id"
                    class="flex items-center gap-4 px-6 py-4 hover:bg-gray-50 transition-colors"
                >
                    <div
                        class="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0"
                        :class="
                            tx.type === 'in' ? 'bg-emerald-100' : 'bg-rose-100'
                        "
                    >
                        <svg
                            class="w-5 h-5"
                            :class="
                                tx.type === 'in'
                                    ? 'text-emerald-600'
                                    : 'text-rose-500'
                            "
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                v-if="tx.type === 'in'"
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M7 11l5-5m0 0l5 5m-5-5v12"
                            />
                            <path
                                v-else
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M17 13l-5 5m0 0l-5-5m5 5V6"
                            />
                        </svg>
                    </div>
                    <div class="flex-1 min-w-0">
                        <p class="text-sm font-semibold text-gray-800 truncate">
                            {{ tx.description }}
                        </p>
                        <div class="flex items-center gap-2 mt-0.5">
                            <span class="text-xs text-gray-400">{{
                                formatDate(tx.date)
                            }}</span>
                            <span class="text-gray-200">·</span>
                            <span class="text-xs text-gray-500">{{
                                tx.party
                            }}</span>
                            <span class="text-gray-200 hidden md:block">·</span>
                            <span
                                class="text-xs font-mono text-gray-400 hidden md:block"
                                >{{ tx.reference }}</span
                            >
                        </div>
                    </div>
                    <span
                        class="hidden md:flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full flex-shrink-0"
                        :class="
                            tx.type === 'in'
                                ? 'bg-emerald-50 text-emerald-700'
                                : 'bg-rose-50 text-rose-600'
                        "
                    >
                        {{ tx.type === "in" ? "↑ Masuk" : "↓ Keluar" }}
                    </span>
                    <div class="text-right flex-shrink-0">
                        <p
                            class="text-sm font-bold"
                            :class="
                                tx.type === 'in'
                                    ? 'text-emerald-600'
                                    : 'text-rose-500'
                            "
                        >
                            {{ tx.type === "in" ? "+" : "-"
                            }}{{ formatCurrency(tx.amount) }}
                        </p>
                    </div>
                </div>
            </div>

            <div
                v-if="filteredTransactions.length > 0"
                class="flex items-center justify-between px-6 py-4 bg-gray-50 border-t border-gray-100"
            >
                <p class="text-sm font-semibold text-gray-600">Total</p>
                <p
                    class="text-base font-bold"
                    :class="
                        netFiltered >= 0 ? 'text-emerald-600' : 'text-rose-500'
                    "
                >
                    {{ netFiltered >= 0 ? "+" : ""
                    }}{{ formatCurrency(netFiltered) }}
                </p>
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, watch, nextTick } from "vue";
import { router } from "@inertiajs/vue3";
import Chart from "chart.js/auto";
import AppLayout from "@/Layouts/AppLayout.vue";

const props = defineProps({ data: Object, filters: Object });

const chartRef = ref(null);
const typeFilter = ref("");
const activePeriod = ref("month");
const isLoading = ref(false);
let chartInstance = null;

// Salinan lokal filter agar input tidak menunggu server
const localFilters = ref({
    start_date: props.filters?.start_date ?? "",
    end_date: props.filters?.end_date ?? "",
});

const periods = [
    { label: "Bulan Ini", value: "month" },
    { label: "3 Bulan", value: "3month" },
    { label: "Tahun Ini", value: "year" },
];

const typeFilters = [
    { label: "Semua", value: "" },
    { label: "↑ Masuk", value: "in" },
    { label: "↓ Keluar", value: "out" },
];

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const formatDate = (d) =>
    d
        ? new Date(d).toLocaleDateString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
          })
        : "—";

const totalAll = computed(
    () =>
        (props.data.summary?.total_cash_in ?? 0) +
        (props.data.summary?.total_cash_out ?? 0),
);
const cashInPercent = computed(() =>
    totalAll.value
        ? Math.round((props.data.summary.total_cash_in / totalAll.value) * 100)
        : 0,
);
const cashOutPercent = computed(() =>
    totalAll.value
        ? Math.round((props.data.summary.total_cash_out / totalAll.value) * 100)
        : 0,
);
const filteredTransactions = computed(() => {
    if (!typeFilter.value) return props.data.transactions ?? [];
    return (props.data.transactions ?? []).filter(
        (t) => t.type === typeFilter.value,
    );
});
const netFiltered = computed(() =>
    filteredTransactions.value.reduce(
        (sum, tx) => sum + (tx.type === "in" ? tx.amount : -tx.amount),
        0,
    ),
);

function buildChart() {
    if (!chartRef.value) return;

    if (chartInstance) {
        chartInstance.destroy();
        chartInstance = null;
    }

    if (!props.data.chart_data?.length) return;

    const labels = props.data.chart_data.map((d) => d.label);
    const cashIn = props.data.chart_data.map((d) => d.cash_in);
    const cashOut = props.data.chart_data.map((d) => d.cash_out);
    const net = props.data.chart_data.map((d) => d.net);

    chartInstance = new Chart(chartRef.value, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: "Uang Masuk",
                    data: cashIn,
                    backgroundColor: "rgba(16,185,129,0.8)",
                    borderRadius: 6,
                    borderSkipped: false,
                    order: 2,
                },
                {
                    label: "Uang Keluar",
                    data: cashOut,
                    backgroundColor: "rgba(239,68,68,0.8)",
                    borderRadius: 6,
                    borderSkipped: false,
                    order: 2,
                },
                {
                    label: "Arus Bersih",
                    data: net,
                    type: "line",
                    borderColor: "#6366F1",
                    backgroundColor: "rgba(99,102,241,0.1)",
                    tension: 0.4,
                    fill: true,
                    pointBackgroundColor: "#6366F1",
                    pointRadius: 4,
                    pointHoverRadius: 6,
                    borderWidth: 2.5,
                    order: 1,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            interaction: { mode: "index", intersect: false },
            animation: { duration: 600, easing: "easeInOutQuart" },
            plugins: {
                legend: {
                    position: "top",
                    labels: { boxWidth: 12, font: { size: 11 }, padding: 16 },
                },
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
                    beginAtZero: true,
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
}

function applyFilter(key, value) {
    localFilters.value[key] = value;
    const params = { ...localFilters.value };
    Object.keys(params).forEach((k) => {
        if (!params[k]) delete params[k];
    });

    isLoading.value = true;
    router.get(route("reports.cashflow"), params, {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        only: ["data", "filters"],
        onFinish: () => {
            isLoading.value = false;
        },
    });
}

function resetFilter() {
    localFilters.value = { start_date: "", end_date: "" };
    isLoading.value = true;
    router.get(
        route("reports.cashflow"),
        {},
        {
            preserveState: true,
            preserveScroll: true,
            replace: true,
            only: ["data", "filters"],
            onFinish: () => {
                isLoading.value = false;
            },
        },
    );
}

function applyPeriod(period) {
    activePeriod.value = period;
    const now = new Date();
    let start, end;

    if (period === "month") {
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else if (period === "3month") {
        start = new Date(now.getFullYear(), now.getMonth() - 2, 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    } else {
        start = new Date(now.getFullYear(), 0, 1);
        end = new Date(now.getFullYear(), 11, 31);
    }

    const fmt = (d) => d.toISOString().split("T")[0];
    localFilters.value = { start_date: fmt(start), end_date: fmt(end) };

    isLoading.value = true;
    router.get(route("reports.cashflow"), localFilters.value, {
        preserveState: true,
        preserveScroll: true,
        replace: true,
        only: ["data", "filters"],
        onFinish: () => {
            isLoading.value = false;
        },
    });
}

// Watch data berubah dari Inertia → rebuild chart tanpa reload halaman
watch(
    () => props.data,
    async () => {
        await nextTick();
        buildChart();
    },
    { deep: true },
);

// Sync localFilters jika props.filters berubah dari server
watch(
    () => props.filters,
    (newFilters) => {
        localFilters.value = {
            start_date: newFilters?.start_date ?? "",
            end_date: newFilters?.end_date ?? "",
        };
    },
    { deep: true },
);

onMounted(() => {
    buildChart();
});
</script>

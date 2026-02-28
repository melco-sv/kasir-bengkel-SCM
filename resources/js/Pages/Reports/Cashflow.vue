<template>
    <AppLayout title="Laporan Arus Kas">
        <!-- Filter -->
        <div class="flex flex-wrap gap-3 mb-5">
            <input
                type="date"
                :value="filters.start_date"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                @change="applyFilter('start_date', $event.target.value)"
            />
            <input
                type="date"
                :value="filters.end_date"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                @change="applyFilter('end_date', $event.target.value)"
            />
            <button
                @click="applyFilter('start_date', '')"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white hover:bg-gray-50 text-gray-600"
            >
                Reset
            </button>
        </div>

        <!-- Summary Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-3 gap-4 mb-5">
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Total Uang Masuk
                </p>
                <p class="text-xl font-bold text-green-600 mt-1">
                    {{ formatCurrency(data.summary?.total_cash_in) }}
                </p>
                <p class="text-xs text-gray-400 mt-1">
                    {{ data.summary?.total_sales }} transaksi penjualan
                </p>
            </div>
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Total Uang Keluar
                </p>
                <p class="text-xl font-bold text-red-500 mt-1">
                    {{ formatCurrency(data.summary?.total_cash_out) }}
                </p>
                <p class="text-xs text-gray-400 mt-1">
                    {{ data.summary?.total_purchases }} pembelian stok
                </p>
            </div>
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100 col-span-2 lg:col-span-1"
                :class="
                    data.summary?.net_cashflow >= 0
                        ? 'border-green-200 bg-green-50'
                        : 'border-red-200 bg-red-50'
                "
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Arus Kas Bersih
                </p>
                <p
                    class="text-xl font-bold mt-1"
                    :class="
                        data.summary?.net_cashflow >= 0
                            ? 'text-green-700'
                            : 'text-red-700'
                    "
                >
                    {{ data.summary?.net_cashflow >= 0 ? "+" : ""
                    }}{{ formatCurrency(data.summary?.net_cashflow) }}
                </p>
                <p
                    class="text-xs mt-1"
                    :class="
                        data.summary?.net_cashflow >= 0
                            ? 'text-green-600'
                            : 'text-red-500'
                    "
                >
                    {{
                        data.summary?.net_cashflow >= 0
                            ? "Kas positif ✓"
                            : "Kas negatif ⚠"
                    }}
                </p>
            </div>
        </div>

        <!-- Laba Kotor info -->
        <div
            class="bg-blue-50 border border-blue-100 rounded-2xl p-4 mb-5 flex items-center gap-4"
        >
            <div
                class="w-10 h-10 bg-blue-100 rounded-xl flex items-center justify-center text-blue-600 text-lg flex-shrink-0"
            >
                ℹ
            </div>
            <div class="text-sm text-blue-700">
                <span class="font-semibold"
                    >Laba Kotor dari Penjualan:
                    {{ formatCurrency(data.summary?.gross_profit) }}</span
                >
                <span class="text-blue-500 ml-2"
                    >— ini berbeda dengan arus kas bersih karena HPP dihitung
                    per produk terjual (FIFO), bukan dari total pembelian
                    stok.</span
                >
            </div>
        </div>

        <!-- Chart -->
        <div
            class="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 mb-5"
        >
            <h3 class="text-sm font-semibold text-gray-700 mb-4">
                Arus Kas Harian
            </h3>
            <div class="h-64">
                <canvas ref="chartRef" />
            </div>
        </div>

        <!-- Tabel Transaksi -->
        <div
            class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
        >
            <div
                class="flex items-center justify-between px-5 py-4 border-b border-gray-100"
            >
                <h3 class="text-sm font-semibold text-gray-700">
                    Detail Transaksi
                </h3>
                <div class="flex gap-2">
                    <button
                        @click="typeFilter = ''"
                        class="px-3 py-1.5 text-xs rounded-lg font-medium transition-colors"
                        :class="
                            typeFilter === ''
                                ? 'bg-gray-800 text-white'
                                : 'bg-gray-100 text-gray-600'
                        "
                    >
                        Semua
                    </button>
                    <button
                        @click="typeFilter = 'in'"
                        class="px-3 py-1.5 text-xs rounded-lg font-medium transition-colors"
                        :class="
                            typeFilter === 'in'
                                ? 'bg-green-600 text-white'
                                : 'bg-gray-100 text-gray-600'
                        "
                    >
                        Masuk
                    </button>
                    <button
                        @click="typeFilter = 'out'"
                        class="px-3 py-1.5 text-xs rounded-lg font-medium transition-colors"
                        :class="
                            typeFilter === 'out'
                                ? 'bg-red-500 text-white'
                                : 'bg-gray-100 text-gray-600'
                        "
                    >
                        Keluar
                    </button>
                </div>
            </div>

            <table class="w-full text-sm">
                <thead>
                    <tr class="border-b border-gray-100 bg-gray-50">
                        <th
                            class="px-4 py-3 text-left text-xs font-semibold text-gray-500"
                        >
                            Tanggal
                        </th>
                        <th
                            class="px-4 py-3 text-left text-xs font-semibold text-gray-500"
                        >
                            Keterangan
                        </th>
                        <th
                            class="px-4 py-3 text-left text-xs font-semibold text-gray-500 hidden md:table-cell"
                        >
                            Pihak
                        </th>
                        <th
                            class="px-4 py-3 text-center text-xs font-semibold text-gray-500"
                        >
                            Tipe
                        </th>
                        <th
                            class="px-4 py-3 text-right text-xs font-semibold text-gray-500"
                        >
                            Jumlah
                        </th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-50">
                    <tr
                        v-for="tx in filteredTransactions"
                        :key="tx.type + tx.id"
                        class="hover:bg-gray-50"
                    >
                        <td class="px-4 py-3 text-gray-500 text-xs">
                            {{ formatDate(tx.date) }}
                        </td>
                        <td class="px-4 py-3">
                            <p class="font-medium text-gray-900 text-xs">
                                {{ tx.description }}
                            </p>
                            <p class="text-xs text-gray-400 font-mono">
                                {{ tx.reference }}
                            </p>
                        </td>
                        <td
                            class="px-4 py-3 text-gray-600 text-xs hidden md:table-cell"
                        >
                            {{ tx.party }}
                        </td>
                        <td class="px-4 py-3 text-center">
                            <span
                                class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium"
                                :class="
                                    tx.type === 'in'
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-red-100 text-red-700'
                                "
                            >
                                {{ tx.type === "in" ? "↑ Masuk" : "↓ Keluar" }}
                            </span>
                        </td>
                        <td
                            class="px-4 py-3 text-right font-semibold"
                            :class="
                                tx.type === 'in'
                                    ? 'text-green-600'
                                    : 'text-red-500'
                            "
                        >
                            {{ tx.type === "in" ? "+" : "-"
                            }}{{ formatCurrency(tx.amount) }}
                        </td>
                    </tr>
                    <tr v-if="filteredTransactions.length === 0">
                        <td
                            colspan="5"
                            class="px-4 py-8 text-center text-gray-400 text-sm"
                        >
                            Tidak ada transaksi
                        </td>
                    </tr>
                </tbody>
                <tfoot v-if="filteredTransactions.length > 0">
                    <tr class="border-t-2 border-gray-200 bg-gray-50">
                        <td
                            colspan="4"
                            class="px-4 py-3 text-right font-bold text-gray-700 text-sm"
                        >
                            Total
                        </td>
                        <td
                            class="px-4 py-3 text-right font-bold text-base"
                            :class="
                                netFiltered >= 0
                                    ? 'text-green-600'
                                    : 'text-red-500'
                            "
                        >
                            {{ netFiltered >= 0 ? "+" : ""
                            }}{{ formatCurrency(netFiltered) }}
                        </td>
                    </tr>
                </tfoot>
            </table>
        </div>
    </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted } from "vue";
import { router } from "@inertiajs/vue3";
import Chart from "chart.js/auto";
import AppLayout from "@/Layouts/AppLayout.vue";

const props = defineProps({ data: Object, filters: Object });

const chartRef = ref(null);
const typeFilter = ref("");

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

const filteredTransactions = computed(() => {
    if (!typeFilter.value) return props.data.transactions ?? [];
    return (props.data.transactions ?? []).filter(
        (t) => t.type === typeFilter.value,
    );
});

const netFiltered = computed(() => {
    return filteredTransactions.value.reduce((sum, tx) => {
        return sum + (tx.type === "in" ? tx.amount : -tx.amount);
    }, 0);
});

function applyFilter(key, value) {
    router.get(
        route("reports.cashflow"),
        { ...props.filters, [key]: value },
        { preserveState: true, replace: true },
    );
}

onMounted(() => {
    if (!chartRef.value || !props.data.chart_data?.length) return;

    const labels = props.data.chart_data.map((d) => d.label);
    const cashIn = props.data.chart_data.map((d) => d.cash_in);
    const cashOut = props.data.chart_data.map((d) => d.cash_out);
    const net = props.data.chart_data.map((d) => d.net);

    new Chart(chartRef.value, {
        type: "bar",
        data: {
            labels,
            datasets: [
                {
                    label: "Uang Masuk",
                    data: cashIn,
                    backgroundColor: "rgba(16,185,129,0.7)",
                    borderRadius: 4,
                    order: 2,
                },
                {
                    label: "Uang Keluar",
                    data: cashOut,
                    backgroundColor: "rgba(239,68,68,0.7)",
                    borderRadius: 4,
                    order: 2,
                },
                {
                    label: "Arus Bersih",
                    data: net,
                    type: "line",
                    borderColor: "#3B82F6",
                    backgroundColor: "rgba(59,130,246,0.1)",
                    tension: 0.4,
                    fill: false,
                    pointRadius: 3,
                    order: 1,
                },
            ],
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: "top",
                    labels: { boxWidth: 12, font: { size: 11 } },
                },
                tooltip: {
                    callbacks: {
                        label: (ctx) =>
                            `${ctx.dataset.label}: ${formatCurrency(ctx.raw)}`,
                    },
                },
            },
            scales: {
                y: {
                    beginAtZero: true,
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

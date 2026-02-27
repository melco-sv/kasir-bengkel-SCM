<template>
    <AppLayout title="Laporan Penjualan">
        <!-- Filter -->
        <div class="flex flex-wrap gap-3 mb-5">
            <input
                type="date"
                v-model="localFilters.start_date"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <input
                type="date"
                v-model="localFilters.end_date"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <select
                v-model="localFilters.payment_method"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
                <option value="">Semua Metode</option>
                <option value="cash">Tunai</option>
                <option value="qris">QRIS</option>
                <option value="debit">Debit</option>
            </select>
            <button
                @click="applyFilters"
                class="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700"
            >
                Terapkan
            </button>
        </div>

        <!-- Summary Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Total Transaksi
                </p>
                <p class="text-2xl font-bold text-gray-900 mt-1">
                    {{ data.summary?.total_transactions ?? 0 }}
                </p>
            </div>
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Total Pendapatan
                </p>
                <p class="text-xl font-bold text-blue-600 mt-1">
                    {{ formatCurrency(data.summary?.total_revenue) }}
                </p>
            </div>
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Total HPP
                </p>
                <p class="text-xl font-bold text-orange-500 mt-1">
                    {{ formatCurrency(data.summary?.total_cogs) }}
                </p>
            </div>
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Laba Kotor
                </p>
                <p class="text-xl font-bold text-green-600 mt-1">
                    {{ formatCurrency(data.summary?.gross_profit) }}
                </p>
            </div>
        </div>

        <!-- Chart -->
        <div
            class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100 mb-6"
        >
            <h2 class="text-base font-semibold text-gray-900 mb-4">
                Grafik Penjualan Harian
            </h2>
            <div class="h-60">
                <canvas ref="chartRef" />
            </div>
        </div>

        <!-- Transactions Table -->
        <div
            class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
        >
            <table class="w-full text-sm">
                <thead>
                    <tr class="border-b border-gray-100">
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase"
                        >
                            Invoice
                        </th>
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase hidden md:table-cell"
                        >
                            Tanggal
                        </th>
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase hidden lg:table-cell"
                        >
                            Pelanggan
                        </th>
                        <th
                            class="px-4 py-3 text-right font-semibold text-gray-500 text-xs uppercase"
                        >
                            Total
                        </th>
                        <th
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase hidden md:table-cell"
                        >
                            Pembayaran
                        </th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-50">
                    <tr
                        v-for="sale in data.sales?.data"
                        :key="sale.id"
                        class="hover:bg-gray-50"
                    >
                        <td class="px-4 py-3 font-mono text-xs text-blue-600">
                            {{ sale.invoice_number }}
                        </td>
                        <td
                            class="px-4 py-3 text-gray-500 hidden md:table-cell"
                        >
                            {{ formatDate(sale.date) }}
                        </td>
                        <td
                            class="px-4 py-3 text-gray-700 hidden lg:table-cell"
                        >
                            {{ sale.customer?.name ?? "—" }}
                        </td>
                        <td
                            class="px-4 py-3 text-right font-semibold text-gray-900"
                        >
                            {{ formatCurrency(sale.total) }}
                        </td>
                        <td class="px-4 py-3 text-center hidden md:table-cell">
                            <span
                                class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700"
                            >
                                {{
                                    {
                                        cash: "Tunai",
                                        qris: "QRIS",
                                        debit: "Debit",
                                    }[sale.payment_method]
                                }}
                            </span>
                        </td>
                    </tr>
                </tbody>
            </table>
            <div class="px-4 pb-4">
                <Pagination
                    :links="data.sales?.links ?? []"
                    :from="data.sales?.from"
                    :to="data.sales?.to"
                    :total="data.sales?.total"
                />
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { ref, onMounted, reactive } from "vue";
import { router } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import Pagination from "@/Components/shared/Pagination.vue";
import Chart from "chart.js/auto";

const props = defineProps({
    data: Object,
    filters: Object,
});

const chartRef = ref(null);
const localFilters = reactive({ ...props.filters });

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const formatDate = (v) =>
    new Date(v).toLocaleDateString("id-ID", {
        day: "2-digit",
        month: "short",
        year: "numeric",
    });

function applyFilters() {
    router.get(route("reports.sales"), localFilters, {
        preserveState: true,
        replace: true,
    });
}

onMounted(() => {
    const labels = props.data.daily_chart?.map((d) => d.date) ?? [];
    const revenue =
        props.data.daily_chart?.map((d) => parseFloat(d.revenue)) ?? [];

    if (chartRef.value && labels.length > 0) {
        new Chart(chartRef.value, {
            type: "bar",
            data: {
                labels,
                datasets: [
                    {
                        label: "Pendapatan",
                        data: revenue,
                        backgroundColor: "rgba(59,130,246,0.7)",
                        borderRadius: 6,
                    },
                ],
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: { display: false },
                    tooltip: {
                        callbacks: { label: (ctx) => formatCurrency(ctx.raw) },
                    },
                },
                scales: {
                    y: { ticks: { callback: (v) => "Rp " + v / 1000 + "k" } },
                    x: { grid: { display: false } },
                },
            },
        });
    }
});
</script>

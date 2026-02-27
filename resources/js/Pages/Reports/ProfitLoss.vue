<template>
    <AppLayout title="Laporan Laba Rugi">
        <!-- Filter bulan -->
        <div class="flex gap-3 mb-5">
            <input
                type="month"
                :value="month"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                @change="
                    $inertia.get(
                        route('reports.profit-loss'),
                        { month: $event.target.value },
                        { preserveState: true, replace: true },
                    )
                "
            />
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            <!-- Ringkasan Penjualan -->
            <div
                class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
            >
                <h2 class="text-base font-semibold text-gray-900 mb-4">
                    Ringkasan — {{ data.period }}
                </h2>
                <div class="space-y-3 text-sm">
                    <div class="flex justify-between">
                        <span class="text-gray-500">Total Transaksi</span>
                        <span class="font-semibold text-gray-900"
                            >{{ data.sales?.transactions ?? 0 }} transaksi</span
                        >
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-500">Gross Sales</span>
                        <span class="font-semibold text-gray-900">{{
                            formatCurrency(data.sales?.gross_sales)
                        }}</span>
                    </div>
                    <div class="flex justify-between text-red-500">
                        <span>Diskon</span>
                        <span
                            >-{{
                                formatCurrency(data.sales?.total_discount)
                            }}</span
                        >
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-500">Pajak</span>
                        <span class="font-semibold text-gray-900"
                            >+{{ formatCurrency(data.sales?.total_tax) }}</span
                        >
                    </div>
                    <div
                        class="flex justify-between font-bold text-base border-t border-gray-100 pt-3"
                    >
                        <span>Net Sales</span>
                        <span class="text-blue-600">{{
                            formatCurrency(data.sales?.net_sales)
                        }}</span>
                    </div>
                </div>
            </div>

            <!-- HPP & Laba -->
            <div
                class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
            >
                <h2 class="text-base font-semibold text-gray-900 mb-4">
                    HPP & Laba Kotor
                </h2>
                <div class="space-y-3 text-sm">
                    <div class="flex justify-between">
                        <span class="text-gray-500">Pendapatan Produk</span>
                        <span class="font-semibold text-gray-900">{{
                            formatCurrency(data.product_revenue?.revenue)
                        }}</span>
                    </div>
                    <div class="flex justify-between text-orange-500">
                        <span>HPP Produk (FIFO)</span>
                        <span
                            >-{{
                                formatCurrency(data.product_revenue?.cogs)
                            }}</span
                        >
                    </div>
                    <div class="flex justify-between">
                        <span class="text-gray-500">Pendapatan Jasa</span>
                        <span class="font-semibold text-gray-900">{{
                            formatCurrency(data.service_revenue?.revenue)
                        }}</span>
                    </div>
                    <div
                        class="flex justify-between font-bold text-base border-t border-gray-100 pt-3"
                    >
                        <span>Laba Kotor</span>
                        <span class="text-green-600">{{
                            formatCurrency(data.sales?.gross_profit)
                        }}</span>
                    </div>
                    <div class="flex justify-between text-sm">
                        <span class="text-gray-500">Margin</span>
                        <span class="font-semibold" :class="marginColor"
                            >{{ margin }}%</span
                        >
                    </div>
                </div>
            </div>
        </div>

        <!-- Visual bar -->
        <div class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100">
            <h2 class="text-base font-semibold text-gray-900 mb-4">
                Komposisi Pendapatan
            </h2>
            <div class="space-y-4">
                <div>
                    <div class="flex justify-between text-sm mb-1.5">
                        <span class="text-gray-600">Produk</span>
                        <span class="font-semibold">{{
                            formatCurrency(data.product_revenue?.revenue)
                        }}</span>
                    </div>
                    <div class="h-3 bg-gray-100 rounded-full overflow-hidden">
                        <div
                            class="h-full bg-blue-500 rounded-full transition-all"
                            :style="{ width: productPercent + '%' }"
                        />
                    </div>
                </div>
                <div>
                    <div class="flex justify-between text-sm mb-1.5">
                        <span class="text-gray-600">Jasa</span>
                        <span class="font-semibold">{{
                            formatCurrency(data.service_revenue?.revenue)
                        }}</span>
                    </div>
                    <div class="h-3 bg-gray-100 rounded-full overflow-hidden">
                        <div
                            class="h-full bg-green-500 rounded-full transition-all"
                            :style="{ width: servicePercent + '%' }"
                        />
                    </div>
                </div>
                <div>
                    <div class="flex justify-between text-sm mb-1.5">
                        <span class="text-gray-600">HPP (Biaya)</span>
                        <span class="font-semibold text-orange-500">{{
                            formatCurrency(data.product_revenue?.cogs)
                        }}</span>
                    </div>
                    <div class="h-3 bg-gray-100 rounded-full overflow-hidden">
                        <div
                            class="h-full bg-orange-400 rounded-full transition-all"
                            :style="{ width: cogsPercent + '%' }"
                        />
                    </div>
                </div>
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { computed } from "vue";
import AppLayout from "@/Layouts/AppLayout.vue";

const props = defineProps({ data: Object, month: String });

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const totalRevenue = computed(
    () =>
        parseFloat(props.data.product_revenue?.revenue || 0) +
        parseFloat(props.data.service_revenue?.revenue || 0),
);

const productPercent = computed(() =>
    totalRevenue.value > 0
        ? (
              ((props.data.product_revenue?.revenue || 0) /
                  totalRevenue.value) *
              100
          ).toFixed(1)
        : 0,
);

const servicePercent = computed(() =>
    totalRevenue.value > 0
        ? (
              ((props.data.service_revenue?.revenue || 0) /
                  totalRevenue.value) *
              100
          ).toFixed(1)
        : 0,
);

const cogsPercent = computed(() =>
    totalRevenue.value > 0
        ? (
              ((props.data.product_revenue?.cogs || 0) / totalRevenue.value) *
              100
          ).toFixed(1)
        : 0,
);

const margin = computed(() => {
    const net = parseFloat(props.data.sales?.net_sales || 0);
    const profit = parseFloat(props.data.sales?.gross_profit || 0);
    return net > 0 ? ((profit / net) * 100).toFixed(1) : 0;
});

const marginColor = computed(() => {
    const m = parseFloat(margin.value);
    if (m >= 30) return "text-green-600";
    if (m >= 15) return "text-yellow-600";
    return "text-red-500";
});
</script>

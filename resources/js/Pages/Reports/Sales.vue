<template>
    <AppLayout title="Laporan Penjualan">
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
            <select
                :value="filters.payment_method"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                @change="applyFilter('payment_method', $event.target.value)"
            >
                <option value="">Semua Pembayaran</option>
                <option value="cash">Tunai</option>
                <option value="qris">QRIS</option>
                <option value="debit">Debit</option>
            </select>
            <button
                @click="applyFilter('start_date', '')"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white hover:bg-gray-50 text-gray-600"
            >
                Reset
            </button>
        </div>

        <!-- Summary Cards -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-5">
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

        <!-- Tabel Transaksi -->
        <div
            class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
        >
            <table class="w-full text-sm">
                <thead>
                    <tr class="border-b border-gray-100">
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase"
                        >
                            No Invoice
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
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Bayar
                        </th>
                        <th
                            class="px-4 py-3 text-right font-semibold text-gray-500 text-xs uppercase"
                        >
                            Total
                        </th>
                        <th
                            class="px-4 py-3 text-right font-semibold text-gray-500 text-xs uppercase hidden lg:table-cell"
                        >
                            Laba
                        </th>
                        <th
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Aksi
                        </th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-50">
                    <tr
                        v-for="sale in data.sales?.data"
                        :key="sale.id"
                        class="hover:bg-gray-50"
                    >
                        <td
                            class="px-4 py-3 font-mono text-xs font-semibold text-blue-600"
                        >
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
                            {{ sale.customer?.name ?? "Umum" }}
                        </td>
                        <td class="px-4 py-3 text-center">
                            <span
                                class="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium"
                                :class="{
                                    'bg-green-100 text-green-700':
                                        sale.payment_method === 'cash',
                                    'bg-blue-100 text-blue-700':
                                        sale.payment_method === 'qris',
                                    'bg-purple-100 text-purple-700':
                                        sale.payment_method === 'debit',
                                }"
                            >
                                {{
                                    sale.payment_method === "cash"
                                        ? "Tunai"
                                        : sale.payment_method === "qris"
                                          ? "QRIS"
                                          : "Debit"
                                }}
                            </span>
                        </td>
                        <td
                            class="px-4 py-3 text-right font-semibold text-gray-900"
                        >
                            {{ formatCurrency(sale.total) }}
                        </td>
                        <td
                            class="px-4 py-3 text-right font-semibold text-green-600 hidden lg:table-cell"
                        >
                            {{ formatCurrency(sale.gross_profit) }}
                        </td>
                        <td class="px-4 py-3 text-center">
                            <button
                                @click="viewDetail(sale)"
                                class="px-3 py-1 bg-blue-50 text-blue-600 hover:bg-blue-100 text-xs font-medium rounded-lg transition-colors"
                            >
                                Detail
                            </button>
                        </td>
                    </tr>
                </tbody>
            </table>
            <div class="px-4 pb-4">
                <Pagination
                    :links="data.sales?.links"
                    :from="data.sales?.from"
                    :to="data.sales?.to"
                    :total="data.sales?.total"
                />
            </div>
        </div>

        <!-- Modal Detail Invoice -->
        <div
            v-if="showDetail"
            class="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
            <div
                class="absolute inset-0 bg-black/40"
                @click="showDetail = false"
            />
            <div
                class="relative bg-white rounded-2xl shadow-2xl w-full max-w-lg max-h-[90vh] overflow-hidden flex flex-col"
            >
                <!-- Header Modal -->
                <div
                    class="flex items-center justify-between px-6 py-4 border-b border-gray-100"
                >
                    <div>
                        <h2 class="text-base font-bold text-gray-900">
                            {{ selectedSale?.invoice_number }}
                        </h2>
                        <p class="text-xs text-gray-400 mt-0.5">
                            {{ formatDate(selectedSale?.date) }}
                        </p>
                    </div>
                    <button
                        @click="showDetail = false"
                        class="w-8 h-8 rounded-lg hover:bg-gray-100 flex items-center justify-center text-gray-400"
                    >
                        ✕
                    </button>
                </div>

                <!-- Body Modal -->
                <div class="overflow-y-auto flex-1 px-6 py-4 space-y-4">
                    <!-- Info transaksi -->
                    <div class="grid grid-cols-2 gap-3 text-sm">
                        <div class="bg-gray-50 rounded-xl p-3">
                            <p class="text-xs text-gray-400">Pelanggan</p>
                            <p class="font-semibold text-gray-800 mt-0.5">
                                {{ selectedSale?.customer?.name ?? "Umum" }}
                            </p>
                        </div>
                        <div class="bg-gray-50 rounded-xl p-3">
                            <p class="text-xs text-gray-400">Metode Bayar</p>
                            <p
                                class="font-semibold text-gray-800 mt-0.5 capitalize"
                            >
                                {{
                                    selectedSale?.payment_method === "cash"
                                        ? "Tunai"
                                        : selectedSale?.payment_method ===
                                            "qris"
                                          ? "QRIS"
                                          : "Debit"
                                }}
                            </p>
                        </div>
                        <div class="bg-gray-50 rounded-xl p-3">
                            <p class="text-xs text-gray-400">Kasir</p>
                            <p class="font-semibold text-gray-800 mt-0.5">
                                {{ selectedSale?.user?.name }}
                            </p>
                        </div>
                        <div class="bg-gray-50 rounded-xl p-3">
                            <p class="text-xs text-gray-400">Kendaraan</p>
                            <p class="font-semibold text-gray-800 mt-0.5">
                                {{ selectedSale?.vehicle?.plate_number ?? "—" }}
                            </p>
                        </div>
                    </div>

                    <!-- Daftar item -->
                    <div>
                        <p
                            class="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2"
                        >
                            Item Dibeli
                        </p>
                        <div
                            class="border border-gray-100 rounded-xl overflow-hidden"
                        >
                            <table class="w-full text-sm">
                                <thead>
                                    <tr
                                        class="bg-gray-50 border-b border-gray-100"
                                    >
                                        <th
                                            class="px-3 py-2 text-left text-xs font-semibold text-gray-500"
                                        >
                                            Item
                                        </th>
                                        <th
                                            class="px-3 py-2 text-center text-xs font-semibold text-gray-500"
                                        >
                                            Qty
                                        </th>
                                        <th
                                            class="px-3 py-2 text-right text-xs font-semibold text-gray-500"
                                        >
                                            Harga
                                        </th>
                                        <th
                                            class="px-3 py-2 text-right text-xs font-semibold text-gray-500"
                                        >
                                            Subtotal
                                        </th>
                                    </tr>
                                </thead>
                                <tbody class="divide-y divide-gray-50">
                                    <tr
                                        v-for="item in selectedSale?.items"
                                        :key="item.id"
                                    >
                                        <td class="px-3 py-2.5">
                                            <div
                                                class="flex items-center gap-2"
                                            >
                                                <span
                                                    class="w-5 h-5 rounded-md text-xs font-bold flex items-center justify-center flex-shrink-0"
                                                    :class="
                                                        item.item_type ===
                                                        'product'
                                                            ? 'bg-blue-100 text-blue-600'
                                                            : 'bg-green-100 text-green-600'
                                                    "
                                                >
                                                    {{
                                                        item.item_type ===
                                                        "product"
                                                            ? "P"
                                                            : "J"
                                                    }}
                                                </span>
                                                <span
                                                    class="font-medium text-gray-800"
                                                    >{{ item.item_name }}</span
                                                >
                                            </div>
                                        </td>
                                        <td
                                            class="px-3 py-2.5 text-center text-gray-600"
                                        >
                                            {{ item.quantity }}
                                        </td>
                                        <td
                                            class="px-3 py-2.5 text-right text-gray-600"
                                        >
                                            {{
                                                formatCurrency(item.unit_price)
                                            }}
                                        </td>
                                        <td
                                            class="px-3 py-2.5 text-right font-semibold text-gray-900"
                                        >
                                            {{ formatCurrency(item.subtotal) }}
                                        </td>
                                    </tr>
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <!-- Ringkasan pembayaran -->
                    <div
                        class="space-y-1.5 text-sm border border-gray-100 rounded-xl p-4"
                    >
                        <div class="flex justify-between text-gray-500">
                            <span>Subtotal</span
                            ><span>{{
                                formatCurrency(selectedSale?.subtotal)
                            }}</span>
                        </div>
                        <div
                            v-if="selectedSale?.discount_amount > 0"
                            class="flex justify-between text-red-500"
                        >
                            <span>Diskon</span
                            ><span
                                >-{{
                                    formatCurrency(
                                        selectedSale?.discount_amount,
                                    )
                                }}</span
                            >
                        </div>
                        <div
                            v-if="selectedSale?.tax_amount > 0"
                            class="flex justify-between text-gray-500"
                        >
                            <span
                                >Pajak ({{
                                    selectedSale?.tax_percentage
                                }}%)</span
                            ><span
                                >+{{
                                    formatCurrency(selectedSale?.tax_amount)
                                }}</span
                            >
                        </div>
                        <div
                            class="flex justify-between font-bold text-base pt-2 border-t border-gray-100"
                        >
                            <span>Total</span
                            ><span class="text-blue-600">{{
                                formatCurrency(selectedSale?.total)
                            }}</span>
                        </div>
                        <div
                            v-if="selectedSale?.payment_method === 'cash'"
                            class="flex justify-between text-gray-500"
                        >
                            <span>Dibayar</span
                            ><span>{{
                                formatCurrency(selectedSale?.amount_paid)
                            }}</span>
                        </div>
                        <div
                            v-if="selectedSale?.payment_method === 'cash'"
                            class="flex justify-between text-green-600 font-semibold"
                        >
                            <span>Kembalian</span
                            ><span>{{
                                formatCurrency(selectedSale?.change_amount)
                            }}</span>
                        </div>
                        <div
                            class="flex justify-between text-gray-500 pt-1 border-t border-gray-100"
                        >
                            <span>HPP</span
                            ><span class="text-orange-500">{{
                                formatCurrency(selectedSale?.total_cogs)
                            }}</span>
                        </div>
                        <div
                            class="flex justify-between font-semibold text-green-600"
                        >
                            <span>Laba Kotor</span
                            ><span>{{
                                formatCurrency(selectedSale?.gross_profit)
                            }}</span>
                        </div>
                    </div>
                </div>

                <!-- Footer Modal -->
                <div class="px-6 py-4 border-t border-gray-100 flex gap-3">
                    <button
                        @click="showDetail = false"
                        class="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50"
                    >
                        Tutup
                    </button>
                    <button
                        @click="printInvoice"
                        class="flex-1 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700"
                    >
                        🖨 Print Invoice
                    </button>
                </div>
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { ref } from "vue";
import { router } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import Pagination from "@/Components/shared/Pagination.vue";

const props = defineProps({ data: Object, filters: Object });

const showDetail = ref(false);
const selectedSale = ref(null);
const loadingDetail = ref(false);

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const formatDate = (d) =>
    d
        ? new Date(d).toLocaleString("id-ID", {
              day: "2-digit",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
          })
        : "—";

function applyFilter(key, value) {
    router.get(
        route("reports.sales"),
        { ...props.filters, [key]: value },
        { preserveState: true, replace: true },
    );
}

async function viewDetail(sale) {
    loadingDetail.value = true;
    const res = await fetch(route("sales.show", sale.id), {
        headers: {
            Accept: "application/json",
            "X-Requested-With": "XMLHttpRequest",
        },
    });
    selectedSale.value = await res.json();
    showDetail.value = true;
    loadingDetail.value = false;
}

function printInvoice() {
    if (!selectedSale.value) return;
    window.open(route("sales.receipt", selectedSale.value.id), "_blank");
}
</script>

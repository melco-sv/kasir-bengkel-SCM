<template>
    <div class="min-h-screen bg-gray-100 flex flex-col items-center py-8 px-4">
        <!-- Action buttons (tidak ikut di-print) -->
        <div class="flex gap-3 mb-6 print:hidden">
            <Link
                :href="route('pos.index')"
                class="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 flex items-center gap-2"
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
                        d="M12 4v16m8-8H4"
                    />
                </svg>
                Transaksi Baru
            </Link>
            <button
                @click="window.print()"
                class="px-4 py-2 bg-white border border-gray-200 text-gray-700 text-sm font-medium rounded-xl hover:bg-gray-50 flex items-center gap-2"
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
                        d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"
                    />
                </svg>
                Print Struk
            </button>
        </div>

        <!-- Struk -->
        <div
            id="receipt"
            class="bg-white shadow-xl rounded-2xl w-full max-w-sm p-6 print:shadow-none print:rounded-none print:max-w-full"
        >
            <!-- Header -->
            <div class="text-center mb-4">
                <h1 class="text-lg font-bold text-gray-900">
                    SINAR CAHAYA MOTOR
                </h1>
                <p class="text-xs text-gray-500 mt-0.5">
                    Bengkel & Spare Part Kendaraan
                </p>
                <div class="border-t border-dashed border-gray-300 mt-3 pt-3">
                    <p class="text-xs text-gray-600">
                        {{ sale.invoice_number }}
                    </p>
                    <p class="text-xs text-gray-500">
                        {{ formatDateTime(sale.date) }}
                    </p>
                    <p v-if="sale.customer" class="text-xs text-gray-600 mt-1">
                        Pelanggan: {{ sale.customer.name }}
                    </p>
                </div>
            </div>

            <!-- Items -->
            <div class="space-y-2 mb-4">
                <div v-for="item in sale.items" :key="item.id" class="text-sm">
                    <div class="flex justify-between">
                        <span class="font-medium text-gray-800">{{
                            item.item_name
                        }}</span>
                    </div>
                    <div class="flex justify-between text-gray-500 text-xs">
                        <span
                            >{{ item.quantity }} x
                            {{ formatCurrency(item.unit_price) }}</span
                        >
                        <span class="text-gray-800">{{
                            formatCurrency(item.subtotal)
                        }}</span>
                    </div>
                </div>
            </div>

            <!-- Totals -->
            <div
                class="border-t border-dashed border-gray-300 pt-3 space-y-1.5 text-sm"
            >
                <div class="flex justify-between text-gray-600">
                    <span>Subtotal</span>
                    <span>{{ formatCurrency(sale.subtotal) }}</span>
                </div>
                <div
                    v-if="sale.discount_amount > 0"
                    class="flex justify-between text-red-500"
                >
                    <span>Diskon</span>
                    <span>-{{ formatCurrency(sale.discount_amount) }}</span>
                </div>
                <div
                    v-if="sale.tax_amount > 0"
                    class="flex justify-between text-gray-600"
                >
                    <span>Pajak ({{ sale.tax_percentage }}%)</span>
                    <span>{{ formatCurrency(sale.tax_amount) }}</span>
                </div>
                <div
                    class="flex justify-between font-bold text-base text-gray-900 border-t border-gray-200 pt-2"
                >
                    <span>TOTAL</span>
                    <span>{{ formatCurrency(sale.total) }}</span>
                </div>
                <div class="flex justify-between text-gray-600">
                    <span
                        >Dibayar ({{
                            paymentLabels[sale.payment_method]
                        }})</span
                    >
                    <span>{{ formatCurrency(sale.amount_paid) }}</span>
                </div>
                <div
                    v-if="sale.change_amount > 0"
                    class="flex justify-between font-semibold text-green-600"
                >
                    <span>Kembalian</span>
                    <span>{{ formatCurrency(sale.change_amount) }}</span>
                </div>
            </div>

            <!-- Footer -->
            <div
                class="text-center mt-5 pt-4 border-t border-dashed border-gray-300"
            >
                <p class="text-xs text-gray-500">
                    Terima kasih atas kunjungan Anda!
                </p>
                <p class="text-xs text-gray-400 mt-0.5">
                    Dilayani oleh: {{ sale.user?.name }}
                </p>
            </div>
        </div>
    </div>
</template>

<script setup>
import { Link } from "@inertiajs/vue3";

defineProps({ sale: Object });

const paymentLabels = { cash: "Tunai", qris: "QRIS", debit: "Debit" };

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const formatDateTime = (v) =>
    new Date(v).toLocaleString("id-ID", {
        day: "2-digit",
        month: "long",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
    });
</script>

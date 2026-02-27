<template>
    <AppLayout title="Detail Pembelian">
        <template #header>
            <h2 class="font-semibold text-xl text-gray-800 leading-tight">
                Detail Pembelian #{{ purchase.invoice_number }}
            </h2>
        </template>

        <div class="py-12">
            <div class="max-w-7xl mx-auto sm:px-6 lg:px-8">
                <div class="bg-white overflow-hidden shadow-sm sm:rounded-lg">
                    <div class="p-6 text-gray-900">
                        <!-- Informasi Pembelian -->
                        <div class="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                            <div>
                                <h3
                                    class="text-lg font-medium text-gray-900 mb-4"
                                >
                                    Informasi Pembelian
                                </h3>
                                <table class="min-w-full">
                                    <tr>
                                        <td class="py-2 text-gray-600 w-1/3">
                                            Invoice
                                        </td>
                                        <td class="py-2 font-medium">
                                            : {{ purchase.invoice_number }}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td class="py-2 text-gray-600">
                                            Supplier
                                        </td>
                                        <td class="py-2 font-medium">
                                            :
                                            {{ purchase.supplier?.name || "-" }}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td class="py-2 text-gray-600">
                                            Tanggal
                                        </td>
                                        <td class="py-2 font-medium">
                                            : {{ formatDate(purchase.date) }}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td class="py-2 text-gray-600">
                                            Status
                                        </td>
                                        <td class="py-2">
                                            <span
                                                :class="{
                                                    'bg-green-100 text-green-800':
                                                        purchase.status ===
                                                        'completed',
                                                    'bg-yellow-100 text-yellow-800':
                                                        purchase.status ===
                                                        'pending',
                                                    'bg-red-100 text-red-800':
                                                        purchase.status ===
                                                        'cancelled',
                                                }"
                                                class="px-2 inline-flex text-xs leading-5 font-semibold rounded-full"
                                            >
                                                {{ purchase.status }}
                                            </span>
                                        </td>
                                    </tr>
                                    <tr>
                                        <td class="py-2 text-gray-600">
                                            Total
                                        </td>
                                        <td class="py-2 font-medium">
                                            : Rp
                                            {{ formatRupiah(purchase.total) }}
                                        </td>
                                    </tr>
                                    <tr v-if="purchase.notes">
                                        <td class="py-2 text-gray-600">
                                            Catatan
                                        </td>
                                        <td class="py-2 font-medium">
                                            : {{ purchase.notes }}
                                        </td>
                                    </tr>
                                </table>
                            </div>
                            <div>
                                <h3
                                    class="text-lg font-medium text-gray-900 mb-4"
                                >
                                    Informasi Supplier
                                </h3>
                                <table class="min-w-full">
                                    <tr>
                                        <td class="py-2 text-gray-600 w-1/3">
                                            Nama
                                        </td>
                                        <td class="py-2 font-medium">
                                            :
                                            {{ purchase.supplier?.name || "-" }}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td class="py-2 text-gray-600">
                                            Telepon
                                        </td>
                                        <td class="py-2 font-medium">
                                            :
                                            {{
                                                purchase.supplier?.phone || "-"
                                            }}
                                        </td>
                                    </tr>
                                    <tr>
                                        <td class="py-2 text-gray-600">
                                            Alamat
                                        </td>
                                        <td class="py-2 font-medium">
                                            :
                                            {{
                                                purchase.supplier?.address ||
                                                "-"
                                            }}
                                        </td>
                                    </tr>
                                </table>
                            </div>
                        </div>

                        <!-- Daftar Item -->
                        <h3 class="text-lg font-medium text-gray-900 mb-4">
                            Item Pembelian
                        </h3>
                        <div class="overflow-x-auto">
                            <table class="min-w-full divide-y divide-gray-200">
                                <thead class="bg-gray-50">
                                    <tr>
                                        <th
                                            class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase"
                                        >
                                            Produk
                                        </th>
                                        <th
                                            class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase"
                                        >
                                            Qty
                                        </th>
                                        <th
                                            class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase"
                                        >
                                            Harga
                                        </th>
                                        <th
                                            class="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase"
                                        >
                                            Subtotal
                                        </th>
                                    </tr>
                                </thead>
                                <tbody
                                    class="bg-white divide-y divide-gray-200"
                                >
                                    <tr
                                        v-for="item in purchase.items"
                                        :key="item.id"
                                    >
                                        <td
                                            class="px-6 py-4 whitespace-nowrap text-sm text-gray-900"
                                        >
                                            {{
                                                item.product?.name ||
                                                item.product_name
                                            }}
                                        </td>
                                        <td
                                            class="px-6 py-4 whitespace-nowrap text-sm text-gray-500"
                                        >
                                            {{ item.quantity }}
                                        </td>
                                        <td
                                            class="px-6 py-4 whitespace-nowrap text-sm text-gray-500"
                                        >
                                            Rp {{ formatRupiah(item.price) }}
                                        </td>
                                        <td
                                            class="px-6 py-4 whitespace-nowrap text-sm text-gray-500"
                                        >
                                            Rp {{ formatRupiah(item.subtotal) }}
                                        </td>
                                    </tr>
                                    <tr
                                        v-if="
                                            !purchase.items ||
                                            purchase.items.length === 0
                                        "
                                    >
                                        <td
                                            colspan="4"
                                            class="px-6 py-4 text-center text-sm text-gray-500"
                                        >
                                            Tidak ada item.
                                        </td>
                                    </tr>
                                </tbody>
                                <tfoot class="bg-gray-50">
                                    <tr>
                                        <td
                                            colspan="3"
                                            class="px-6 py-3 text-right font-medium text-gray-700"
                                        >
                                            Total
                                        </td>
                                        <td
                                            class="px-6 py-3 font-medium text-gray-900"
                                        >
                                            Rp
                                            {{ formatRupiah(purchase.total) }}
                                        </td>
                                    </tr>
                                </tfoot>
                            </table>
                        </div>

                        <!-- Tombol Kembali -->
                        <div class="mt-6 flex justify-end">
                            <Link
                                :href="route('purchases.index')"
                                class="inline-flex items-center px-4 py-2 bg-gray-300 border border-transparent rounded-md font-semibold text-xs text-gray-700 uppercase tracking-widest hover:bg-gray-400"
                            >
                                Kembali ke Daftar
                            </Link>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import AppLayout from "@/Layouts/AppLayout.vue";
import { Link } from "@inertiajs/vue3";

const props = defineProps({
    purchase: {
        type: Object,
        required: true,
    },
});

const formatRupiah = (value) => {
    return new Intl.NumberFormat("id-ID").format(value);
};

const formatDate = (date) => {
    if (!date) return "-";
    return new Date(date).toLocaleDateString("id-ID", {
        day: "numeric",
        month: "long",
        year: "numeric",
    });
};
</script>

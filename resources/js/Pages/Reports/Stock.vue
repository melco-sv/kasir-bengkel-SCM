<template>
    <AppLayout title="Laporan Stok">
        <!-- Filter -->
        <div class="flex flex-wrap gap-3 mb-5">
            <select
                :value="filters.category_id"
                class="px-3 py-2 text-sm border border-gray-200 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                @change="applyFilter('category_id', $event.target.value)"
            >
                <option value="">Semua Kategori</option>
                <option v-for="cat in categories" :key="cat.id" :value="cat.id">
                    {{ cat.name }}
                </option>
            </select>
            <label
                class="flex items-center gap-2 px-4 py-2 text-sm border border-gray-200 rounded-xl bg-white cursor-pointer"
            >
                <input
                    type="checkbox"
                    :checked="filters.low_stock"
                    @change="
                        applyFilter('low_stock', $event.target.checked ? 1 : '')
                    "
                    class="rounded"
                />
                Stok Menipis Saja
            </label>
        </div>

        <!-- Summary Cards -->
        <div class="grid grid-cols-3 gap-4 mb-5">
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Total Produk
                </p>
                <p class="text-2xl font-bold text-gray-900 mt-1">
                    {{ data.summary?.total ?? 0 }}
                </p>
            </div>
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Stok Menipis
                </p>
                <p class="text-2xl font-bold text-red-500 mt-1">
                    {{ data.summary?.low_stock_count ?? 0 }}
                </p>
            </div>
            <div
                class="bg-white rounded-2xl p-4 shadow-sm border border-gray-100"
            >
                <p class="text-xs text-gray-500 uppercase tracking-wider">
                    Nilai Stok
                </p>
                <p class="text-xl font-bold text-blue-600 mt-1">
                    {{ formatCurrency(data.summary?.total_value) }}
                </p>
            </div>
        </div>

        <!-- Table -->
        <div
            class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
        >
            <table class="w-full text-sm">
                <thead>
                    <tr class="border-b border-gray-100">
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase"
                        >
                            Produk
                        </th>
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase hidden md:table-cell"
                        >
                            Kategori
                        </th>
                        <th
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Stok
                        </th>
                        <th
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Min. Stok
                        </th>
                        <th
                            class="px-4 py-3 text-right font-semibold text-gray-500 text-xs uppercase hidden lg:table-cell"
                        >
                            Harga Beli
                        </th>
                        <th
                            class="px-4 py-3 text-right font-semibold text-gray-500 text-xs uppercase hidden lg:table-cell"
                        >
                            Nilai Stok
                        </th>
                        <th
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Status
                        </th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-50">
                    <tr
                        v-for="product in data.products?.data"
                        :key="product.id"
                        class="hover:bg-gray-50"
                    >
                        <td class="px-4 py-3">
                            <p class="font-medium text-gray-900">
                                {{ product.name }}
                            </p>
                            <p class="text-xs text-gray-400">
                                {{ product.code }}
                            </p>
                        </td>
                        <td
                            class="px-4 py-3 text-gray-500 hidden md:table-cell"
                        >
                            {{ product.category?.name }}
                        </td>
                        <td
                            class="px-4 py-3 text-center font-semibold text-gray-900"
                        >
                            {{ product.stock }} {{ product.unit }}
                        </td>
                        <td class="px-4 py-3 text-center text-gray-500">
                            {{ product.minimum_stock }}
                        </td>
                        <td
                            class="px-4 py-3 text-right text-gray-700 hidden lg:table-cell"
                        >
                            {{ formatCurrency(product.purchase_price) }}
                        </td>
                        <td
                            class="px-4 py-3 text-right font-semibold text-gray-900 hidden lg:table-cell"
                        >
                            {{
                                formatCurrency(
                                    product.stock * product.purchase_price,
                                )
                            }}
                        </td>
                        <td class="px-4 py-3 text-center">
                            <span
                                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                :class="
                                    product.stock === 0
                                        ? 'bg-red-100 text-red-700'
                                        : product.stock <= product.minimum_stock
                                          ? 'bg-orange-100 text-orange-700'
                                          : 'bg-green-100 text-green-700'
                                "
                            >
                                {{
                                    product.stock === 0
                                        ? "Habis"
                                        : product.stock <= product.minimum_stock
                                          ? "Menipis"
                                          : "Aman"
                                }}
                            </span>
                        </td>
                    </tr>
                </tbody>
            </table>
            <div class="px-4 pb-4">
                <Pagination
                    :links="data.products?.links"
                    :from="data.products?.from"
                    :to="data.products?.to"
                    :total="data.products?.total"
                />
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { router } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import Pagination from "@/Components/shared/Pagination.vue";

const props = defineProps({
    data: Object,
    categories: Array,
    filters: Object,
});

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

function applyFilter(key, value) {
    router.get(
        route("reports.stock"),
        { ...props.filters, [key]: value },
        { preserveState: true, replace: true },
    );
}
</script>

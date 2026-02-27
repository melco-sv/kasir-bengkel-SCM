<template>
    <AppLayout title="Produk">
        <template #header-actions>
            <Link
                :href="route('products.create')"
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
                Tambah Produk
            </Link>
        </template>

        <!-- Filters -->
        <div class="flex flex-wrap gap-3 mb-4">
            <input
                :value="filters.search"
                type="text"
                placeholder="Cari nama atau kode..."
                class="px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                @input="
                    $inertia.get(
                        route('products.index'),
                        {
                            search: $event.target.value,
                            category_id: filters.category_id,
                        },
                        { preserveState: true, replace: true },
                    )
                "
            />
            <select
                :value="filters.category_id"
                class="px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                @change="
                    $inertia.get(
                        route('products.index'),
                        {
                            search: filters.search,
                            category_id: $event.target.value,
                        },
                        { preserveState: true, replace: true },
                    )
                "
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
                        $inertia.get(
                            route('products.index'),
                            {
                                ...filters,
                                low_stock: $event.target.checked ? 1 : '',
                            },
                            { preserveState: true, replace: true },
                        )
                    "
                    class="rounded"
                />
                Stok Menipis
            </label>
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
                            class="px-4 py-3 text-right font-semibold text-gray-500 text-xs uppercase"
                        >
                            Harga Jual
                        </th>
                        <th
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Stok
                        </th>
                        <th
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Status
                        </th>
                        <th class="px-4 py-3"></th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-50">
                    <tr
                        v-for="product in products.data"
                        :key="product.id"
                        class="hover:bg-gray-50 transition-colors"
                    >
                        <td class="px-4 py-3">
                            <div class="flex items-center gap-3">
                                <div
                                    class="w-10 h-10 bg-gray-100 rounded-xl overflow-hidden flex-shrink-0"
                                >
                                    <img
                                        v-if="product.image"
                                        :src="'/storage/' + product.image"
                                        :alt="product.name"
                                        class="w-full h-full object-cover"
                                    />
                                    <div
                                        v-else
                                        class="w-full h-full flex items-center justify-center text-gray-300"
                                    >
                                        <svg
                                            class="w-5 h-5"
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
                                <div>
                                    <p class="font-medium text-gray-900">
                                        {{ product.name }}
                                    </p>
                                    <p class="text-xs text-gray-400">
                                        {{ product.code }}
                                    </p>
                                </div>
                            </div>
                        </td>
                        <td
                            class="px-4 py-3 text-gray-500 hidden md:table-cell"
                        >
                            {{ product.category?.name }}
                        </td>
                        <td
                            class="px-4 py-3 text-right font-semibold text-gray-900"
                        >
                            {{ formatCurrency(product.selling_price) }}
                        </td>
                        <td class="px-4 py-3 text-center">
                            <span
                                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                :class="
                                    product.stock <= product.minimum_stock
                                        ? 'bg-red-100 text-red-700'
                                        : 'bg-green-100 text-green-700'
                                "
                            >
                                {{ product.stock }} {{ product.unit }}
                            </span>
                        </td>
                        <td class="px-4 py-3 text-center">
                            <span
                                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                :class="
                                    product.is_active
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-gray-100 text-gray-500'
                                "
                            >
                                {{ product.is_active ? "Aktif" : "Nonaktif" }}
                            </span>
                        </td>
                        <td class="px-4 py-3 text-right">
                            <div class="flex items-center justify-end gap-2">
                                <Link
                                    :href="route('products.edit', product.id)"
                                    class="text-blue-600 hover:text-blue-800 text-xs font-medium"
                                    >Edit</Link
                                >
                                <button
                                    @click="deleteProduct(product)"
                                    class="text-red-400 hover:text-red-600 text-xs font-medium"
                                >
                                    Hapus
                                </button>
                            </div>
                        </td>
                    </tr>
                </tbody>
            </table>
            <div class="px-4 pb-4">
                <Pagination
                    :links="products.links"
                    :from="products.from"
                    :to="products.to"
                    :total="products.total"
                />
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { Link, router } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import Pagination from "@/Components/shared/Pagination.vue";

defineProps({
    products: Object,
    categories: Array,
    filters: Object,
});

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

function deleteProduct(product) {
    if (confirm(`Hapus produk "${product.name}"?`)) {
        router.delete(route("products.destroy", product.id));
    }
}
</script>

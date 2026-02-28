<template>
    <div class="min-h-screen bg-gray-50 flex">
        <!-- Sidebar -->
        <aside
            class="fixed inset-y-0 left-0 z-50 w-64 bg-white shadow-sm flex flex-col transition-transform duration-300"
            :class="
                sidebarOpen
                    ? 'translate-x-0'
                    : '-translate-x-full lg:translate-x-0'
            "
        >
            <div class="h-16 flex items-center px-6 border-b border-gray-100">
                <div class="flex items-center gap-3">
                    <div
                        class="w-8 h-8 bg-blue-600 rounded-lg flex items-center justify-center"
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
                                d="M13 10V3L4 14h7v7l9-11h-7z"
                            />
                        </svg>
                    </div>
                    <div>
                        <p
                            class="text-sm font-bold text-gray-900 leading-tight"
                        >
                            Sinar Cahaya
                        </p>
                        <p class="text-xs text-gray-500">Motor</p>
                    </div>
                </div>
            </div>

            <nav class="flex-1 overflow-y-auto py-4 px-3">
                <Link
                    :href="route('dashboard')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('dashboard')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Dashboard</Link
                >

                <p
                    class="text-xs font-semibold text-gray-400 uppercase tracking-wider px-3 mt-4 mb-2"
                >
                    Kasir
                </p>
                <Link
                    :href="route('pos.index')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('pos')
                            ? 'bg-blue-600 text-white'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Point of Sale</Link
                >

                <p
                    class="text-xs font-semibold text-gray-400 uppercase tracking-wider px-3 mt-4 mb-2"
                >
                    Inventori
                </p>
                <Link
                    :href="route('products.index')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('products')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Produk</Link
                >
                <Link
                    :href="route('services.index')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('services')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Jasa</Link
                >
                <Link
                    :href="route('purchases.index')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('purchases')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Pembelian</Link
                >

                <p
                    class="text-xs font-semibold text-gray-400 uppercase tracking-wider px-3 mt-4 mb-2"
                >
                    Pelanggan
                </p>
                <Link
                    :href="route('customers.index')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('customers')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Pelanggan</Link
                >
                <Link
                    :href="route('suppliers.index')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('suppliers')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Supplier</Link
                >

                <p
                    class="text-xs font-semibold text-gray-400 uppercase tracking-wider px-3 mt-4 mb-2"
                >
                    Laporan
                </p>
                <Link
                    :href="route('reports.sales')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('reports/sales')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Penjualan</Link
                >
                <Link
                    :href="route('reports.profit-loss')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('reports/profit-loss')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Laba Rugi</Link
                >
                <Link
                    :href="route('reports.cashflow')"
                    :class="
                        isActive('reports/cashflow')
                            ? 'bg-blue-50 text-blue-600'
                            : 'text-gray-600 hover:bg-gray-50'
                    "
                    class="flex items-center gap-3 px-3 py-2 rounded-xl text-sm font-medium transition-colors"
                >
                    Arus Kas
                </Link>
                <Link
                    :href="route('reports.stock')"
                    class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
                    :class="
                        isActive('reports/stock')
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-gray-600 hover:bg-gray-100'
                    "
                    >Stok</Link
                >
            </nav>

            <div class="border-t border-gray-100 p-4">
                <div class="flex items-center gap-3">
                    <div
                        class="w-8 h-8 bg-blue-100 rounded-full flex items-center justify-center"
                    >
                        <span class="text-blue-600 text-sm font-semibold">{{
                            $page.props.auth.user.name[0]
                        }}</span>
                    </div>
                    <div class="flex-1 min-w-0">
                        <p class="text-sm font-medium text-gray-900 truncate">
                            {{ $page.props.auth.user.name }}
                        </p>
                    </div>
                    <Link
                        :href="route('logout')"
                        method="post"
                        as="button"
                        class="text-gray-400 hover:text-gray-600 text-xs"
                    >
                        Keluar
                    </Link>
                </div>
            </div>
        </aside>

        <div
            v-if="sidebarOpen"
            class="fixed inset-0 z-40 bg-black/30 lg:hidden"
            @click="sidebarOpen = false"
        />

        <div class="flex-1 lg:ml-64 flex flex-col min-h-screen">
            <header
                class="h-16 bg-white border-b border-gray-100 flex items-center px-4 lg:px-6 gap-4 sticky top-0 z-30"
            >
                <button
                    class="lg:hidden text-gray-500"
                    @click="sidebarOpen = !sidebarOpen"
                >
                    <svg
                        class="w-6 h-6"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M4 6h16M4 12h16M4 18h16"
                        />
                    </svg>
                </button>
                <h1 class="text-lg font-semibold text-gray-900">{{ title }}</h1>
                <div class="ml-auto flex items-center gap-3">
                    <slot name="header-actions" />
                </div>
            </header>

            <main class="flex-1 p-4 lg:p-6">
                <slot />
            </main>
        </div>

        <ToastContainer />
    </div>
</template>

<script setup>
import { ref } from "vue";
import { Link, usePage } from "@inertiajs/vue3";
import ToastContainer from "@/Components/shared/ToastContainer.vue";

defineProps({ title: { type: String, default: "" } });

const sidebarOpen = ref(false);
const page = usePage();

function isActive(path) {
    return page.url.startsWith("/" + path);
}
</script>

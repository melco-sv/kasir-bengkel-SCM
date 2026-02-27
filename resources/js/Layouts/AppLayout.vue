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
            <!-- Logo -->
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

            <!-- Nav -->
            <nav class="flex-1 overflow-y-auto py-4 px-3">
                <NavItem
                    :href="route('dashboard')"
                    :active="isActive('dashboard')"
                    icon="home"
                >
                    Dashboard
                </NavItem>

                <div class="mt-4 mb-2 px-3">
                    <p
                        class="text-xs font-semibold text-gray-400 uppercase tracking-wider"
                    >
                        Kasir
                    </p>
                </div>
                <NavItem
                    :href="route('pos.index')"
                    :active="isActive('pos.')"
                    icon="shopping-cart"
                    highlight
                >
                    Point of Sale
                </NavItem>

                <div class="mt-4 mb-2 px-3">
                    <p
                        class="text-xs font-semibold text-gray-400 uppercase tracking-wider"
                    >
                        Inventori
                    </p>
                </div>
                <NavItem
                    :href="route('products.index')"
                    :active="isActive('products.')"
                    icon="cube"
                    >Produk</NavItem
                >
                <NavItem
                    :href="route('services.index')"
                    :active="isActive('services.')"
                    icon="wrench"
                    >Jasa</NavItem
                >
                <NavItem
                    :href="route('purchases.index')"
                    :active="isActive('purchases.')"
                    icon="truck"
                    >Pembelian</NavItem
                >

                <div class="mt-4 mb-2 px-3">
                    <p
                        class="text-xs font-semibold text-gray-400 uppercase tracking-wider"
                    >
                        Pelanggan
                    </p>
                </div>
                <NavItem
                    :href="route('customers.index')"
                    :active="isActive('customers.')"
                    icon="users"
                    >Pelanggan</NavItem
                >
                <NavItem
                    :href="route('suppliers.index')"
                    :active="isActive('suppliers.')"
                    icon="office-building"
                    >Supplier</NavItem
                >

                <div class="mt-4 mb-2 px-3">
                    <p
                        class="text-xs font-semibold text-gray-400 uppercase tracking-wider"
                    >
                        Laporan
                    </p>
                </div>
                <NavItem
                    :href="route('reports.sales')"
                    :active="isActive('reports.sales')"
                    icon="chart-bar"
                    >Penjualan</NavItem
                >
                <NavItem
                    :href="route('reports.profit-loss')"
                    :active="isActive('reports.profit-loss')"
                    icon="trending-up"
                    >Laba Rugi</NavItem
                >
                <NavItem
                    :href="route('reports.stock')"
                    :active="isActive('reports.stock')"
                    icon="archive"
                    >Stok</NavItem
                >
            </nav>

            <!-- User -->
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
                        class="text-gray-400 hover:text-gray-600"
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
                                d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"
                            />
                        </svg>
                    </Link>
                </div>
            </div>
        </aside>

        <!-- Overlay mobile -->
        <div
            v-if="sidebarOpen"
            class="fixed inset-0 z-40 bg-black/30 lg:hidden"
            @click="sidebarOpen = false"
        />

        <!-- Main content -->
        <div class="flex-1 lg:ml-64 flex flex-col min-h-screen">
            <!-- Top bar -->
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

            <!-- Page -->
            <main class="flex-1 p-4 lg:p-6">
                <slot />
            </main>
        </div>

        <!-- Toast -->
        <ToastContainer />
    </div>
</template>

<script setup>
import { ref, computed } from "vue";
import { Link, usePage } from "@inertiajs/vue3";
import NavItem from "@/Components/shared/NavItem.vue";
import ToastContainer from "@/Components/shared/ToastContainer.vue";

defineProps({ title: { type: String, default: "" } });

const sidebarOpen = ref(false);
const page = usePage();

function isActive(prefix) {
    return (
        page.url.startsWith("/" + prefix.replace(".", "/")) ||
        page.component
            ?.toLowerCase()
            .startsWith(prefix.replace(".", "/").toLowerCase())
    );
}
</script>

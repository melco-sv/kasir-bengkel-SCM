<!--
============================================================
FILE: resources/js/Pages/POS/Index.vue
Halaman POS - Layout dua kolom, FIFO cart, scan barcode
Keyboard shortcuts: F1 = fokus scan, Enter = scan, Esc = tutup modal
============================================================
-->
<template>
    <!-- POS pakai full-screen layout, bukan AppLayout biasa -->
    <div class="min-h-screen bg-gray-100 flex flex-col">
        <!-- POS Header -->
        <header
            class="h-14 bg-white shadow-sm flex items-center px-4 gap-4 z-10"
        >
            <Link
                :href="route('dashboard')"
                class="text-gray-400 hover:text-gray-600"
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
                        d="M15 19l-7-7 7-7"
                    />
                </svg>
            </Link>
            <span class="font-semibold text-gray-800">Point of Sale</span>
            <div class="ml-auto flex items-center gap-2">
                <span class="text-sm text-gray-500">{{ currentTime }}</span>
                <button
                    v-if="cart.items.length > 0"
                    @click="confirmClearCart"
                    class="text-sm text-red-500 hover:text-red-700 px-3 py-1.5 rounded-lg hover:bg-red-50 transition-colors"
                >
                    Bersihkan
                </button>
            </div>
        </header>

        <!-- Main POS Layout -->
        <div class="flex-1 flex overflow-hidden">
            <!-- =============================================== -->
            <!-- LEFT: KERANJANG BELANJA -->
            <!-- =============================================== -->
            <div
                class="flex-1 flex flex-col overflow-hidden bg-white border-r border-gray-200"
            >
                <!-- Cart Header + Customer selector -->
                <div class="p-4 border-b border-gray-100 space-y-3">
                    <!-- Customer search -->
                    <div class="relative">
                        <input
                            v-model="customerSearch"
                            type="text"
                            placeholder="Cari pelanggan (opsional)..."
                            class="w-full pl-9 pr-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            @input="searchCustomers"
                            @focus="showCustomerDropdown = true"
                        />
                        <svg
                            class="absolute left-3 top-2.5 w-4 h-4 text-gray-400"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="2"
                                d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"
                            />
                        </svg>
                        <!-- Selected customer badge -->
                        <div
                            v-if="selectedCustomer"
                            class="absolute right-2 top-1.5"
                        >
                            <span
                                class="flex items-center gap-1 bg-blue-100 text-blue-700 text-xs px-2 py-1 rounded-lg"
                            >
                                {{ selectedCustomer.name }}
                                <button
                                    @click="removeCustomer"
                                    class="ml-1 hover:text-blue-900"
                                >
                                    ✕
                                </button>
                            </span>
                        </div>
                        <!-- Dropdown -->
                        <div
                            v-if="
                                showCustomerDropdown &&
                                customerResults.length > 0
                            "
                            class="absolute z-20 top-full mt-1 left-0 right-0 bg-white border border-gray-200 rounded-xl shadow-lg overflow-hidden"
                        >
                            <button
                                v-for="c in customerResults"
                                :key="c.id"
                                class="w-full text-left px-4 py-2.5 hover:bg-gray-50 flex items-center justify-between"
                                @click="selectCustomer(c)"
                            >
                                <span
                                    class="text-sm font-medium text-gray-800"
                                    >{{ c.name }}</span
                                >
                                <span class="text-xs text-gray-400">{{
                                    c.phone
                                }}</span>
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Cart Items -->
                <div class="flex-1 overflow-y-auto p-4 space-y-2">
                    <div
                        v-if="cart.items.length === 0"
                        class="flex flex-col items-center justify-center h-full text-gray-300"
                    >
                        <svg
                            class="w-16 h-16 mb-3"
                            fill="none"
                            stroke="currentColor"
                            viewBox="0 0 24 24"
                        >
                            <path
                                stroke-linecap="round"
                                stroke-linejoin="round"
                                stroke-width="1.5"
                                d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z"
                            />
                        </svg>
                        <p class="text-sm">Keranjang kosong</p>
                        <p class="text-xs mt-1">
                            Scan barcode atau pilih produk/jasa
                        </p>
                    </div>

                    <!-- Cart Item Row -->
                    <div
                        v-for="item in cart.items"
                        :key="item.key"
                        class="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-gray-200 transition-colors group"
                    >
                        <!-- Type badge -->
                        <div
                            class="w-10 h-10 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0"
                            :class="
                                item.type === 'product'
                                    ? 'bg-blue-50 text-blue-600'
                                    : 'bg-green-50 text-green-600'
                            "
                        >
                            {{ item.type === "product" ? "P" : "J" }}
                        </div>

                        <!-- Item info -->
                        <div class="flex-1 min-w-0">
                            <p
                                class="text-sm font-medium text-gray-900 truncate"
                            >
                                {{ item.name }}
                            </p>
                            <p class="text-xs text-gray-400">
                                {{ formatCurrency(item.price) }}
                            </p>
                        </div>

                        <!-- Quantity control -->
                        <div class="flex items-center gap-1 flex-shrink-0">
                            <button
                                @click="
                                    updateQuantity(item.key, item.quantity - 1)
                                "
                                class="w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600"
                            >
                                −
                            </button>
                            <input
                                :value="item.quantity"
                                type="number"
                                min="1"
                                class="w-12 text-center text-sm font-semibold border border-gray-200 rounded-lg py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @change="
                                    updateQuantity(
                                        item.key,
                                        parseInt($event.target.value) || 1,
                                    )
                                "
                            />
                            <button
                                @click="
                                    updateQuantity(item.key, item.quantity + 1)
                                "
                                class="w-7 h-7 rounded-lg bg-gray-100 hover:bg-gray-200 flex items-center justify-center text-gray-600"
                                :disabled="
                                    item.type === 'product' &&
                                    item.quantity >= item.max_stock
                                "
                            >
                                +
                            </button>
                        </div>

                        <!-- Subtotal -->
                        <div class="text-right flex-shrink-0 w-28">
                            <p class="text-sm font-semibold text-gray-900">
                                {{ formatCurrency(item.subtotal) }}
                            </p>
                        </div>

                        <!-- Delete -->
                        <button
                            @click="removeItem(item.key)"
                            class="opacity-0 group-hover:opacity-100 w-7 h-7 rounded-lg hover:bg-red-50 flex items-center justify-center text-red-400 transition-all"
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
                                    d="M6 18L18 6M6 6l12 12"
                                />
                            </svg>
                        </button>
                    </div>
                </div>

                <!-- Cart Footer: Totals -->
                <div class="border-t border-gray-100 p-4 space-y-2 bg-gray-50">
                    <div class="flex justify-between text-sm text-gray-600">
                        <span>Subtotal</span>
                        <span>{{ formatCurrency(cart.subtotal) }}</span>
                    </div>
                    <!-- Diskon input -->
                    <div
                        class="flex items-center justify-between text-sm text-gray-600"
                    >
                        <span>Diskon</span>
                        <div class="flex items-center gap-2">
                            <input
                                v-model.number="discountInput"
                                type="number"
                                min="0"
                                class="w-28 text-right text-sm border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @blur="applyDiscount"
                            />
                        </div>
                    </div>
                    <!-- Pajak -->
                    <div
                        class="flex items-center justify-between text-sm text-gray-600"
                    >
                        <span>Pajak (%)</span>
                        <div class="flex items-center gap-2">
                            <input
                                v-model.number="taxInput"
                                type="number"
                                min="0"
                                max="100"
                                class="w-28 text-right text-sm border border-gray-200 rounded-lg px-2 py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @blur="applyTax"
                            />
                        </div>
                    </div>
                    <div
                        v-if="cart.tax_amount > 0"
                        class="flex justify-between text-sm text-gray-500"
                    >
                        <span>Nilai Pajak</span>
                        <span>{{ formatCurrency(cart.tax_amount) }}</span>
                    </div>
                    <div
                        class="flex justify-between text-base font-bold text-gray-900 pt-2 border-t border-gray-200"
                    >
                        <span>Total</span>
                        <span class="text-blue-600">{{
                            formatCurrency(cart.total)
                        }}</span>
                    </div>
                </div>
            </div>

            <!-- =============================================== -->
            <!-- RIGHT: INPUT PANEL -->
            <!-- =============================================== -->
            <div class="w-80 xl:w-96 flex flex-col bg-gray-50 overflow-y-auto">
                <!-- Scan Barcode -->
                <div class="p-4 bg-white border-b border-gray-100">
                    <label
                        class="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2"
                    >
                        Scan Barcode
                        <span class="ml-2 text-gray-300 font-normal normal-case"
                            >[F1] Fokus</span
                        >
                    </label>
                    <div class="flex gap-2">
                        <input
                            ref="scanInputRef"
                            v-model="barcodeInput"
                            type="text"
                            placeholder="Scan atau ketik kode..."
                            class="flex-1 px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            @keydown.enter.prevent="processScan"
                            autocomplete="off"
                        />
                        <button
                            @click="processScan"
                            class="px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 transition-colors"
                        >
                            Cari
                        </button>
                    </div>
                    <p v-if="scanError" class="text-xs text-red-500 mt-1.5">
                        {{ scanError }}
                    </p>
                </div>

                <!-- Pilih Produk Manual -->
                <div class="p-4 border-b border-gray-100">
                    <button
                        @click="showProductModal = true"
                        class="w-full flex items-center gap-3 p-3 rounded-xl border-2 border-dashed border-gray-200 hover:border-blue-300 hover:bg-blue-50 transition-colors text-gray-500 hover:text-blue-600"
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
                                d="M12 4v16m8-8H4"
                            />
                        </svg>
                        <span class="text-sm font-medium">Tambah Produk</span>
                    </button>
                </div>

                <!-- Pilih Jasa -->
                <div class="p-4 border-b border-gray-100">
                    <p
                        class="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2"
                    >
                        Jasa
                    </p>
                    <div class="grid grid-cols-1 gap-1.5">
                        <button
                            v-for="svc in services"
                            :key="svc.id"
                            @click="addService(svc.id)"
                            class="flex items-center justify-between p-2.5 rounded-xl border border-gray-100 hover:border-green-200 hover:bg-green-50 transition-colors text-left"
                        >
                            <span class="text-sm font-medium text-gray-700">{{
                                svc.name
                            }}</span>
                            <span
                                class="text-sm font-semibold text-green-600"
                                >{{ formatCurrency(svc.price) }}</span
                            >
                        </button>
                    </div>
                </div>

                <!-- Payment Method -->
                <div class="p-4 border-b border-gray-100">
                    <p
                        class="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2"
                    >
                        Pembayaran
                    </p>
                    <div class="grid grid-cols-3 gap-2">
                        <button
                            v-for="method in paymentMethods"
                            :key="method.value"
                            @click="paymentMethod = method.value"
                            class="py-2.5 px-2 rounded-xl border-2 text-xs font-semibold transition-all text-center"
                            :class="
                                paymentMethod === method.value
                                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                                    : 'border-gray-200 text-gray-500 hover:border-gray-300'
                            "
                        >
                            <div class="text-lg mb-0.5">{{ method.icon }}</div>
                            {{ method.label }}
                        </button>
                    </div>
                    <!-- Uang tunai input -->
                    <div v-if="paymentMethod === 'cash'" class="mt-3 space-y-2">
                        <div class="flex items-center gap-2">
                            <label
                                class="text-xs text-gray-500 flex-shrink-0 w-16"
                                >Dibayar</label
                            >
                            <input
                                v-model.number="amountPaid"
                                type="number"
                                :min="cart.total"
                                class="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @input="calcChange"
                            />
                        </div>
                        <div
                            v-if="amountPaid >= cart.total"
                            class="flex justify-between text-sm"
                        >
                            <span class="text-gray-500">Kembalian</span>
                            <span class="font-bold text-green-600">{{
                                formatCurrency(amountPaid - cart.total)
                            }}</span>
                        </div>
                        <div
                            v-else-if="amountPaid > 0"
                            class="text-xs text-red-500"
                        >
                            Kurang {{ formatCurrency(cart.total - amountPaid) }}
                        </div>
                        <!-- Quick amount buttons -->
                        <div class="grid grid-cols-3 gap-1.5">
                            <button
                                v-for="quick in quickAmounts"
                                :key="quick"
                                @click="amountPaid = quick"
                                class="py-1.5 text-xs rounded-lg border border-gray-200 hover:bg-gray-50 font-medium text-gray-600"
                            >
                                {{ formatCurrencyShort(quick) }}
                            </button>
                        </div>
                    </div>
                </div>

                <!-- Checkout Button -->
                <div class="p-4 mt-auto">
                    <button
                        @click="openCheckoutConfirm"
                        :disabled="cart.items.length === 0 || isProcessing"
                        class="w-full py-4 rounded-2xl font-bold text-white transition-all text-base"
                        :class="
                            cart.items.length > 0 && !isProcessing
                                ? 'bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-200 active:scale-98'
                                : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                        "
                    >
                        <span
                            v-if="isProcessing"
                            class="flex items-center justify-center gap-2"
                        >
                            <svg
                                class="w-4 h-4 animate-spin"
                                fill="none"
                                viewBox="0 0 24 24"
                            >
                                <circle
                                    class="opacity-25"
                                    cx="12"
                                    cy="12"
                                    r="10"
                                    stroke="currentColor"
                                    stroke-width="4"
                                />
                                <path
                                    class="opacity-75"
                                    fill="currentColor"
                                    d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                />
                            </svg>
                            Memproses...
                        </span>
                        <span v-else>
                            Bayar {{ formatCurrency(cart.total) }}
                        </span>
                    </button>
                </div>
            </div>
        </div>

        <!-- ================================================ -->
        <!-- MODAL: Pilih Produk -->
        <!-- ================================================ -->
        <Modal
            :show="showProductModal"
            title="Pilih Produk"
            max-width="max-w-2xl"
            @close="showProductModal = false"
        >
            <div class="space-y-3">
                <input
                    v-model="productSearch"
                    type="text"
                    placeholder="Cari nama atau kode produk..."
                    class="w-full px-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    @input="searchProducts"
                    autofocus
                />
                <div class="max-h-96 overflow-y-auto space-y-1.5">
                    <div
                        v-for="product in productResults"
                        :key="product.id"
                        class="flex items-center gap-3 p-3 rounded-xl border border-gray-100 hover:border-blue-200 hover:bg-blue-50 cursor-pointer transition-colors"
                        @click="addProductFromModal(product)"
                    >
                        <div
                            class="w-10 h-10 bg-blue-50 rounded-lg flex items-center justify-center text-blue-600 text-xs font-bold flex-shrink-0"
                        >
                            {{ product.code }}
                        </div>
                        <div class="flex-1 min-w-0">
                            <p class="text-sm font-medium text-gray-900">
                                {{ product.name }}
                            </p>
                            <p class="text-xs text-gray-400">
                                Stok: {{ product.stock }} {{ product.unit }}
                            </p>
                        </div>
                        <div class="text-right">
                            <p class="text-sm font-semibold text-blue-600">
                                {{ formatCurrency(product.selling_price) }}
                            </p>
                        </div>
                    </div>
                    <p
                        v-if="productSearch && productResults.length === 0"
                        class="text-sm text-gray-400 text-center py-8"
                    >
                        Produk tidak ditemukan
                    </p>
                </div>
            </div>
        </Modal>

        <!-- ================================================ -->
        <!-- MODAL: Konfirmasi Checkout -->
        <!-- ================================================ -->
        <Modal
            :show="showCheckoutModal"
            title="Konfirmasi Pembayaran"
            @close="showCheckoutModal = false"
        >
            <div class="space-y-4">
                <div class="bg-gray-50 rounded-xl p-4 space-y-2">
                    <div class="flex justify-between text-sm">
                        <span class="text-gray-500">Total Items</span>
                        <span>{{ cart.items.length }} item</span>
                    </div>
                    <div class="flex justify-between text-sm">
                        <span class="text-gray-500">Subtotal</span>
                        <span>{{ formatCurrency(cart.subtotal) }}</span>
                    </div>
                    <div
                        v-if="cart.discount_amount > 0"
                        class="flex justify-between text-sm text-red-600"
                    >
                        <span>Diskon</span>
                        <span>-{{ formatCurrency(cart.discount_amount) }}</span>
                    </div>
                    <div
                        v-if="cart.tax_amount > 0"
                        class="flex justify-between text-sm"
                    >
                        <span class="text-gray-500"
                            >Pajak ({{ cart.tax_percentage }}%)</span
                        >
                        <span>{{ formatCurrency(cart.tax_amount) }}</span>
                    </div>
                    <div
                        class="flex justify-between font-bold text-base pt-2 border-t border-gray-200"
                    >
                        <span>Total Bayar</span>
                        <span class="text-blue-600">{{
                            formatCurrency(cart.total)
                        }}</span>
                    </div>
                    <div
                        v-if="paymentMethod === 'cash'"
                        class="flex justify-between text-sm text-green-600"
                    >
                        <span>Kembalian</span>
                        <span class="font-semibold">{{
                            formatCurrency(Math.max(0, amountPaid - cart.total))
                        }}</span>
                    </div>
                </div>
                <div class="flex items-center gap-3 p-3 bg-blue-50 rounded-xl">
                    <span class="text-2xl">{{
                        paymentMethods.find((m) => m.value === paymentMethod)
                            ?.icon
                    }}</span>
                    <div>
                        <p class="text-sm font-semibold text-gray-800">
                            {{
                                paymentMethods.find(
                                    (m) => m.value === paymentMethod,
                                )?.label
                            }}
                        </p>
                        <p class="text-xs text-gray-500">Metode pembayaran</p>
                    </div>
                </div>
                <div class="flex gap-3">
                    <button
                        @click="showCheckoutModal = false"
                        class="flex-1 py-3 rounded-xl border border-gray-200 text-sm font-medium text-gray-600 hover:bg-gray-50"
                    >
                        Batal
                    </button>
                    <button
                        @click="processCheckout"
                        :disabled="isProcessing"
                        class="flex-1 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors disabled:opacity-50"
                    >
                        {{
                            isProcessing ? "Memproses..." : "Proses Pembayaran"
                        }}
                    </button>
                </div>
            </div>
        </Modal>

        <!-- Toast (standalone karena bukan pakai AppLayout) -->
        <ToastContainer />
    </div>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { Link, router, usePage } from "@inertiajs/vue3";
import Modal from "@/Components/shared/Modal.vue";
import ToastContainer from "@/Components/shared/ToastContainer.vue";

const props = defineProps({
    cart: {
        type: Object,
        default: () => ({ items: [], subtotal: 0, total: 0 }),
    },
    services: { type: Array, default: () => [] },
    categories: { type: Array, default: () => [] },
});

// ----------------------------------------
// State
// ----------------------------------------
const scanInputRef = ref(null);
const barcodeInput = ref("");
const scanError = ref("");
const showProductModal = ref(false);
const showCheckoutModal = ref(false);
const isProcessing = ref(false);
const productSearch = ref("");
const productResults = ref([]);
const customerSearch = ref("");
const customerResults = ref([]);
const showCustomerDropdown = ref(false);
const selectedCustomer = ref(null);
const paymentMethod = ref("cash");
const amountPaid = ref(0);
const discountInput = ref(props.cart.discount_amount ?? 0);
const taxInput = ref(props.cart.tax_percentage ?? 0);
const cart = ref(props.cart);
const currentTime = ref("");

const paymentMethods = [
    { value: "cash", label: "Tunai", icon: "💵" },
    { value: "qris", label: "QRIS", icon: "📱" },
    { value: "debit", label: "Debit", icon: "💳" },
];

const quickAmounts = computed(() => {
    const total = cart.value.total;
    const round = (v) => Math.ceil(v / 1000) * 1000;
    return [round(total), round(total + 10000), round(total + 50000)]
        .filter((v, i, a) => a.indexOf(v) === i)
        .slice(0, 3);
});

// ----------------------------------------
// Formatting
// ----------------------------------------
const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const formatCurrencyShort = (v) => {
    if (v >= 1000000)
        return (v / 1000000).toFixed(v % 1000000 === 0 ? 0 : 1) + "jt";
    if (v >= 1000) return (v / 1000).toFixed(0) + "rb";
    return v;
};

// ----------------------------------------
// Scan barcode
// ----------------------------------------
function processScan() {
    if (!barcodeInput.value.trim()) return;
    scanError.value = "";
    router.post(
        route("pos.add-by-scan"),
        { barcode: barcodeInput.value.trim() },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
                barcodeInput.value = "";
                scanInputRef.value?.focus();
            },
            onError: (errors) => {
                scanError.value =
                    errors.scan_error || "Produk tidak ditemukan.";
                barcodeInput.value = "";
            },
        },
    );
}

// ----------------------------------------
// Cart actions
// ----------------------------------------
function updateQuantity(key, qty) {
    router.post(
        route("pos.update-item"),
        { key, quantity: qty },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
            onError: (errors) => {
                alert(errors.cart_error || "Gagal update quantity");
            },
        },
    );
}

function removeItem(key) {
    router.post(
        route("pos.remove-item"),
        { key },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

function applyDiscount() {
    router.post(
        route("pos.update-meta"),
        { discount_amount: discountInput.value },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

function applyTax() {
    router.post(
        route("pos.update-meta"),
        { tax_percentage: taxInput.value },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

function addService(serviceId) {
    router.post(
        route("pos.add-service"),
        { service_id: serviceId, quantity: 1 },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
            },
        },
    );
}

// ----------------------------------------
// Product search modal
// ----------------------------------------
let productSearchTimer = null;
async function searchProducts() {
    clearTimeout(productSearchTimer);
    productSearchTimer = setTimeout(async () => {
        if (!productSearch.value) {
            productResults.value = [];
            return;
        }
        const res = await fetch(
            route("pos.search-products") +
                "?q=" +
                encodeURIComponent(productSearch.value),
        );
        productResults.value = await res.json();
    }, 250);
}

function addProductFromModal(product) {
    if (product.stock <= 0) {
        alert("Stok habis");
        return;
    }
    router.post(
        route("pos.add-product"),
        { product_id: product.id, quantity: 1 },
        {
            preserveScroll: true,
            onSuccess: (page) => {
                cart.value = page.props.cart;
                showProductModal.value = false;
                productSearch.value = "";
                productResults.value = [];
            },
            onError: (e) => alert(e.cart_error || "Gagal menambah produk"),
        },
    );
}

// ----------------------------------------
// Customer search
// ----------------------------------------
let customerTimer = null;
async function searchCustomers() {
    clearTimeout(customerTimer);
    if (!customerSearch.value) {
        customerResults.value = [];
        return;
    }
    customerTimer = setTimeout(async () => {
        const res = await fetch(
            route("customers.search") +
                "?q=" +
                encodeURIComponent(customerSearch.value),
        );
        customerResults.value = await res.json();
        showCustomerDropdown.value = true;
    }, 250);
}

function selectCustomer(c) {
    selectedCustomer.value = c;
    customerSearch.value = "";
    showCustomerDropdown.value = false;
    router.post(
        route("pos.update-meta"),
        { customer_id: c.id },
        { preserveScroll: true },
    );
}

function removeCustomer() {
    selectedCustomer.value = null;
    router.post(
        route("pos.update-meta"),
        { customer_id: null },
        { preserveScroll: true },
    );
}

// ----------------------------------------
// Checkout
// ----------------------------------------
function openCheckoutConfirm() {
    if (cart.value.items.length === 0) return;
    if (paymentMethod.value === "cash" && amountPaid.value === 0) {
        amountPaid.value = cart.value.total;
    }
    showCheckoutModal.value = true;
}

function processCheckout() {
    if (isProcessing.value) return;
    isProcessing.value = true;
    router.post(
        route("pos.checkout"),
        {
            payment_method: paymentMethod.value,
            amount_paid: amountPaid.value,
        },
        {
            onSuccess: () => {
                /* redirect ke receipt otomatis */
            },
            onError: (e) => {
                isProcessing.value = false;
                showCheckoutModal.value = false;
            },
            onFinish: () => {
                isProcessing.value = false;
            },
        },
    );
}

function confirmClearCart() {
    if (confirm("Yakin ingin mengosongkan keranjang?")) {
        router.post(
            route("pos.clear-cart"),
            {},
            {
                onSuccess: (page) => {
                    cart.value = page.props.cart;
                },
            },
        );
    }
}

// ----------------------------------------
// Keyboard shortcuts
// ----------------------------------------
function handleKeydown(e) {
    if (e.key === "F1") {
        e.preventDefault();
        scanInputRef.value?.focus();
    }
    if (e.key === "Escape") {
        showProductModal.value = false;
        showCheckoutModal.value = false;
    }
}

// ----------------------------------------
// Clock
// ----------------------------------------
let clockInterval;
function updateClock() {
    currentTime.value = new Date().toLocaleTimeString("id-ID", {
        hour: "2-digit",
        minute: "2-digit",
    });
}

onMounted(() => {
    updateClock();
    clockInterval = setInterval(updateClock, 1000);
    document.addEventListener("keydown", handleKeydown);
    scanInputRef.value?.focus();
});

onUnmounted(() => {
    clearInterval(clockInterval);
    document.removeEventListener("keydown", handleKeydown);
});
</script>

<template>
    <AppLayout title="Tambah Pembelian">
        <div class="max-w-4xl">
            <form @submit.prevent="submit" class="space-y-5">
                <!-- Header Info -->
                <div
                    class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6"
                >
                    <h2
                        class="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-4"
                    >
                        Informasi Pembelian
                    </h2>
                    <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
                        <div>
                            <label
                                class="block text-sm font-medium text-gray-700 mb-1.5"
                                >No. Invoice
                                <span class="text-red-500">*</span></label
                            >
                            <input
                                v-model="form.invoice_number"
                                type="text"
                                class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                :class="{
                                    'border-red-300':
                                        form.errors.invoice_number,
                                }"
                            />
                            <p
                                v-if="form.errors.invoice_number"
                                class="text-xs text-red-500 mt-1"
                            >
                                {{ form.errors.invoice_number }}
                            </p>
                        </div>
                        <div>
                            <label
                                class="block text-sm font-medium text-gray-700 mb-1.5"
                                >Tanggal
                                <span class="text-red-500">*</span></label
                            >
                            <input
                                v-model="form.date"
                                type="date"
                                class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <div>
                            <label
                                class="block text-sm font-medium text-gray-700 mb-1.5"
                                >Supplier
                                <span class="text-red-500">*</span></label
                            >
                            <select
                                v-model="form.supplier_id"
                                class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            >
                                <option value="">Pilih supplier...</option>
                                <option
                                    v-for="s in suppliers"
                                    :key="s.id"
                                    :value="s.id"
                                >
                                    {{ s.name }}
                                </option>
                            </select>
                            <p
                                v-if="form.errors.supplier_id"
                                class="text-xs text-red-500 mt-1"
                            >
                                {{ form.errors.supplier_id }}
                            </p>
                        </div>
                    </div>
                </div>

                <!-- Items -->
                <div
                    class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6"
                >
                    <div class="flex items-center justify-between mb-4">
                        <h2
                            class="text-sm font-semibold text-gray-500 uppercase tracking-wider"
                        >
                            Detail Barang
                        </h2>
                        <button
                            type="button"
                            @click="addItem"
                            class="text-sm text-blue-600 hover:text-blue-800 font-medium flex items-center gap-1"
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
                            Tambah Baris
                        </button>
                    </div>

                    <!-- Table header -->
                    <div
                        class="hidden md:grid grid-cols-12 gap-3 mb-2 text-xs font-semibold text-gray-500 uppercase px-2"
                    >
                        <div class="col-span-5">Produk</div>
                        <div class="col-span-2 text-center">Qty</div>
                        <div class="col-span-3 text-right">Harga Beli</div>
                        <div class="col-span-2 text-right">Subtotal</div>
                    </div>

                    <!-- Item rows -->
                    <div
                        v-for="(item, i) in form.items"
                        :key="i"
                        class="grid grid-cols-12 gap-3 mb-3 items-center"
                    >
                        <!-- Produk -->
                        <div class="col-span-12 md:col-span-5">
                            <select
                                v-model="item.product_id"
                                class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @change="onProductChange(item)"
                            >
                                <option value="">Pilih produk...</option>
                                <option
                                    v-for="p in products"
                                    :key="p.id"
                                    :value="p.id"
                                >
                                    {{ p.name }} ({{ p.code }})
                                </option>
                            </select>
                        </div>
                        <!-- Qty -->
                        <div class="col-span-4 md:col-span-2">
                            <input
                                v-model.number="item.quantity"
                                type="number"
                                min="1"
                                placeholder="Qty"
                                class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm text-center focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @input="recalcItem(item)"
                            />
                        </div>
                        <!-- Harga Beli -->
                        <div class="col-span-4 md:col-span-3">
                            <input
                                v-model.number="item.purchase_price"
                                type="number"
                                min="0"
                                placeholder="Harga beli"
                                class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm text-right focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @input="recalcItem(item)"
                            />
                        </div>
                        <!-- Subtotal -->
                        <div
                            class="col-span-3 md:col-span-2 flex items-center justify-between gap-1"
                        >
                            <span
                                class="text-sm font-semibold text-gray-800 text-right flex-1"
                                >{{
                                    formatCurrency(
                                        item.quantity * item.purchase_price,
                                    )
                                }}</span
                            >
                            <button
                                type="button"
                                @click="removeItem(i)"
                                v-if="form.items.length > 1"
                                class="text-red-400 hover:text-red-600 flex-shrink-0"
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
                                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                                    />
                                </svg>
                            </button>
                        </div>
                    </div>

                    <!-- Grand Total -->
                    <div class="border-t border-gray-100 pt-4 flex justify-end">
                        <div class="text-right">
                            <p class="text-sm text-gray-500">Grand Total</p>
                            <p class="text-xl font-bold text-gray-900">
                                {{ formatCurrency(grandTotal) }}
                            </p>
                        </div>
                    </div>
                    <p
                        v-if="form.errors['items']"
                        class="text-xs text-red-500 mt-2"
                    >
                        {{ form.errors["items"] }}
                    </p>
                </div>

                <!-- Notes -->
                <div
                    class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6"
                >
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Catatan</label
                    >
                    <textarea
                        v-model="form.notes"
                        rows="3"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        placeholder="Catatan pembelian (opsional)..."
                    />
                </div>

                <!-- Submit -->
                <div class="flex gap-3">
                    <Link
                        :href="route('purchases.index')"
                        class="px-5 py-2.5 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50"
                    >
                        Batal
                    </Link>
                    <button
                        type="submit"
                        :disabled="form.processing"
                        class="px-5 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700 disabled:opacity-50 transition-colors"
                    >
                        {{
                            form.processing
                                ? "Menyimpan..."
                                : "Simpan Pembelian"
                        }}
                    </button>
                </div>
            </form>
        </div>
    </AppLayout>
</template>

<script setup>
import { computed } from "vue";
import { Link, useForm } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";

const props = defineProps({
    suppliers: Array,
    products: Array,
    invoice_number: String,
});

const form = useForm({
    invoice_number: props.invoice_number,
    date: new Date().toISOString().split("T")[0],
    supplier_id: "",
    notes: "",
    items: [{ product_id: "", quantity: 1, purchase_price: 0 }],
});

const grandTotal = computed(() =>
    form.items.reduce(
        (s, i) => s + (i.quantity || 0) * (i.purchase_price || 0),
        0,
    ),
);

function addItem() {
    form.items.push({ product_id: "", quantity: 1, purchase_price: 0 });
}

function removeItem(i) {
    form.items.splice(i, 1);
}

function onProductChange(item) {
    const product = props.products.find((p) => p.id === item.product_id);
    if (product) item.purchase_price = product.purchase_price;
}

function recalcItem(item) {
    // subtotal dihitung di grandTotal computed
}

function submit() {
    form.post(route("purchases.store"));
}

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);
</script>

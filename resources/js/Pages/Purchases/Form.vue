<template>
    <AppLayout title="Tambah Pembelian">
        <div class="max-w-4xl">
            <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <!-- Kolom kiri: Scan & daftar item -->
                <div class="lg:col-span-2 space-y-4">
                    <!-- Scan Barcode -->
                    <div
                        class="bg-white rounded-2xl shadow-sm border border-gray-100 p-5"
                    >
                        <p class="text-sm font-semibold text-gray-700 mb-3">
                            Scan Barcode
                            <span class="text-xs font-normal text-gray-400"
                                >[F1] fokus · Enter scan</span
                            >
                        </p>
                        <div class="flex gap-2">
                            <input
                                ref="scanRef"
                                v-model="barcodeInput"
                                type="text"
                                placeholder="Scan atau ketik kode barcode..."
                                class="flex-1 px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                @keydown.enter.prevent="processScan"
                                autocomplete="off"
                            />
                            <button
                                @click="processScan"
                                class="px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700"
                            >
                                Scan
                            </button>
                        </div>

                        <!-- Feedback scan -->
                        <div
                            v-if="lastScan"
                            class="mt-2 flex items-center gap-2 text-xs"
                            :class="
                                lastScan.found
                                    ? 'text-green-600'
                                    : 'text-orange-500'
                            "
                        >
                            <span>{{ lastScan.found ? "✓" : "⚠" }}</span>
                            <span>{{ lastScan.message }}</span>
                        </div>

                        <!-- Buffer: barcode belum dikenali -->
                        <div
                            v-if="unknownBarcodes.length > 0"
                            class="mt-4 space-y-2"
                        >
                            <p
                                class="text-xs font-semibold text-orange-500 uppercase tracking-wider"
                            >
                                Barcode belum dikenali ({{
                                    unknownBarcodes.length
                                }})
                            </p>
                            <div
                                v-for="buf in unknownBarcodes"
                                :key="buf.code"
                                class="flex items-center justify-between p-2.5 rounded-xl border border-orange-200 bg-orange-50"
                            >
                                <div>
                                    <p
                                        class="text-sm font-mono font-semibold text-gray-800"
                                    >
                                        {{ buf.code }}
                                    </p>
                                    <p class="text-xs text-orange-600">
                                        Discan {{ buf.count }}x
                                    </p>
                                </div>
                                <div class="flex gap-2">
                                    <button
                                        @click="openAssign(buf)"
                                        class="px-2.5 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg"
                                    >
                                        Assign Produk
                                    </button>
                                    <button
                                        @click="removeUnknown(buf.code)"
                                        class="px-2.5 py-1.5 border border-gray-200 text-gray-400 text-xs rounded-lg hover:bg-gray-50"
                                    >
                                        ✕
                                    </button>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div
                        v-if="unknownBarcodes.length > 0"
                        class="mt-4 space-y-2"
                    >
                        <div class="flex items-center justify-between">
                            <p
                                class="text-xs font-semibold text-orange-500 uppercase tracking-wider"
                            >
                                Barcode belum dikenali ({{
                                    unknownBarcodes.length
                                }})
                            </p>
                            <button
                                v-if="selectedBuffers.length > 1"
                                @click="openAssignMultiple"
                                class="text-xs px-3 py-1.5 bg-blue-600 text-white rounded-lg font-medium"
                            >
                                Assign {{ selectedBuffers.length }} barcode ke 1
                                produk
                            </button>
                        </div>
                        <div
                            v-for="buf in unknownBarcodes"
                            :key="buf.code"
                            class="flex items-center gap-2 p-2.5 rounded-xl border transition-colors"
                            :class="
                                selectedBuffers.includes(buf.code)
                                    ? 'border-blue-300 bg-blue-50'
                                    : 'border-orange-200 bg-orange-50'
                            "
                        >
                            <input
                                type="checkbox"
                                :value="buf.code"
                                v-model="selectedBuffers"
                                class="w-4 h-4 rounded border-gray-300 text-blue-600"
                            />
                            <div class="flex-1">
                                <p
                                    class="text-sm font-mono font-semibold text-gray-800"
                                >
                                    {{ buf.code }}
                                </p>
                                <p class="text-xs text-orange-600">
                                    Discan {{ buf.count }}x
                                </p>
                            </div>
                            <button
                                @click="openAssign(buf)"
                                class="px-2.5 py-1.5 bg-blue-600 text-white text-xs font-medium rounded-lg"
                            >
                                Assign
                            </button>
                            <button
                                @click="removeUnknown(buf.code)"
                                class="px-2 py-1.5 border border-gray-200 text-gray-400 text-xs rounded-lg"
                            >
                                ✕
                            </button>
                        </div>
                    </div>
                    <!-- Daftar Item -->
                    <div
                        class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
                    >
                        <div
                            class="flex items-center justify-between px-5 py-4 border-b border-gray-100"
                        >
                            <p class="text-sm font-semibold text-gray-700">
                                Item Pembelian
                            </p>
                            <button
                                @click="addManual"
                                class="text-sm text-blue-600 hover:text-blue-800 font-medium"
                            >
                                + Tambah Manual
                            </button>
                        </div>

                        <div
                            v-if="items.length === 0"
                            class="py-12 text-center text-gray-300"
                        >
                            <p class="text-sm">Belum ada item</p>
                            <p class="text-xs mt-1">
                                Scan barcode atau tambah manual
                            </p>
                        </div>

                        <table v-else class="w-full text-sm">
                            <thead>
                                <tr class="border-b border-gray-100 bg-gray-50">
                                    <th
                                        class="px-4 py-2.5 text-left text-xs font-semibold text-gray-500"
                                    >
                                        Produk
                                    </th>
                                    <th
                                        class="px-4 py-2.5 text-center text-xs font-semibold text-gray-500"
                                    >
                                        Qty
                                    </th>
                                    <th
                                        class="px-4 py-2.5 text-right text-xs font-semibold text-gray-500"
                                    >
                                        Harga Beli
                                    </th>
                                    <th
                                        class="px-4 py-2.5 text-right text-xs font-semibold text-gray-500"
                                    >
                                        Subtotal
                                    </th>
                                    <th class="px-4 py-2.5"></th>
                                </tr>
                            </thead>
                            <tbody class="divide-y divide-gray-50">
                                <tr v-for="(item, i) in items" :key="i">
                                    <td class="px-4 py-3">
                                        <p class="font-medium text-gray-900">
                                            {{ item.product_name }}
                                        </p>
                                        <p
                                            class="text-xs text-gray-400 font-mono"
                                        >
                                            {{ item.code }}
                                        </p>
                                    </td>
                                    <td class="px-4 py-3 text-center">
                                        <input
                                            v-model.number="item.quantity"
                                            type="number"
                                            min="1"
                                            class="w-16 text-center text-sm border border-gray-200 rounded-lg py-1 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            @input="recalcItem(item)"
                                        />
                                    </td>
                                    <td class="px-4 py-3 text-right">
                                        <input
                                            v-model.number="item.purchase_price"
                                            type="number"
                                            min="0"
                                            class="w-28 text-right text-sm border border-gray-200 rounded-lg py-1.5 px-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                                            @input="recalcItem(item)"
                                        />
                                    </td>
                                    <td
                                        class="px-4 py-3 text-right font-semibold text-gray-900"
                                    >
                                        {{ formatCurrency(item.subtotal) }}
                                    </td>
                                    <td class="px-4 py-3 text-center">
                                        <button
                                            @click="removeItem(i)"
                                            class="text-red-400 hover:text-red-600 text-xs"
                                        >
                                            ✕
                                        </button>
                                    </td>
                                </tr>
                            </tbody>
                            <tfoot>
                                <tr
                                    class="border-t-2 border-gray-200 bg-gray-50"
                                >
                                    <td
                                        colspan="3"
                                        class="px-4 py-3 text-right font-bold text-gray-700"
                                    >
                                        Total
                                    </td>
                                    <td
                                        class="px-4 py-3 text-right font-bold text-blue-600 text-base"
                                    >
                                        {{ formatCurrency(grandTotal) }}
                                    </td>
                                    <td></td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>

                <!-- Kolom kanan: Info pembelian -->
                <div class="space-y-4">
                    <div
                        class="bg-white rounded-2xl shadow-sm border border-gray-100 p-5 space-y-4"
                    >
                        <p class="text-sm font-semibold text-gray-700">
                            Info Pembelian
                        </p>

                        <div>
                            <label
                                class="block text-xs font-medium text-gray-600 mb-1.5"
                                >No Invoice</label
                            >
                            <input
                                v-model="form.invoice_number"
                                type="text"
                                class="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <div>
                            <label
                                class="block text-xs font-medium text-gray-600 mb-1.5"
                                >Tanggal *</label
                            >
                            <input
                                v-model="form.date"
                                type="date"
                                class="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <div>
                            <label
                                class="block text-xs font-medium text-gray-600 mb-1.5"
                                >Supplier *</label
                            >
                            <select
                                v-model="form.supplier_id"
                                class="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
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
                        </div>

                        <div>
                            <label
                                class="block text-xs font-medium text-gray-600 mb-1.5"
                                >Catatan</label
                            >
                            <textarea
                                v-model="form.notes"
                                rows="3"
                                class="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>

                        <!-- Summary -->
                        <div
                            class="bg-gray-50 rounded-xl p-3 space-y-1.5 text-sm"
                        >
                            <div class="flex justify-between text-gray-500">
                                <span>Total Item</span>
                                <span>{{ items.length }} produk</span>
                            </div>
                            <div class="flex justify-between text-gray-500">
                                <span>Total Qty</span>
                                <span>{{ totalQty }} pcs</span>
                            </div>
                            <div
                                class="flex justify-between font-bold text-gray-900 pt-1 border-t border-gray-200"
                            >
                                <span>Grand Total</span>
                                <span class="text-blue-600">{{
                                    formatCurrency(grandTotal)
                                }}</span>
                            </div>
                        </div>

                        <button
                            @click="submitPurchase"
                            :disabled="
                                isSubmitting ||
                                items.length === 0 ||
                                !form.supplier_id ||
                                !form.date
                            "
                            class="w-full py-3 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-40 transition-colors"
                        >
                            {{
                                isSubmitting
                                    ? "Menyimpan..."
                                    : "Simpan Pembelian"
                            }}
                        </button>

                        <Link
                            :href="route('purchases.index')"
                            class="block w-full py-2.5 text-center border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50"
                        >
                            Batal
                        </Link>
                    </div>
                </div>
            </div>
        </div>

        <!-- Modal Assign Barcode ke Produk -->
        <div
            v-if="showAssignModal"
            class="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
            <div
                class="absolute inset-0 bg-black/40"
                @click="showAssignModal = false"
            />
            <div
                class="relative bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden"
            >
                <div
                    class="flex items-center justify-between px-6 py-4 border-b"
                >
                    <div>
                        <h2 class="text-base font-bold text-gray-900">
                            Assign Barcode ke Produk
                        </h2>
                        <p class="text-xs text-gray-400 mt-0.5 font-mono">
                            {{ assigningBuf?.code }} · discan
                            {{ assigningBuf?.count }}x
                        </p>
                    </div>
                    <button
                        @click="showAssignModal = false"
                        class="text-gray-400 hover:text-gray-600"
                    >
                        ✕
                    </button>
                </div>
                <div class="p-6 space-y-4">
                    <div class="flex gap-2">
                        <button
                            @click="assignMode = 'existing'"
                            class="flex-1 py-2 text-sm font-medium rounded-xl border-2 transition-all"
                            :class="
                                assignMode === 'existing'
                                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                                    : 'border-gray-200 text-gray-500'
                            "
                        >
                            Produk Ada
                        </button>
                        <button
                            @click="assignMode = 'new'"
                            class="flex-1 py-2 text-sm font-medium rounded-xl border-2 transition-all"
                            :class="
                                assignMode === 'new'
                                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                                    : 'border-gray-200 text-gray-500'
                            "
                        >
                            + Produk Baru
                        </button>
                    </div>

                    <!-- Pilih produk existing -->
                    <div v-if="assignMode === 'existing'" class="space-y-2">
                        <input
                            v-model="assignSearch"
                            type="text"
                            placeholder="Cari produk..."
                            class="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <div
                            class="max-h-52 overflow-y-auto space-y-1 border border-gray-100 rounded-xl p-1"
                        >
                            <button
                                v-for="p in filteredAssign"
                                :key="p.id"
                                @click="assignProduct = p"
                                class="w-full flex items-center justify-between px-3 py-2 rounded-xl text-sm transition-colors text-left"
                                :class="
                                    assignProduct?.id === p.id
                                        ? 'bg-blue-50 border border-blue-200'
                                        : 'hover:bg-gray-50'
                                "
                            >
                                <span class="font-medium text-gray-800">{{
                                    p.name
                                }}</span>
                                <span class="text-xs text-gray-400 font-mono">{{
                                    p.code
                                }}</span>
                            </button>
                            <p
                                v-if="filteredAssign.length === 0"
                                class="text-xs text-gray-400 text-center py-4"
                            >
                                Tidak ada produk ditemukan
                            </p>
                        </div>
                        <div
                            v-if="assignProduct"
                            class="p-3 bg-blue-50 rounded-xl text-xs text-blue-700"
                        >
                            Barcode
                            <span class="font-mono font-bold">{{
                                assigningBuf?.code
                            }}</span>
                            akan di-assign ke
                            <strong>{{ assignProduct.name }}</strong> dan
                            ditambahkan {{ assigningBuf?.count }}x ke daftar
                            item.
                        </div>
                    </div>

                    <!-- Buat produk baru -->
                    <div v-if="assignMode === 'new'" class="space-y-3">
                        <div>
                            <label
                                class="block text-xs font-medium text-gray-600 mb-1"
                                >Nama Produk *</label
                            >
                            <input
                                v-model="newName"
                                type="text"
                                placeholder="Nama produk baru..."
                                class="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                        </div>
                        <div class="grid grid-cols-2 gap-3">
                            <div>
                                <label
                                    class="block text-xs font-medium text-gray-600 mb-1"
                                    >Kategori *</label
                                >
                                <select
                                    v-model="newCatId"
                                    class="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                >
                                    <option value="">Pilih...</option>
                                    <option
                                        v-for="c in categories"
                                        :key="c.id"
                                        :value="c.id"
                                    >
                                        {{ c.name }}
                                    </option>
                                </select>
                            </div>
                            <div>
                                <label
                                    class="block text-xs font-medium text-gray-600 mb-1"
                                    >Harga Jual *</label
                                >
                                <input
                                    v-model.number="newPrice"
                                    type="number"
                                    min="0"
                                    class="w-full px-3 py-2.5 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500"
                                />
                            </div>
                        </div>
                        <p class="text-xs text-gray-400">
                            Kode barcode:
                            <span class="font-mono font-semibold">{{
                                assigningBuf?.code
                            }}</span>
                        </p>
                    </div>

                    <div class="flex gap-3 pt-2">
                        <button
                            @click="showAssignModal = false"
                            class="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl"
                        >
                            Batal
                        </button>
                        <button
                            @click="confirmAssign"
                            :disabled="
                                assignMode === 'existing'
                                    ? !assignProduct
                                    : !newName || !newCatId || !newPrice
                            "
                            class="flex-1 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-xl hover:bg-blue-700 disabled:opacity-40"
                        >
                            Konfirmasi
                        </button>
                    </div>
                </div>
            </div>
        </div>
    </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { Link, router, useForm } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";

const props = defineProps({
    suppliers: Array,
    categories: Array,
    products: { type: Array, default: () => [] },
    nextInvoice: String,
});

// Form info pembelian
const form = useForm({
    invoice_number: props.nextInvoice ?? "",
    date: new Date().toISOString().split("T")[0],
    supplier_id: "",
    notes: "",
});

// Items
const items = ref([]);
const isSubmitting = ref(false);

// Scan
const scanRef = ref(null);
const barcodeInput = ref("");
const lastScan = ref(null);
const unknownBarcodes = ref([]);
const selectedBuffers = ref([]);

// Assign modal
const showAssignModal = ref(false);
const assigningBuf = ref(null);
const assignMode = ref("existing");
const assignSearch = ref("");
const assignProduct = ref(null);
const newName = ref("");
const newCatId = ref("");
const newPrice = ref(0);

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

const grandTotal = computed(() =>
    items.value.reduce((s, i) => s + (i.subtotal || 0), 0),
);
const totalQty = computed(() =>
    items.value.reduce((s, i) => s + (i.quantity || 0), 0),
);

const filteredAssign = computed(() => {
    if (!assignSearch.value) return props.products.slice(0, 15);
    const q = assignSearch.value.toLowerCase();
    return props.products
        .filter(
            (p) =>
                p.name.toLowerCase().includes(q) ||
                p.code.toLowerCase().includes(q),
        )
        .slice(0, 15);
});

function openAssignMultiple() {
    // Buat virtual buffer yang menggabungkan semua yang diselect
    const totalCount = selectedBuffers.value.reduce((sum, code) => {
        const buf = unknownBarcodes.value.find((b) => b.code === code);
        return sum + (buf?.count || 1);
    }, 0);

    assigningBuf.value = {
        code: selectedBuffers.value.join(", "),
        count: totalCount,
        codes: [...selectedBuffers.value],
    };
    assignMode.value = "existing";
    assignSearch.value = "";
    assignProduct.value = null;
    showAssignModal.value = true;
}

// Proses scan
function processScan() {
    const code = barcodeInput.value.trim();
    if (!code) return;
    barcodeInput.value = "";
    scanRef.value?.focus();

    // Cek apakah produk sudah ada di database
    const product = props.products.find((p) => p.code === code);

    if (product) {
        // Produk dikenali — tambah ke items atau naikkan qty
        const existing = items.value.find((i) => i.product_id === product.id);
        if (existing) {
            existing.quantity++;
            recalcItem(existing);
            lastScan.value = {
                found: true,
                message: `✓ ${product.name} — qty jadi ${existing.quantity}`,
            };
        } else {
            items.value.push({
                product_id: product.id,
                product_name: product.name,
                code: product.code,
                quantity: 1,
                purchase_price: parseFloat(product.purchase_price) || 0,
                subtotal: parseFloat(product.purchase_price) || 0,
            });
            lastScan.value = {
                found: true,
                message: `✓ ${product.name} ditambahkan`,
            };
        }
    } else {
        // Produk tidak dikenali — masuk buffer
        const existing = unknownBarcodes.value.find((b) => b.code === code);
        if (existing) {
            existing.count++;
            lastScan.value = {
                found: false,
                message: `⚠ Barcode ${code} belum dikenali — total ${existing.count}x`,
            };
        } else {
            unknownBarcodes.value.push({ code, count: 1 });
            lastScan.value = {
                found: false,
                message: `⚠ Barcode ${code} belum ada di database`,
            };
        }
    }

    // Reset feedback setelah 3 detik
    setTimeout(() => {
        lastScan.value = null;
    }, 3000);
}

function recalcItem(item) {
    item.subtotal = (item.quantity || 0) * (item.purchase_price || 0);
}

function removeItem(index) {
    items.value.splice(index, 1);
}

function removeUnknown(code) {
    unknownBarcodes.value = unknownBarcodes.value.filter(
        (b) => b.code !== code,
    );
}

// Tambah manual
function addManual() {
    items.value.push({
        product_id: "",
        product_name: "",
        code: "",
        quantity: 1,
        purchase_price: 0,
        subtotal: 0,
        isManual: true,
    });
}

// Assign barcode ke produk
function openAssign(buf) {
    assigningBuf.value = buf;
    assignMode.value = "existing";
    assignSearch.value = "";
    assignProduct.value = null;
    newName.value = "";
    newCatId.value = "";
    newPrice.value = 0;
    showAssignModal.value = true;
}

async function confirmAssign() {
    const codesToAssign = assigningBuf.value.codes ?? [assigningBuf.value.code];

    const totalCount = codesToAssign.reduce((sum, code) => {
        const buf = unknownBarcodes.value.find((b) => b.code === code);
        return sum + (buf?.count || 1);
    }, 0);

    if (assignMode.value === "existing" && assignProduct.value) {
        router.post(
            route("products.update-barcode"),
            {
                product_id: assignProduct.value.id,
                codes: codesToAssign,
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    const existing = items.value.find(
                        (i) => i.product_id === assignProduct.value.id,
                    );
                    if (existing) {
                        existing.quantity += totalCount;
                        recalcItem(existing);
                    } else {
                        items.value.push({
                            product_id: assignProduct.value.id,
                            product_name: assignProduct.value.name,
                            code: assignProduct.value.code,
                            quantity: totalCount,
                            purchase_price:
                                parseFloat(
                                    assignProduct.value.purchase_price,
                                ) || 0,
                            subtotal:
                                (parseFloat(
                                    assignProduct.value.purchase_price,
                                ) || 0) * totalCount,
                        });
                    }
                    codesToAssign.forEach((code) => removeUnknown(code));
                    selectedBuffers.value = [];
                    showAssignModal.value = false;
                },
                onError: (e) => {
                    alert(e.error || e.message || "Gagal assign barcode");
                },
            },
        );
    } else if (assignMode.value === "new") {
        router.post(
            route("products.store"),
            {
                code: codesToAssign[0],
                name: newName.value,
                category_id: newCatId.value,
                selling_price: newPrice.value,
                unit: "pcs",
                minimum_stock: 5,
                stock: 0,
                is_active: true,
                extra_barcodes: codesToAssign.slice(1), // barcode ke-2 dst
            },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: (page) => {
                    // Ambil produk yang baru dibuat dari response
                    const newProductId = page.props.flash?.new_product_id;

                    items.value.push({
                        product_id: newProductId ?? null,
                        product_name: newName.value,
                        code: codesToAssign[0],
                        quantity: totalCount,
                        purchase_price: 0,
                        subtotal: 0,
                    });

                    codesToAssign.forEach((code) => removeUnknown(code));
                    selectedBuffers.value = [];
                    showAssignModal.value = false;
                },
                onError: (e) => {
                    alert(e.error || "Gagal membuat produk baru");
                },
            },
        );
    }
}
// Submit pembelian
function submitPurchase() {
    if (items.value.length === 0 || !form.supplier_id || !form.date) return;
    isSubmitting.value = true;

    router.post(
        route("purchases.store"),
        {
            invoice_number: form.invoice_number,
            date: form.date,
            supplier_id: form.supplier_id,
            notes: form.notes,
            items: items.value.map((i) => ({
                product_id: i.product_id,
                quantity: i.quantity,
                purchase_price: i.purchase_price,
            })),
        },
        {
            onError: () => {
                isSubmitting.value = false;
            },
            onFinish: () => {
                isSubmitting.value = false;
            },
        },
    );
}

// Keyboard shortcuts
function handleKey(e) {
    if (e.key === "F1") {
        e.preventDefault();
        scanRef.value?.focus();
    }
}

onMounted(() => {
    document.addEventListener("keydown", handleKey);
    scanRef.value?.focus();
});

onUnmounted(() => document.removeEventListener("keydown", handleKey));
</script>

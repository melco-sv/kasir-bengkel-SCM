<template>
    <AppLayout :title="product ? 'Edit Produk' : 'Tambah Produk'">
        <div class="max-w-2xl">
            <form
                @submit.prevent="submit"
                class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5"
            >
                <!-- Scan Barcode -->
                <div
                    class="border border-blue-100 bg-blue-50 rounded-xl p-4 space-y-3"
                >
                    <p
                        class="text-xs font-semibold text-blue-600 uppercase tracking-wider"
                    >
                        Scan Barcode Produk
                    </p>
                    <div class="flex gap-2">
                        <input
                            ref="scanRef"
                            v-model="barcodeInput"
                            type="text"
                            placeholder="Scan atau ketik kode barcode..."
                            class="flex-1 px-3 py-2.5 text-sm border border-blue-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                            @keydown.enter.prevent="processScan"
                            autocomplete="off"
                        />
                        <button
                            type="button"
                            @click="processScan"
                            class="px-4 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700"
                        >
                            Scan
                        </button>
                    </div>

                    <!-- Hasil scan -->
                    <div
                        v-if="scanResult"
                        class="flex items-center gap-2 text-xs p-2.5 rounded-lg"
                        :class="
                            scanResult.type === 'success'
                                ? 'bg-green-100 text-green-700'
                                : scanResult.type === 'warning'
                                  ? 'bg-orange-100 text-orange-700'
                                  : 'bg-red-100 text-red-700'
                        "
                    >
                        <span>{{
                            scanResult.type === "success" ? "✓" : "⚠"
                        }}</span>
                        <span>{{ scanResult.message }}</span>
                    </div>

                    <!-- Barcode tambahan yang sudah di-assign -->
                    <div v-if="additionalBarcodes.length > 0">
                        <p class="text-xs text-blue-500 mb-1.5">
                            Barcode terdaftar untuk produk ini:
                        </p>
                        <div class="flex flex-wrap gap-1.5">
                            <span
                                v-for="bc in allBarcodes"
                                :key="bc"
                                class="inline-flex items-center gap-1 px-2.5 py-1 bg-white border border-blue-200 rounded-lg text-xs font-mono text-gray-700"
                            >
                                {{ bc }}
                                <button
                                    v-if="bc !== form.code"
                                    type="button"
                                    @click="removeBarcode(bc)"
                                    class="text-gray-300 hover:text-red-400 ml-0.5"
                                >
                                    ✕
                                </button>
                                <span v-else class="text-blue-400 text-xs"
                                    >(utama)</span
                                >
                            </span>
                        </div>
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Kategori <span class="text-red-500">*</span></label
                        >
                        <select
                            v-model="form.category_id"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            :class="{
                                'border-red-300': form.errors.category_id,
                            }"
                        >
                            <option value="">Pilih kategori...</option>
                            <option
                                v-for="cat in categories"
                                :key="cat.id"
                                :value="cat.id"
                            >
                                {{ cat.name }}
                            </option>
                        </select>
                        <p
                            v-if="form.errors.category_id"
                            class="text-xs text-red-500 mt-1"
                        >
                            {{ form.errors.category_id }}
                        </p>
                    </div>
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Kode / Barcode Utama
                            <span class="text-red-500">*</span></label
                        >
                        <input
                            v-model="form.code"
                            type="text"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            :class="{ 'border-red-300': form.errors.code }"
                        />
                        <p
                            v-if="form.errors.code"
                            class="text-xs text-red-500 mt-1"
                        >
                            {{ form.errors.code }}
                        </p>
                    </div>
                </div>

                <div>
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Nama Produk <span class="text-red-500">*</span></label
                    >
                    <input
                        v-model="form.name"
                        type="text"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        :class="{ 'border-red-300': form.errors.name }"
                    />
                    <p
                        v-if="form.errors.name"
                        class="text-xs text-red-500 mt-1"
                    >
                        {{ form.errors.name }}
                    </p>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-3 gap-5">
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Satuan</label
                        >
                        <input
                            v-model="form.unit"
                            type="text"
                            placeholder="pcs, liter, kg..."
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                        >
                            Harga Modal (HPP)
                            <span class="text-red-500">*</span>
                        </label>
                        <input
                            v-model.number="form.purchase_price"
                            type="number"
                            min="0"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            :class="{
                                'border-red-300': form.errors.purchase_price,
                            }"
                        />
                        <p
                            v-if="form.errors.purchase_price"
                            class="text-xs text-red-500 mt-1"
                        >
                            {{ form.errors.purchase_price }}
                        </p>
                    </div>
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                        >
                            Harga Jual <span class="text-red-500">*</span>
                        </label>
                        <input
                            v-model.number="form.selling_price"
                            type="number"
                            min="0"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            :class="{
                                'border-red-300': form.errors.selling_price,
                            }"
                        />
                        <p
                            v-if="form.errors.selling_price"
                            class="text-xs text-red-500 mt-1"
                        >
                            {{ form.errors.selling_price }}
                        </p>
                    </div>
                </div>

                <!-- Margin indicator -->
                <div
                    v-if="form.purchase_price > 0 && form.selling_price > 0"
                    class="flex items-center gap-4 p-3 rounded-xl"
                    :class="
                        margin < 0
                            ? 'bg-red-50'
                            : margin < 15
                              ? 'bg-orange-50'
                              : 'bg-green-50'
                    "
                >
                    <div>
                        <p class="text-xs text-gray-500">Margin</p>
                        <p
                            class="text-lg font-bold"
                            :class="
                                margin < 0
                                    ? 'text-red-600'
                                    : margin < 15
                                      ? 'text-orange-500'
                                      : 'text-green-600'
                            "
                        >
                            {{ margin.toFixed(1) }}%
                        </p>
                    </div>
                    <div>
                        <p class="text-xs text-gray-500">Untung per item</p>
                        <p class="text-sm font-semibold text-gray-700">
                            {{
                                formatCurrency(
                                    form.selling_price - form.purchase_price,
                                )
                            }}
                        </p>
                    </div>
                    <div
                        v-if="margin < 0"
                        class="ml-auto text-xs text-red-600 font-medium"
                    >
                        ⚠ Harga jual di bawah modal!
                    </div>
                </div>

                <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Stok Minimum</label
                        >
                        <input
                            v-model.number="form.minimum_stock"
                            type="number"
                            min="0"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div v-if="!product">
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Stok Awal</label
                        >
                        <input
                            v-model.number="form.stock"
                            type="number"
                            min="0"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>

                <!-- Stok saat edit -->
                <div
                    v-if="product"
                    class="border border-gray-200 rounded-xl p-4 bg-gray-50 space-y-4"
                >
                    <h3 class="text-sm font-semibold text-gray-700">
                        Manajemen Stok
                    </h3>
                    <div
                        class="flex items-center gap-3 p-3 bg-white rounded-xl border border-gray-200"
                    >
                        <div class="flex-1">
                            <p class="text-xs text-gray-500">Stok Saat Ini</p>
                            <p
                                class="text-xl font-bold"
                                :class="
                                    product.stock <= product.minimum_stock
                                        ? 'text-red-500'
                                        : 'text-gray-900'
                                "
                            >
                                {{ product.stock }} {{ product.unit }}
                            </p>
                        </div>
                        <div
                            class="px-2.5 py-1 rounded-full text-xs font-medium"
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
                        </div>
                    </div>
                    <div class="flex gap-2">
                        <button
                            type="button"
                            @click="stockMode = 'add'"
                            class="flex-1 py-2 text-sm font-medium rounded-xl border-2 transition-all"
                            :class="
                                stockMode === 'add'
                                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                                    : 'border-gray-200 text-gray-500'
                            "
                        >
                            + Tambah Stok
                        </button>
                        <button
                            type="button"
                            @click="stockMode = 'set'"
                            class="flex-1 py-2 text-sm font-medium rounded-xl border-2 transition-all"
                            :class="
                                stockMode === 'set'
                                    ? 'border-blue-600 bg-blue-50 text-blue-700'
                                    : 'border-gray-200 text-gray-500'
                            "
                        >
                            Set Manual
                        </button>
                    </div>
                    <div v-if="stockMode === 'add'">
                        <label class="block text-xs text-gray-500 mb-1.5"
                            >Jumlah ditambahkan</label
                        >
                        <div class="flex items-center gap-2">
                            <input
                                v-model.number="form.stock_adjustment"
                                type="number"
                                min="0"
                                placeholder="0"
                                class="flex-1 px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                            />
                            <div
                                class="px-3 py-2.5 bg-blue-50 text-blue-700 text-sm font-semibold rounded-xl border border-blue-200 whitespace-nowrap"
                            >
                                →
                                {{
                                    product.stock + (form.stock_adjustment || 0)
                                }}
                                {{ product.unit }}
                            </div>
                        </div>
                    </div>
                    <div v-if="stockMode === 'set'">
                        <label class="block text-xs text-gray-500 mb-1.5"
                            >Set stok ke</label
                        >
                        <input
                            v-model.number="form.stock_set"
                            type="number"
                            min="0"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>

                <div>
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Gambar Produk</label
                    >
                    <div
                        class="border-2 border-dashed border-gray-200 rounded-xl p-6 text-center hover:border-blue-300 transition-colors cursor-pointer"
                        @click="$refs.imageInput.click()"
                    >
                        <img
                            v-if="imagePreview"
                            :src="imagePreview"
                            class="max-h-32 mx-auto rounded-lg mb-2 object-contain"
                        />
                        <div v-else class="text-gray-400">
                            <p class="text-sm">Klik untuk upload gambar</p>
                            <p class="text-xs mt-1">JPG, PNG, max 2MB</p>
                        </div>
                    </div>
                    <input
                        ref="imageInput"
                        type="file"
                        accept="image/*"
                        class="hidden"
                        @change="handleImageChange"
                    />
                </div>

                <div class="flex items-center gap-3">
                    <input
                        v-model="form.is_active"
                        type="checkbox"
                        id="is_active"
                        class="w-4 h-4 rounded border-gray-300 text-blue-600"
                    />
                    <label
                        for="is_active"
                        class="text-sm font-medium text-gray-700"
                        >Produk aktif (bisa dijual)</label
                    >
                </div>

                <div class="flex gap-3 pt-2">
                    <Link
                        :href="route('products.index')"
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
                                : product
                                  ? "Perbarui"
                                  : "Simpan Produk"
                        }}
                    </button>
                </div>
            </form>
        </div>
    </AppLayout>
</template>

<script setup>
import { ref, computed, onMounted, onUnmounted } from "vue";
import { Link, useForm, router } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";

const props = defineProps({
    product: { type: Object, default: null },
    categories: Array,
    existingBarcodes: { type: Array, default: () => [] },
});

const imagePreview = ref(
    props.product?.image ? "/storage/" + props.product.image : null,
);
const stockMode = ref("add");
const scanRef = ref(null);
const barcodeInput = ref("");
const scanResult = ref(null);
const additionalBarcodes = ref(
    props.existingBarcodes.filter((b) => b !== props.product?.code) ?? [],
);
const removedBarcodes = ref([]);

// Semua barcode (utama + tambahan)
const allBarcodes = computed(() => {
    const codes = [];
    if (form.code) codes.push(form.code);
    additionalBarcodes.value.forEach((b) => {
        if (!codes.includes(b)) codes.push(b);
    });
    return codes;
});

const margin = computed(() => {
    if (!form.purchase_price || !form.selling_price) return 0;
    return (
        ((form.selling_price - form.purchase_price) / form.purchase_price) * 100
    );
});

const form = useForm({
    category_id: props.product?.category_id ?? "",
    code: props.product?.code ?? "",
    name: props.product?.name ?? "",
    unit: props.product?.unit ?? "pcs",
    purchase_price: parseFloat(props.product?.purchase_price) ?? 0,
    selling_price: parseFloat(props.product?.selling_price) ?? 0,
    minimum_stock: props.product?.minimum_stock ?? 5,
    stock: 0,
    stock_adjustment: 0,
    stock_set: props.product?.stock ?? 0,
    stock_mode: "add",
    image: null,
    is_active: props.product?.is_active ?? true,
    _method: props.product ? "PUT" : "",
    extra_barcodes: [],
    remove_barcodes: [],
});

const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

// Proses scan barcode
function processScan() {
    const code = barcodeInput.value.trim();
    if (!code) return;
    barcodeInput.value = "";

    // Kalau sama dengan kode utama
    if (code === form.code) {
        scanResult.value = {
            type: "warning",
            message: "Barcode ini sudah menjadi kode utama produk.",
        };
        clearScanResult();
        return;
    }

    // Kalau sudah ada di list
    if (additionalBarcodes.value.includes(code)) {
        scanResult.value = {
            type: "warning",
            message: `Barcode ${code} sudah terdaftar.`,
        };
        clearScanResult();
        return;
    }

    // Tambahkan ke list barcode tambahan
    additionalBarcodes.value.push(code);
    form.extra_barcodes = [
        ...additionalBarcodes.value.filter(
            (b) => !props.existingBarcodes.includes(b),
        ),
    ];
    scanResult.value = {
        type: "success",
        message: `Barcode ${code} ditambahkan.`,
    };
    clearScanResult();
    scanRef.value?.focus();
}

function removeBarcode(code) {
    additionalBarcodes.value = additionalBarcodes.value.filter(
        (b) => b !== code,
    );
    // Tandai untuk dihapus di backend
    if (props.existingBarcodes.includes(code)) {
        removedBarcodes.value.push(code);
        form.remove_barcodes = [...removedBarcodes.value];
    }
    form.extra_barcodes = [
        ...additionalBarcodes.value.filter(
            (b) => !props.existingBarcodes.includes(b),
        ),
    ];
}

function clearScanResult() {
    setTimeout(() => {
        scanResult.value = null;
    }, 3000);
}

function handleImageChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    form.image = file;
    imagePreview.value = URL.createObjectURL(file);
}

function submit() {
    form.stock_mode = stockMode.value;
    form.extra_barcodes = additionalBarcodes.value.filter(
        (b) => !props.existingBarcodes.includes(b),
    );
    form.remove_barcodes = removedBarcodes.value;

    if (props.product) {
        form.post(route("products.update", props.product.id), {
            forceFormData: true,
        });
    } else {
        form.post(route("products.store"), { forceFormData: true });
    }
}

function handleKey(e) {
    if (e.key === "F2") {
        e.preventDefault();
        scanRef.value?.focus();
    }
}

onMounted(() => document.addEventListener("keydown", handleKey));
onUnmounted(() => document.removeEventListener("keydown", handleKey));
</script>

<template>
    <AppLayout :title="product ? 'Edit Produk' : 'Tambah Produk'">
        <div class="max-w-2xl">
            <form
                @submit.prevent="submit"
                class="bg-white rounded-2xl shadow-sm border border-gray-100 p-6 space-y-5"
            >
                <!-- Grid 2 col -->
                <div class="grid grid-cols-1 md:grid-cols-2 gap-5">
                    <!-- Kategori -->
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
                    <!-- Kode -->
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Kode / Barcode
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

                <!-- Nama -->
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
                    <!-- Satuan -->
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
                    <!-- Harga Jual -->
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Harga Jual
                            <span class="text-red-500">*</span></label
                        >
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
                    <!-- Stok Minimum -->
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
                </div>

                <!-- Gambar -->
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
                            <svg
                                class="w-8 h-8 mx-auto mb-2"
                                fill="none"
                                stroke="currentColor"
                                viewBox="0 0 24 24"
                            >
                                <path
                                    stroke-linecap="round"
                                    stroke-linejoin="round"
                                    stroke-width="1.5"
                                    d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z"
                                />
                            </svg>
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
                    <p
                        v-if="form.errors.image"
                        class="text-xs text-red-500 mt-1"
                    >
                        {{ form.errors.image }}
                    </p>
                </div>

                <!-- Is Active -->
                <div class="flex items-center gap-3">
                    <input
                        v-model="form.is_active"
                        type="checkbox"
                        id="is_active"
                        class="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                    />
                    <label
                        for="is_active"
                        class="text-sm font-medium text-gray-700"
                        >Produk aktif (bisa dijual)</label
                    >
                </div>

                <!-- Submit -->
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
import { ref } from "vue";
import { Link, useForm } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";

const props = defineProps({
    product: { type: Object, default: null },
    categories: Array,
});

const imagePreview = ref(
    props.product?.image ? "/storage/" + props.product.image : null,
);

const form = useForm({
    category_id: props.product?.category_id ?? "",
    code: props.product?.code ?? "",
    name: props.product?.name ?? "",
    unit: props.product?.unit ?? "pcs",
    selling_price: props.product?.selling_price ?? 0,
    minimum_stock: props.product?.minimum_stock ?? 5,
    image: null,
    is_active: props.product?.is_active ?? true,
});

function handleImageChange(e) {
    const file = e.target.files[0];
    if (!file) return;
    form.image = file;
    imagePreview.value = URL.createObjectURL(file);
}

function submit() {
    if (props.product) {
        form.post(route("products.update", props.product.id), {
            forceFormData: true,
            method: "_method",
            _method: "PUT",
        });
    } else {
        form.post(route("products.store"), { forceFormData: true });
    }
}
</script>

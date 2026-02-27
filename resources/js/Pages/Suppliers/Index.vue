<template>
    <AppLayout title="Supplier">
        <template #header-actions>
            <button
                @click="showModal = true"
                class="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700"
            >
                + Tambah Supplier
            </button>
        </template>

        <div class="mb-4">
            <input
                :value="filters.search"
                type="text"
                placeholder="Cari supplier..."
                class="px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                @input="
                    $inertia.get(
                        route('suppliers.index'),
                        { search: $event.target.value },
                        { preserveState: true, replace: true },
                    )
                "
            />
        </div>

        <div
            class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
        >
            <table class="w-full text-sm">
                <thead>
                    <tr class="border-b border-gray-100">
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase"
                        >
                            Nama
                        </th>
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase hidden md:table-cell"
                        >
                            Telepon
                        </th>
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase hidden lg:table-cell"
                        >
                            Alamat
                        </th>
                        <th
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Pembelian
                        </th>
                        <th class="px-4 py-3"></th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-50">
                    <tr
                        v-for="supplier in suppliers.data"
                        :key="supplier.id"
                        class="hover:bg-gray-50"
                    >
                        <td class="px-4 py-3 font-medium text-gray-900">
                            {{ supplier.name }}
                        </td>
                        <td
                            class="px-4 py-3 text-gray-500 hidden md:table-cell"
                        >
                            {{ supplier.phone ?? "—" }}
                        </td>
                        <td
                            class="px-4 py-3 text-gray-500 hidden lg:table-cell"
                        >
                            {{ supplier.address ?? "—" }}
                        </td>
                        <td class="px-4 py-3 text-center">
                            <span
                                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-600"
                            >
                                {{ supplier.purchases_count }} PO
                            </span>
                        </td>
                        <td class="px-4 py-3 text-right">
                            <div class="flex items-center justify-end gap-2">
                                <button
                                    @click="editSupplier(supplier)"
                                    class="text-blue-600 hover:text-blue-800 text-xs font-medium"
                                >
                                    Edit
                                </button>
                                <button
                                    @click="deleteSupplier(supplier)"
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
                    :links="suppliers.links"
                    :from="suppliers.from"
                    :to="suppliers.to"
                    :total="suppliers.total"
                />
            </div>
        </div>

        <Modal
            :show="showModal"
            :title="editMode ? 'Edit Supplier' : 'Tambah Supplier'"
            @close="closeModal"
        >
            <form @submit.prevent="submit" class="space-y-4">
                <div>
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Nama *</label
                    >
                    <input
                        v-model="form.name"
                        type="text"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p
                        v-if="form.errors.name"
                        class="text-xs text-red-500 mt-1"
                    >
                        {{ form.errors.name }}
                    </p>
                </div>
                <div>
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Telepon</label
                    >
                    <input
                        v-model="form.phone"
                        type="text"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <div>
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Email</label
                    >
                    <input
                        v-model="form.email"
                        type="email"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <div>
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Alamat</label
                    >
                    <textarea
                        v-model="form.address"
                        rows="2"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <div class="flex gap-3 pt-2">
                    <button
                        type="button"
                        @click="closeModal"
                        class="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl"
                    >
                        Batal
                    </button>
                    <button
                        type="submit"
                        :disabled="form.processing"
                        class="flex-1 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl disabled:opacity-50"
                    >
                        Simpan
                    </button>
                </div>
            </form>
        </Modal>
    </AppLayout>
</template>

<script setup>
import { ref } from "vue";
import { router, useForm } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import Modal from "@/Components/shared/Modal.vue";
import Pagination from "@/Components/shared/Pagination.vue";

defineProps({ suppliers: Object, filters: Object });

const showModal = ref(false);
const editMode = ref(false);
const editId = ref(null);
const form = useForm({
    name: "",
    phone: "",
    email: "",
    address: "",
    notes: "",
});

function editSupplier(supplier) {
    editMode.value = true;
    editId.value = supplier.id;
    form.name = supplier.name;
    form.phone = supplier.phone ?? "";
    form.email = supplier.email ?? "";
    form.address = supplier.address ?? "";
    showModal.value = true;
}

function closeModal() {
    showModal.value = false;
    editMode.value = false;
    editId.value = null;
    form.reset();
}

function submit() {
    if (editMode.value) {
        form.put(route("suppliers.update", editId.value), {
            onSuccess: () => closeModal(),
        });
    } else {
        form.post(route("suppliers.store"), { onSuccess: () => closeModal() });
    }
}

function deleteSupplier(supplier) {
    if (confirm(`Hapus supplier "${supplier.name}"?`)) {
        router.delete(route("suppliers.destroy", supplier.id));
    }
}
</script>

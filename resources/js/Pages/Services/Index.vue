<template>
    <AppLayout title="Jasa">
        <template #header-actions>
            <button
                @click="showModal = true"
                class="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700"
            >
                + Tambah Jasa
            </button>
        </template>

        <div
            class="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
        >
            <table class="w-full text-sm">
                <thead>
                    <tr class="border-b border-gray-100">
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase"
                        >
                            Nama Jasa
                        </th>
                        <th
                            class="px-4 py-3 text-right font-semibold text-gray-500 text-xs uppercase"
                        >
                            Harga
                        </th>
                        <th
                            class="px-4 py-3 text-left font-semibold text-gray-500 text-xs uppercase hidden md:table-cell"
                        >
                            Deskripsi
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
                        v-for="service in services.data"
                        :key="service.id"
                        class="hover:bg-gray-50"
                    >
                        <td class="px-4 py-3 font-medium text-gray-900">
                            {{ service.name }}
                        </td>
                        <td
                            class="px-4 py-3 text-right font-semibold text-gray-900"
                        >
                            {{ formatCurrency(service.price) }}
                        </td>
                        <td
                            class="px-4 py-3 text-gray-500 hidden md:table-cell"
                        >
                            {{ service.description ?? "—" }}
                        </td>
                        <td class="px-4 py-3 text-center">
                            <span
                                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium"
                                :class="
                                    service.is_active
                                        ? 'bg-green-100 text-green-700'
                                        : 'bg-gray-100 text-gray-500'
                                "
                            >
                                {{ service.is_active ? "Aktif" : "Nonaktif" }}
                            </span>
                        </td>
                        <td class="px-4 py-3 text-right">
                            <div class="flex items-center justify-end gap-2">
                                <button
                                    @click="editService(service)"
                                    class="text-blue-600 hover:text-blue-800 text-xs font-medium"
                                >
                                    Edit
                                </button>
                                <button
                                    @click="deleteService(service)"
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
                    :links="services.links"
                    :from="services.from"
                    :to="services.to"
                    :total="services.total"
                />
            </div>
        </div>

        <Modal
            :show="showModal"
            :title="editMode ? 'Edit Jasa' : 'Tambah Jasa'"
            @close="closeModal"
        >
            <form @submit.prevent="submit" class="space-y-4">
                <div>
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Nama Jasa *</label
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
                        >Harga *</label
                    >
                    <input
                        v-model.number="form.price"
                        type="number"
                        min="0"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                    <p
                        v-if="form.errors.price"
                        class="text-xs text-red-500 mt-1"
                    >
                        {{ form.errors.price }}
                    </p>
                </div>
                <div>
                    <label
                        class="block text-sm font-medium text-gray-700 mb-1.5"
                        >Deskripsi</label
                    >
                    <textarea
                        v-model="form.description"
                        rows="3"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <div class="flex items-center gap-2">
                    <input
                        v-model="form.is_active"
                        type="checkbox"
                        id="is_active"
                        class="rounded border-gray-300 text-blue-600"
                    />
                    <label for="is_active" class="text-sm text-gray-700"
                        >Jasa aktif</label
                    >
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

defineProps({ services: Object, filters: Object });

const showModal = ref(false);
const editMode = ref(false);
const editId = ref(null);
const form = useForm({ name: "", price: 0, description: "", is_active: true });
const formatCurrency = (v) =>
    new Intl.NumberFormat("id-ID", {
        style: "currency",
        currency: "IDR",
        maximumFractionDigits: 0,
    }).format(v || 0);

function editService(service) {
    editMode.value = true;
    editId.value = service.id;
    form.name = service.name;
    form.price = service.price;
    form.description = service.description ?? "";
    form.is_active = service.is_active;
    showModal.value = true;
}

function closeModal() {
    showModal.value = false;
    editMode.value = false;
    editId.value = null;
    form.reset();
    form.is_active = true;
}

function submit() {
    if (editMode.value) {
        form.put(route("services.update", editId.value), {
            onSuccess: () => closeModal(),
        });
    } else {
        form.post(route("services.store"), { onSuccess: () => closeModal() });
    }
}

function deleteService(service) {
    if (confirm(`Hapus jasa "${service.name}"?`)) {
        router.delete(route("services.destroy", service.id));
    }
}
</script>

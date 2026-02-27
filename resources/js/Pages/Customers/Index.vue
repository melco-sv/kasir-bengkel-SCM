<template>
    <AppLayout title="Pelanggan">
        <template #header-actions>
            <button
                @click="showModal = true"
                class="px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-xl hover:bg-blue-700"
            >
                + Tambah Pelanggan
            </button>
        </template>

        <div class="mb-4">
            <input
                :value="filters.search"
                type="text"
                placeholder="Cari nama atau telepon..."
                class="px-4 py-2 text-sm border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                @input="
                    $inertia.get(
                        route(`customers.index`),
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
                            class="px-4 py-3 text-center font-semibold text-gray-500 text-xs uppercase"
                        >
                            Kendaraan
                        </th>
                        <th class="px-4 py-3"></th>
                    </tr>
                </thead>
                <tbody class="divide-y divide-gray-50">
                    <tr
                        v-for="customer in customers.data"
                        :key="customer.id"
                        class="hover:bg-gray-50"
                    >
                        <td class="px-4 py-3 font-medium text-gray-900">
                            {{ customer.name }}
                        </td>
                        <td
                            class="px-4 py-3 text-gray-500 hidden md:table-cell"
                        >
                            {{ customer.phone ?? "—" }}
                        </td>
                        <td class="px-4 py-3 text-center">
                            <span
                                class="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-50 text-blue-700"
                            >
                                {{ customer.vehicles_count }} kendaraan
                            </span>
                        </td>
                        <td class="px-4 py-3 text-right">
                            <div class="flex items-center justify-end gap-2">
                                <Link
                                    :href="route(`customers.show`, customer.id)"
                                    class="text-blue-600 hover:text-blue-800 text-xs font-medium"
                                    >Detail</Link
                                >
                                <button
                                    @click="editCustomer(customer)"
                                    class="text-gray-500 hover:text-gray-700 text-xs font-medium"
                                >
                                    Edit
                                </button>
                                <button
                                    @click="deleteCustomer(customer)"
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
                    :links="customers.links"
                    :from="customers.from"
                    :to="customers.to"
                    :total="customers.total"
                />
            </div>
        </div>

        <Modal
            :show="showModal"
            :title="editMode ? `Edit Pelanggan` : `Tambah Pelanggan`"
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
                        >Alamat</label
                    >
                    <textarea
                        v-model="form.address"
                        rows="3"
                        class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                    />
                </div>
                <div class="flex gap-3 pt-2">
                    <button
                        type="button"
                        @click="closeModal"
                        class="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl"
                    >
                        Batal
                    </button>
                    <button
                        type="submit"
                        :disabled="form.processing"
                        class="flex-1 py-2.5 bg-blue-600 text-white text-sm font-medium rounded-xl disabled:opacity-50"
                    >
                        {{ form.processing ? `Menyimpan...` : `Simpan` }}
                    </button>
                </div>
            </form>
        </Modal>
    </AppLayout>
</template>

<script setup>
import { ref } from "vue";
import { Link, router, useForm } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import Modal from "@/Components/shared/Modal.vue";
import Pagination from "@/Components/shared/Pagination.vue";

defineProps({ customers: Object, filters: Object });

const showModal = ref(false);
const editMode = ref(false);
const editId = ref(null);
const form = useForm({ name: "", phone: "", address: "" });

function editCustomer(customer) {
    editMode.value = true;
    editId.value = customer.id;
    form.name = customer.name;
    form.phone = customer.phone ?? "";
    form.address = customer.address ?? "";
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
        form.put(route("customers.update", editId.value), {
            onSuccess: () => closeModal(),
        });
    } else {
        form.post(route("customers.store"), { onSuccess: () => closeModal() });
    }
}

function deleteCustomer(customer) {
    if (confirm(`Hapus pelanggan "${customer.name}"?`)) {
        router.delete(route("customers.destroy", customer.id));
    }
}
</script>

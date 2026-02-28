<template>
    <AppLayout :title="customer.name">
        <template #header-actions>
            <Link
                :href="route('customers.index')"
                class="px-4 py-2 border border-gray-200 text-gray-600 text-sm font-medium rounded-xl hover:bg-gray-50"
            >
                ← Kembali
            </Link>
        </template>

        <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div
                class="bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
            >
                <h2 class="text-base font-semibold text-gray-900 mb-4">
                    Info Pelanggan
                </h2>
                <div class="space-y-3 text-sm">
                    <div>
                        <p class="text-gray-500">Nama</p>
                        <p class="font-medium text-gray-900">
                            {{ customer.name }}
                        </p>
                    </div>
                    <div>
                        <p class="text-gray-500">Telepon</p>
                        <p class="font-medium text-gray-900">
                            {{ customer.phone ?? "—" }}
                        </p>
                    </div>
                    <div>
                        <p class="text-gray-500">Alamat</p>
                        <p class="font-medium text-gray-900">
                            {{ customer.address ?? "—" }}
                        </p>
                    </div>
                </div>
            </div>

            <div
                class="lg:col-span-2 bg-white rounded-2xl p-6 shadow-sm border border-gray-100"
            >
                <div class="flex items-center justify-between mb-4">
                    <h2 class="text-base font-semibold text-gray-900">
                        Kendaraan
                    </h2>
                    <button
                        @click="showVehicleModal = true"
                        class="text-sm text-blue-600 hover:underline font-medium"
                    >
                        + Tambah
                    </button>
                </div>
                <div class="space-y-2">
                    <div
                        v-for="vehicle in customer.vehicles"
                        :key="vehicle.id"
                        class="flex items-center justify-between p-3 rounded-xl border border-gray-100"
                    >
                        <div>
                            <p class="text-sm font-semibold text-gray-900">
                                {{ vehicle.plate_number }}
                            </p>
                            <p class="text-xs text-gray-500">
                                {{ vehicle.brand }} {{ vehicle.model }}
                                {{ vehicle.year }}
                            </p>
                        </div>
                        <button
                            @click="deleteVehicle(vehicle)"
                            class="text-red-400 hover:text-red-600 text-xs"
                        >
                            Hapus
                        </button>
                    </div>
                    <p
                        v-if="!customer.vehicles.length"
                        class="text-sm text-gray-400 text-center py-4"
                    >
                        Belum ada kendaraan
                    </p>
                </div>
            </div>
        </div>

        <Modal
            :show="showVehicleModal"
            title="Tambah Kendaraan"
            @close="showVehicleModal = false"
        >
            <form @submit.prevent="submitVehicle" class="space-y-4">
                <div class="grid grid-cols-2 gap-4">
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Plat Nomor *</label
                        >
                        <input
                            v-model="vehicleForm.plate_number"
                            type="text"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                        <p
                            v-if="vehicleForm.errors.plate_number"
                            class="text-xs text-red-500 mt-1"
                        >
                            {{ vehicleForm.errors.plate_number }}
                        </p>
                    </div>
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Merek *</label
                        >
                        <input
                            v-model="vehicleForm.brand"
                            type="text"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Model *</label
                        >
                        <input
                            v-model="vehicleForm.model"
                            type="text"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                    <div>
                        <label
                            class="block text-sm font-medium text-gray-700 mb-1.5"
                            >Tahun</label
                        >
                        <input
                            v-model="vehicleForm.year"
                            type="number"
                            class="w-full px-3 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        />
                    </div>
                </div>
                <div class="flex gap-3 pt-2">
                    <button
                        type="button"
                        @click="showVehicleModal = false"
                        class="flex-1 py-2.5 border border-gray-200 text-gray-600 text-sm rounded-xl"
                    >
                        Batal
                    </button>
                    <button
                        type="submit"
                        :disabled="vehicleForm.processing"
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
import { Link, router, useForm } from "@inertiajs/vue3";
import AppLayout from "@/Layouts/AppLayout.vue";
import Modal from "@/Components/shared/Modal.vue";

const props = defineProps({ customer: Object });
const showVehicleModal = ref(false);

const vehicleForm = useForm({
    plate_number: "",
    brand: "",
    model: "",
    year: "",
    color: "",
});

function submitVehicle() {
    vehicleForm.post(route("customers.vehicles.store", props.customer.id), {
        onSuccess: () => {
            showVehicleModal.value = false;
            vehicleForm.reset();
        },
    });
}

function deleteVehicle(vehicle) {
    if (confirm(`Hapus kendaraan ${vehicle.plate_number}?`)) {
        router.delete(
            route("customers.vehicles.destroy", {
                customer: props.customer.id,
                vehicle: vehicle.id,
            }),
        );
    }
}
</script>

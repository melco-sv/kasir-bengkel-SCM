<template>
    <Teleport to="body">
        <div
            class="fixed top-4 right-4 z-[100] flex flex-col gap-2 max-w-sm w-full"
        >
            <TransitionGroup name="toast">
                <div
                    v-for="toast in toasts"
                    :key="toast.id"
                    class="flex items-start gap-3 p-4 rounded-xl shadow-lg border backdrop-blur-sm"
                    :class="
                        toast.type === 'success'
                            ? 'bg-green-50 border-green-200 text-green-800'
                            : 'bg-red-50 border-red-200 text-red-800'
                    "
                >
                    <svg
                        class="w-5 h-5 flex-shrink-0 mt-0.5"
                        fill="none"
                        stroke="currentColor"
                        viewBox="0 0 24 24"
                    >
                        <path
                            v-if="toast.type === 'success'"
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                        <path
                            v-else
                            stroke-linecap="round"
                            stroke-linejoin="round"
                            stroke-width="2"
                            d="M10 14l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2m7-2a9 9 0 11-18 0 9 9 0 0118 0z"
                        />
                    </svg>
                    <p class="text-sm font-medium">{{ toast.message }}</p>
                </div>
            </TransitionGroup>
        </div>
    </Teleport>
</template>

<script setup>
import { ref, watch } from "vue";
import { usePage } from "@inertiajs/vue3";

const page = usePage();
const toasts = ref([]);

watch(
    () => page.props.flash,
    (flash) => {
        if (flash?.success) addToast("success", flash.success);
        if (flash?.error) addToast("error", flash.error);
    },
    { immediate: true, deep: true },
);

watch(
    () => page.props.errors,
    (errors) => {
        const msg =
            errors?.error ||
            errors?.checkout_error ||
            errors?.cart_error ||
            errors?.scan_error;
        if (msg) addToast("error", msg);
    },
    { deep: true },
);

function addToast(type, message) {
    const id = Date.now();
    toasts.value.push({ id, type, message });
    setTimeout(() => {
        toasts.value = toasts.value.filter((t) => t.id !== id);
    }, 4000);
}
</script>

<style scoped>
.toast-enter-active,
.toast-leave-active {
    transition: all 0.3s ease;
}
.toast-enter-from {
    opacity: 0;
    transform: translateX(100%);
}
.toast-leave-to {
    opacity: 0;
    transform: translateX(100%);
}
</style>

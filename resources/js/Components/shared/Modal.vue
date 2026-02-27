<template>
    <Teleport to="body">
        <Transition name="modal">
            <div
                v-if="show"
                class="fixed inset-0 z-50 flex items-center justify-center p-4"
            >
                <div
                    class="absolute inset-0 bg-black/40 backdrop-blur-sm"
                    @click="$emit('close')"
                />
                <div
                    class="relative bg-white rounded-2xl shadow-2xl w-full overflow-hidden"
                    :class="maxWidth"
                >
                    <div
                        v-if="title"
                        class="flex items-center justify-between px-6 py-4 border-b"
                    >
                        <h2 class="text-lg font-semibold text-gray-900">
                            {{ title }}
                        </h2>
                        <button
                            class="text-gray-400 hover:text-gray-600"
                            @click="$emit('close')"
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
                                    d="M6 18L18 6M6 6l12 12"
                                />
                            </svg>
                        </button>
                    </div>
                    <div class="p-6">
                        <slot />
                    </div>
                </div>
            </div>
        </Transition>
    </Teleport>
</template>

<script setup>
defineProps({
    show: { type: Boolean, default: false },
    title: String,
    maxWidth: { type: String, default: "max-w-md" },
});
defineEmits(["close"]);
</script>

<style scoped>
.modal-enter-active,
.modal-leave-active {
    transition: all 0.2s ease;
}
.modal-enter-from,
.modal-leave-to {
    opacity: 0;
}
.modal-enter-from .relative {
    transform: scale(0.95);
}
</style>

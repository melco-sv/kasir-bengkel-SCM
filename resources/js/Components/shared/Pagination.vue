<template>
    <div v-if="links.length > 3" class="flex items-center justify-between mt-6">
        <p class="text-sm text-gray-600">
            Menampilkan {{ from }}–{{ to }} dari {{ total }} data
        </p>
        <div class="flex gap-1">
            <Link
                v-for="link in links"
                :key="link.label"
                :href="link.url || '#'"
                v-html="link.label"
                class="px-3 py-1.5 text-sm rounded-lg border transition-colors"
                :class="
                    link.active
                        ? 'bg-blue-600 text-white border-blue-600'
                        : link.url
                          ? 'border-gray-200 text-gray-600 hover:bg-gray-50'
                          : 'border-gray-100 text-gray-300 cursor-default'
                "
                preserve-scroll
            />
        </div>
    </div>
</template>

<script setup>
import { Link } from "@inertiajs/vue3";
defineProps({
    links: { type: Array, default: () => [] },
    from: Number,
    to: Number,
    total: Number,
});
</script>

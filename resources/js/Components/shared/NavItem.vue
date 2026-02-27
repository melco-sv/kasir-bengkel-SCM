<template>
    <Link
        :href="href"
        class="flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors mb-0.5"
        :class="
            active
                ? highlight
                    ? 'bg-blue-600 text-white'
                    : 'bg-blue-50 text-blue-700'
                : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
        "
    >
        <svg
            class="w-4 h-4 flex-shrink-0"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
        >
            <!-- Icon rendered via dynamic slot or icon prop -->
            <component :is="iconPath" />
        </svg>
        <slot />
    </Link>
</template>

<script setup>
defineProps({
    href: String,
    active: Boolean,
    highlight: Boolean,
    icon: String,
});
</script>

<template>
    <div class="bg-white rounded-2xl p-5 shadow-sm border border-gray-100">
        <p class="text-xs font-semibold text-gray-400 uppercase tracking-wider">
            {{ label }}
        </p>
        <p class="text-2xl font-bold mt-2" :class="colorClass">
            {{ formatted }}
        </p>
    </div>
</template>
<script setup>
import { computed } from "vue";
const props = defineProps({
    label: String,
    value: [Number, String],
    format: { type: String, default: "number" },
    color: { type: String, default: "blue" },
});
const colorClass = computed(
    () =>
        ({
            blue: "text-blue-600",
            green: "text-green-600",
            purple: "text-purple-600",
            orange: "text-orange-500",
            red: "text-red-500",
        })[props.color] ?? "text-gray-900",
);
const formatted = computed(() => {
    if (props.format === "currency") {
        return new Intl.NumberFormat("id-ID", {
            style: "currency",
            currency: "IDR",
            maximumFractionDigits: 0,
        }).format(props.value || 0);
    }
    return (props.value || 0).toLocaleString("id-ID");
});
</script>

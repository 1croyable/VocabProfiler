<template>
    <div class="review-level-grid">
        <div class="d-flex align-center ga-1 mb-2 text-caption text-medium-emphasis">
            <v-icon size="small" icon="mdi-stairs" />
            <span>Review by level</span>
        </div>
        <div class="grid">
            <v-card v-for="item in levels" :key="item.level" :disabled="loading || item.count === 0"
                :color="item.count > 0 ? item.color : 'grey-lighten-2'" :variant="item.count > 0 ? 'tonal' : 'flat'"
                class="level-card pa-2 d-flex align-center ga-2" @click="item.count > 0 && $emit('start', item.level)">
                <v-icon :icon="item.icon" size="28" />
                <div class="d-flex flex-column overflow-hidden">
                    <span class="text-body-2 font-weight-bold">Lv {{ item.level }}</span>
                    <span class="text-body-1"> {{ item.count }} words</span>
                    <span class="text-caption text-truncate">{{ item.label }}</span>
                </div>
            </v-card>
        </div>
    </div>
</template>

<script setup>
import { computed } from 'vue';

const props = defineProps({
    // 等级 -> 待复习数量，例如 { 1: 12, 2: 5, ... }
    counts: {
        type: Object,
        required: false,
        default: () => ({})
    },
    loading: {
        type: Boolean,
        required: false,
        default: false
    }
});

defineEmits(['start']);

const LEVEL_META = [
    { level: 1, icon: 'mdi-sprout', color: 'red-darken-2', label: 'Fragile' },
    { level: 2, icon: 'mdi-leaf', color: 'deep-orange-darken-2', label: 'Shaky' },
    { level: 3, icon: 'mdi-flower-tulip', color: 'amber-darken-3', label: 'Growing' },
    { level: 4, icon: 'mdi-tree', color: 'lime-darken-3', label: 'Steady' },
    { level: 5, icon: 'mdi-pine-tree', color: 'green-darken-2', label: 'Solid' },
    { level: 6, icon: 'mdi-crown', color: 'blue-darken-2', label: 'Mastered' },
];

const levels = computed(() =>
    LEVEL_META.map(meta => ({ ...meta, count: props.counts?.[meta.level] }))
);
</script>

<style lang="less" scoped>
.grid {
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 8px;
}

.level-card {
    cursor: pointer;
    transition: transform 0.12s ease;

    &:hover {
        transform: translateY(-2px);
    }
}
</style>

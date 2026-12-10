<script setup lang="ts">
import {
    ActiveFilters,
    FilterBar,
    ResultCount,
    SearchField,
    type ActiveFilter,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';

const query = ref('brake');
const filters = ref<ActiveFilter[]>([{ id: 'mechanic', label: 'Mechanic: Pavel Idris' }]);

function remove(id: string) {
    filters.value = filters.value.filter((filter) => filter.id !== id);
}
</script>

<template>
    <FilterBar label="Filter jobs" :active-count="filters.length" @reset="filters = []">
        <template #search>
            <SearchField v-model="query" label="Search jobs" />
        </template>
        <template v-if="filters.length > 0" #active>
            <ActiveFilters :filters="filters" @remove="remove" />
        </template>
        <template v-if="filters.length > 0" #count>
            <ResultCount :shown="12" :total="137" noun="jobs" />
        </template>
    </FilterBar>
</template>

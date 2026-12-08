<script setup lang="ts">
import { DataTable, type DataTableColumn, type TableSort } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const columns: DataTableColumn[] = [
    { key: 'tag', label: 'Tag' },
    { key: 'job', label: 'Job' },
];
const rows = [
    { tag: 'W-1043', job: 'New chain' },
    { tag: 'W-1044', job: 'Tyre change' },
];
const visibleKeys = ref(['tag', 'job']);
const sort = ref<TableSort>(null);
</script>

<template>
    <DataTable
        v-model:visible-keys="visibleKeys"
        v-model:sort="sort"
        :columns="columns"
        :rows="rows"
        :row-key="(row) => row.tag"
    >
        <template #cell:tag="{ row }">{{ row.tag }}</template>
        <template #cell:job="{ row }">{{ row.job }}</template>
    </DataTable>
</template>

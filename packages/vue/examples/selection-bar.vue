<script setup lang="ts">
import { Button, CheckboxField, SelectionBar, type RowMenuAction } from '@noix-dev/brix-vue';
import { ref } from 'vue';

const jobs = ['Courier bike', 'City bike', 'Cargo bike'];
const chosen = ref<string[]>([jobs[0]!]);
const list = ref<HTMLElement | null>(null);

const actions: RowMenuAction[] = [
    { label: 'Print job cards', handler: () => {} },
    { label: 'Delete', danger: true, handler: () => (chosen.value = []) },
];

function toggle(job: string, on: boolean): void {
    chosen.value = on ? [...chosen.value, job] : chosen.value.filter((name) => name !== job);
}
</script>

<template>
    <SelectionBar
        :count="chosen.length"
        :actions="actions"
        :return-focus="list"
        @clear="chosen = []"
        @select-all="chosen = [...jobs]"
    >
        <Button>New job</Button>
    </SelectionBar>
    <div ref="list">
        <CheckboxField
            v-for="job in jobs"
            :key="job"
            :label="job"
            :model-value="chosen.includes(job)"
            @update:model-value="toggle(job, $event === true)"
        />
    </div>
</template>

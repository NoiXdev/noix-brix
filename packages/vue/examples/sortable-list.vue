<script setup lang="ts">
import {
    SortableGroup,
    SortableList,
    type SortableItem,
    type SortableMove,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';

const benches = ref<Record<string, SortableItem[]>>({
    'bench-1': [
        { id: '1040', label: '#1040 Gear tune' },
        { id: '1042', label: '#1042 Brake bleed' },
    ],
    'bench-2': [{ id: '1044', label: '#1044 Headset service' }],
});

function move({ item, from, to, toIndex }: SortableMove) {
    const lists = benches.value;
    lists[from] = lists[from]!.filter((each) => each.id !== item.id);
    lists[to] = [...lists[to]!.slice(0, toIndex), item, ...lists[to]!.slice(toIndex)];
}
</script>

<template>
    <SortableGroup label="Workshop benches" @move="move">
        <div>
            <SortableList list-id="bench-1" label="Bench 1 · Mara" :items="benches['bench-1']!" />
            <SortableList list-id="bench-2" label="Bench 2 · Tomás" :items="benches['bench-2']!" />
        </div>
    </SortableGroup>
</template>

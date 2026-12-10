<script setup lang="ts">
import {
    Button,
    Dialog,
    Dropdown,
    providePortalTarget,
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
    Tooltip,
    type DropdownItem,
} from '@noix-dev/brix-vue';
import { ref } from 'vue';

/**
 * One repair bench whose overlays go where `providePortalTarget` says, so the other shells can
 * be looked at in a frame and in place: a dialog, a dropdown menu, a select list and a tooltip.
 * `kind="target"` provides `#portal-bench-target`, the frame drawn under the controls;
 * `kind="in-place"` provides `null`, so every overlay is drawn inside `#portal-bench-in-place`,
 * the frame around the controls. Private to the playground.
 */
const props = defineProps<{ kind: 'target' | 'in-place' }>();

providePortalTarget(() => (props.kind === 'target' ? '#portal-bench-target' : null));

const dialogOpen = ref(false);
const status = ref('In workshop');
const items: DropdownItem[] = [
    { kind: 'action', label: 'Mark as ready', handler: () => (status.value = 'Ready') },
    { kind: 'action', label: 'Order a part', handler: () => (status.value = 'Waiting for a part') },
];
</script>

<template>
    <div
        :id="props.kind === 'in-place' ? 'portal-bench-in-place' : undefined"
        :data-testid="
            props.kind === 'in-place' ? 'portal-bench-in-place' : 'portal-bench-target-controls'
        "
        :class="
            props.kind === 'in-place'
                ? 'border-border relative grid gap-3 rounded-lg border border-dashed p-3'
                : 'grid gap-3'
        "
    >
        <p v-if="props.kind === 'in-place'" class="text-muted-foreground text-xs">
            The front bench, where every overlay is drawn in place
        </p>
        <div class="flex flex-wrap items-center gap-3">
            <Button variant="outline" @click="dialogOpen = true">Show job 1042</Button>
            <Dialog v-model:open="dialogOpen" title="Repair job 1042">
                New rear tyre and a brake adjustment.
            </Dialog>
            <Dropdown label="Job actions" :items="items" />
            <Select default-value="28">
                <SelectTrigger aria-label="Wheel size" class="w-36">
                    <SelectValue />
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="26">26 inch</SelectItem>
                    <SelectItem value="28">28 inch</SelectItem>
                    <SelectItem value="29">29 inch</SelectItem>
                </SelectContent>
            </Select>
            <Tooltip>
                <template #trigger>
                    <Button variant="outline">Delete</Button>
                </template>
                <template #content>Removes repair job 1042 from the bench</template>
            </Tooltip>
            <p class="text-muted-foreground text-sm">
                Status: <b class="text-foreground">{{ status }}</b>
            </p>
        </div>
        <div
            v-if="props.kind === 'target'"
            id="portal-bench-target"
            data-testid="portal-bench-target"
            class="border-border relative min-h-16 rounded-lg border border-dashed p-3"
        >
            <p class="text-muted-foreground text-xs">
                The back bench, where every overlay above is drawn
            </p>
        </div>
    </div>
</template>

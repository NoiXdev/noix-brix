<script setup lang="ts">
/**
 * Never mounted: `pnpm typecheck` reads it under `strictTemplates`. Every form a consumer can give
 * a dialog's `initialFocus` for an element of their own: a template ref the template unwraps, on a
 * component, on a native element and from `useTemplateRef`, and a getter that returns either.
 * Values come from the demo world. It is outside `src`, so it does not ship.
 */
/* global HTMLButtonElement, HTMLInputElement */
import { ref, useTemplateRef } from 'vue';
import { Button, Dialog, DialogSurface, type DialogFocusElement } from '../src/index';

const open = ref(false);
const keep = ref<InstanceType<typeof Button> | null>(null);
const later = ref<HTMLButtonElement>();
const reason = useTemplateRef<HTMLInputElement>('reason');
/** A wrapper's own prop, typed with the exported type and given the ref itself. */
const named: DialogFocusElement[] = [keep, later, reason, () => keep.value, () => later.value];
</script>

<template>
    <Dialog v-model:open="open" title="Scrap job 1042?" :initial-focus="keep">
        <input ref="reason" aria-label="Reason" />
        <template #footer>
            <Button ref="keep">Keep it</Button>
            <button ref="later" type="button">Later</button>
        </template>
    </Dialog>
    <Dialog v-model:open="open" title="Job 1042" :initial-focus="later" />
    <Dialog v-model:open="open" title="Job 1042" :initial-focus="reason" />
    <Dialog v-model:open="open" title="Job 1042" :initial-focus="() => keep" />
    <DialogSurface :open="open" label="Job 1042" :initial-focus="() => later" />
    <DialogSurface v-for="(focus, i) in named" :key="i" :open="open" :initial-focus="focus" />
</template>

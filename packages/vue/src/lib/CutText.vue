<script setup lang="ts">
import { useAttrs } from 'vue';
import type { ElementPassThrough } from './passThrough';

/**
 * The text of a cut value inside its tooltip: a `span` with no role, which may carry no name of its
 * own (`aria-label` and `aria-labelledby` are not allowed there). It needs none, because its whole
 * text is in the document, cut or not. The tooltip adds its own id to the `aria-describedby` of its
 * trigger while it is open, and that is left out as well, so the text is not read twice.
 */
defineOptions({ inheritAttrs: false });
defineProps</* @vue-ignore */ ElementPassThrough>();

const attrs = useAttrs();
/** Read per render, because the attributes are not reactive on their own. */
function undescribed(): Record<string, unknown> {
    const rest = { ...attrs };
    delete rest['aria-describedby'];
    return rest;
}
</script>

<template>
    <span v-bind="undescribed()"><slot /></span>
</template>

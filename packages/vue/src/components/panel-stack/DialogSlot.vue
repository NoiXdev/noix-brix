<script setup lang="ts">
import type { PanelStackSession } from '@noix-dev/brix-core';
import { onBeforeUnmount, onMounted, useTemplateRef } from 'vue';
import { PANEL_STACK_SLOT } from './panelStackClasses';

/** The dialog's place for the content of the panel `id`, which it takes and hands back. */
const props = defineProps<{ id: string; session: PanelStackSession }>();
const slot = useTemplateRef<HTMLElement>('slot');
onMounted(() => props.session.toDialog(props.id, slot.value!));
onBeforeUnmount(() => props.session.fromDialog(props.id));
</script>

<template><div ref="slot" data-slot="panel-stack-dialog" :class="PANEL_STACK_SLOT" /></template>

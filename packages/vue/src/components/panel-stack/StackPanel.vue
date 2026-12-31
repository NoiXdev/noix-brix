<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, onMounted, useId, useTemplateRef } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { EnlargeIcon, MinusIcon, ShrinkIcon, XIcon } from '../icon';
import type { StackPanelProps } from './props';
import {
    PANEL_STACK_BODY,
    PANEL_STACK_CONTENT,
    PANEL_STACK_CONTROL,
    PANEL_STACK_HEAD,
    PANEL_STACK_PANEL,
    PANEL_STACK_SLOT,
    PANEL_STACK_TITLE,
} from './panelStackClasses';

/**
 * One panel of a `PanelStack`, private to it. Its header and the caller's content are one element,
 * which keeps its nodes wherever the stack puts it.
 */
const props = defineProps<StackPanelProps>();
const emit = defineEmits<{
    minimise: [];
    enlarge: [enlarged: boolean];
    close: [button: HTMLElement];
}>();

const titleId = useId();
const content = useTemplateRef<HTMLElement>('content');
onMounted(() => props.session.enter(props.id, content.value!));
onBeforeUnmount(() => props.session.leave(props.id));
// Its place in the row stays free while it is enlarged, except on a phone, which has no row.
const away = computed(() => !props.open || (props.enlarged && props.phone));
</script>

<template>
    <div
        data-slot="panel-stack-panel"
        :data-panel="id"
        role="dialog"
        :aria-labelledby="titleId"
        tabindex="-1"
        :hidden="away || undefined"
        :class="cn(PANEL_STACK_PANEL, away ? 'hidden' : enlarged && 'invisible')"
    >
        <div data-slot="panel-stack-slot" :class="PANEL_STACK_SLOT">
            <div ref="content" data-slot="panel-stack-content" :class="PANEL_STACK_CONTENT">
                <div data-slot="panel-stack-head" :class="PANEL_STACK_HEAD">
                    <span :id="titleId" data-slot="panel-stack-title" :class="PANEL_STACK_TITLE">{{
                        title
                    }}</span>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        tooltip
                        :aria-label="formatLabel(labels.panelStackMinimise, { title })"
                        data-testid="panel-stack-minimise"
                        :class="PANEL_STACK_CONTROL"
                        @click="emit('minimise')"
                    >
                        <MinusIcon />
                    </Button>
                    <Button
                        v-if="!phone"
                        variant="ghost"
                        size="icon-sm"
                        tooltip
                        :aria-label="
                            formatLabel(
                                enlarged ? labels.panelStackShrink : labels.panelStackEnlarge,
                                { title },
                            )
                        "
                        data-testid="panel-stack-enlarge"
                        :class="PANEL_STACK_CONTROL"
                        @click="emit('enlarge', !enlarged)"
                    >
                        <ShrinkIcon v-if="enlarged" />
                        <EnlargeIcon v-else />
                    </Button>
                    <Button
                        variant="ghost"
                        size="icon-sm"
                        tooltip
                        :aria-label="formatLabel(labels.panelStackClose, { title })"
                        data-testid="panel-stack-close"
                        :class="PANEL_STACK_CONTROL"
                        @click="
                            (event: MouseEvent) => emit('close', event.currentTarget as HTMLElement)
                        "
                    >
                        <XIcon />
                    </Button>
                </div>
                <div data-slot="panel-stack-body" :class="PANEL_STACK_BODY"><slot /></div>
            </div>
        </div>
    </div>
</template>

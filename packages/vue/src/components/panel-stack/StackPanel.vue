<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { onBeforeUnmount, onMounted, useId, useTemplateRef } from 'vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { MinusIcon, XIcon } from '../icon';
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
const emit = defineEmits<{ minimise: []; close: [button: HTMLElement] }>();

const titleId = useId();
const content = useTemplateRef<HTMLElement>('content');
onMounted(() => props.session.enter(props.id, content.value!));
onBeforeUnmount(() => props.session.leave(props.id));
</script>

<template>
    <div
        data-slot="panel-stack-panel"
        :data-panel="id"
        role="dialog"
        :aria-labelledby="titleId"
        tabindex="-1"
        :hidden="!open || undefined"
        :class="cn(PANEL_STACK_PANEL, !open && 'hidden')"
    >
        <div data-slot="panel-stack-slot" :class="PANEL_STACK_SLOT">
            <div ref="content" data-slot="panel-stack-content" :class="PANEL_STACK_CONTENT">
                <div data-slot="panel-stack-head" :class="PANEL_STACK_HEAD">
                    <span :id="titleId" :class="PANEL_STACK_TITLE">{{ title }}</span>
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

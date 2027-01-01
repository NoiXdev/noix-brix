<script setup lang="ts">
import { ariaShortcut, shortcutKeys } from '@noix-dev/brix-core';
import { h, type Component, type FunctionalComponent } from 'vue';
import type { ButtonPassThrough } from '../../lib/passThrough';
import { Button } from '../button';
import { Keycap } from '../keycap';
import { Tooltip } from '../tooltip';

/**
 * One button of the rich editor's toolbar, private to the family: the ghost button, named by
 * `label`, with a tooltip that shows that name on hover and on keyboard focus, and beside it the
 * keys that do the same in the text. The keys are said through `aria-keyshortcuts`. A button with a
 * `disabledReason` shows the reason instead. A natively disabled one takes no pointer and no focus,
 * so its tooltip never opens.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            label: string;
            /** The editor's own shortcut for it, as `shortcutKeys` reads it; only once the editor runs. */
            shortcut?: string;
            /** The menu's trigger, where the button opens a menu. Handed in, so that this draws no menu. */
            trigger?: Component;
            size?: 'icon-sm' | 'sm';
            disabledReason?: string;
        } & /* @vue-ignore */ ButtonPassThrough
    >(),
    { shortcut: undefined, trigger: undefined, size: 'icon-sm', disabledReason: undefined },
);

/**
 * The button itself. The tooltip adds its own id to the `aria-describedby` of its trigger while it
 * is open; the button leaves that out, because the tooltip repeats the button's name.
 */
const Tool: FunctionalComponent = (_own, { attrs, slots }) => {
    const rest = { ...attrs };
    delete rest['aria-describedby'];
    return h(
        Button,
        {
            ...rest,
            type: 'button',
            variant: 'ghost',
            size: props.size,
            disabledReason: props.disabledReason,
            'aria-label': props.label,
            'aria-keyshortcuts':
                props.shortcut === undefined ? undefined : ariaShortcut(props.shortcut),
        },
        slots,
    );
};
Tool.inheritAttrs = false;
</script>

<template>
    <Tooltip :disabled="props.disabledReason !== undefined">
        <template #trigger>
            <component :is="props.trigger" v-if="props.trigger" as-child>
                <Tool v-bind="$attrs"><slot /></Tool>
            </component>
            <Tool v-else v-bind="$attrs"><slot /></Tool>
        </template>
        <template #content>
            <span class="inline-flex items-center gap-2"
                >{{ props.label
                }}<Keycap v-if="props.shortcut !== undefined" :keys="shortcutKeys(props.shortcut)"
            /></span>
        </template>
    </Tooltip>
</template>

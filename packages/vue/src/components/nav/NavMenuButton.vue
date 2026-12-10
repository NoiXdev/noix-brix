<script setup lang="ts">
import { formatLabel, isNavCount } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, useAttrs, useId } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { MenuIcon } from '../icon';
import { navMenuButtonClass, navMenuDotClass } from './navClasses';

/**
 * The top bar's menu button, which opens a `NavSidebar` drawer: a ghost icon button with the menu
 * glyph. It owns no open state: bind `aria-expanded` and the click yourself, as for any button;
 * attributes and listeners land on the button.
 *
 * `waiting` is what waits in the menu: the column's `update:waiting` with the object door, or,
 * because a shut markup drawer cannot report, the consumer's own sum (core's `navCountTotal` over
 * their data). Above 0 the button draws an 8px `--destructive` dot on a 2px `--background` ring,
 * which is `aria-hidden`, and says the number in words as its accessible DESCRIPTION, "3 waiting"
 * (`navMenuWaiting`), from a hidden element its `aria-describedby` names. The NAME is a consumer's
 * `aria-label`, else "Menu" (`navMenu`), so neither replaces the other: a consumer's
 * `aria-describedby` is kept and the waiting words follow it. The React button does the same. A
 * value of 0 or less, or one that is not a finite number, draws no dot and describes nothing.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<{
    /** What waits in the menu. Above 0 the button carries a dot and says the number. */
    waiting?: number;
    class?: HTMLAttributes['class'];
}>();

const labels = useUiLabels();
const attrs = useAttrs();
const descriptionId = useId();
const shown = computed(() => isNavCount(props.waiting));
// Functions called on render: attrs are not reactive.
function name(): string {
    const own = attrs['aria-label'];
    return typeof own === 'string' && own.trim() ? own : labels.value.navMenu;
}
function describedBy(): string | undefined {
    const own = attrs['aria-describedby'];
    const ids = [typeof own === 'string' ? own.trim() : '', shown.value ? descriptionId : ''];
    return ids.filter(Boolean).join(' ') || undefined;
}
</script>

<template>
    <Button
        v-bind="$attrs"
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="name()"
        :aria-describedby="describedBy()"
        :class="cn(navMenuButtonClass, props.class)"
    >
        <MenuIcon />
        <span v-if="shown" aria-hidden="true" :class="navMenuDotClass" />
        <span v-if="shown" :id="descriptionId" hidden>{{
            formatLabel(labels.navMenuWaiting, { count: waiting! })
        }}</span>
    </Button>
</template>

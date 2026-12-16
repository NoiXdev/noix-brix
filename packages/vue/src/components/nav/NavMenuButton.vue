<script setup lang="ts">
import { formatLabel, isNavCount, NAV_LABELS } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed, useAttrs } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { MenuIcon } from '../icon';
import { navMenuButtonClass, navMenuDotClass } from './navClasses';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

/**
 * The top bar's menu button, which opens a `NavSidebar` drawer: a ghost icon button with the menu
 * glyph. It owns no open state: bind `aria-expanded` and the click yourself, as for any button;
 * attributes and listeners land on the button.
 *
 * `waiting` is what waits in the menu: the column's `update:waiting` with the object door, or,
 * because a shut markup drawer cannot report, the consumer's own sum (core's `navCountTotal` over
 * their data). Above 0 the button draws an 8px `--destructive` dot on a 2px `--background` ring,
 * which is `aria-hidden`, and says the number in words at the end of its accessible NAME, "Menu, 3
 * waiting": a consumer's `aria-label`, else "Menu" (`navMenu`), then the waiting words
 * (`navMenuWaiting`), so neither replaces the other. The name rather than a description, because a
 * phone's screen reader always reads a name. A consumer's `aria-describedby` passes through as it
 * is, and the button keeps its own `data-slot`. The React button does the same. A value of 0 or
 * less, or one that is not a finite number, draws no dot and adds nothing to the name.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /** What waits in the menu. Above 0 the button carries a dot and says the number. */
        waiting?: number;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'type'>
>();

const labels = useFamilyLabels(NAV_LABELS);
const attrs = useAttrs();
const shown = computed(() => isNavCount(props.waiting));
// Functions called on render: attrs are not reactive.
function name(): string {
    const own = attrs['aria-label'];
    const base = typeof own === 'string' && own.trim() ? own : labels.value.navMenu;
    if (!shown.value) return base;
    return `${base}, ${formatLabel(labels.value.navMenuWaiting, { count: props.waiting! })}`;
}
/** The consumer's attributes but `data-slot`, which stays the button's own. */
function passed(): Record<string, unknown> {
    const rest: Record<string, unknown> = { ...attrs };
    delete rest['data-slot'];
    return rest;
}
</script>

<template>
    <Button
        v-bind="passed()"
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="name()"
        :class="cn(navMenuButtonClass, props.class)"
    >
        <MenuIcon />
        <span v-if="shown" aria-hidden="true" :class="navMenuDotClass" />
    </Button>
</template>

<script setup lang="ts">
import { formatLabel, isNavCount } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';
import { computed } from 'vue';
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
 * `waiting` is what waits in the menu (the column's `update:waiting`, or core's
 * `navCountTotal`). Above 0 the button draws an 8px `--destructive` dot on a 2px `--background`
 * ring, which is `aria-hidden`, and its name says the number in words: "Menu, 3 waiting"
 * (`navMenuWaiting`); otherwise it is named "Menu" (`navMenu`). A value of 0 or less, or one that
 * is not a finite number, draws no dot.
 */
const props = defineProps<{
    /** What waits in the menu. Above 0 the button carries a dot and says the number. */
    waiting?: number;
    class?: HTMLAttributes['class'];
}>();

const labels = useUiLabels();
const shown = computed(() => isNavCount(props.waiting));
const name = computed(() =>
    shown.value
        ? formatLabel(labels.value.navMenuWaiting, { count: props.waiting! })
        : labels.value.navMenu,
);
</script>

<template>
    <Button
        type="button"
        variant="ghost"
        size="icon"
        :aria-label="name"
        :class="cn(navMenuButtonClass, props.class)"
    >
        <MenuIcon />
        <span v-if="shown" aria-hidden="true" :class="navMenuDotClass" />
    </Button>
</template>

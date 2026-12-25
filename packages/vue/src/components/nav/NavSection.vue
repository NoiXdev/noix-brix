<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { computed, inject, provide, ref, useSlots } from 'vue';
import { cn } from '../../lib/cn';
import {
    navSectionClass,
    navSectionDotClass,
    navSectionHeadClass,
    navSectionRailSepClass,
    navSectionTitleClass,
} from './navClasses';
import { NAV_COLLAPSED, NAV_DEPTH } from './navRegistry';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A band of the navigation column: an uppercase header over the rows and groups it holds.
 *
 * `accent` is an open string, never a union, for the reason `Section` gives: a fixed list would
 * bake one theme's vocabulary into a package whose premise is interchangeable themes. The
 * component only puts the trimmed name on a `data-brix-accent` attribute of its root and reads no
 * colour itself; the theme decides what the name means (kingfisher ships accent sets, so only
 * there does the name change a colour; under the other themes every name draws the brand). A
 * blank or whitespace-only name is no accent, so it never renders `data-brix-accent=""`, which
 * `[data-brix-accent]` would match. The dot is drawn only under an accent.
 *
 * WHAT ACCENT SETS GUARANTEE. The bar beside the current row reads `--accent-base`. Both inks of
 * a row (`--primary-on-wash` current, `--sidebar-foreground` resting) are gated at 4.5:1, and
 * since 2026-12-25 the repository's gate walks kingfisher's accent sets too
 * (`packages/tokens/tests/accent-sets.test.ts`), so the bar and the current row's ink are
 * measured inside an accented section. The exported `checkTheme` does not walk sets. Figures
 * below were taken from the declared values with `packages/tokens/src/contrast.ts`, each column
 * on the path its own contract entry is read by: the bar is an INDICATOR, so the ink is washed
 * over its ground and the ground is passed raw, and the ink is a PAIR, so the ground is washed
 * too (a set rebinds the ink, not `--sidebar-accent`, so the ground stays the theme's). The two
 * paths differ in the third decimal where a theme writes `oklch`, which is what kingfisher does
 * for `--sidebar`: an earlier revision read the bar on the pair path and had two of its six
 * figures a hundredth high. They are not a gate's output and will not follow a later edit:
 *
 *            bar on the column (floor 3)    current row's ink (floor 4.5)
 *   teal     light 8.95   dark 12.11        light 8.57   dark 10.23
 *   amber    light 3.61   dark  7.91        light 6.51   dark  6.69
 *   indigo   light 7.17   dark  8.99        light 6.87   dark  7.59
 *
 * None of the twelve is under its floor. Amber's bar in light mode read 2.91 until the owner's
 * palette decision of 2026-12-25 bound it to `#d4621f`; the current row is said by its ink as
 * well as by the bar all the same, and it reads 6.51 at that spot. That
 * is `NavItem`'s doing; this component's part is to draw no colour of its own, so nothing here
 * can cut across it, and the test scans this file's source to hold it to that.
 *
 * The section resets depth to 0, so its rows read depth 0 even when it sits inside a group. It
 * provides no registry: a row inside it registers with whatever group encloses the section, so a
 * shut group still names the current page it holds. With no group around, a row registers nowhere.
 *
 * In a rail there is no room for a header: the band draws a separator in its place and keeps its
 * title as visually hidden text.
 *
 * The title is the `#title` slot when given and otherwise the `title` prop; with neither there
 * is no header element at all.
 *
 * @slot title - - The band's title, in place of the `title` text: a node that holds more.
 * @slot default - - The rows and groups the band holds.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /** The band's title, drawn as its uppercase header. */
        title?: string;
        /** An accent name, put on a `data-brix-accent` attribute for the theme to read. */
        accent?: string;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
>();

const slots = useSlots();
const accent = computed(() => props.accent?.trim() || undefined);
const hasTitle = computed(() => !!slots.title || !!props.title?.trim());

const collapsed = inject(NAV_COLLAPSED, ref(false));

provide(NAV_DEPTH, ref(0));
</script>

<template>
    <div
        v-bind="$attrs"
        data-slot="nav-section"
        :data-brix-accent="accent"
        :class="cn(navSectionClass, props.class)"
    >
        <template v-if="hasTitle && collapsed">
            <div
                data-slot="nav-section-rail-sep"
                aria-hidden="true"
                :class="navSectionRailSepClass"
            />
            <span class="sr-only"
                ><slot name="title">{{ title }}</slot></span
            >
        </template>
        <div v-else-if="hasTitle" data-slot="nav-section-header" :class="navSectionHeadClass">
            <span
                v-if="accent"
                data-slot="nav-section-dot"
                aria-hidden="true"
                :class="navSectionDotClass"
            />
            <span data-slot="nav-section-title" :class="navSectionTitleClass"
                ><slot name="title">{{ title }}</slot></span
            >
        </div>
        <slot />
    </div>
</template>

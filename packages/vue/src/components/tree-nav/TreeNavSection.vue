<script setup lang="ts">
import { TREE_NAV_LABELS, formatLabel } from '@noix-dev/brix-core';
import type { HTMLAttributes, Ref } from 'vue';
import { computed, inject, provide, ref, shallowRef, useId } from 'vue';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import NavSection from '../nav/NavSection.vue';
import {
    navCountClass,
    navCountToneClass,
    navSectionHeadClass,
    navSectionTitleClass,
} from '../nav/navClasses';
import { NAV_COLLAPSED, NAV_COUNT_CAP } from '../nav/navRegistry';
import {
    TREE_NAV_SECTION_BUTTON,
    TREE_NAV_SECTION_CARET,
    TREE_NAV_SECTION_HEAD,
    TREE_NAV_SECTION_TITLE_HOVER,
    TREE_NAV_TOGGLE_GLYPH,
    TREE_NAV_TOGGLE_OPEN,
    TREE_NAV_TOGGLE_SHUT,
} from './treeNavClasses';
import { TREE_NAV_SECTION, type TreeNavTotal } from './treeNavContext';

/**
 * One tree under its heading, one per account: the navigation section's band, whose title names
 * the tree. With `collapsible` the heading is a button that shuts and opens the tree (`shut`, the
 * caller's model), says so with `aria-expanded`, and while the section is shut draws the sum of
 * every count in its tree, capped as a row's count is by the column's `countCap` (else 99), which a
 * screen reader hears in full with the `treeNavSectionSum` label. A shut
 * section keeps its tree mounted and hidden, so its counts still reach the heading and the column.
 *
 * It is drawn as a `NavSection`, so the rail's separator between bands and an accent hold: in the
 * rail the heading is the band's separator and a hidden title, and `collapsible` is ignored there.
 *
 * @slot default - - The section's `TreeNav`.
 */
defineOptions({ inheritAttrs: false });

const props = defineProps<
    {
        /** The heading, and the tree's name. */
        title: string;
        /** Whether the heading shuts and opens the tree. */
        collapsible?: boolean;
        class?: HTMLAttributes['class'];
    } & /* @vue-ignore */ Omit<ElementPassThrough, 'title'>
>();

/** Whether a collapsible section is shut. */
const shut = defineModel<boolean>('shut', { default: false });

const labels = useFamilyLabels(TREE_NAV_LABELS);
const collapsed = inject(NAV_COLLAPSED, ref(false));
const columnCap = inject(NAV_COUNT_CAP, ref(undefined));
const id = useId();
const headingId = `${id}-head`;
const bodyId = `${id}-body`;

const button = computed(() => props.collapsible && !collapsed.value);
const hidden = computed(() => button.value && shut.value);

const totals = shallowRef<Readonly<Ref<TreeNavTotal>>[]>([]);
const total = computed<TreeNavTotal>(() => {
    let count = 0;
    let danger = false;
    for (const each of totals.value) {
        count += each.value.count;
        danger ||= each.value.count > 0 && each.value.tone === 'danger';
    }
    return { count, tone: danger ? 'danger' : 'neutral' };
});

const cap = computed(() => columnCap.value ?? 99);
const shownSum = computed(() =>
    total.value.count > cap.value ? `${cap.value}+` : String(total.value.count),
);

provide(TREE_NAV_SECTION, {
    headingId: computed(() => (collapsed.value ? undefined : headingId)),
    title: computed(() => props.title),
    register(each) {
        totals.value = [...totals.value, each];
        return () => {
            totals.value = totals.value.filter((other) => other !== each);
        };
    },
});

// A function of the state rather than a computed over the model: the model's name is a string,
// which the parity check would read as a class word were the model the condition here.
function caretClass(isShut: boolean): string {
    return cn(TREE_NAV_TOGGLE_GLYPH, isShut ? TREE_NAV_TOGGLE_SHUT : TREE_NAV_TOGGLE_OPEN);
}

function toggle(): void {
    shut.value = !shut.value;
}
</script>

<template>
    <NavSection v-bind="$attrs" :title="collapsed ? title : undefined" :class="props.class">
        <template v-if="!collapsed">
            <button
                v-if="button"
                type="button"
                data-slot="tree-nav-section-head"
                :aria-expanded="!shut"
                :aria-controls="bodyId"
                :class="cn(TREE_NAV_SECTION_HEAD, TREE_NAV_SECTION_BUTTON)"
                @click="toggle"
            >
                <span
                    :id="headingId"
                    data-slot="tree-nav-section-title"
                    :class="cn(navSectionTitleClass, TREE_NAV_SECTION_TITLE_HOVER)"
                    >{{ title }}</span
                >
                <span
                    aria-hidden="true"
                    data-slot="tree-nav-section-caret"
                    :class="TREE_NAV_SECTION_CARET"
                >
                    <span :class="caretClass(shut)"
                        ><CaretGlyph direction="right" stroke-width="2.4" class="size-3"
                    /></span>
                </span>
                <template v-if="shut && total.count > 0">
                    <span
                        aria-hidden="true"
                        data-slot="tree-nav-section-count"
                        :class="cn(navCountClass, navCountToneClass[total.tone])"
                        >{{ shownSum }}</span
                    >
                    <span class="sr-only">{{
                        formatLabel(labels.treeNavSectionSum, { count: total.count })
                    }}</span>
                </template>
            </button>
            <div v-else data-slot="tree-nav-section-head" :class="navSectionHeadClass">
                <span
                    :id="headingId"
                    data-slot="tree-nav-section-title"
                    :class="navSectionTitleClass"
                    >{{ title }}</span
                >
            </div>
        </template>
        <div :id="bodyId" data-slot="tree-nav-section-body" :hidden="hidden || undefined">
            <slot />
        </div>
    </NavSection>
</template>

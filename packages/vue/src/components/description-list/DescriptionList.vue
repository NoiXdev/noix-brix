<script setup lang="ts">
import { DESCRIPTION_LIST_LABELS, formatLabel } from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, onMounted, onUpdated, reactive, useSlots } from 'vue';
import type { FunctionalComponent, VNode } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { BreakText } from '../../lib/BreakText';
import { cn } from '../../lib/cn';
import CutText from '../../lib/CutText.vue';
import { hasContent } from '../../lib/slotContent';
import { CopyButton } from '../copy';
import { Tooltip } from '../tooltip';
import {
    DESCRIPTION_COLUMNS,
    DESCRIPTION_COLUMNS_ITEM,
    DESCRIPTION_COLUMNS_TERM,
    DESCRIPTION_COPY,
    DESCRIPTION_DETAILS,
    DESCRIPTION_DETAILS_WRAP,
    DESCRIPTION_EMPTY,
    DESCRIPTION_INLINE,
    DESCRIPTION_INLINE_ITEM,
    DESCRIPTION_INLINE_TERM,
    DESCRIPTION_ROOT,
    DESCRIPTION_SR_ONLY,
    DESCRIPTION_STACKED,
    DESCRIPTION_STACKED_2,
    DESCRIPTION_STACKED_3,
    DESCRIPTION_STACKED_ITEM,
    DESCRIPTION_STACKED_TERM,
    DESCRIPTION_VALUE,
    DESCRIPTION_VALUE_MONO,
    DESCRIPTION_VALUE_WRAP,
} from './descriptionClasses';
import { valueText, type DescriptionItem } from './descriptionItem';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { DescriptionListProps } from './props';

/**
 * Label and value facts as a real description list: a `dl` whose pairs are `div`s of a `dt` and a
 * `dd`. Three layouts. `stacked` puts the label above the value and is the `record-fields` slot the
 * page density rules already shape, so `compact` and `dense` reach it with no rule of its own;
 * `columns` counts one, two or three columns by the width of the list's own container (22rem and
 * 36rem), never by the window's. `columns` puts the label left and the value right with a hairline
 * between rows, ignores page density, and falls back to stacked under 22rem of container width (a
 * container query cannot take a runtime value, so that width is fixed). `inline` puts pair after
 * pair on one line that wraps, for a few facts in a page header: the label beside its value, 6px
 * inside a pair and 20px between two. It ignores page density and `columns`. A pair is never wider
 * than the line, so a long value is cut there as in the other layouts.
 *
 * A string is drawn as it is, a number, bigint or boolean through `String()`. An empty value
 * (`null`, `undefined` or an empty string) prints a dash that assistive technology reads as "Not
 * set", and so does any other kind (an object, a `Date`, a function, a symbol): it is never
 * drawn and never throws. A long value is cut with an ellipsis on one line. Only while it is
 * actually cut, measured after mount and whenever the value's size changes, the value is a tab
 * stop and the trigger of a tooltip that holds the whole text, on focus and on hover. While the
 * value is cut the tooltip neither names nor describes it: the value is whole in the document and
 * reads as its own text, and either would be a second reading or a name its element may not carry. A value that
 * fits is neither focusable nor a tooltip trigger, and draws no hidden copy of its text. A value given through the `value` slot is drawn as
 * given: it is not measured and has no tooltip; a slot that renders nothing falls back to the text.
 *
 * `wrap`, on the list or on one item (the item's wins, in both directions), lets a value drawn as
 * text wrap onto as many lines as it needs, broken anywhere a run without spaces would overflow,
 * instead of being cut. A wrapped value is never cut, so it is not measured, takes no tooltip and
 * is no tab stop; its row aligns to the start, so the copy button stays beside the first line. It
 * carries `data-wrap`, which the touch size reads to centre a one-line value on its copy button as
 * the unwrapped value is. A slot value is left as the caller drew it.
 *
 * `mono` on an item draws its text in the monospace face, for an identifier or a path, and wraps it
 * as `wrap` does; `wrap: false` beside it keeps one line, cut. The size stays the list's own, so the
 * page density still reaches it.
 *
 * `copy` draws a copy button after a value that is drawn as text (also beside a slot value),
 * named from the label ("Copy frame number"); `copyValue` is what it copies instead of the drawn
 * text. A failed copy says only that copying did not work: the button selects nothing, so it names
 * no keys.
 *
 * Nothing in the family listens for a consumer's events: `class` and any other attribute land on
 * the root.
 *
 * @slot value - - Replaces the drawn value of one item; takes `{ item, index }`.
 */
const props = withDefaults(
    defineProps<DescriptionListProps & /* @vue-ignore */ ElementPassThrough>(),
    { layout: 'stacked', columns: 1, wrap: false, class: undefined },
);

const slots = useSlots();
const labels = useFamilyLabels(DESCRIPTION_LIST_LABELS);

const keyOf = (item: DescriptionItem, index: number): string =>
    item.key ?? `${index}-${item.label}`;

const columned = computed(() => props.layout === 'columns');
const inline = computed(() => props.layout === 'inline');

const stackedClass = computed(() =>
    cn(
        DESCRIPTION_STACKED,
        props.columns === 2 && DESCRIPTION_STACKED_2,
        props.columns === 3 && DESCRIPTION_STACKED_3,
    ),
);

/** What the `value` slot draws for an item, or `null` when there is none or it renders nothing. */
function custom(item: DescriptionItem, index: number): VNode[] | null {
    const slot = slots.value;
    if (!slot) return null;
    let nodes: VNode[] = [];
    const filled = hasContent(() => (nodes = slot({ item, index })));
    return filled ? nodes : null;
}

const Nodes: FunctionalComponent<{ nodes: VNode[] }> = (p) => p.nodes;

const rows = () =>
    props.items.map((item, index) => ({
        item,
        key: keyOf(item, index),
        nodes: custom(item, index),
        text: valueText(item.value),
        wrap: item.wrap ?? (item.mono || props.wrap),
    }));

// Which values are cut. The elements are found by ref callbacks and watched by one observer, so
// the check runs after mount, after every render (the text may change at the same width) and
// whenever a value's size changes.
const cut = reactive(new Set<string>());
const elements = new Map<string, HTMLElement>();
const watched = new Set<Element>();
let observer: ResizeObserver | undefined;

function measure(key: string, el: HTMLElement): void {
    if (el.scrollWidth > el.clientWidth) cut.add(key);
    else cut.delete(key);
}
function measureAll(): void {
    elements.forEach((el, key) => measure(key, el));
}
function track(key: string, ref: unknown): void {
    const el = (ref as { $el?: unknown } | null)?.$el;
    if (!(el instanceof HTMLElement)) {
        // The element left (Vue calls a function ref with null only when its element unmounts).
        // It is not unobserved here: `release` runs once the render is done and stops watching
        // every element no key holds any more.
        elements.delete(key);
        cut.delete(key);
        return;
    }
    elements.set(key, el);
    if (typeof ResizeObserver !== 'undefined' && !watched.has(el)) {
        observer ??= new ResizeObserver(measureAll);
        observer.observe(el);
        watched.add(el);
    }
}
/** Stops watching the elements no key holds any more: replaced by another, or gone. */
function release(): void {
    const live = new Set<Element>(elements.values());
    for (const el of watched) {
        if (live.has(el)) continue;
        observer?.unobserve(el);
        watched.delete(el);
    }
}
onMounted(measureAll);
onUpdated(() => {
    release();
    measureAll();
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
    <div data-slot="description-list" :class="cn(!inline && DESCRIPTION_ROOT, props.class)">
        <dl
            :data-slot="
                inline ? 'description-inline' : columned ? 'description-rows' : 'record-fields'
            "
            :class="inline ? DESCRIPTION_INLINE : columned ? DESCRIPTION_COLUMNS : stackedClass"
        >
            <div
                v-for="row in rows()"
                :key="row.key"
                data-slot="description-item"
                :class="
                    inline
                        ? DESCRIPTION_INLINE_ITEM
                        : columned
                          ? DESCRIPTION_COLUMNS_ITEM
                          : DESCRIPTION_STACKED_ITEM
                "
            >
                <dt
                    data-slot="description-term"
                    :class="
                        inline
                            ? DESCRIPTION_INLINE_TERM
                            : columned
                              ? DESCRIPTION_COLUMNS_TERM
                              : DESCRIPTION_STACKED_TERM
                    "
                >
                    {{ row.item.label }}
                </dt>
                <dd
                    data-slot="description-details"
                    :class="
                        !row.nodes && row.text !== null && row.wrap
                            ? DESCRIPTION_DETAILS_WRAP
                            : DESCRIPTION_DETAILS
                    "
                >
                    <Nodes v-if="row.nodes" :nodes="row.nodes" />
                    <span
                        v-else-if="row.text === null"
                        data-slot="description-empty"
                        :class="DESCRIPTION_EMPTY"
                        ><span aria-hidden="true">—</span
                        ><span :class="DESCRIPTION_SR_ONLY">{{
                            labels.descriptionEmpty
                        }}</span></span
                    >
                    <span
                        v-else-if="row.wrap"
                        data-slot="description-value"
                        data-wrap=""
                        :class="cn(DESCRIPTION_VALUE_WRAP, row.item.mono && DESCRIPTION_VALUE_MONO)"
                        ><BreakText v-if="row.item.mono" :text="row.text" /><template v-else>{{
                            row.text
                        }}</template></span
                    >
                    <Tooltip v-else :disabled="!cut.has(row.key)">
                        <template #trigger>
                            <CutText
                                :ref="(el) => track(row.key, el)"
                                data-slot="description-value"
                                :tabindex="cut.has(row.key) ? 0 : undefined"
                                :class="
                                    cn(DESCRIPTION_VALUE, row.item.mono && DESCRIPTION_VALUE_MONO)
                                "
                                >{{ row.text }}</CutText
                            >
                        </template>
                        <template #content>{{ row.text }}</template>
                    </Tooltip>
                    <CopyButton
                        v-if="row.item.copy && row.text !== null"
                        size="xs"
                        :value="row.item.copyValue ?? row.text"
                        :label="formatLabel(labels.descriptionCopy, { label: row.item.label })"
                        :class="DESCRIPTION_COPY"
                    />
                </dd>
            </div>
        </dl>
    </div>
</template>

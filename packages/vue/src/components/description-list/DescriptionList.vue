<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, onMounted, onUpdated, reactive, useSlots } from 'vue';
import type { FunctionalComponent, HTMLAttributes, VNode } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { CopyButton } from '../copy';
import { Tooltip } from '../tooltip';
import {
    DESCRIPTION_COLUMNS,
    DESCRIPTION_COLUMNS_ITEM,
    DESCRIPTION_COLUMNS_TERM,
    DESCRIPTION_COPY,
    DESCRIPTION_DETAILS,
    DESCRIPTION_EMPTY,
    DESCRIPTION_ROOT,
    DESCRIPTION_SR_ONLY,
    DESCRIPTION_STACKED,
    DESCRIPTION_STACKED_2,
    DESCRIPTION_STACKED_3,
    DESCRIPTION_STACKED_ITEM,
    DESCRIPTION_STACKED_TERM,
    DESCRIPTION_VALUE,
} from './descriptionClasses';
import type { DescriptionItem } from './descriptionItem';

/**
 * Label and value facts as a real description list: a `dl` whose pairs are `div`s of a `dt` and a
 * `dd`. Two layouts. `stacked` puts the label above the value and is the `record-fields` slot the
 * page density rules already shape, so `compact` and `dense` reach it with no rule of its own;
 * `columns` counts one, two or three columns by the width of the list's own container (22rem and
 * 36rem), never by the window's. `columns` puts the label left and the value right with a hairline
 * between rows, ignores page density, and falls back to stacked under 22rem of container width (a
 * container query cannot take a runtime value, so that width is fixed).
 *
 * An empty value (`null`, `undefined` or an empty string) prints a dash that assistive technology
 * reads as "Not set". A long value is cut with an ellipsis on one line. Only while it is actually
 * cut, measured after mount and whenever the value's size changes, the value is a tab stop and the
 * trigger of a tooltip that holds the whole text, on focus and on hover. While the value is cut the
 * tooltip names it rather than describing it (`as="label"`): the value already reads as its own
 * text, and a description would have a screen reader say it twice. A value that fits has no
 * tooltip and draws no hidden copy of its text. A value that fits is
 * neither focusable nor a tooltip trigger. A value given through the `value` slot is drawn as
 * given: it is not measured and has no tooltip; a slot that renders nothing falls back to the text.
 *
 * `copy` draws a copy button after a non-empty string value (also beside a slot value), named
 * from the label ("Copy frame number"); `copyValue` is what it copies instead of the value.
 *
 * Nothing in the family listens for a consumer's events: `class` and any other attribute land on
 * the root.
 *
 * @slot value - - Replaces the drawn value of one item; takes `{ item, index }`.
 */
const props = withDefaults(
    defineProps<{
        /** The facts, in order. */
        items: DescriptionItem[];
        /** `stacked` puts a label above its value; `columns` puts it left of it. */
        layout?: 'stacked' | 'columns';
        /** How many columns the stacked list draws when its container is wide enough. */
        columns?: 1 | 2 | 3;
        /** Merged over the root's own classes, through `tailwind-merge`. */
        class?: HTMLAttributes['class'];
    }>(),
    { layout: 'stacked', columns: 1, class: undefined },
);

const slots = useSlots();
const labels = useUiLabels();

const isEmpty = (item: DescriptionItem): boolean => item.value == null || item.value === '';
const keyOf = (item: DescriptionItem, index: number): string =>
    item.key ?? `${index}-${item.label}`;

const columned = computed(() => props.layout === 'columns');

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
        copyText: typeof item.value === 'string' && item.value !== '' && item.copy,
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
function track(key: string, el: unknown): void {
    if (!(el instanceof HTMLElement)) {
        // Not unobserved here: a render calls the old ref with null and the new one with the same
        // element straight after. `release` runs once the render is done.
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
    <div data-slot="description-list" :class="cn(DESCRIPTION_ROOT, props.class)">
        <dl
            :data-slot="columned ? 'description-rows' : 'record-fields'"
            :class="columned ? DESCRIPTION_COLUMNS : stackedClass"
        >
            <div
                v-for="row in rows()"
                :key="row.key"
                data-slot="description-item"
                :class="
                    props.layout === 'columns' ? DESCRIPTION_COLUMNS_ITEM : DESCRIPTION_STACKED_ITEM
                "
            >
                <dt
                    data-slot="description-term"
                    :class="
                        props.layout === 'columns'
                            ? DESCRIPTION_COLUMNS_TERM
                            : DESCRIPTION_STACKED_TERM
                    "
                >
                    {{ row.item.label }}
                </dt>
                <dd data-slot="description-details" :class="DESCRIPTION_DETAILS">
                    <Nodes v-if="row.nodes" :nodes="row.nodes" />
                    <span
                        v-else-if="isEmpty(row.item)"
                        data-slot="description-empty"
                        :class="DESCRIPTION_EMPTY"
                        ><span aria-hidden="true">—</span
                        ><span :class="DESCRIPTION_SR_ONLY">{{
                            labels.descriptionEmpty
                        }}</span></span
                    >
                    <Tooltip
                        v-else
                        :as="cut.has(row.key) ? 'label' : 'description'"
                        :disabled="!cut.has(row.key)"
                    >
                        <template #trigger>
                            <span
                                :ref="(el) => track(row.key, el)"
                                data-slot="description-value"
                                :tabindex="cut.has(row.key) ? 0 : undefined"
                                :class="DESCRIPTION_VALUE"
                                >{{ row.item.value }}</span
                            >
                        </template>
                        <template #content>{{ row.item.value }}</template>
                    </Tooltip>
                    <CopyButton
                        v-if="row.copyText"
                        size="xs"
                        :value="row.item.copyValue ?? row.item.value ?? undefined"
                        :label="formatLabel(labels.descriptionCopy, { label: row.item.label })"
                        :class="DESCRIPTION_COPY"
                    />
                </dd>
            </div>
        </dl>
    </div>
</template>

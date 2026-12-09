<script setup lang="ts">
import { formatLabel } from '@noix-dev/brix-core';
import {
    computed,
    onBeforeUnmount,
    onBeforeUpdate,
    onMounted,
    onUpdated,
    reactive,
    useSlots,
} from 'vue';
import type { FunctionalComponent, HTMLAttributes, VNode } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { ArrowRightIcon } from '../icon';
import {
    CHANGE_AFTER,
    CHANGE_ARROW,
    CHANGE_BEFORE,
    CHANGE_CHANGE,
    CHANGE_CLAMP,
    CHANGE_EMPTY,
    CHANGE_FIELD,
    CHANGE_KEPT,
    CHANGE_LIST_INLINE,
    CHANGE_LIST_ROWS,
    CHANGE_REST_INLINE,
    CHANGE_REST_ROWS,
    CHANGE_ROOT_INLINE,
    CHANGE_ROOT_ROWS,
    CHANGE_ROW_INLINE,
    CHANGE_ROW_ROWS,
    CHANGE_SEPARATOR,
    CHANGE_SR_ONLY,
    CHANGE_TOGGLE,
} from './changeClasses';
import { entryKey, isEmptyValue, isUnchanged } from './changeEntry';
import type { ChangeEntry, ChangeList } from './changeEntry';

/**
 * What a field was and what it is now, one row per field, for a history entry. The caller passes
 * values already formatted; nothing is diffed inside the family, not even inside a long text.
 *
 * It is a real description list: the field is the `dt`, the change is the `dd`, the old value a
 * `del` and the new one an `ins`. Nothing is told by colour alone: the old value is struck
 * through, an arrow separates the two, and hidden words from the label contract make it a
 * sentence for a screen reader ("Status: from Waiting for part to Ready"). A side with no value
 * (`null`, `undefined` or an empty string) is the word "empty" in italics, not a dash.
 *
 * An entry that did not change is not drawn: both sides empty, two equal strings, or a `list`
 * with nothing removed and nothing added. An entry with a `before` or `after` slot value is always
 * drawn. When nothing is left to draw the component renders no element at all. `limit` counts the
 * entries that are drawn, and the rest is a line, "and 2 more".
 *
 * A `list` is for a list-valued field and wins over `before` and `after`: kept items are plain,
 * removed ones are struck through with a minus and added ones are bold with a plus, each with a
 * hidden "removed" or "added" before it, separated by dots. It has no arrow, and the slots do not
 * apply to it.
 *
 * `layout="rows"` is the default: the field on the left (stacked above under 22rem of the
 * component's own width), the values on the right. A value that is cut to two lines, measured
 * after mount and whenever the value's size changes, gets a "Show more" button of its own that lifts
 * the cut; one that fits has none. `layout="inline"` is for a table cell: the field and its values
 * on one line, never cut.
 *
 * `class` and any other attribute land on the root. The family listens for nothing on the root;
 * the toggle is the one listener, on a part inside it.
 *
 * @slot before - - Replaces the drawn old value of one entry; takes `{ change, index }`, `index`
 * being the entry's place in `changes`. A slot that renders nothing falls back to the text.
 * @slot after - - Replaces the drawn new value of one entry; takes `{ change, index }`.
 */
const props = withDefaults(
    defineProps<{
        /** The changed fields, in order. */
        changes: ChangeEntry[];
        /** `rows` puts each field left of its values; `inline` runs them on one line. */
        layout?: 'rows' | 'inline';
        /** How many drawn entries to show; the rest becomes "and N more". All when unset. */
        limit?: number;
        /** Merged over the root's own classes, through `tailwind-merge`. */
        class?: HTMLAttributes['class'];
    }>(),
    { layout: 'rows', limit: undefined, class: undefined },
);

const slots = useSlots();
const labels = useUiLabels();
const inline = computed(() => props.layout === 'inline');

interface DrawnRow {
    key: string;
    entry: ChangeEntry;
    list: ChangeList | null;
    before: VNode[] | null;
    after: VNode[] | null;
    /** Only a string row of the rows form is cut to two lines. */
    clampable: boolean;
}

/** What a slot draws for an entry, or `null` when there is none or it renders nothing. */
function custom(name: 'before' | 'after', change: ChangeEntry, index: number): VNode[] | null {
    const slot = slots[name];
    if (!slot) return null;
    let nodes: VNode[] = [];
    const filled = hasContent(() => (nodes = slot({ change, index })));
    return filled ? nodes : null;
}

function build(): { rows: DrawnRow[]; rest: number } {
    const drawn: DrawnRow[] = [];
    props.changes.forEach((entry, index) => {
        const key = entryKey(entry, index);
        if (entry.list) {
            if (isUnchanged(entry)) return;
            drawn.push({
                key,
                entry,
                list: entry.list,
                before: null,
                after: null,
                clampable: false,
            });
            return;
        }
        const before = custom('before', entry, index);
        const after = custom('after', entry, index);
        if (!before && !after && isUnchanged(entry)) return;
        drawn.push({ key, entry, list: null, before, after, clampable: !inline.value });
    });
    const limit =
        props.limit === undefined || !Number.isFinite(props.limit)
            ? drawn.length
            : Math.max(0, Math.floor(props.limit));
    return { rows: drawn.slice(0, limit), rest: Math.max(0, drawn.length - limit) };
}

// The slots are called once per render: the root's `v-if` and the rows read the same result.
let built: ReturnType<typeof build> | undefined;
const view = () => (built ??= build());
onBeforeUpdate(() => {
    built = undefined;
});

const Nodes: FunctionalComponent<{ nodes: VNode[] }> = (p) => p.nodes;

const fromWord = (): string => `${labels.value.changeFrom} `;
const toWord = (): string => ` ${labels.value.changeTo} `;
const sign = (kind: 'removed' | 'added'): string => (kind === 'removed' ? '− ' : '+ ');
const word = (kind: 'removed' | 'added'): string =>
    `${kind === 'removed' ? labels.value.changeRemoved : labels.value.changeAdded} `;
const restText = (count: number): string => formatLabel(labels.value.changeRest, { count });

/** The items of a list change in the order they are drawn, each with how it is drawn. */
function listItems(list: ChangeList): { text: string; kind: 'kept' | 'removed' | 'added' }[] {
    return [
        ...(list.kept ?? []).map((text) => ({ text, kind: 'kept' as const })),
        ...(list.removed ?? []).map((text) => ({ text, kind: 'removed' as const })),
        ...(list.added ?? []).map((text) => ({ text, kind: 'added' as const })),
    ];
}

// Which values are cut, and which of those were lifted. The elements are found by ref callbacks
// and watched by one observer, so the check runs after mount, after every render and whenever a
// value's size changes. A value whose cut is lifted is not measured again: with the clamp off it
// always fits, and the toggle has to stay to put the cut back.
const cut = reactive(new Set<string>());
const expanded = reactive(new Set<string>());
const elements = new Map<string, HTMLElement>();
const watched = new Set<Element>();
let observer: ResizeObserver | undefined;

function measure(key: string, el: HTMLElement): void {
    if (expanded.has(key)) return;
    if (el.scrollHeight > el.clientHeight) cut.add(key);
    else cut.delete(key);
}
function measureAll(): void {
    elements.forEach((el, key) => measure(key, el));
}
function track(key: string, el: unknown, clampable: boolean): void {
    if (!clampable || !(el instanceof HTMLElement)) {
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
function toggle(key: string): void {
    if (expanded.has(key)) expanded.delete(key);
    else expanded.add(key);
}
onMounted(measureAll);
onUpdated(() => {
    release();
    measureAll();
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
    <div
        v-if="view().rows.length"
        data-slot="change-diff"
        :class="cn(inline ? CHANGE_ROOT_INLINE : CHANGE_ROOT_ROWS, props.class)"
    >
        <dl data-slot="change-diff-list" :class="inline ? CHANGE_LIST_INLINE : CHANGE_LIST_ROWS">
            <div
                v-for="row in view().rows"
                :key="row.key"
                data-slot="change-diff-row"
                :class="inline ? CHANGE_ROW_INLINE : CHANGE_ROW_ROWS"
            >
                <dt data-slot="change-diff-field" :class="CHANGE_FIELD">{{ row.entry.field }}</dt>
                <dd data-slot="change-diff-change" :class="CHANGE_CHANGE">
                    <span
                        :ref="(el) => track(row.key, el, row.clampable)"
                        data-slot="change-diff-values"
                        :class="row.clampable && !expanded.has(row.key) ? CHANGE_CLAMP : undefined"
                    >
                        <template v-if="row.list">
                            <template
                                v-for="(item, at) in listItems(row.list)"
                                :key="`${item.kind}-${at}`"
                            >
                                <template v-if="at > 0">
                                    <span aria-hidden="true" :class="CHANGE_SEPARATOR">·</span
                                    ><span :class="CHANGE_SR_ONLY">; </span>
                                </template>
                                <span v-if="item.kind === 'kept'" :class="CHANGE_KEPT">{{
                                    item.text
                                }}</span>
                                <del
                                    v-else-if="item.kind === 'removed'"
                                    data-slot="change-diff-before"
                                    :class="CHANGE_BEFORE"
                                    ><span aria-hidden="true">{{ sign('removed') }}</span
                                    ><span :class="CHANGE_SR_ONLY">{{ word('removed') }}</span
                                    >{{ item.text }}</del
                                >
                                <ins v-else data-slot="change-diff-after" :class="CHANGE_AFTER"
                                    ><span aria-hidden="true">{{ sign('added') }}</span
                                    ><span :class="CHANGE_SR_ONLY">{{ word('added') }}</span
                                    >{{ item.text }}</ins
                                >
                            </template>
                        </template>
                        <template v-else>
                            <span :class="CHANGE_SR_ONLY">{{ fromWord() }}</span>
                            <del
                                v-if="row.before || !isEmptyValue(row.entry.before)"
                                data-slot="change-diff-before"
                                :class="CHANGE_BEFORE"
                                ><Nodes v-if="row.before" :nodes="row.before" /><template v-else>{{
                                    row.entry.before
                                }}</template></del
                            >
                            <span v-else data-slot="change-diff-empty" :class="CHANGE_EMPTY">{{
                                labels.changeEmpty
                            }}</span>
                            <ArrowRightIcon data-slot="change-diff-arrow" :class="CHANGE_ARROW" />
                            <span :class="CHANGE_SR_ONLY">{{ toWord() }}</span>
                            <ins
                                v-if="row.after || !isEmptyValue(row.entry.after)"
                                data-slot="change-diff-after"
                                :class="CHANGE_AFTER"
                                ><Nodes v-if="row.after" :nodes="row.after" /><template v-else>{{
                                    row.entry.after
                                }}</template></ins
                            >
                            <span v-else data-slot="change-diff-empty" :class="CHANGE_EMPTY">{{
                                labels.changeEmpty
                            }}</span>
                        </template>
                    </span>
                    <button
                        v-if="row.clampable && cut.has(row.key)"
                        type="button"
                        data-slot="change-diff-toggle"
                        :class="CHANGE_TOGGLE"
                        :aria-expanded="expanded.has(row.key)"
                        @click="toggle(row.key)"
                    >
                        {{ expanded.has(row.key) ? labels.changeShowLess : labels.changeShowMore }}
                    </button>
                </dd>
            </div>
        </dl>
        <span
            v-if="view().rest > 0"
            data-slot="change-diff-rest"
            :class="inline ? CHANGE_REST_INLINE : CHANGE_REST_ROWS"
            >{{ restText(view().rest) }}</span
        >
    </div>
</template>

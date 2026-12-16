<script setup lang="ts">
import {
    DIFF_VIEW_LABELS,
    diffHunks,
    diffLines,
    formatHunkHeader,
    formatLabel,
    parseUnifiedDiff,
    splitDiffRows,
    type DiffLine,
    type DiffOp,
    type DiffRow,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { Callout } from '../callout';
import { SegmentedChoice, type SegmentedOption } from '../segmented-choice';
import {
    DIFF_ADDED,
    DIFF_BODY,
    DIFF_CALLOUT,
    DIFF_COUNTS,
    DIFF_EMPTY,
    DIFF_FILLER,
    DIFF_FOLD,
    DIFF_FOLD_CARET,
    DIFF_GUTTER,
    DIFF_HUNK,
    DIFF_LIMIT,
    DIFF_LINE_SPLIT,
    DIFF_LINE_SPLIT_BARE,
    DIFF_LINE_UNIFIED,
    DIFF_LINE_UNIFIED_BARE,
    DIFF_MARKER,
    DIFF_META,
    DIFF_REGION,
    DIFF_REMOVED,
    DIFF_ROOT,
    DIFF_SPLIT_EDGE,
    DIFF_SPLIT_ROW,
    DIFF_SR_ONLY,
    DIFF_SURFACE,
    DIFF_TOOLBAR,
} from './diffClasses';
import type { DiffLayout } from './diffLayout';
import type { ElementPassThrough } from '../../lib/passThrough';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * Two versions of a text, line by line, on the code surface: the old and the new line numbers, a
 * marker that is part of the text, removed and added lines on a 10% wash of `--destructive` and
 * `--success` under the code ink, hunk headers, and runs of unchanged lines folded to a row that
 * opens them. The diff is computed in core (`diffLines`, a shortest edit script over lines, no
 * library), or read from a prepared unified diff (`diff`), which wins over `before` and `after`
 * (a development warning names the conflict). Neither, or two equal texts, draws "No changes".
 *
 * Nothing is told by colour alone: the marker (`−`, `+`, a space) is in the code ink and is
 * followed by a hidden "removed" or "added", and the gutters are hidden from assistive technology.
 * The surface is one scrolling `region` named by `label`, a tab stop with the recipe's ring on the
 * page; inside it the only stops are the fold rows, whose ring is inset in the code ink. A press
 * draws the run in its place, moves focus to the region (the button is gone) and says "14 lines
 * shown" in a polite status line. A prepared diff has only what its hunks carry, so it has no folds.
 *
 * At most `visibleLines` rows (lines, headers and folds) are drawn, with "Showing N of M lines."
 * below the surface and a button that draws more: "Show all" when the next step reaches the end,
 * "Show N more" when it does not. The first step lifts the limit to `maxLines` rows and each one
 * after it by `maxLines` again, so held-back rows are always one press away; the press moves focus
 * to the region and says how many lines it drew. Past `maxLines` changed lines a warning above the
 * surface says the diff is too large, with the real count. Two texts are diffed in core within a
 * bound on the search's distance (`maxLines`) and on its work; past either, the region between the
 * common start and end is one removal and one addition, and a note above the surface says the
 * comparison was simplified. The line diff runs when the texts or `maxLines` change, never on an
 * unfold.
 *
 * `split` draws old on the left and new on the right, removals paired against additions, with an
 * empty filler opposite an unmatched line. For assistive technology each half's marker carries a
 * hidden word naming its side ("old removed", "new added"), and an unchanged line is read once: its
 * old half says "old and new" and its new half is hidden (`aria-hidden`). Not heard in a screen
 * reader. Below 40rem of the root's own width (measured with a
 * `ResizeObserver` once mounted; none means wide) it draws unified, and the layout switch still
 * shows the reader's choice. `class` lands on the root, through `tailwind-merge`. The family
 * listens for nothing on the root; its listeners are on the fold rows, the Show all button and
 * the layout switch.
 */
const props = withDefaults(
    defineProps<
        {
            /** The old text; the family computes a line diff against `after`. */
            before?: string;
            /** The new text. */
            after?: string;
            /** A prepared unified diff; wins over `before` and `after`. */
            diff?: string;
            /** The region's name, such as "Changes to the service checklist". */
            label: string;
            /** The layout switch and the counts above the surface. */
            toolbar?: boolean;
            /** The unchanged lines kept on either side of a change. */
            context?: number;
            /** The rows drawn before the first press of Show all. */
            visibleLines?: number;
            /** The cap: past this many changed lines a warning shows, and a press draws this many rows more. */
            maxLines?: number;
            /** The two gutters. */
            lineNumbers?: boolean;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        before: undefined,
        after: undefined,
        diff: undefined,
        toolbar: true,
        context: 3,
        visibleLines: 400,
        maxLines: 20000,
        lineNumbers: true,
        class: undefined,
    },
);

/** The layout the reader chose: `unified` (the default) or `split`. */
const layout = defineModel<DiffLayout>('layout', { default: 'unified' });

const labels = useFamilyLabels(DIFF_VIEW_LABELS);
const open = reactive(new Set<string>());
/** How many rows a press of Show all or Show more has lifted the limit to; `null` before any. */
const reach = ref<number | null>(null);
const status = ref('');
const region = ref<HTMLElement | null>(null);
const root = ref<HTMLElement | null>(null);
const wide = ref(true);

watch(
    () => [props.before, props.after, props.diff],
    () => {
        open.clear();
        reach.value = null;
    },
);

watch(
    () => props.diff !== undefined && (props.before !== undefined || props.after !== undefined),
    (both) => {
        if (both && process.env.NODE_ENV !== 'production') {
            console.warn(
                'Warning: `DiffView` was given `diff` and `before`/`after`; it draws `diff`. ' +
                    'Give one of the two.',
            );
        }
    },
    { immediate: true },
);

interface Source {
    rows: DiffRow[];
    removed: number;
    added: number;
}

/** The prepared diff, read when `diff` changes. */
const parsed = computed(() => (props.diff === undefined ? null : parseUnifiedDiff(props.diff)));

/**
 * The line diff of the two texts, computed when they or `maxLines` change. It is its own computed
 * so that an unfold, which changes `open`, never runs the search again.
 */
const computedDiff = computed(() =>
    props.diff === undefined && (props.before !== undefined || props.after !== undefined)
        ? diffLines(props.before ?? '', props.after ?? '', { limit: props.maxLines })
        : null,
);

/** Every row the diff has, before any limit, with its counts. */
const source = computed<Source>(() => {
    const count = (lines: DiffLine[]) => ({
        removed: lines.filter((line) => line.kind === 'removed').length,
        added: lines.filter((line) => line.kind === 'added').length,
    });
    if (parsed.value !== null) {
        const { hunks } = parsed.value;
        const lines = hunks.flatMap((hunk) => hunk.lines);
        return {
            rows: hunks.flatMap((hunk): DiffRow[] => [
                { kind: 'hunk', hunk },
                ...hunk.lines.map((line): DiffRow => ({ kind: 'line', line })),
            ]),
            ...count(lines),
        };
    }
    if (computedDiff.value === null) return { rows: [], removed: 0, added: 0 };
    const { ops } = computedDiff.value;
    return { rows: diffHunks(ops, { context: props.context, open }), ...count(ops) };
});

const simplified = computed(() => computedDiff.value?.approximate === true);

const changed = computed(() => source.value.removed + source.value.added);
const empty = computed(() => changed.value === 0 && !source.value.rows.some(isMeta));
const capped = computed(() => changed.value > props.maxLines);
const limit = computed(() => reach.value ?? Math.min(props.visibleLines, props.maxLines));
const drawn = computed(() => source.value.rows.slice(0, limit.value));
const cut = computed(() => drawn.value.length < source.value.rows.length);
/** Where the next press takes the limit: to `maxLines` first, then `maxLines` further each time. */
const nextReach = computed(() =>
    Math.min(
        source.value.rows.length,
        limit.value < props.maxLines ? props.maxLines : limit.value + props.maxLines,
    ),
);
const moreLabel = computed(() =>
    nextReach.value >= source.value.rows.length
        ? labels.value.diffViewShowAll
        : formatLabel(labels.value.diffViewShowMore, {
              count: nextReach.value - drawn.value.length,
          }),
);
const split = computed(() => layout.value === 'split' && wide.value);
const pairs = computed(() => (split.value ? splitDiffRows(drawn.value) : []));

function isMeta(row: DiffRow): boolean {
    return row.kind === 'line' && row.line.kind === 'meta';
}

const layoutOptions = computed<SegmentedOption<DiffLayout>[]>(() => [
    { value: 'unified', label: labels.value.diffViewUnified },
    { value: 'split', label: labels.value.diffViewSplit },
]);

const counts = computed(() =>
    formatLabel(labels.value.diffViewCounts, {
        removed: source.value.removed,
        added: source.value.added,
    }),
);

const lineClass = (kind: DiffLine['kind'], half: boolean): string =>
    cn(
        half
            ? props.lineNumbers
                ? DIFF_LINE_SPLIT
                : DIFF_LINE_SPLIT_BARE
            : props.lineNumbers
              ? DIFF_LINE_UNIFIED
              : DIFF_LINE_UNIFIED_BARE,
        kind === 'removed' && DIFF_REMOVED,
        kind === 'added' && DIFF_ADDED,
        kind === 'meta' && DIFF_META,
    );

const marker = (kind: DiffLine['kind']): string =>
    kind === 'removed' ? '−' : kind === 'added' ? '+' : ' ';
const hidden = (kind: DiffLine['kind']): string =>
    kind === 'removed'
        ? labels.value.diffViewRemoved
        : kind === 'added'
          ? labels.value.diffViewAdded
          : '';
/** The hidden words of a split half: its side and its change, or "old and new" on a kept line. */
const sideWords = (kind: DiffLine['kind'], side: 'old' | 'new'): string =>
    kind === 'kept'
        ? labels.value.diffViewBoth
        : `${side === 'old' ? labels.value.diffViewOld : labels.value.diffViewNew} ${hidden(kind)}`;
const number = (value: number | undefined): string => (value === undefined ? '' : String(value));
const opOf = (line: DiffLine): DiffOp | null => (line.kind === 'meta' ? null : line);

/**
 * Says `text` in the status line. A message equal to the last one changes nothing in the document
 * and so is not announced again: it takes or loses a zero-width mark, as the copy family's does.
 */
function say(text: string): void {
    status.value = status.value === text ? text + '\u200B' : text;
}

async function unfold(id: string, count: number, index: number): Promise<void> {
    open.add(id);
    // The run is drawn from the fold's place, up to the limit: say what is drawn, not the run.
    say(
        formatLabel(labels.value.diffViewLinesShown, {
            count: Math.min(count, limit.value - index),
        }),
    );
    await nextTick();
    region.value?.focus();
}

async function showMore(): Promise<void> {
    const shown = drawn.value.length;
    reach.value = nextReach.value;
    say(formatLabel(labels.value.diffViewLinesShown, { count: reach.value - shown }));
    await nextTick();
    region.value?.focus();
}

let observer: ResizeObserver | undefined;
onMounted(() => {
    if (typeof ResizeObserver === 'undefined' || !root.value) return;
    const rem = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    observer = new ResizeObserver((entries) => {
        const width = entries[entries.length - 1]?.contentRect.width;
        if (width !== undefined) wide.value = width >= 40 * rem;
    });
    observer.observe(root.value);
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<template>
    <div
        ref="root"
        data-slot="diff-view"
        :data-layout="split ? 'split' : 'unified'"
        :class="cn(DIFF_ROOT, props.class)"
    >
        <div v-if="toolbar" data-slot="diff-view-toolbar" :class="DIFF_TOOLBAR">
            <SegmentedChoice
                v-model="layout"
                :options="layoutOptions"
                :group-label="labels.diffViewLayout"
            />
            <span v-if="!empty" data-slot="diff-view-counts" :class="DIFF_COUNTS">{{
                counts
            }}</span>
        </div>
        <div v-if="capped || simplified" data-slot="diff-view-callout" :class="DIFF_CALLOUT">
            <Callout
                tone="warning"
                :title="capped ? labels.diffViewTooLarge : labels.diffViewSimplified"
            >
                <template v-if="capped">{{
                    formatLabel(labels.diffViewTooLargeText, {
                        total: changed,
                        max: maxLines,
                    })
                }}</template>
                <template v-if="capped && simplified"> </template>
                <template v-if="simplified">{{ labels.diffViewSimplifiedText }}</template>
            </Callout>
        </div>
        <div data-slot="diff-view-surface" :class="DIFF_SURFACE">
            <div ref="region" role="region" :aria-label="label" tabindex="0" :class="DIFF_REGION">
                <div v-if="empty" :class="DIFF_EMPTY">{{ labels.diffViewNoChanges }}</div>
                <div v-else-if="split" :class="DIFF_BODY">
                    <template v-for="(row, index) in pairs" :key="index">
                        <div
                            v-if="row.kind === 'hunk'"
                            data-slot="diff-view-hunk"
                            :class="DIFF_SPLIT_ROW"
                        >
                            <span :class="DIFF_HUNK">{{
                                row.hunk.header ??
                                `@@ -${row.hunk.oldStart},${row.hunk.oldCount} @@${row.hunk.section ? ` ${row.hunk.section}` : ''}`
                            }}</span>
                            <span :class="cn(DIFF_HUNK, DIFF_SPLIT_EDGE)">{{
                                row.hunk.header === undefined
                                    ? `@@ +${row.hunk.newStart},${row.hunk.newCount} @@`
                                    : ''
                            }}</span>
                        </div>
                        <button
                            v-else-if="row.kind === 'fold'"
                            type="button"
                            data-slot="diff-view-fold"
                            aria-expanded="false"
                            :class="DIFF_FOLD"
                            @click="unfold(row.id, row.count, index)"
                        >
                            <CaretGlyph direction="right" :class="DIFF_FOLD_CARET" />{{
                                formatLabel(labels.diffViewShowUnchanged, { count: row.count })
                            }}
                        </button>
                        <div
                            v-else-if="row.kind === 'meta'"
                            data-slot="diff-view-line"
                            data-kind="meta"
                            :class="lineClass('meta', true)"
                        >
                            <span
                                v-if="lineNumbers"
                                data-slot="diff-view-gutter"
                                aria-hidden="true"
                                :class="DIFF_GUTTER"
                            />
                            <span data-slot="diff-view-marker" :class="DIFF_MARKER"> </span>
                            <span>{{ row.text }}</span>
                        </div>
                        <div v-else data-slot="diff-view-row" :class="DIFF_SPLIT_ROW">
                            <template v-for="side in ['old', 'new'] as const" :key="side">
                                <div
                                    v-if="(side === 'old' ? row.old : row.new) === null"
                                    data-slot="diff-view-filler"
                                    aria-hidden="true"
                                    :class="cn(DIFF_FILLER, side === 'new' && DIFF_SPLIT_EDGE)"
                                />
                                <div
                                    v-else
                                    data-slot="diff-view-line"
                                    :data-kind="(side === 'old' ? row.old : row.new)!.kind"
                                    :aria-hidden="
                                        side === 'new' && row.new!.kind === 'kept'
                                            ? 'true'
                                            : undefined
                                    "
                                    :class="
                                        cn(
                                            lineClass(
                                                (side === 'old' ? row.old : row.new)!.kind,
                                                true,
                                            ),
                                            side === 'new' && DIFF_SPLIT_EDGE,
                                        )
                                    "
                                >
                                    <span
                                        v-if="lineNumbers"
                                        data-slot="diff-view-gutter"
                                        aria-hidden="true"
                                        :class="DIFF_GUTTER"
                                        >{{
                                            number(
                                                side === 'old'
                                                    ? row.old!.oldLine
                                                    : row.new!.newLine,
                                            )
                                        }}</span
                                    >
                                    <span data-slot="diff-view-marker" :class="DIFF_MARKER"
                                        >{{ marker((side === 'old' ? row.old : row.new)!.kind)
                                        }}<span :class="DIFF_SR_ONLY">{{
                                            sideWords(
                                                (side === 'old' ? row.old : row.new)!.kind,
                                                side,
                                            )
                                        }}</span></span
                                    >
                                    <span>{{ (side === 'old' ? row.old : row.new)!.text }}</span>
                                </div>
                            </template>
                        </div>
                    </template>
                </div>
                <div v-else :class="DIFF_BODY">
                    <template v-for="(row, index) in drawn" :key="index">
                        <span
                            v-if="row.kind === 'hunk'"
                            data-slot="diff-view-hunk"
                            :class="DIFF_HUNK"
                            >{{ formatHunkHeader(row.hunk) }}</span
                        >
                        <button
                            v-else-if="row.kind === 'fold'"
                            type="button"
                            data-slot="diff-view-fold"
                            aria-expanded="false"
                            :class="DIFF_FOLD"
                            @click="unfold(row.id, row.count, index)"
                        >
                            <CaretGlyph direction="right" :class="DIFF_FOLD_CARET" />{{
                                formatLabel(labels.diffViewShowUnchanged, { count: row.count })
                            }}
                        </button>
                        <div
                            v-else
                            data-slot="diff-view-line"
                            :data-kind="row.line.kind"
                            :class="lineClass(row.line.kind, false)"
                        >
                            <template v-if="lineNumbers">
                                <span
                                    data-slot="diff-view-gutter"
                                    aria-hidden="true"
                                    :class="DIFF_GUTTER"
                                    >{{ number(opOf(row.line)?.oldLine) }}</span
                                >
                                <span
                                    data-slot="diff-view-gutter"
                                    aria-hidden="true"
                                    :class="DIFF_GUTTER"
                                    >{{ number(opOf(row.line)?.newLine) }}</span
                                >
                            </template>
                            <span data-slot="diff-view-marker" :class="DIFF_MARKER"
                                >{{ marker(row.line.kind)
                                }}<span
                                    v-if="row.line.kind === 'removed' || row.line.kind === 'added'"
                                    :class="DIFF_SR_ONLY"
                                    >{{ hidden(row.line.kind) }}</span
                                ></span
                            >
                            <span>{{ row.line.text }}</span>
                        </div>
                    </template>
                </div>
            </div>
            <span data-slot="diff-view-status" role="status" :class="DIFF_SR_ONLY">{{
                status
            }}</span>
        </div>
        <div v-if="!empty && cut" data-slot="diff-view-limit" :class="DIFF_LIMIT">
            <span :class="DIFF_COUNTS">{{
                formatLabel(labels.diffViewShowing, {
                    shown: drawn.length,
                    total: source.rows.length,
                })
            }}</span>
            <Button variant="outline" size="sm" @click="showMore">{{ moreLabel }}</Button>
        </div>
    </div>
</template>

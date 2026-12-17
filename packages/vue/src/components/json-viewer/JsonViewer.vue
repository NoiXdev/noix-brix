<script setup lang="ts">
import {
    JSON_FILTER_RESULT_LIMIT,
    JSON_SEARCH_LIMIT,
    evaluateJsonFilter,
    formatJsonPath,
    formatLabel,
    initialCollapsed,
    JSON_VIEWER_LABELS,
    jsonLines,
    jsonSearch,
    jsonText,
    logPieces,
    matchJsonPath,
    parseJsonFilter,
    parseJsonPath,
    type JsonFilterOutput,
    type JsonFilterProgram,
    type JsonLine,
    type JsonPath,
    type JsonToken,
    type JsonViewerFilterState,
    type JsonViewerHit,
    type JsonViewerMask,
    type LogPiece,
} from '@noix-dev/brix-core';
import { computed, nextTick, ref, shallowRef, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { nextRegionId } from '../../lib/regionId';
import { CopyButton } from '../copy';
import { ChevronDownIcon, ChevronUpIcon, FilterIcon, LockIcon, SearchIcon } from '../icon';
import {
    JSON_ACTIONS,
    JSON_BODY,
    JSON_CARET,
    JSON_CARET_CLOSED,
    JSON_COPY,
    JSON_COUNT,
    JSON_FIELD,
    JSON_FIELD_ICON,
    JSON_FILTER_ERROR,
    JSON_FOLD,
    JSON_GUTTER,
    JSON_HIT,
    JSON_HIT_CURRENT,
    JSON_INPUT,
    JSON_INPUT_CODE,
    JSON_LINE,
    JSON_MASKED,
    JSON_MASKED_ICON,
    JSON_MODE,
    JSON_MODE_ON,
    JSON_MODES,
    JSON_NOTICE,
    JSON_REGION,
    JSON_REGION_FILL,
    JSON_ROOT,
    JSON_ROOT_TOOLBAR,
    JSON_SR_ONLY,
    JSON_SUMMARY,
    JSON_TOKENS,
    JSON_TOOL,
    JSON_TOOL_ICON,
    JSON_TOOL_TEXT,
    JSON_TOOLBAR,
} from './jsonClasses';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A parsed JSON value on the code surface: keys, strings and numbers in the syntax roles, a fold on
 * every non-empty object and array, and values that are never drawn.
 *
 * WHAT THE CALLER OWES. `value` is already parsed; a string is drawn as a string, never parsed.
 * `maskedPaths` and `isMasked` name the values that are never drawn: a path segment matches a key
 * by its text, number or string (`pins.1042`, `list[0]`, `list["0"]`), and no line above a masked
 * value offers Copy value. Every copy applies the mask again at the press, from the value as it is
 * then, so a value changed in place since the render never reaches the clipboard. A masked value is
 * read only as far as `JSON.stringify` reads to decide it is not left out (its parent's
 * `Object.entries`, a `toJSON` once). A malformed mask path (a bracket it cannot read, or a bare
 * segment holding whitespace or a stray bracket, such as `pins. 1042` or `pins.1042]`) and a
 * predicate that throws both throw at render, which hides everything: on the mount nothing is
 * drawn, and on an update the error goes to the application's error handler. The fold state is the
 * family's own: `initiallyCollapsed` is read when the viewer mounts and again whenever `value` is a
 * new object (so a value parsed inline on every render loses its folds every render), and a folded
 * subtree is not mounted, which keeps its buttons out of the Tab sequence. A container 100 levels
 * down is one line that says it is nested too deep, and every walk is iterative. Nothing else is
 * windowed.
 *
 * The copy buttons are hidden by paint only (`opacity`), so every line's two stops are in the Tab
 * order and the accessibility tree; they show on hover, on focus within the line, and always on a
 * coarse pointer. An empty string offers no Copy value.
 *
 * The region is one tab stop with the page's outset ring; inside it, per line, the fold button and
 * the copy buttons, each with an inset ring in the code ink. Consumer listeners land on the root,
 * where the family has none of its own.
 *
 * THE TOOLBAR. Three switches, all off by default; with all three off nothing of it is drawn.
 * `foldAll` adds Expand all and Collapse all (every node below the root; the root stays open).
 * `searchable` adds a search over the keys and primitive values of what is drawn, case-insensitive
 * and as plain text: hits are marked, the count reads "n of m", Enter or ArrowDown goes to the next
 * hit and Shift+Enter or ArrowUp to the previous, and the path to the current hit unfolds while the
 * region (never the page) scrolls it into view. A masked value is never searched; its key is.
 * `filterable` adds a field for an expression in a subset of jq (`parseJsonFilter` says which):
 * one result is drawn as that value, several (or none) as a list of them, and an expression that
 * does not read draws an error line while the view stays on the last one that did. An empty
 * expression is no filter. A runtime miss gives no result for its branch, as jq does with `?`. A
 * filter's result is masked exactly as the unfiltered view is, by its path in `value`; nothing is
 * read out of a masked value, and a condition that reads one is false. With both on, one field and a
 * Search | Filter switch: the search runs over what the filter shows. Escape in a non-empty field
 * clears it and is stopped there, so a dialog around the viewer stays open; in an empty field it is
 * left alone. The folds of a filtered view start open, a new result scrolls the region to its top,
 * and the output stops at 1 000 results ("Results: 1000+", with a notice). Copy path writes a line's path in
 * `value` where it has one. The field and the toolbar's buttons are internal: consumer listeners
 * still land on the root.
 */
const props = withDefaults(
    defineProps<
        {
            /** The parsed value. */
            value: unknown;
            /** The scrolling region's name ("Job payload, JSON"). */
            label: string;
            /** Paths that start folded, in the path syntax, or a depth: `2` folds below level two. */
            initiallyCollapsed?: string[] | number;
            /** Paths whose value is never drawn; `*` as a segment matches any one key or index. */
            maskedPaths?: string[];
            /** A predicate: a value is masked when it or `maskedPaths` names it. */
            isMasked?: JsonViewerMask;
            /** Draws the gutter. */
            lineNumbers?: boolean;
            /** Draws the copy buttons. */
            copyable?: boolean;
            /** Draws Expand all and Collapse all in the toolbar. */
            foldAll?: boolean;
            /** Draws the search field, its count and its two buttons in the toolbar. */
            searchable?: boolean;
            /** Draws the filter field, for an expression in a subset of jq, in the toolbar. */
            filterable?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        initiallyCollapsed: undefined,
        maskedPaths: undefined,
        isMasked: undefined,
        lineNumbers: true,
        copyable: true,
        foldAll: false,
        searchable: false,
        filterable: false,
        class: undefined,
    },
);

/** The search term, as `v-model:search`. */
const search = defineModel<string>('search', { default: '' });
/** The filter expression, as `v-model:filter`. */
const filter = defineModel<string>('filter', { default: '' });

const emit = defineEmits<{
    /** The current search hit, or `null` when there is none. */
    (e: 'hit-change', hit: JsonViewerHit | null): void;
    /** Whether the filter expression reads, and what the drawn view holds. */
    (e: 'filter-state', state: JsonViewerFilterState): void;
}>();

const labels = useFamilyLabels(JSON_VIEWER_LABELS);

const patterns = computed(() => (props.maskedPaths ?? []).map((path) => parseJsonPath(path)));

/** The mask, read at the call: by the render and again by every copy. */
const masked = (path: JsonPath, value: unknown): boolean =>
    patterns.value.some((pattern) => matchJsonPath(pattern, path)) ||
    (props.isMasked?.(path, value) ?? false);

// The filter: the last expression that read stays drawn while the field holds one that does not.
const filterOn = computed(() => props.filterable && filter.value.trim() !== '');
const parsed = computed(() => (filterOn.value ? parseJsonFilter(filter.value) : null));
const filterError = computed(() =>
    parsed.value && 'error' in parsed.value ? parsed.value.error : null,
);
const program = shallowRef<JsonFilterProgram | null>(null);
watch(
    parsed,
    (next) => {
        if (next === null) program.value = null;
        else if (!('error' in next)) program.value = next;
    },
    { immediate: true },
);
const output = computed<JsonFilterOutput | null>(() =>
    program.value ? evaluateJsonFilter(program.value, props.value, { isMasked: masked }) : null,
);

/** What the region draws, and where each of its paths sits in `value` (`undefined`: nowhere). */
const shown = computed(() => {
    const out = output.value;
    if (!out) return { value: props.value, source: (path: JsonPath): JsonPath | undefined => path };
    const [only] = out.results;
    if (out.results.length === 1 && only) {
        return {
            value: only.value,
            source: (path: JsonPath) => only.path && [...only.path, ...path],
        };
    }
    return {
        value: out.results.map((result) => result.value),
        source: (path: JsonPath): JsonPath | undefined => {
            const origin = path.length > 0 ? out.results[path[0] as number]?.path : undefined;
            return origin && [...origin, ...path.slice(1)];
        },
    };
});
const shownValue = computed(() => shown.value.value);
const empty = computed(() => output.value !== null && output.value.results.length === 0);

/** The mask on a drawn path: by its path in `value`, or none for a value the filter made. */
const shownMask = (path: JsonPath, value: unknown): boolean => {
    const source = shown.value.source(path);
    return source !== undefined && masked(source, value);
};

const collapsed = ref(initialCollapsed(props.value, props.initiallyCollapsed));
watch(shownValue, (value) => {
    collapsed.value = output.value
        ? new Set<string>()
        : initialCollapsed(value, props.initiallyCollapsed);
});

const lines = computed(() =>
    empty.value
        ? []
        : jsonLines(shownValue.value, {
              collapsed: collapsed.value,
              isMasked: shownMask,
              countText: ({ kind, n }) =>
                  kind === 'items'
                      ? n === 1
                          ? labels.value.jsonViewerItem
                          : formatLabel(labels.value.jsonViewerItems, { count: n })
                      : n === 1
                        ? labels.value.jsonViewerKey
                        : formatLabel(labels.value.jsonViewerKeys, { count: n }),
              maskedText: labels.value.jsonViewerMasked,
              circularText: labels.value.jsonViewerCircular,
              deepText: labels.value.jsonViewerTooDeep,
          }),
);

const gutter = computed(() =>
    props.lineNumbers ? `${String(lines.value.length).length + 2}ch` : '0px',
);

/** A line's path in `value` where it has one, else in what is drawn. */
const sourcePath = (path: JsonPath): JsonPath => shown.value.source(path) ?? path;

function pathName(path: JsonPath): string {
    const source = sourcePath(path);
    return source.length === 0 ? labels.value.jsonViewerRoot : formatJsonPath(source);
}

function toggle(line: JsonLine) {
    const key = formatJsonPath(line.path);
    const next = new Set(collapsed.value);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    collapsed.value = next;
}

/** What a line's Copy value writes, with the mask applied again from the value as it is now. */
function copyText(line: JsonLine): string {
    return jsonText(line.value, {
        path: line.path,
        isMasked: shownMask,
        maskedText: labels.value.jsonViewerMasked,
        circularText: labels.value.jsonViewerCircular,
    });
}

function indent(depth: number): string {
    return '  '.repeat(depth);
}

// The toolbar.
const toolbar = computed(() => props.foldAll || props.searchable || props.filterable);
const mode = ref<'search' | 'filter'>(props.searchable || !props.filterable ? 'search' : 'filter');
const fieldMode = computed<'search' | 'filter' | null>(() =>
    props.searchable && props.filterable
        ? mode.value
        : props.searchable
          ? 'search'
          : props.filterable
            ? 'filter'
            : null,
);
const fieldText = computed({
    get: () => (fieldMode.value === 'filter' ? filter.value : search.value),
    set: (text: string) => {
        if (fieldMode.value === 'filter') filter.value = text;
        else search.value = text;
    },
});
const region = ref<HTMLElement | null>(null);
// A new filter result is read from its top: the region's place in the old one means nothing.
watch(
    output,
    () => {
        if (region.value) region.value.scrollTop = 0;
    },
    { flush: 'post' },
);
// Taken the first time an error line is drawn, so a viewer without one moves no counter.
let errorIdTaken: string | undefined;
const errorId = (): string => (errorIdTaken ??= nextRegionId('json-viewer-filter'));
const status = ref('');

function expandAll() {
    collapsed.value = new Set();
}

function collapseAll() {
    collapsed.value = initialCollapsed(shownValue.value, 1);
}

const hits = computed(() =>
    props.searchable && search.value !== '' && !empty.value
        ? jsonSearch(shownValue.value, search.value, { isMasked: shownMask })
        : [],
);
const current = ref(-1);
const currentHit = computed(() => hits.value[current.value]);
const hitsByToken = computed(() => {
    const map = new Map<string, [number, number][]>();
    for (const hit of hits.value) {
        const key = `${formatJsonPath(hit.path)}|${hit.part}`;
        const list = map.get(key) ?? [];
        list.push([hit.start, hit.end]);
        map.set(key, list);
    }
    return map;
});

const totalOf = (count: number): string =>
    count >= JSON_SEARCH_LIMIT ? `${JSON_SEARCH_LIMIT}+` : String(count);

const searchCount = computed(() => {
    if (search.value === '') return '';
    if (hits.value.length === 0) return labels.value.jsonViewerNoMatches;
    return formatLabel(labels.value.jsonViewerMatches, {
        current: Math.max(0, current.value) + 1,
        total: totalOf(hits.value.length),
    });
});
const filterCount = computed(() => {
    const out = output.value;
    if (!out) return '';
    const n = out.results.length;
    if (n === 0) return labels.value.jsonViewerNoResults;
    if (out.truncated) return formatLabel(labels.value.jsonViewerResults, { count: `${n}+` });
    return n === 1
        ? labels.value.jsonViewerResult
        : formatLabel(labels.value.jsonViewerResults, { count: n });
});
const summaryText = computed(() =>
    fieldMode.value === 'filter' ? filterCount.value : searchCount.value,
);
const errorText = computed(() => {
    const error = filterError.value;
    if (!error) return '';
    const words = {
        unexpected: labels.value.jsonViewerFilterUnexpected,
        end: labels.value.jsonViewerFilterEnd,
        unsupported: labels.value.jsonViewerFilterUnsupported,
        string: labels.value.jsonViewerFilterString,
        depth: labels.value.jsonViewerFilterDepth,
    }[error.reason];
    return formatLabel(words, { position: error.position + 1 });
});
const showError = computed(() => fieldMode.value === 'filter' && errorText.value !== '');

/** A token's text as one plain piece, or cut at its hits where it has any. */
function tokenPieces(line: JsonLine, token: JsonToken): LogPiece[] {
    return piecesOf(line, token) ?? [{ text: token.text }];
}

/** The pieces of a key's or a value's token, cut at its hits; `null` where it has none. */
function piecesOf(line: JsonLine, token: JsonToken): LogPiece[] | null {
    if (line.closing || hits.value.length === 0) return null;
    const part =
        token.kind === 'key'
            ? 'key'
            : token.kind === 'string' || token.kind === 'number'
              ? 'value'
              : null;
    if (!part) return null;
    const key = `${formatJsonPath(line.path)}|${part}`;
    const ranges = hitsByToken.value.get(key);
    if (!ranges) return null;
    const hit = currentHit.value;
    const at = hit && `${formatJsonPath(hit.path)}|${hit.part}` === key ? hit.start : -1;
    return logPieces([{ text: token.text }], ranges, at);
}

/** Unfolds the path to the current hit and scrolls the region, never the page, to it. */
async function reveal() {
    const hit = currentHit.value;
    if (!hit) return;
    const next = new Set(collapsed.value);
    let changed = false;
    for (let depth = 0; depth < hit.path.length; depth++) {
        changed = next.delete(formatJsonPath(hit.path.slice(0, depth))) || changed;
    }
    if (changed) collapsed.value = next;
    await nextTick();
    const box = region.value;
    const mark = box?.querySelector<HTMLElement>('[data-slot="json-viewer-hit"][data-current]');
    if (!box || !mark) return;
    const outer = box.getBoundingClientRect();
    const inner = mark.getBoundingClientRect();
    if (inner.top < outer.top || inner.bottom > outer.bottom)
        box.scrollTop += inner.top - outer.top - (outer.height - inner.height) / 2;
    if (inner.left < outer.left || inner.right > outer.right)
        box.scrollLeft += inner.left - outer.left - (outer.width - inner.width) / 2;
}

// A term changes: the first hit is current, and a term given at the mount is revealed too.
let started = false;
watch(
    () => search.value,
    () => {
        current.value = hits.value.length > 0 ? 0 : -1;
        if (started) status.value = searchCount.value;
        started = true;
        void reveal();
    },
    { immediate: true },
);
watch(hits, (list) => {
    if (current.value >= list.length) current.value = list.length > 0 ? 0 : -1;
    else if (current.value < 0 && list.length > 0) current.value = 0;
});

function walk(step: 1 | -1) {
    const total = hits.value.length;
    if (total === 0) return;
    current.value = current.value < 0 ? 0 : (current.value + step + total) % total;
    status.value = searchCount.value;
    void reveal();
}

// The Escape that cleared the field is still down: its repeats are the same press.
let held = false;

function onFieldKey(event: KeyboardEvent) {
    if (event.isComposing || event.keyCode === 229) return;
    if (event.key === 'Escape') {
        if (event.repeat) {
            if (held) {
                event.preventDefault();
                event.stopPropagation();
            }
            return;
        }
        held = false;
        if (fieldText.value === '') return;
        event.preventDefault();
        event.stopPropagation();
        held = true;
        fieldText.value = '';
        return;
    }
    if (fieldMode.value !== 'search') return;
    const back = (event.key === 'Enter' && event.shiftKey) || event.key === 'ArrowUp';
    const forth = (event.key === 'Enter' && !event.shiftKey) || event.key === 'ArrowDown';
    if (!back && !forth) return;
    event.preventDefault();
    walk(back ? -1 : 1);
}

function onFieldKeyUp(event: KeyboardEvent) {
    if (event.key === 'Escape') held = false;
}

const hitKey = computed(() => {
    const hit = currentHit.value;
    return hit
        ? `${current.value}|${hits.value.length}|${formatJsonPath(hit.path)}|${hit.part}`
        : '';
});
watch(hitKey, () => {
    const hit = currentHit.value;
    emit(
        'hit-change',
        hit
            ? {
                  index: current.value,
                  total: hits.value.length,
                  path: sourcePath(hit.path),
                  part: hit.part,
              }
            : null,
    );
});

const filterState = computed<JsonViewerFilterState>(() => ({
    valid: filterError.value === null,
    error: filterError.value,
    results: output.value ? output.value.results.length : null,
    truncated: output.value?.truncated ?? false,
}));
watch(
    () => JSON.stringify(filterState.value),
    () => {
        if (props.filterable) emit('filter-state', filterState.value);
    },
);

/** The toolbar's parts: a list of one or none, so that "none" leaves no placeholder in the markup. */
const toolbarParts = computed(() => (toolbar.value ? ['toolbar'] : []));
</script>

<template>
    <div
        data-slot="json-viewer"
        :class="cn(JSON_ROOT, toolbar && JSON_ROOT_TOOLBAR, props.class)"
        :style="{ '--json-gutter': gutter }"
    >
        <template v-for="part in toolbarParts" :key="part">
            <div data-slot="json-viewer-toolbar" :class="JSON_TOOLBAR">
                <template v-if="props.searchable && props.filterable">
                    <div
                        data-slot="json-viewer-modes"
                        role="group"
                        :aria-label="labels.jsonViewerMode"
                        :class="JSON_MODES"
                    >
                        <button
                            type="button"
                            :aria-pressed="mode === 'search' ? 'true' : 'false'"
                            :class="cn(JSON_MODE, mode === 'search' && JSON_MODE_ON)"
                            @click="mode = 'search'"
                        >
                            {{ labels.jsonViewerModeSearch }}
                        </button>
                        <button
                            type="button"
                            :aria-pressed="mode === 'filter' ? 'true' : 'false'"
                            :class="cn(JSON_MODE, mode === 'filter' && JSON_MODE_ON)"
                            @click="mode = 'filter'"
                        >
                            {{ labels.jsonViewerModeFilter }}
                        </button>
                    </div>
                </template>
                <template v-if="fieldMode">
                    <div data-slot="json-viewer-field" :class="JSON_FIELD">
                        <FilterIcon v-if="fieldMode === 'filter'" :class="JSON_FIELD_ICON" />
                        <SearchIcon v-else :class="JSON_FIELD_ICON" />
                        <input
                            v-model="fieldText"
                            :type="fieldMode === 'search' ? 'search' : 'text'"
                            autocomplete="off"
                            spellcheck="false"
                            :aria-label="
                                fieldMode === 'search'
                                    ? labels.jsonViewerSearch
                                    : labels.jsonViewerFilter
                            "
                            :placeholder="
                                fieldMode === 'search'
                                    ? labels.jsonViewerSearch
                                    : labels.jsonViewerFilter
                            "
                            :aria-invalid="showError ? 'true' : undefined"
                            :aria-describedby="showError ? errorId() : undefined"
                            :class="cn(JSON_INPUT, fieldMode === 'filter' && JSON_INPUT_CODE)"
                            @keydown="onFieldKey"
                            @keyup="onFieldKeyUp"
                        />
                    </div>
                    <span data-slot="json-viewer-summary" :class="JSON_SUMMARY">{{
                        summaryText
                    }}</span>
                </template>
                <template v-if="fieldMode === 'search'">
                    <button
                        type="button"
                        data-slot="json-viewer-previous"
                        :aria-label="labels.jsonViewerPrevious"
                        :disabled="hits.length === 0"
                        :class="JSON_TOOL"
                        @click="walk(-1)"
                    >
                        <ChevronUpIcon :class="JSON_TOOL_ICON" />
                    </button>
                    <button
                        type="button"
                        data-slot="json-viewer-next"
                        :aria-label="labels.jsonViewerNext"
                        :disabled="hits.length === 0"
                        :class="JSON_TOOL"
                        @click="walk(1)"
                    >
                        <ChevronDownIcon :class="JSON_TOOL_ICON" />
                    </button>
                </template>
                <template v-if="props.foldAll">
                    <button
                        type="button"
                        data-slot="json-viewer-expand-all"
                        :class="JSON_TOOL_TEXT"
                        @click="expandAll"
                    >
                        {{ labels.jsonViewerExpandAll }}
                    </button>
                    <button
                        type="button"
                        data-slot="json-viewer-collapse-all"
                        :class="JSON_TOOL_TEXT"
                        @click="collapseAll"
                    >
                        {{ labels.jsonViewerCollapseAll }}
                    </button>
                </template>
            </div>
            <p
                v-if="showError"
                :id="errorId()"
                data-slot="json-viewer-filter-error"
                :class="JSON_FILTER_ERROR"
            >
                {{ errorText }}
            </p>
            <p v-if="output?.truncated" data-slot="json-viewer-notice" :class="JSON_NOTICE">
                {{
                    formatLabel(labels.jsonViewerTooManyResults, {
                        count: JSON_FILTER_RESULT_LIMIT,
                    })
                }}
            </p>
        </template>
        <div
            ref="region"
            data-slot="json-viewer-region"
            role="region"
            tabindex="0"
            :aria-label="props.label"
            :class="cn(JSON_REGION, toolbar && JSON_REGION_FILL)"
        >
            <div :class="JSON_BODY">
                <div
                    v-for="(line, index) in lines"
                    :key="`${formatJsonPath(line.path)}|${line.closing ? 'close' : 'open'}`"
                    data-slot="json-viewer-line"
                    :data-path="formatJsonPath(line.path)"
                    :class="JSON_LINE"
                >
                    <span
                        v-if="props.lineNumbers"
                        data-slot="json-viewer-gutter"
                        aria-hidden="true"
                        :class="JSON_GUTTER"
                        >{{ index + 1 }}</span
                    >
                    <span v-else aria-hidden="true" />
                    <span>
                        <button
                            v-if="line.fold"
                            type="button"
                            data-slot="json-viewer-fold"
                            :aria-expanded="line.fold === 'open' ? 'true' : 'false'"
                            :aria-label="
                                formatLabel(
                                    line.fold === 'open'
                                        ? labels.jsonViewerCollapse
                                        : labels.jsonViewerExpand,
                                    { path: pathName(line.path) },
                                )
                            "
                            :class="JSON_FOLD"
                            @click="toggle(line)"
                        >
                            <CaretGlyph
                                direction="down"
                                :class="cn(JSON_CARET, line.fold === 'closed' && JSON_CARET_CLOSED)"
                            />
                        </button>
                    </span>
                    <span
                        >{{ indent(line.depth)
                        }}<template v-for="(token, i) in line.tokens" :key="i"
                            ><span
                                v-if="token.kind === 'masked'"
                                data-slot="json-viewer-masked"
                                :class="JSON_MASKED"
                                ><LockIcon :class="JSON_MASKED_ICON" />{{ token.text }}</span
                            ><span
                                v-else-if="token.kind === 'count'"
                                data-slot="json-viewer-count"
                                :class="JSON_COUNT"
                                >{{ token.text }}</span
                            ><span
                                v-else-if="JSON_TOKENS[token.kind]"
                                :class="JSON_TOKENS[token.kind]"
                                ><template v-for="(piece, p) in tokenPieces(line, token)" :key="p"
                                    ><mark
                                        v-if="piece.hit"
                                        data-slot="json-viewer-hit"
                                        :data-current="piece.current ? '' : undefined"
                                        :class="cn(JSON_HIT, piece.current && JSON_HIT_CURRENT)"
                                        >{{ piece.text }}</mark
                                    ><template v-else>{{ piece.text }}</template></template
                                ></span
                            ><template v-else>{{ token.text }}</template></template
                        ></span
                    >
                    <span
                        v-if="props.copyable && (line.copyValue || line.copyPath)"
                        data-slot="json-viewer-actions"
                        :class="JSON_ACTIONS"
                    >
                        <CopyButton
                            v-if="line.copyValue"
                            surface="code"
                            size="xs"
                            :label="
                                sourcePath(line.path).length === 0
                                    ? labels.jsonViewerCopyDocument
                                    : formatLabel(labels.jsonViewerCopyValue, {
                                          path: pathName(line.path),
                                      })
                            "
                            :get-value="() => copyText(line)"
                            :class="JSON_COPY"
                        />
                        <CopyButton
                            v-if="line.copyPath"
                            surface="code"
                            size="xs"
                            :label="
                                formatLabel(labels.jsonViewerCopyPath, {
                                    path: pathName(line.path),
                                })
                            "
                            :value="formatJsonPath(sourcePath(line.path))"
                            :class="JSON_COPY"
                        />
                    </span>
                </div>
            </div>
        </div>
        <template v-for="part in toolbarParts" :key="part">
            <span data-slot="json-viewer-status" role="status" :class="JSON_SR_ONLY">{{
                status
            }}</span>
        </template>
    </div>
</template>

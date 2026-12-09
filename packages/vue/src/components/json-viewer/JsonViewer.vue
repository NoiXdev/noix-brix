<script setup lang="ts">
import {
    formatJsonPath,
    formatLabel,
    initialCollapsed,
    jsonLines,
    jsonText,
    matchJsonPath,
    parseJsonPath,
    type JsonLine,
    type JsonPath,
    type JsonViewerMask,
} from '@noix-dev/brix-core';
import { computed, ref, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useUiLabels } from '../../labels';
import CaretGlyph from '../../lib/CaretGlyph.vue';
import { cn } from '../../lib/cn';
import { CopyButton } from '../copy';
import { LockIcon } from '../icon';
import {
    JSON_ACTIONS,
    JSON_BODY,
    JSON_CARET,
    JSON_CARET_CLOSED,
    JSON_COPY,
    JSON_COUNT,
    JSON_FOLD,
    JSON_GUTTER,
    JSON_LINE,
    JSON_MASKED,
    JSON_MASKED_ICON,
    JSON_REGION,
    JSON_ROOT,
    JSON_TOKENS,
} from './jsonClasses';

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
 */
const props = withDefaults(
    defineProps<{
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
        class?: HTMLAttributes['class'];
    }>(),
    {
        initiallyCollapsed: undefined,
        maskedPaths: undefined,
        isMasked: undefined,
        lineNumbers: true,
        copyable: true,
        class: undefined,
    },
);

const labels = useUiLabels();

const collapsed = ref(initialCollapsed(props.value, props.initiallyCollapsed));
watch(
    () => props.value,
    (value) => {
        collapsed.value = initialCollapsed(value, props.initiallyCollapsed);
    },
);

const patterns = computed(() => (props.maskedPaths ?? []).map((path) => parseJsonPath(path)));

/** The mask, read at the call: by the render and again by every copy. */
const masked = (path: JsonPath, value: unknown): boolean =>
    patterns.value.some((pattern) => matchJsonPath(pattern, path)) ||
    (props.isMasked?.(path, value) ?? false);

const lines = computed(() =>
    jsonLines(props.value, {
        collapsed: collapsed.value,
        isMasked: masked,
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

function pathName(path: JsonPath): string {
    return path.length === 0 ? labels.value.jsonViewerRoot : formatJsonPath(path);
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
        isMasked: masked,
        maskedText: labels.value.jsonViewerMasked,
        circularText: labels.value.jsonViewerCircular,
    });
}

function indent(depth: number): string {
    return '  '.repeat(depth);
}
</script>

<template>
    <div
        data-slot="json-viewer"
        :class="cn(JSON_ROOT, props.class)"
        :style="{ '--json-gutter': gutter }"
    >
        <div
            data-slot="json-viewer-region"
            role="region"
            tabindex="0"
            :aria-label="props.label"
            :class="JSON_REGION"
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
                                >{{ token.text }}</span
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
                                line.path.length === 0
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
                            :value="formatJsonPath(line.path)"
                            :class="JSON_COPY"
                        />
                    </span>
                </div>
            </div>
        </div>
    </div>
</template>

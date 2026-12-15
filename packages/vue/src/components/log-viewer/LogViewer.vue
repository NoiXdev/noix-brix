<script setup lang="ts">
import {
    formatLabel,
    formatLogTime,
    isLogHeading,
    LOG_VIEWER_LABELS,
    logDisplayText,
    logLineText,
    logLineTime,
    logPieces,
    logPlainText,
    logRowOffset,
    logSearch,
    logWindow,
    parseAnsi,
    saveTextFile,
    stripAnsi,
    writeToClipboard,
    type AnsiSegment,
    type LogLine,
    type LogPiece,
    type LogTone,
} from '@noix-dev/brix-core';
import { computed, h, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import type { FunctionalComponent, HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button, buttonVariants } from '../button';
import { Chip } from '../chip';
import { COPIED_MS } from '../copy/useCopy';
import {
    ArrowDownToLineIcon,
    CheckIcon,
    ChevronDownIcon,
    ChevronUpIcon,
    CopyIcon,
    DownloadIcon,
    PauseIcon,
    PlayIcon,
    SearchIcon,
} from '../icon';
import { Input } from '../input';
import {
    LOG_BOLD,
    LOG_COUNT,
    LOG_GUTTER,
    LOG_HEADING,
    LOG_HEADING_TIME,
    LOG_HIT,
    LOG_HIT_CURRENT,
    LOG_JUMP,
    LOG_JUMP_ICON,
    LOG_LINE,
    LOG_ROLES,
    LOG_ROOT,
    LOG_SCROLLER,
    LOG_SEARCH,
    LOG_SEARCH_ICON,
    LOG_SEARCH_INPUT,
    LOG_SPACER,
    LOG_SR_ONLY,
    LOG_SURFACE,
    LOG_TONES,
    LOG_TOOLBAR,
    LOG_UNDERLINE,
} from './logClasses';
import {
    LOG_HEADING_HEIGHT,
    LOG_LINE_HEIGHT,
    LOG_HIT_LIMIT,
    LOG_OVERSCAN,
    LOG_PADDING,
    LOG_WINDOW_FROM,
} from './logLayout';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A log on the code surface: lines that arrive while it follows the tail, a search over the data,
 * and copy all and download.
 *
 * WHAT THE CALLER OWES. `lines` is append-only: pass the same array grown, or a new array whose
 * first entries are the old ones, and earlier lines are not drawn again. An array that is shorter,
 * or whose previous last entry changed, starts the view over. A tone is ink only; the level word
 * ("warn", "error") is the caller's text. A caller-drawn line (the `line` slot) must stay one line
 * high: above 2 000 lines only the rows in view plus 50 either side are mounted, and the window's
 * arithmetic takes a line as 20px and a heading as 36px with its margins.
 *
 * Following: while `follow` is true the view keeps to the tail. Scrolling away from it, PageUp,
 * ArrowUp or Home in the log, or walking the search asks for `false`; End, Follow and the Jump to
 * latest pill ask for `true`. Whether the reader scrolled away is read from the position, at each
 * scroll event and at each append before its lines are drawn: the view is away when it is more than
 * 4px from the tail and not where the family last put it, so the order of an append and a scroll
 * event does not matter. A log mounted without layout (a hidden panel) follows once it has one.
 * Mounted paused, it counts "N new" from the lines it was given. Consumer listeners land on the
 * root; the toolbar's controls and the log's own scroll and key listeners sit inside it.
 *
 * Text: ANSI codes are decoded only with `ansi`; any other escape sequence and every control
 * character but tab is removed, a line feed inside a line is drawn as `↵`, and a colour ends with
 * its line. Copy all and download write the plain text, without line numbers or times. `live`
 * set to `polite` announces every row the window mounts while the reader scrolls a log of more
 * than 2 000 lines, and every hit the search marks. Exercised in the suites with up to 3 000 lines
 * and in the playground with 20 000; the array is the caller's and is never trimmed. A `line` slot
 * is drawn again only when its line, its hits or the display props change (`v-memo`): a slot that
 * reads anything else keeps its first drawing.
 *
 * @slot line - - Draws a line's text in place of the family's: `{ line, index }`.
 */
const props = withDefaults(
    defineProps<
        {
            /** The log, oldest first. */
            lines: LogLine[];
            /** The log's name, read by assistive technology. */
            label: string;
            /** Draws the line numbers. */
            lineNumbers?: boolean;
            /** Draws the time column, when any line carries a time. */
            timestamps?: boolean;
            /** Decodes ANSI colour, weight and underline codes; others are removed from the text. */
            ansi?: boolean;
            /** The log's own `aria-live`: `off` (written out) or `polite`. */
            live?: 'off' | 'polite';
            /** Draws the search field, its count and its two buttons. */
            search?: boolean;
            /** The toolbar's copy-all and download buttons. */
            actions?: ('copy' | 'download')[];
            /** The downloaded file's name. */
            downloadName?: string;
            /** The time zone a time is printed in; the runtime's when not given. */
            timeZone?: string;
            /** The locale a time is printed in; the runtime's when not given. */
            locale?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        lineNumbers: true,
        timestamps: true,
        ansi: false,
        live: 'off',
        search: true,
        actions: () => ['copy', 'download'],
        downloadName: 'log.txt',
        timeZone: undefined,
        locale: undefined,
        class: undefined,
    },
);

/** Whether the view stays at the tail, as `v-model:follow`. On by default. */
const follow = defineModel<boolean>('follow', { default: true });

// A line's text cut at its search hits and ANSI runs: a hit is a `mark`, a run with a look a span.
const LogPieces: FunctionalComponent<{ pieces: LogPiece[] }> = (pieceProps) =>
    pieceProps.pieces.map((piece, i) =>
        piece.hit
            ? h(
                  'mark',
                  {
                      key: i,
                      'data-slot': 'log-viewer-hit',
                      'data-current': piece.current ? '' : undefined,
                      class: cn(
                          LOG_HIT,
                          piece.current && LOG_HIT_CURRENT,
                          piece.bold && LOG_BOLD,
                          piece.underline && LOG_UNDERLINE,
                      ),
                  },
                  piece.text,
              )
            : piece.role || piece.bold || piece.underline
              ? h(
                    'span',
                    {
                        key: i,
                        class: cn(
                            piece.role && LOG_ROLES[piece.role],
                            piece.bold && LOG_BOLD,
                            piece.underline && LOG_UNDERLINE,
                        ),
                    },
                    piece.text,
                )
              : piece.text,
    );

const labels = useFamilyLabels(LOG_VIEWER_LABELS);

const scroller = ref<HTMLElement | null>(null);
const query = ref('');
const current = ref(-1);
const status = ref('');
const atTail = ref(true);
const scrollTop = ref(0);
const viewport = ref(0);
const pausedAt = ref(props.lines.length);
const copied = ref(false);
// Where the family last put the view: a position that differs from it is the reader's doing.
let placed = 0;
// The length a pause found at an append counts its new lines from.
let pauseFrom: number | undefined;
let copyTimer: ReturnType<typeof setTimeout> | undefined;

/** A line's text as it is drawn and searched. */
const displayText = (line: LogLine): string => {
    const text = logLineText(line);
    return logDisplayText(props.ansi ? stripAnsi(text) : text);
};

// Only while there is something to search for: an append with no query costs no pass of its own.
const texts = computed(() =>
    props.search && query.value !== '' ? props.lines.map(displayText) : [],
);
const hits = computed(() =>
    props.search ? logSearch(texts.value, query.value, LOG_HIT_LIMIT) : [],
);
const hitsByLine = computed(() => {
    const map = new Map<number, [number, number][]>();
    for (const hit of hits.value) {
        const list = map.get(hit.line) ?? [];
        list.push([hit.start, hit.end]);
        map.set(hit.line, list);
    }
    return map;
});
const currentHit = computed(() => hits.value[current.value]);

const showTimes = computed(
    () => props.timestamps && props.lines.some((line) => logLineTime(line) !== undefined),
);
const numberWidth = computed(() => `${String(props.lines.length).length}ch`);

const windowed = computed(() => props.lines.length > LOG_WINDOW_FROM);
const heights = computed(() =>
    props.lines.map((line) => (isLogHeading(line) ? LOG_HEADING_HEIGHT : LOG_LINE_HEIGHT)),
);
const range = computed(() => {
    if (!windowed.value) return { first: 0, last: props.lines.length - 1, before: 0, after: 0 };
    return logWindow({
        heights: heights.value,
        scrollTop: scrollTop.value - LOG_PADDING,
        viewport: viewport.value,
        overscan: LOG_OVERSCAN,
    });
});
const rows = computed(() => {
    const out: { line: LogLine; index: number }[] = [];
    for (let index = range.value.first; index <= range.value.last; index++) {
        out.push({ line: props.lines[index]!, index });
    }
    return out;
});

/** A count of hits as printed: a list cut at the limit says so. */
const totalOf = (count: number): string =>
    count >= LOG_HIT_LIMIT ? `${LOG_HIT_LIMIT}+` : String(count);

const countText = computed(() => {
    if (query.value === '') return '';
    if (hits.value.length === 0) return labels.value.logViewerNoMatches;
    return formatLabel(labels.value.logViewerMatches, {
        current: Math.max(0, current.value) + 1,
        total: totalOf(hits.value.length),
    });
});
const newCount = computed(() => Math.max(0, props.lines.length - pausedAt.value));
const showJump = computed(() => !follow.value && !atTail.value);

function segmentsOf(index: number): AnsiSegment[] {
    const text = logLineText(props.lines[index]!);
    return props.ansi
        ? parseAnsi(text).map((segment) => ({ ...segment, text: logDisplayText(segment.text) }))
        : [{ text: logDisplayText(text) }];
}

function piecesOf(index: number) {
    const hit = currentHit.value;
    return logPieces(
        segmentsOf(index),
        hitsByLine.value.get(index) ?? [],
        hit?.line === index ? hit.start : -1,
    );
}

function memoKey(index: number): string {
    const hit = currentHit.value;
    const list = hitsByLine.value.get(index);
    return list ? `${list.join(';')}|${hit?.line === index ? hit.start : -1}` : '';
}

function timeOf(line: LogLine): string {
    const time = logLineTime(line);
    return time === undefined
        ? ''
        : formatLogTime(time, { locale: props.locale, timeZone: props.timeZone });
}

function toneOf(line: LogLine): LogTone | undefined {
    return typeof line === 'string' || isLogHeading(line) ? undefined : line.tone;
}

function measure() {
    const el = scroller.value;
    if (!el) return;
    scrollTop.value = el.scrollTop;
    viewport.value = el.clientHeight;
    atTail.value = el.scrollHeight - el.clientHeight - el.scrollTop <= 4;
}

function setScroll(top: number) {
    const el = scroller.value;
    if (!el) return;
    el.scrollTop = top;
    placed = el.scrollTop;
    measure();
}

/**
 * Whether the reader has scrolled away from the tail: the view is more than 4px from it and not
 * where the family last put it. Read from the position, so it is the same answer whichever of an
 * append and a scroll event comes first; a log with no layout has no position to read.
 */
function readerLeft(): boolean {
    const el = scroller.value;
    if (!el || el.clientHeight === 0) return false;
    return (
        Math.abs(el.scrollTop - placed) > 1 && el.scrollHeight - el.clientHeight - el.scrollTop > 4
    );
}

/** After a measure: a reader who left pauses following, and a view that fell behind catches up. */
function settle() {
    measure();
    if (!follow.value) return;
    if (readerLeft()) askFollow(false);
    else if (!atTail.value && (scroller.value?.clientHeight ?? 0) > 0) toTail();
}

function toTail() {
    const el = scroller.value;
    if (el) setScroll(el.scrollHeight - el.clientHeight);
}

function askFollow(value: boolean) {
    if (value === follow.value) {
        if (value) void nextTick(toTail);
        return;
    }
    follow.value = value;
}

watch(follow, (value) => {
    if (value) void nextTick(toTail);
    else pausedAt.value = pauseFrom ?? props.lines.length;
    pauseFrom = undefined;
});

// Append-only: a shorter array, or one whose previous last entry changed, starts over.
let previous: { array: LogLine[]; length: number; last: LogLine | undefined } = {
    array: props.lines,
    length: props.lines.length,
    last: props.lines[props.lines.length - 1],
};
watch(
    () => [props.lines, props.lines.length] as const,
    ([lines, length]) => {
        const reset =
            length < previous.length ||
            (previous.length > 0 && lines[previous.length - 1] !== previous.last);
        // A reader who scrolled away before this append, its scroll event not yet here, pauses.
        const left = !reset && follow.value && readerLeft();
        if (left) {
            pauseFrom = previous.length;
            askFollow(false);
        }
        previous = { array: lines, length, last: lines[length - 1] };
        if (reset) {
            current.value = query.value !== '' && hits.value.length > 0 ? 0 : -1;
            pausedAt.value = length;
        }
        void nextTick(() => {
            // A controlled `follow` is still true until the parent takes the pause.
            if (follow.value && !left) toTail();
            else if (reset) setScroll(0);
            else measure();
        });
    },
);

watch(query, () => {
    current.value = hits.value.length > 0 ? 0 : -1;
    if (current.value >= 0) void reveal();
    status.value = countText.value;
});

async function reveal() {
    const hit = currentHit.value;
    if (!hit) return;
    askFollow(false);
    const el = scroller.value;
    if (!el) return;
    const top = logRowOffset(heights.value, hit.line) + LOG_PADDING;
    if (windowed.value || typeof HTMLElement.prototype.scrollIntoView !== 'function') {
        setScroll(Math.max(0, top - el.clientHeight / 2));
    }
    await nextTick();
    const mark = el.querySelector<HTMLElement>('[data-slot="log-viewer-hit"][data-current]');
    if (mark && typeof mark.scrollIntoView === 'function') {
        mark.scrollIntoView({ block: 'nearest', inline: 'nearest' });
        placed = el.scrollTop;
        measure();
    }
}

function walk(step: 1 | -1) {
    const total = hits.value.length;
    if (total === 0) return;
    current.value = current.value < 0 ? 0 : (current.value + step + total) % total;
    status.value = countText.value;
    void reveal();
}

function onSearchKey(event: KeyboardEvent) {
    if (event.key === 'Enter') {
        event.preventDefault();
        walk(event.shiftKey ? -1 : 1);
    } else if (event.key === 'Escape' && query.value !== '') {
        event.preventDefault();
        query.value = '';
    }
}

function onScroll() {
    measure();
    if (follow.value && readerLeft()) askFollow(false);
}

function onLogKey(event: KeyboardEvent) {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'End') {
        event.preventDefault();
        askFollow(true);
        void nextTick(toTail);
    } else if (event.key === 'Home' || event.key === 'PageUp' || event.key === 'ArrowUp') {
        askFollow(false);
    }
}

function jump() {
    askFollow(true);
    scroller.value?.focus();
}

/**
 * Says `text` in the status line. A message equal to the last one changes nothing in the document
 * and so is not announced again: it takes or loses a zero-width mark, as the copy family's does.
 */
function say(text: string) {
    status.value = status.value === text ? text + '\u200B' : text;
}

async function copyAll() {
    const done = await writeToClipboard(logPlainText(props.lines));
    const message = done ? labels.value.copied : labels.value.copyFailed;
    copied.value = done;
    say(message);
    clearTimeout(copyTimer);
    // The copy's word and its tick last as long as the copy family's do.
    copyTimer = setTimeout(() => {
        copied.value = false;
        if (status.value.replace('\u200B', '') === message) status.value = '';
    }, COPIED_MS);
}

function download() {
    saveTextFile(props.downloadName, logPlainText(props.lines));
}

let observer: ResizeObserver | undefined;
onMounted(() => {
    placed = scroller.value?.scrollTop ?? 0;
    measure();
    if (follow.value) toTail();
    if (typeof ResizeObserver !== 'undefined' && scroller.value) {
        observer = new ResizeObserver(() => settle());
        observer.observe(scroller.value);
    }
});
onBeforeUnmount(() => {
    observer?.disconnect();
    clearTimeout(copyTimer);
});
</script>

<template>
    <div data-slot="log-viewer" :class="cn(LOG_ROOT, props.class)">
        <div data-slot="log-viewer-toolbar" :class="LOG_TOOLBAR">
            <template v-if="props.search">
                <div data-slot="log-viewer-search" :class="LOG_SEARCH">
                    <SearchIcon :class="LOG_SEARCH_ICON" />
                    <Input
                        v-model="query"
                        type="search"
                        :aria-label="labels.logViewerSearch"
                        :placeholder="labels.logViewerSearch"
                        :class="LOG_SEARCH_INPUT"
                        @keydown="onSearchKey"
                    />
                </div>
                <span data-slot="log-viewer-count" :class="LOG_COUNT">{{ countText }}</span>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    :aria-label="labels.logViewerPrevious"
                    :disabled="hits.length === 0"
                    @click="walk(-1)"
                    ><ChevronUpIcon
                /></Button>
                <Button
                    variant="ghost"
                    size="icon-sm"
                    :aria-label="labels.logViewerNext"
                    :disabled="hits.length === 0"
                    @click="walk(1)"
                    ><ChevronDownIcon
                /></Button>
            </template>
            <span :class="LOG_SPACER" />
            <span data-slot="log-viewer-follow">
                <Chip
                    kind="toggle"
                    :label="labels.logViewerFollow"
                    :pressed="follow"
                    @update:pressed="askFollow"
                    ><template #icon><PlayIcon v-if="follow" /><PauseIcon v-else /></template
                ></Chip>
            </span>
            <button
                v-if="props.actions.includes('copy')"
                type="button"
                data-slot="log-viewer-copy"
                :aria-label="labels.logViewerCopy"
                :class="buttonVariants({ variant: 'ghost', size: 'icon-sm' })"
                @click="copyAll"
            >
                <CheckIcon v-if="copied" />
                <CopyIcon v-else />
            </button>
            <button
                v-if="props.actions.includes('download')"
                type="button"
                data-slot="log-viewer-download"
                :aria-label="labels.logViewerDownload"
                :class="buttonVariants({ variant: 'ghost', size: 'icon-sm' })"
                @click="download"
            >
                <DownloadIcon />
            </button>
        </div>
        <div :class="LOG_SURFACE">
            <div
                ref="scroller"
                data-slot="log-viewer-log"
                role="log"
                tabindex="0"
                :aria-label="props.label"
                :aria-live="props.live"
                :class="LOG_SCROLLER"
                @scroll="onScroll"
                @keydown="onLogKey"
            >
                <div
                    v-if="range.before > 0"
                    aria-hidden="true"
                    :style="{ height: `${range.before}px` }"
                />
                <div
                    v-for="row in rows"
                    :key="row.index"
                    v-memo="[
                        row.line,
                        props.lineNumbers,
                        showTimes,
                        numberWidth,
                        memoKey(row.index),
                        props.ansi,
                        props.locale,
                        props.timeZone,
                    ]"
                >
                    <div
                        v-if="isLogHeading(row.line)"
                        data-slot="log-viewer-heading"
                        :class="LOG_HEADING"
                    >
                        <span>
                            <slot name="line" :line="row.line" :index="row.index">
                                <LogPieces :pieces="piecesOf(row.index)" />
                            </slot>
                        </span>
                        <span
                            v-if="showTimes && timeOf(row.line)"
                            data-slot="log-viewer-time"
                            :class="LOG_HEADING_TIME"
                            ><span aria-hidden="true">· </span>{{ timeOf(row.line) }}</span
                        >
                    </div>
                    <div
                        v-else
                        data-slot="log-viewer-line"
                        :data-tone="toneOf(row.line)"
                        :class="LOG_LINE"
                    >
                        <span
                            v-if="props.lineNumbers"
                            data-slot="log-viewer-number"
                            aria-hidden="true"
                            :class="LOG_GUTTER"
                            :style="{ minWidth: numberWidth }"
                            >{{ row.index + 1 }}</span
                        >
                        <span v-if="showTimes" data-slot="log-viewer-time" :class="LOG_GUTTER">{{
                            timeOf(row.line)
                        }}</span>
                        <span :class="toneOf(row.line) && LOG_TONES[toneOf(row.line)!]">
                            <slot name="line" :line="row.line" :index="row.index">
                                <LogPieces :pieces="piecesOf(row.index)" />
                            </slot>
                        </span>
                    </div>
                </div>
                <div
                    v-if="range.after > 0"
                    aria-hidden="true"
                    :style="{ height: `${range.after}px` }"
                />
            </div>
            <button
                v-if="showJump"
                type="button"
                data-slot="log-viewer-jump"
                :class="LOG_JUMP"
                @click="jump"
            >
                <ArrowDownToLineIcon :class="LOG_JUMP_ICON" />
                {{ labels.logViewerJump
                }}<template v-if="newCount > 0"
                    >{{ ' · '
                    }}{{ formatLabel(labels.logViewerNewLines, { count: newCount }) }}</template
                >
            </button>
        </div>
        <span data-slot="log-viewer-status" role="status" :class="LOG_SR_ONLY">{{ status }}</span>
    </div>
</template>

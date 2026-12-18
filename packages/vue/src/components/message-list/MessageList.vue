<script setup lang="ts">
import {
    MESSAGE_LIST_LABELS,
    MESSAGE_LIST_NARROW,
    MESSAGE_LIST_SKELETON_ROWS,
    formatLabel,
    formatMessageDate,
    isAppendedList,
    messageListKeyTarget,
    messageRangeSelection,
    messageRowName,
    messageSelectionBar,
    withPageSelected,
    withRowSelected,
    type MessageListItem,
    type SelectionKey,
} from '@noix-dev/brix-core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    provide,
    ref,
    toRaw,
    useAttrs,
    useId,
    watch,
} from 'vue';
import type { HTMLAttributes, Slot } from 'vue';
import { cn } from '../../lib/cn';
import { takeListEscape } from '../../lib/escapeHold';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { EmptyState } from '../empty-state';
import { CheckIcon, RotateCcwIcon, StarIcon } from '../icon';
import { Avatar } from '../presence';
import { Spinner } from '../spinner';
import { MESSAGE_LIST_FOCUS } from './context';
import MessageListHead from './MessageListHead.vue';
import {
    MESSAGE_LIST,
    MESSAGE_LIST_BODY,
    MESSAGE_LIST_BOX,
    MESSAGE_LIST_BOX_FOCUS,
    MESSAGE_LIST_CHECK,
    MESSAGE_LIST_CHECK_GLYPH,
    MESSAGE_LIST_CHECK_GLYPH_OFF,
    MESSAGE_LIST_CHECK_ON,
    MESSAGE_LIST_DATE,
    MESSAGE_LIST_DATE_UNREAD,
    MESSAGE_LIST_DOT,
    MESSAGE_LIST_DOT_UNREAD,
    MESSAGE_LIST_END,
    MESSAGE_LIST_END_BUSY,
    MESSAGE_LIST_END_ERROR,
    MESSAGE_LIST_LEAD,
    MESSAGE_LIST_LEAD_FACES,
    MESSAGE_LIST_LINE,
    MESSAGE_LIST_MARKERS,
    MESSAGE_LIST_MUTED,
    MESSAGE_LIST_PREVIEW,
    MESSAGE_LIST_PREVIEW_INLINE,
    MESSAGE_LIST_PREVIEW_INLINE_THREE,
    MESSAGE_LIST_PREVIEW_INLINE_TWO,
    MESSAGE_LIST_PREVIEW_TWO,
    MESSAGE_LIST_ROW,
    MESSAGE_LIST_ROW_ACTIVE,
    MESSAGE_LIST_ROW_BODY,
    MESSAGE_LIST_ROW_CHECKED,
    MESSAGE_LIST_ROW_FOCUS,
    MESSAGE_LIST_ROW_IDLE,
    MESSAGE_LIST_SENDER,
    MESSAGE_LIST_SKELETON,
    MESSAGE_LIST_SKELETON_BAR,
    MESSAGE_LIST_SKELETON_BOX,
    MESSAGE_LIST_SKELETON_LINES,
    MESSAGE_LIST_SKELETON_ROW,
    MESSAGE_LIST_SKELETON_WIDTHS,
    MESSAGE_LIST_STAR,
    MESSAGE_LIST_STATUS,
    MESSAGE_LIST_SUBJECT,
    MESSAGE_LIST_THREAD,
    MESSAGE_LIST_UNREAD,
} from './messageListClasses';

/**
 * A dense list of messages: each row the sender, the subject, a one-line preview and a date, with
 * markers for unread, flagged, attachments, answered or forwarded and a thread count. It is a
 * listbox with one tab stop: one **active** row, the one a reader beside it shows
 * (`v-model:active`, the listbox's `aria-activedescendant`), and a **selection** of several rows
 * (`v-model:selected`, each row's `aria-selected`), which are two different things.
 *
 * KEYS, with focus on the listbox, clamp at the loaded ends as every listbox here does: ArrowUp
 * and ArrowDown by one (with no active row, ArrowDown to the first and ArrowUp to the last), Home
 * and End, PageUp and PageDown by the rows that fit. Shift with any of them moves and checks the
 * range from the anchor (the last row Space, a box press or a Ctrl or Cmd press checked, else the
 * active row), re-derived each time, so moving back unchecks what the range added. Space checks or
 * unchecks the active row and never scrolls; Ctrl or Cmd+A checks every loaded row, or with every
 * one checked, none; Escape clears a selection and is left alone when there is none; Enter, like a
 * double press, emits `open`. An arrow pressed with Alt, Ctrl or Meta is the browser's. A press on
 * a row makes it active; on its box, Shift or Ctrl or Cmd, it checks without moving the active row.
 *
 * A row's name is built from its fields (`messageRowName` in core), the preview is its
 * description. The date is `formatMessageDate`'s (a time today, a day and month this year, else
 * with the year) against `now`, or the clock read at setup, at mount and whenever `messages`
 * changes, never ticking; `formatDate` replaces its text. A polite status says the selection's
 * count and the first load.
 *
 * The head (`MessageListHead`, drawn here unless `externalHead`) holds a box that checks every
 * loaded row and the caller's `head` slot, which a selection bar replaces while rows are checked.
 * The end, after the rows, says how many are shown and asks for more (`load-more`), or with
 * `autoLoad` asks by itself once per page as it scrolls into view. `loading` with no rows draws
 * skeleton rows; `error` draws the failed state, with Try again while `retry` is listened for;
 * no rows draws the empty state. Appending rows moves nothing; replacing them keeps the active
 * row in view, or scrolls to the top. Under 400px of its own width the preview wraps to two lines.
 * `class`, `style` and every other attribute land on the root; the family's own listeners are on
 * the listbox inside it.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The listbox's name: the folder, "Inbox". */
            label: string;
            /** The loaded messages, in the order they are drawn. */
            messages: MessageListItem[];
            /** Two lines (the preview after the subject) or three (the preview on its own). */
            lines?: 2 | 3;
            /** Draws each message's face (`face`, else its sender's initials) before its lines. */
            faces?: boolean;
            /** The folder's size, when known: each row's `aria-setsize` and the end's count. */
            total?: number;
            /** Draws the end's Load more button. */
            hasMore?: boolean;
            /** The next page is loading: the end's spinner, and `aria-busy` on the listbox. */
            loadingMore?: boolean;
            /** The next page failed: the end's line (a string replaces it) and Try again. */
            loadMoreError?: boolean | string;
            /** Emits `load-more` by itself, once per page, as the end scrolls into view. */
            autoLoad?: boolean;
            /** The size of a page: the end then counts what Load more loads. */
            pageSize?: number;
            /** The first load (skeleton rows), or with rows a reload (`aria-busy` only). */
            loading?: boolean;
            /** The list failed to load; a string is the failed state's description. */
            error?: boolean | string;
            /** The empty state's title; "No messages" when not given. */
            emptyTitle?: string;
            /** The empty state's description; the empty state's own when not given. */
            emptyText?: string;
            /** The present the dates are read against. Left out: the clock, read at setup and mount. */
            now?: Date | number | string;
            /** BCP 47 tag. Left out: the provided language, else the page's, else the runtime's. */
            locale?: string;
            /** IANA zone the calendar day is read in. Left out: the runtime's. */
            timeZone?: string;
            /** Replaces a date's text; the `datetime` stays the ISO value. */
            formatDate?: (
                date: Date,
                context: { now: Date; locale: string; timeZone?: string },
            ) => string;
            /** Draws no head: the caller places `MessageListHead` where it wants. */
            externalHead?: boolean;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'onRetry'>
    >(),
    {
        lines: 3,
        faces: false,
        total: undefined,
        hasMore: false,
        loadingMore: false,
        loadMoreError: false,
        autoLoad: false,
        pageSize: undefined,
        loading: false,
        error: false,
        emptyTitle: undefined,
        emptyText: undefined,
        now: undefined,
        locale: undefined,
        timeZone: undefined,
        formatDate: undefined,
        externalHead: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Enter or a double press on a row: emitted with its key. */
    (e: 'open', key: SelectionKey): void;
    /** The end's Load more or Try again, or with `autoLoad` the end scrolled into view. */
    (e: 'load-more'): void;
    /** The failed state's Try again, drawn only while this is listened for. */
    (e: 'retry'): void;
}>();

/** The key of the row the reader shows, or `null`. */
const active = defineModel<SelectionKey | null>('active', { default: null });
/** The checked keys, in the order they were checked; keys not loaded are kept. */
const selected = defineModel<SelectionKey[]>('selected', { default: () => [] });

const slots = defineSlots<{
    /** The caller's head: a filter, a count, a sort. Hidden while rows are checked. */
    head?: () => unknown;
    /** The caller's bulk actions, given the checked keys and whether the list is narrow. */
    'selection-actions'?: (props: { selected: SelectionKey[]; narrow: boolean }) => unknown;
    /** The note under the bar, drawn while every loaded row is checked and more exist. */
    'selection-note'?: () => unknown;
    /** The empty state, in place of the built-in one. */
    empty?: () => unknown;
}>();

const attrs = useAttrs();
const listened = useListened();
const labels = useFamilyLabels(MESSAGE_LIST_LABELS);
const locale = useLanguageOrRuntime(() => props.locale);
const uid = useId();
const rowId = (index: number) => `message-list-${uid}-row-${index}`;
const previewId = (index: number) => `message-list-${uid}-preview-${index}`;

const root = ref<HTMLElement | null>(null);
const body = ref<HTMLElement | null>(null);
const listbox = ref<HTMLElement | null>(null);
const end = ref<HTMLElement | null>(null);

provide(MESSAGE_LIST_FOCUS, () => listbox.value?.focus());

// The present: the given `now`, else the clock read at setup, at mount and with new rows.
const clock = ref(Date.now());
const toMs = (value: Date | number | string): number =>
    value instanceof Date ? value.getTime() : new Date(value).getTime();
const nowMs = computed(() => {
    const given = props.now === undefined ? Number.NaN : toMs(props.now);
    return Number.isFinite(given) ? given : clock.value;
});

const failed = computed(
    () => props.error !== false && props.error !== undefined && props.error !== null,
);
const skeleton = computed(() => props.loading && props.messages.length === 0 && !failed.value);
const empty = computed(() => !failed.value && !skeleton.value && props.messages.length === 0);
const drawn = computed(() => !failed.value && !skeleton.value && props.messages.length > 0);
const keys = computed(() => props.messages.map((message) => message.key));
const checked = computed(() => new Set(selected.value));
const activeIndex = computed(() => (active.value === null ? -1 : keys.value.indexOf(active.value)));

const dates = computed(() =>
    props.messages.map((message) => {
        const date = formatMessageDate(message.date, {
            now: nowMs.value,
            locale: locale.value,
            timeZone: props.timeZone,
        });
        if (date === null) return null;
        const text = props.formatDate
            ? props.formatDate(new Date(date.iso), {
                  now: new Date(nowMs.value),
                  locale: locale.value,
                  timeZone: props.timeZone,
              })
            : date.text;
        return { text, iso: date.iso };
    }),
);
const names = computed(() =>
    props.messages.map((message, index) =>
        messageRowName(message, dates.value[index]?.text ?? '', labels.value),
    ),
);
const number = (value: number) => new Intl.NumberFormat(locale.value).format(value);

const status = computed(() => {
    if (props.loading) return labels.value.messageListLoading;
    if (selected.value.length > 0) {
        return formatLabel(labels.value.messageListSelected, {
            count: number(selected.value.length),
        });
    }
    return '';
});

const busy = computed(() => props.loadingMore || (props.loading && drawn.value));

// The end: how many the next page holds, the line and the button.
const nextCount = computed(() => {
    if (props.pageSize === undefined) return undefined;
    if (props.total === undefined) return props.pageSize;
    return Math.max(0, Math.min(props.pageSize, props.total - props.messages.length));
});
const loadError = computed(
    () =>
        props.loadMoreError !== false &&
        props.loadMoreError !== undefined &&
        props.loadMoreError !== null,
);
const endForm = computed<'failed' | 'busy' | 'more' | 'all' | null>(() => {
    if (loadError.value) return 'failed';
    if (props.loadingMore) return 'busy';
    if (props.hasMore) return 'more';
    if (props.total !== undefined) return 'all';
    return null;
});
const counted = (counted: string, plain: string) =>
    nextCount.value === undefined || nextCount.value === 0
        ? plain
        : formatLabel(counted, { count: number(nextCount.value) });
const failedText = computed(() =>
    typeof props.loadMoreError === 'string' && props.loadMoreError !== ''
        ? props.loadMoreError
        : counted(
              labels.value.messageListLoadMoreFailedCount,
              labels.value.messageListLoadMoreFailed,
          ),
);
const busyText = computed(() =>
    counted(labels.value.messageListLoadingMoreCount, labels.value.messageListLoadingMore),
);
const moreText = computed(() =>
    counted(labels.value.messageListLoadMoreCount, labels.value.messageListLoadMore),
);
const showingText = computed(() =>
    props.total === undefined
        ? ''
        : formatLabel(labels.value.messageListShowing, {
              shown: number(props.messages.length),
              total: number(props.total),
          }),
);
const allText = computed(() =>
    props.total === undefined
        ? ''
        : formatLabel(labels.value.messageListAllShown, { total: number(props.total) }),
);

/** The same keys in the same order: a parent that copies the array it is given keeps the anchor. */
function sameKeys(a: readonly SelectionKey[], b: readonly SelectionKey[] | null): boolean {
    if (a === b) return true;
    if (b === null || a.length !== b.length) return false;
    return a.every((key, index) => key === b[index]);
}

// The anchor of a Shift range, and the selection it was set against.
const anchor = ref<SelectionKey | null>(null);
const base = ref<SelectionKey[]>([]);
// The selection the family last wrote while setting the anchor. Anything else that changed it
// since (Escape, Ctrl or Cmd+A, the head box, the bar's clear button, the parent) makes the anchor's
// base stale, and the range is taken over what is checked now.
let written: SelectionKey[] | null = null;

function setActive(key: SelectionKey): void {
    if (active.value !== key) active.value = key;
}

function revealRow(index: number): void {
    void nextTick(() => {
        if (typeof document === 'undefined') return;
        const row = document.getElementById(rowId(index));
        row?.scrollIntoView?.({ block: 'nearest' });
    });
}

function toggle(key: SelectionKey): void {
    const next = withRowSelected(selected.value, key, !checked.value.has(key));
    selected.value = next;
    written = next;
    anchor.value = key;
    base.value = next;
}

/** The anchor a range starts from, and its base: the one set, else the active row. */
function rangeStart(): { from: SelectionKey | null; under: SelectionKey[] } {
    if (!sameKeys(toRaw(selected.value), toRaw(written))) {
        base.value = [...selected.value];
        if (selected.value.length === 0) anchor.value = null;
    }
    if (anchor.value !== null && keys.value.includes(anchor.value)) {
        return { from: anchor.value, under: base.value };
    }
    const from = activeIndex.value >= 0 ? keys.value[activeIndex.value]! : null;
    anchor.value = from;
    base.value = [...selected.value];
    return { from, under: base.value };
}

function selectRange(target: SelectionKey): void {
    const { from, under } = rangeStart();
    const next = messageRangeSelection(under, keys.value, from, target);
    selected.value = next;
    written = next;
}

function pageRows(): number {
    const box = body.value;
    if (!box || typeof document === 'undefined') return 1;
    const sample =
        (activeIndex.value >= 0 ? document.getElementById(rowId(activeIndex.value)) : null) ??
        document.getElementById(rowId(0));
    const height = sample?.offsetHeight ?? 0;
    if (height <= 0) return 1;
    return Math.max(1, Math.floor(box.clientHeight / height));
}

const MOVES = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp']);

function onKeydown(event: KeyboardEvent): void {
    const count = keys.value.length;
    const command = event.ctrlKey || event.metaKey;
    if (MOVES.has(event.key)) {
        if (event.altKey || command) return;
        const target = messageListKeyTarget(event.key, activeIndex.value, count, pageRows());
        if (target === undefined) return;
        event.preventDefault();
        const key = keys.value[target]!;
        if (event.shiftKey) selectRange(key);
        setActive(key);
        revealRow(target);
        return;
    }
    if (event.key === ' ' || event.key === 'Spacebar') {
        if (event.altKey || command) return;
        event.preventDefault();
        if (activeIndex.value >= 0) toggle(keys.value[activeIndex.value]!);
        return;
    }
    if (event.key === 'Enter') {
        if (event.altKey || command || event.shiftKey) return;
        if (activeIndex.value < 0) return;
        event.preventDefault();
        emit('open', keys.value[activeIndex.value]!);
        return;
    }
    if ((event.key === 'a' || event.key === 'A') && command && !event.altKey && !event.shiftKey) {
        event.preventDefault();
        const all = messageSelectionBar(keys.value, selected.value, {}).head.checked === true;
        selected.value = withPageSelected(selected.value, keys.value, !all);
        return;
    }
    if (event.key === 'Escape') {
        if (selected.value.length === 0) return;
        // Cancelled and stopped, and its repeats swallowed until the key is up, so a held Escape
        // clears the selection and closes nothing around the list.
        if (takeListEscape(event)) selected.value = [];
    }
}

function onRowClick(event: MouseEvent, index: number): void {
    const key = keys.value[index]!;
    const target = event.target;
    const onBox =
        target instanceof Element && target.closest('[data-slot="message-list-check"]') !== null;
    if (onBox) {
        toggle(key);
        return;
    }
    if (event.shiftKey) {
        selectRange(key);
        return;
    }
    if (event.ctrlKey || event.metaKey) {
        toggle(key);
        return;
    }
    setActive(key);
}

function onRowDoubleClick(event: MouseEvent, index: number): void {
    const target = event.target;
    if (target instanceof Element && target.closest('[data-slot="message-list-check"]')) return;
    if (event.shiftKey || event.ctrlKey || event.metaKey) return;
    emit('open', keys.value[index]!);
}

function rowClass(index: number): string {
    const key = keys.value[index]!;
    const state =
        index === activeIndex.value
            ? MESSAGE_LIST_ROW_ACTIVE
            : checked.value.has(key)
              ? MESSAGE_LIST_ROW_CHECKED
              : MESSAGE_LIST_ROW_IDLE;
    return cn(MESSAGE_LIST_ROW, state, MESSAGE_LIST_ROW_FOCUS);
}

const hasMarkers = (message: MessageListItem) =>
    (message.attachments ?? 0) > 0 || message.reply !== undefined || message.flagged === true;

// The skeleton: eight rows until the body and a row can be measured.
const skeletonRows = ref(MESSAGE_LIST_SKELETON_ROWS);
function measureSkeleton(): void {
    const box = body.value;
    const row = box?.querySelector<HTMLElement>('[data-slot="message-list-skeleton-row"]');
    const height = row?.offsetHeight ?? 0;
    const room = box?.clientHeight ?? 0;
    if (height > 0 && room > 0) {
        skeletonRows.value = Math.min(20, Math.max(1, Math.ceil(room / height)));
    }
}

// Narrow: the list's own width, measured once mounted.
const narrow = ref(false);
let resizeObserver: ResizeObserver | undefined;
let intersectionObserver: IntersectionObserver | undefined;
let endInView = false;
let askedAt = -1;

function askForMore(): void {
    if (!props.autoLoad || !endInView) return;
    if (!props.hasMore || props.loadingMore || loadError.value) return;
    if (askedAt === props.messages.length) return;
    askedAt = props.messages.length;
    emit('load-more');
}

// Observed afresh whenever the end, the rows or `autoLoad` change: the fresh first entry decides,
// never a stale `endInView` from the rows before.
function observeEnd(element: HTMLElement | null): void {
    intersectionObserver?.disconnect();
    endInView = false;
    if (!element || !props.autoLoad || typeof IntersectionObserver === 'undefined') return;
    intersectionObserver ??= new IntersectionObserver(
        (entries) => {
            const entry = entries[entries.length - 1];
            endInView = entry?.isIntersecting ?? false;
            askForMore();
        },
        { root: body.value },
    );
    intersectionObserver.observe(element);
}

onMounted(() => {
    clock.value = Date.now();
    measureSkeleton();
    if (typeof ResizeObserver !== 'undefined' && root.value) {
        resizeObserver = new ResizeObserver((entries) => {
            const width = entries[0]?.contentRect.width ?? 0;
            narrow.value = width > 0 && width < MESSAGE_LIST_NARROW;
        });
        resizeObserver.observe(root.value);
    }
    observeEnd(end.value);
});

onBeforeUnmount(() => {
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
});

watch(end, (element) => observeEnd(element), { flush: 'post' });
watch(
    () => props.autoLoad,
    () => observeEnd(end.value),
    { flush: 'post' },
);
// New rows are observed afresh; a list that is not an append is a new list, asked for again.
watch(
    () => [keys.value, props.hasMore, props.loadingMore, loadError.value] as const,
    ([after], [before]) => {
        if (after !== before) {
            if (!isAppendedList(before, after)) askedAt = -1;
            observeEnd(end.value);
            return;
        }
        askForMore();
    },
    { flush: 'post' },
);
watch(skeleton, (now) => {
    if (now) void nextTick(measureSkeleton);
});

// New rows: an append moves nothing; a new list keeps the active row in view, or goes to the top.
watch(
    keys,
    (after, before) => {
        if (props.now === undefined) clock.value = Date.now();
        if (isAppendedList(before, after)) return;
        if (activeIndex.value >= 0) {
            revealRow(activeIndex.value);
        } else if (body.value) {
            body.value.scrollTop = 0;
        }
    },
    { flush: 'post' },
);

const retryListeners = () => (listened('onRetry') ? { retry: () => emit('retry') } : {});
const rootAttrs = (): Record<string, unknown> => ({ ...attrs, class: undefined });
const emptySlot = () => hasContent(slots.empty as Slot | undefined);
</script>

<template>
    <div
        ref="root"
        v-bind="rootAttrs()"
        data-slot="message-list"
        :data-lines="lines"
        :class="cn(MESSAGE_LIST, props.class)"
    >
        <MessageListHead
            v-if="!externalHead"
            v-model:selected="selected"
            :messages="drawn ? messages : []"
            :has-more="hasMore"
            :total="total"
            :loading="loading"
            :narrow="narrow"
            :locale="props.locale"
        >
            <template v-if="slots.head" #head><slot name="head" /></template>
            <template #selection-actions="scope"
                ><slot name="selection-actions" v-bind="scope"
            /></template>
            <template v-if="slots['selection-note']" #selection-note
                ><slot name="selection-note"
            /></template>
        </MessageListHead>
        <div ref="body" data-slot="message-list-body" :class="MESSAGE_LIST_BODY">
            <EmptyState
                v-if="failed"
                variant="error"
                :description="typeof error === 'string' && error !== '' ? error : undefined"
                v-on="retryListeners()"
            />
            <template v-else-if="empty">
                <slot v-if="emptySlot()" name="empty" />
                <EmptyState
                    v-else
                    variant="empty"
                    :title="emptyTitle ?? labels.messageListEmpty"
                    :description="emptyText"
                />
            </template>
            <div v-else-if="skeleton" :class="MESSAGE_LIST_BOX">
                <div
                    v-for="row in skeletonRows"
                    :key="row"
                    data-slot="message-list-skeleton-row"
                    aria-hidden="true"
                    :class="MESSAGE_LIST_SKELETON_ROW"
                >
                    <span :class="cn(MESSAGE_LIST_SKELETON, MESSAGE_LIST_SKELETON_BOX)" />
                    <span :class="MESSAGE_LIST_SKELETON_LINES">
                        <span
                            v-for="line in lines"
                            :key="line"
                            :class="
                                cn(
                                    MESSAGE_LIST_SKELETON,
                                    MESSAGE_LIST_SKELETON_BAR,
                                    MESSAGE_LIST_SKELETON_WIDTHS[line - 1],
                                )
                            "
                        />
                    </span>
                </div>
            </div>
            <template v-else>
                <div
                    ref="listbox"
                    role="listbox"
                    aria-multiselectable="true"
                    tabindex="0"
                    :aria-label="label"
                    :aria-activedescendant="activeIndex >= 0 ? rowId(activeIndex) : undefined"
                    :aria-busy="busy ? 'true' : undefined"
                    :class="cn(MESSAGE_LIST_BOX, MESSAGE_LIST_BOX_FOCUS)"
                    @keydown="onKeydown"
                >
                    <div
                        v-for="(message, index) in messages"
                        :id="rowId(index)"
                        :key="message.key"
                        role="option"
                        data-slot="message-list-row"
                        :aria-selected="checked.has(message.key) ? 'true' : 'false'"
                        :aria-setsize="total ?? -1"
                        :aria-posinset="index + 1"
                        :aria-label="names[index]"
                        :aria-describedby="message.preview ? previewId(index) : undefined"
                        :data-active="index === activeIndex ? '' : undefined"
                        :data-unread="message.unread ? '' : undefined"
                        :class="rowClass(index)"
                        @click="onRowClick($event, index)"
                        @dblclick="onRowDoubleClick($event, index)"
                    >
                        <span :class="cn(MESSAGE_LIST_LEAD, faces && MESSAGE_LIST_LEAD_FACES)">
                            <span
                                aria-hidden="true"
                                :class="
                                    cn(MESSAGE_LIST_DOT, message.unread && MESSAGE_LIST_DOT_UNREAD)
                                "
                            />
                            <span
                                data-slot="message-list-check"
                                aria-hidden="true"
                                :class="
                                    cn(
                                        MESSAGE_LIST_CHECK,
                                        checked.has(message.key) && MESSAGE_LIST_CHECK_ON,
                                    )
                                "
                            >
                                <CheckIcon
                                    stroke-width="3"
                                    :class="
                                        cn(
                                            MESSAGE_LIST_CHECK_GLYPH,
                                            !checked.has(message.key) &&
                                                MESSAGE_LIST_CHECK_GLYPH_OFF,
                                        )
                                    "
                                />
                            </span>
                            <Avatar
                                v-if="faces"
                                size="sm"
                                decorative
                                :name="message.sender"
                                :src="message.face?.src"
                                :initials="message.face?.initials"
                            />
                        </span>
                        <span data-slot="message-list-row-body" :class="MESSAGE_LIST_ROW_BODY">
                            <span :class="MESSAGE_LIST_LINE">
                                <span
                                    :class="
                                        cn(
                                            MESSAGE_LIST_SENDER,
                                            message.unread && MESSAGE_LIST_UNREAD,
                                        )
                                    "
                                    >{{ message.sender }}</span
                                >
                                <span
                                    v-if="(message.threadCount ?? 0) > 1"
                                    :class="cn(MESSAGE_LIST_THREAD, MESSAGE_LIST_MUTED)"
                                    >{{ number(message.threadCount!) }}</span
                                >
                                <time
                                    data-slot="message-list-date"
                                    :datetime="dates[index]?.iso"
                                    :class="
                                        cn(
                                            MESSAGE_LIST_DATE,
                                            MESSAGE_LIST_MUTED,
                                            message.unread && MESSAGE_LIST_DATE_UNREAD,
                                        )
                                    "
                                    >{{ dates[index]?.text ?? '' }}</time
                                >
                            </span>
                            <span :class="MESSAGE_LIST_LINE">
                                <span
                                    :class="
                                        cn(
                                            MESSAGE_LIST_SUBJECT,
                                            message.unread && MESSAGE_LIST_UNREAD,
                                        )
                                    "
                                    >{{ message.subject
                                    }}<span
                                        v-if="message.preview"
                                        data-slot="message-list-preview-inline"
                                        aria-hidden="true"
                                        :class="
                                            cn(
                                                MESSAGE_LIST_PREVIEW_INLINE,
                                                MESSAGE_LIST_MUTED,
                                                lines === 3
                                                    ? MESSAGE_LIST_PREVIEW_INLINE_THREE
                                                    : MESSAGE_LIST_PREVIEW_INLINE_TWO,
                                            )
                                        "
                                        >{{ ` — ${message.preview}` }}</span
                                    ></span
                                >
                                <span
                                    v-if="hasMarkers(message)"
                                    data-slot="message-list-markers"
                                    aria-hidden="true"
                                    :class="cn(MESSAGE_LIST_MARKERS, MESSAGE_LIST_MUTED)"
                                >
                                    <svg
                                        v-if="(message.attachments ?? 0) > 0"
                                        data-marker="attachments"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        aria-hidden="true"
                                        focusable="false"
                                    >
                                        <path
                                            d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8"
                                        />
                                    </svg>
                                    <svg
                                        v-if="message.reply === 'forwarded'"
                                        data-marker="forwarded"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        aria-hidden="true"
                                        focusable="false"
                                    >
                                        <path d="m15 14 5-5-5-5" />
                                        <path d="M20 9H10a6 6 0 0 0-6 6v4" />
                                    </svg>
                                    <svg
                                        v-else-if="message.reply === 'answered'"
                                        data-marker="answered"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        aria-hidden="true"
                                        focusable="false"
                                    >
                                        <path d="M9 14 4 9l5-5" />
                                        <path d="M4 9h10a6 6 0 0 1 6 6v4" />
                                    </svg>
                                    <StarIcon
                                        v-if="message.flagged"
                                        data-marker="flagged"
                                        :class="MESSAGE_LIST_STAR"
                                    />
                                </span>
                            </span>
                            <span
                                v-if="message.preview"
                                :id="previewId(index)"
                                data-slot="message-list-preview"
                                :class="
                                    cn(
                                        MESSAGE_LIST_PREVIEW,
                                        MESSAGE_LIST_MUTED,
                                        lines === 2 && MESSAGE_LIST_PREVIEW_TWO,
                                    )
                                "
                                >{{ message.preview }}</span
                            >
                        </span>
                    </div>
                </div>
                <div
                    v-if="endForm !== null"
                    ref="end"
                    data-slot="message-list-end"
                    :data-state="endForm"
                    :class="MESSAGE_LIST_END"
                >
                    <template v-if="endForm === 'failed'">
                        <span :class="MESSAGE_LIST_END_ERROR">{{ failedText }}</span>
                        <Button variant="outline" size="sm" @click="emit('load-more')">
                            <RotateCcwIcon />{{ labels.messageListRetry }}
                        </Button>
                    </template>
                    <span v-else-if="endForm === 'busy'" :class="MESSAGE_LIST_END_BUSY">
                        <Spinner size="sm" />{{ busyText }}
                    </span>
                    <template v-else-if="endForm === 'more'">
                        <span v-if="total !== undefined">{{ showingText }}</span>
                        <Button variant="outline" size="sm" @click="emit('load-more')">
                            {{ moreText }}
                        </Button>
                    </template>
                    <span v-else>{{ allText }}</span>
                </div>
            </template>
        </div>
        <span role="status" aria-live="polite" :class="MESSAGE_LIST_STATUS">{{ status }}</span>
    </div>
</template>

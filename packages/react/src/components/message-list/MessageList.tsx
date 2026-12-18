import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { ComponentProps, KeyboardEvent, MouseEvent, ReactNode } from 'react';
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
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useEscapeGuard } from '../../lib/useEscapeGuard';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { Button } from '../button';
import { EmptyState } from '../empty-state';
import { CheckIcon, RotateCcwIcon, StarIcon } from '../icon';
import { Avatar } from '../presence';
import { Spinner } from '../spinner';
import { MessageListFocus } from './context';
import { MessageListHead, type MessageListSelectionActions } from './MessageListHead';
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

export type MessageListProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The listbox's name: the folder, "Inbox". */
    label: string;
    /** The loaded messages, in the order they are drawn. */
    messages: MessageListItem[];
    /** The key of the row the reader shows, or `null`. */
    active?: SelectionKey | null;
    /** The active row the list starts with while it keeps its own. */
    defaultActive?: SelectionKey | null;
    /** Every change of the active row. */
    onActiveChange?: (key: SelectionKey | null) => void;
    /** The checked keys, in the order they were checked; keys not loaded are kept. */
    selected?: SelectionKey[];
    /** The checked keys the list starts with while it keeps its own. */
    defaultSelected?: SelectionKey[];
    /** Every change of the checked keys. */
    onSelectedChange?: (keys: SelectionKey[]) => void;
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
    /** Calls `onLoadMore` by itself, once per page, as the end scrolls into view. */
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
    /**
     * The present the dates are read against. Left out: the clock, read at the first render and
     * when the rows change.
     */
    now?: Date | number | string;
    /**
     * BCP 47 tag. Left out: the provided language, else the page's `<html lang>`, else the
     * runtime's.
     */
    locale?: string;
    /** IANA zone the calendar day is read in. Left out: the runtime's. */
    timeZone?: string;
    /** Replaces a date's text; the `dateTime` stays the ISO value. */
    formatDate?: (date: Date, context: { now: Date; locale: string; timeZone?: string }) => string;
    /** Draws no head: the caller places `MessageListHead` where it wants. */
    externalHead?: boolean;
    /** Enter or a double press on a row: called with its key. */
    onOpen?: (key: SelectionKey) => void;
    /** The end's Load more or Try again, or with `autoLoad` the end scrolled into view. */
    onLoadMore?: () => void;
    /** The failed state's Try again, drawn only when this is given. */
    onRetry?: () => void;
    /** The caller's head: a filter, a count, a sort. Hidden while rows are checked. */
    head?: ReactNode;
    /** The caller's bulk actions, drawn in the selection bar. */
    selectionActions?: MessageListSelectionActions;
    /** The note under the bar, drawn while every loaded row is checked and more exist. */
    selectionNote?: ReactNode;
    /** The empty state, in place of the built-in one. */
    empty?: ReactNode;
};

const EMPTY: SelectionKey[] = [];
/** The same keys in the same order: a parent that copies the array it is given keeps the anchor. */
function sameKeys(a: readonly SelectionKey[], b: readonly SelectionKey[] | null): boolean {
    if (a === b) return true;
    if (b === null || a.length !== b.length) return false;
    return a.every((key, index) => key === b[index]);
}
/** The present, as a state updater: React calls it while it settles the next state. */
const readClock = (): number => Date.now();
const MOVES = new Set(['ArrowDown', 'ArrowUp', 'Home', 'End', 'PageDown', 'PageUp']);
const toMs = (value: Date | number | string): number =>
    value instanceof Date ? value.getTime() : new Date(value).getTime();
const given = (value: boolean | string | undefined | null): boolean =>
    value !== false && value !== undefined && value !== null;

/**
 * A dense list of messages: each row the sender, the subject, a one-line preview and a date, with
 * markers for unread, flagged, attachments, answered or forwarded and a thread count. It is a
 * listbox with one tab stop: one **active** row, the one a reader beside it shows (`active`, the
 * listbox's `aria-activedescendant`), and a **selection** of several rows (`selected`, each row's
 * `aria-selected`), which are two different things.
 *
 * KEYS, with focus on the listbox, clamp at the loaded ends as every listbox here does: ArrowUp
 * and ArrowDown by one (with no active row, ArrowDown to the first and ArrowUp to the last), Home
 * and End, PageUp and PageDown by the rows that fit. Shift with any of them moves and checks the
 * range from the anchor (the last row Space, a box press or a Ctrl or Cmd press checked, else the
 * active row), re-derived each time, so moving back unchecks what the range added. Space checks or
 * unchecks the active row and never scrolls; Ctrl or Cmd+A checks every loaded row, or with every
 * one checked, none; Escape clears a selection and is left alone when there is none; Enter, like a
 * double press, calls `onOpen`. An arrow pressed with Alt, Ctrl or Meta is the browser's. A press
 * on a row makes it active; on its box, Shift or Ctrl or Cmd, it checks without moving the active
 * row.
 *
 * A row's name is built from its fields (`messageRowName` in core), the preview is its
 * description. The date is `formatMessageDate`'s (a time today, a day and month this year, else
 * with the year) against `now`, or the clock read at the first render, at mount and whenever
 * `messages` changes, never ticking; `formatDate` replaces its text. A polite status says the
 * selection's count and the first load.
 *
 * The head (`MessageListHead`, drawn here unless `externalHead`) holds a box that checks every
 * loaded row and the caller's `head`, which a selection bar replaces while rows are checked. The
 * end, after the rows, says how many are shown and asks for more (`onLoadMore`), or with
 * `autoLoad` asks by itself once per page as it scrolls into view. `loading` with no rows draws
 * skeleton rows; `error` draws the failed state, with Try again when `onRetry` is given; no rows
 * draws the empty state. Appending rows moves nothing; replacing them keeps the active row in
 * view, or scrolls to the top. Under 400px of its own width the preview wraps to two lines.
 * `className`, `style` and every other prop land on the root; the family's own handlers are on
 * the listbox inside it.
 */
export function MessageList({
    label,
    messages,
    active: activeProp,
    defaultActive,
    onActiveChange,
    selected: selectedProp,
    defaultSelected,
    onSelectedChange,
    lines = 3,
    faces = false,
    total,
    hasMore = false,
    loadingMore = false,
    loadMoreError = false,
    autoLoad = false,
    pageSize,
    loading = false,
    error = false,
    emptyTitle,
    emptyText,
    now,
    locale: localeProp,
    timeZone,
    formatDate,
    externalHead = false,
    onOpen,
    onLoadMore,
    onRetry,
    head,
    selectionActions,
    selectionNote,
    empty: emptyNode,
    className,
    ...rest
}: MessageListProps) {
    const labels = useFamilyLabels(MESSAGE_LIST_LABELS);
    const provided = useUiLanguage();
    // The prop, the provided language, the page's `<html lang>`, the runtime's: a concrete tag, as
    // `formatDate`'s context needs one. Read while rendering, as the package promises no server.
    const locale =
        localeProp ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
        new Intl.DateTimeFormat().resolvedOptions().locale;
    const uid = useId();
    const rowId = (index: number) => `message-list-${uid}-row-${index}`;
    const previewId = (index: number) => `message-list-${uid}-preview-${index}`;

    const [active, setActiveState] = useControllableState<SelectionKey | null>({
        value: activeProp,
        defaultValue: defaultActive ?? null,
        onChange: onActiveChange,
    });
    const [selected, setSelected] = useControllableState<SelectionKey[]>({
        value: selectedProp,
        defaultValue: defaultSelected ?? EMPTY,
        onChange: onSelectedChange,
    });

    const root = useRef<HTMLDivElement>(null);
    const body = useRef<HTMLDivElement>(null);
    const listbox = useRef<HTMLDivElement>(null);
    const [end, setEnd] = useState<HTMLDivElement | null>(null);

    // The present: the given `now`, else the clock read at the first render, at mount and with
    // new rows.
    // The package promises no server render, so the first render is the client's and the clock
    // read there is the mount's. New rows read it again while rendering, React's pattern for
    // state that follows a prop, so the read cannot loop.
    const [clock, setClock] = useState(readClock);
    const keySignature = messages.map((message) => String(message.key)).join('\u0000');
    const [seenKeys, setSeenKeys] = useState(keySignature);
    if (seenKeys !== keySignature) {
        setSeenKeys(keySignature);
        if (now === undefined) setClock(readClock);
    }
    const givenNow = now === undefined ? Number.NaN : toMs(now);
    const nowMs = Number.isFinite(givenNow) ? givenNow : clock;

    const failed = given(error);
    const skeleton = loading && messages.length === 0 && !failed;
    const isEmpty = !failed && !skeleton && messages.length === 0;
    const drawn = !failed && !skeleton && messages.length > 0;
    const keys = messages.map((message) => message.key);
    const checked = new Set(selected);
    const activeIndex = active === null ? -1 : keys.indexOf(active);
    const number = (value: number) => new Intl.NumberFormat(locale).format(value);

    const dates = messages.map((message) => {
        const date = formatMessageDate(message.date, { now: nowMs, locale, timeZone });
        if (date === null) return null;
        const text = formatDate
            ? formatDate(new Date(date.iso), { now: new Date(nowMs), locale, timeZone })
            : date.text;
        return { text, iso: date.iso };
    });
    const names = messages.map((message, index) =>
        messageRowName(message, dates[index]?.text ?? '', labels),
    );

    let status = '';
    if (loading) status = labels.messageListLoading;
    else if (selected.length > 0) {
        status = formatLabel(labels.messageListSelected, { count: number(selected.length) });
    }
    const busy = loadingMore || (loading && drawn);

    // The end: how many the next page holds, the line and the button.
    let nextCount: number | undefined;
    if (pageSize !== undefined) {
        nextCount =
            total === undefined
                ? pageSize
                : Math.max(0, Math.min(pageSize, total - messages.length));
    }
    const loadError = given(loadMoreError);
    let endForm: 'failed' | 'busy' | 'more' | 'all' | null = null;
    if (loadError) endForm = 'failed';
    else if (loadingMore) endForm = 'busy';
    else if (hasMore) endForm = 'more';
    else if (total !== undefined) endForm = 'all';
    const counted = (template: string, plain: string) =>
        nextCount === undefined || nextCount === 0
            ? plain
            : formatLabel(template, { count: number(nextCount) });
    const failedText =
        typeof loadMoreError === 'string' && loadMoreError !== ''
            ? loadMoreError
            : counted(labels.messageListLoadMoreFailedCount, labels.messageListLoadMoreFailed);
    const busyText = counted(labels.messageListLoadingMoreCount, labels.messageListLoadingMore);
    const moreText = counted(labels.messageListLoadMoreCount, labels.messageListLoadMore);
    const showingText =
        total === undefined
            ? ''
            : formatLabel(labels.messageListShowing, {
                  shown: number(messages.length),
                  total: number(total),
              });
    const allText =
        total === undefined
            ? ''
            : formatLabel(labels.messageListAllShown, { total: number(total) });

    // The anchor of a Shift range, and the selection it was set against.
    const anchor = useRef<SelectionKey | null>(null);
    const base = useRef<SelectionKey[]>([]);
    // The selection the family last wrote while setting the anchor. Anything else that changed it
    // since (Escape, Ctrl or Cmd+A, the head box, the bar's clear button, the parent) makes the
    // anchor's base stale, and the range is taken over what is checked now.
    const written = useRef<SelectionKey[] | null>(null);

    function setActive(key: SelectionKey): void {
        if (active !== key) setActiveState(key);
    }

    // The row a key moved to, scrolled into view once it is drawn active.
    const reveal = useRef<number | null>(null);
    function revealRow(index: number): void {
        reveal.current = index;
    }
    useEffect(() => {
        if (reveal.current === null) return;
        const id = rowId(reveal.current);
        reveal.current = null;
        document.getElementById(id)?.scrollIntoView?.({ block: 'nearest' });
    });

    function toggle(key: SelectionKey): void {
        const next = withRowSelected(selected, key, !checked.has(key));
        setSelected(next);
        written.current = next;
        anchor.current = key;
        base.current = next;
    }

    function selectRange(target: SelectionKey): void {
        if (!sameKeys(selected, written.current)) {
            base.current = [...selected];
            if (selected.length === 0) anchor.current = null;
        }
        let from: SelectionKey | null;
        if (anchor.current !== null && keys.includes(anchor.current)) {
            from = anchor.current;
        } else {
            from = activeIndex >= 0 ? keys[activeIndex]! : null;
            anchor.current = from;
            base.current = [...selected];
        }
        const next = messageRangeSelection(base.current, keys, from, target);
        setSelected(next);
        written.current = next;
    }

    function pageRows(): number {
        const box = body.current;
        if (!box) return 1;
        const sample =
            (activeIndex >= 0 ? document.getElementById(rowId(activeIndex)) : null) ??
            document.getElementById(rowId(0));
        const height = sample?.offsetHeight ?? 0;
        if (height <= 0) return 1;
        return Math.max(1, Math.floor(box.clientHeight / height));
    }

    // Escape clears a selection, cancelled before the layers around the list hear it, and its
    // repeats are swallowed until the key is up, so a held Escape closes nothing around the list.
    useEscapeGuard(listbox, selected.length > 0, () => setSelected([]));

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const command = event.ctrlKey || event.metaKey;
        if (MOVES.has(event.key)) {
            if (event.altKey || command) return;
            const target = messageListKeyTarget(event.key, activeIndex, keys.length, pageRows());
            if (target === undefined) return;
            event.preventDefault();
            const key = keys[target]!;
            if (event.shiftKey) selectRange(key);
            if (target === activeIndex) {
                // A clamp draws nothing new, so no effect would run: bring the row back now.
                document.getElementById(rowId(target))?.scrollIntoView?.({ block: 'nearest' });
            } else {
                setActive(key);
                revealRow(target);
            }
            return;
        }
        if (event.key === ' ' || event.key === 'Spacebar') {
            if (event.altKey || command) return;
            event.preventDefault();
            if (activeIndex >= 0) toggle(keys[activeIndex]!);
            return;
        }
        if (event.key === 'Enter') {
            if (event.altKey || command || event.shiftKey) return;
            if (activeIndex < 0) return;
            event.preventDefault();
            onOpen?.(keys[activeIndex]!);
            return;
        }
        if (
            (event.key === 'a' || event.key === 'A') &&
            command &&
            !event.altKey &&
            !event.shiftKey
        ) {
            event.preventDefault();
            const all = messageSelectionBar(keys, selected, {}).head.checked === true;
            setSelected(withPageSelected(selected, keys, !all));
        }
    }

    function onRowClick(event: MouseEvent<HTMLDivElement>, index: number): void {
        const key = keys[index]!;
        const target = event.target;
        if (target instanceof Element && target.closest('[data-slot="message-list-check"]')) {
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

    function onRowDoubleClick(event: MouseEvent<HTMLDivElement>, index: number): void {
        const target = event.target;
        if (target instanceof Element && target.closest('[data-slot="message-list-check"]')) return;
        if (event.shiftKey || event.ctrlKey || event.metaKey) return;
        onOpen?.(keys[index]!);
    }

    function rowClass(index: number): string {
        const key = keys[index]!;
        const state =
            index === activeIndex
                ? MESSAGE_LIST_ROW_ACTIVE
                : checked.has(key)
                  ? MESSAGE_LIST_ROW_CHECKED
                  : MESSAGE_LIST_ROW_IDLE;
        return cn(MESSAGE_LIST_ROW, state, MESSAGE_LIST_ROW_FOCUS);
    }

    const hasMarkers = (message: MessageListItem) =>
        (message.attachments ?? 0) > 0 || message.reply !== undefined || message.flagged === true;

    // The skeleton: eight rows until the body and a row can be measured.
    const [skeletonRows, setSkeletonRows] = useState(MESSAGE_LIST_SKELETON_ROWS);
    useEffect(() => {
        if (!skeleton) return;
        const box = body.current;
        const row = box?.querySelector<HTMLElement>('[data-slot="message-list-skeleton-row"]');
        const height = row?.offsetHeight ?? 0;
        const room = box?.clientHeight ?? 0;
        if (height > 0 && room > 0) {
            setSkeletonRows(Math.min(20, Math.max(1, Math.ceil(room / height))));
        }
    }, [skeleton]);

    // Narrow: the list's own width, measured once mounted.
    const [narrow, setNarrow] = useState(false);
    useEffect(() => {
        const element = root.current;
        if (typeof ResizeObserver === 'undefined' || !element) return;
        const observer = new ResizeObserver((entries) => {
            const width = entries[0]?.contentRect.width ?? 0;
            setNarrow(width > 0 && width < MESSAGE_LIST_NARROW);
        });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    // `autoLoad`: once per page, as the end comes into view.
    const askedAt = useRef(-1);
    const endInView = useRef(false);
    const latest = useRef({ autoLoad, hasMore, loadingMore, loadError, count: 0, onLoadMore });
    useEffect(() => {
        latest.current = {
            autoLoad,
            hasMore,
            loadingMore,
            loadError,
            count: messages.length,
            onLoadMore,
        };
    });
    const askForMore = useCallback(() => {
        const state = latest.current;
        if (!state.autoLoad || !endInView.current) return;
        if (!state.hasMore || state.loadingMore || state.loadError) return;
        if (askedAt.current === state.count) return;
        askedAt.current = state.count;
        state.onLoadMore?.();
    }, []);
    useEffect(() => {
        endInView.current = false;
        if (!autoLoad || !end || typeof IntersectionObserver === 'undefined') return;
        const observer = new IntersectionObserver(
            (entries) => {
                const entry = entries[entries.length - 1];
                endInView.current = entry?.isIntersecting ?? false;
                askForMore();
            },
            { root: body.current },
        );
        observer.observe(end);
        return () => observer.disconnect();
        // Observed afresh for new rows too: the fresh first entry decides, never a stale
        // `endInView` from the rows before.
    }, [autoLoad, end, askForMore, keySignature]);
    useEffect(() => {
        askForMore();
    }, [hasMore, loadingMore, loadError, askForMore]);

    // New rows: an append moves nothing; a new list keeps the active row in view, or goes to the
    // top.
    const previous = useRef<SelectionKey[] | null>(null);
    useEffect(() => {
        const before = previous.current;
        previous.current = keys;
        // A list that is not an append is a new list, asked for again.
        if (before !== null && !isAppendedList(before, keys)) askedAt.current = -1;
        if (before === null || isAppendedList(before, keys)) return;
        if (activeIndex >= 0) {
            document.getElementById(rowId(activeIndex))?.scrollIntoView?.({ block: 'nearest' });
        } else if (body.current) {
            body.current.scrollTop = 0;
        }
        // Only a change of the rows themselves moves the scroller.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [keySignature]);

    const focusList = useCallback(() => listbox.current?.focus(), []);

    return (
        <div
            {...rest}
            ref={root}
            data-slot="message-list"
            data-lines={lines}
            className={cn(MESSAGE_LIST, className)}
        >
            <MessageListFocus.Provider value={focusList}>
                {externalHead ? null : (
                    <MessageListHead
                        messages={drawn ? messages : EMPTY_MESSAGES}
                        selected={selected}
                        onSelectedChange={setSelected}
                        hasMore={hasMore}
                        total={total}
                        loading={loading}
                        narrow={narrow}
                        locale={localeProp}
                        head={head}
                        selectionActions={selectionActions}
                        selectionNote={selectionNote}
                    />
                )}
            </MessageListFocus.Provider>
            <div ref={body} data-slot="message-list-body" className={MESSAGE_LIST_BODY}>
                {failed ? (
                    <EmptyState
                        variant="error"
                        description={typeof error === 'string' && error !== '' ? error : undefined}
                        onRetry={onRetry}
                    />
                ) : isEmpty ? (
                    emptyNode !== undefined && emptyNode !== null && emptyNode !== false ? (
                        emptyNode
                    ) : (
                        <EmptyState
                            variant="empty"
                            title={emptyTitle ?? labels.messageListEmpty}
                            description={emptyText}
                        />
                    )
                ) : skeleton ? (
                    <div className={MESSAGE_LIST_BOX}>
                        {Array.from({ length: skeletonRows }, (_, row) => (
                            <div
                                key={row}
                                data-slot="message-list-skeleton-row"
                                aria-hidden="true"
                                className={MESSAGE_LIST_SKELETON_ROW}
                            >
                                <span
                                    className={cn(MESSAGE_LIST_SKELETON, MESSAGE_LIST_SKELETON_BOX)}
                                />
                                <span className={MESSAGE_LIST_SKELETON_LINES}>
                                    {Array.from({ length: lines }, (_, line) => (
                                        <span
                                            key={line}
                                            className={cn(
                                                MESSAGE_LIST_SKELETON,
                                                MESSAGE_LIST_SKELETON_BAR,
                                                MESSAGE_LIST_SKELETON_WIDTHS[line],
                                            )}
                                        />
                                    ))}
                                </span>
                            </div>
                        ))}
                    </div>
                ) : (
                    <>
                        <div
                            ref={listbox}
                            role="listbox"
                            aria-multiselectable="true"
                            tabIndex={0}
                            aria-label={label}
                            aria-activedescendant={
                                activeIndex >= 0 ? rowId(activeIndex) : undefined
                            }
                            aria-busy={busy ? 'true' : undefined}
                            className={cn(MESSAGE_LIST_BOX, MESSAGE_LIST_BOX_FOCUS)}
                            onKeyDown={onKeyDown}
                        >
                            {messages.map((message, index) => {
                                const on = checked.has(message.key);
                                return (
                                    <div
                                        key={message.key}
                                        id={rowId(index)}
                                        role="option"
                                        data-slot="message-list-row"
                                        aria-selected={on ? 'true' : 'false'}
                                        aria-setsize={total ?? -1}
                                        aria-posinset={index + 1}
                                        aria-label={names[index]}
                                        aria-describedby={
                                            message.preview ? previewId(index) : undefined
                                        }
                                        data-active={index === activeIndex ? '' : undefined}
                                        data-unread={message.unread ? '' : undefined}
                                        className={rowClass(index)}
                                        onClick={(event) => onRowClick(event, index)}
                                        onDoubleClick={(event) => onRowDoubleClick(event, index)}
                                    >
                                        <span
                                            className={cn(
                                                MESSAGE_LIST_LEAD,
                                                faces && MESSAGE_LIST_LEAD_FACES,
                                            )}
                                        >
                                            <span
                                                aria-hidden="true"
                                                className={cn(
                                                    MESSAGE_LIST_DOT,
                                                    message.unread && MESSAGE_LIST_DOT_UNREAD,
                                                )}
                                            />
                                            <span
                                                data-slot="message-list-check"
                                                aria-hidden="true"
                                                className={cn(
                                                    MESSAGE_LIST_CHECK,
                                                    on && MESSAGE_LIST_CHECK_ON,
                                                )}
                                            >
                                                <CheckIcon
                                                    strokeWidth="3"
                                                    className={cn(
                                                        MESSAGE_LIST_CHECK_GLYPH,
                                                        !on && MESSAGE_LIST_CHECK_GLYPH_OFF,
                                                    )}
                                                />
                                            </span>
                                            {faces ? (
                                                <Avatar
                                                    size="sm"
                                                    decorative
                                                    name={message.sender}
                                                    src={message.face?.src}
                                                    initials={message.face?.initials}
                                                />
                                            ) : null}
                                        </span>
                                        <span
                                            data-slot="message-list-row-body"
                                            className={MESSAGE_LIST_ROW_BODY}
                                        >
                                            <span className={MESSAGE_LIST_LINE}>
                                                <span
                                                    className={cn(
                                                        MESSAGE_LIST_SENDER,
                                                        message.unread && MESSAGE_LIST_UNREAD,
                                                    )}
                                                >
                                                    {message.sender}
                                                </span>
                                                {(message.threadCount ?? 0) > 1 ? (
                                                    <span
                                                        className={cn(
                                                            MESSAGE_LIST_THREAD,
                                                            MESSAGE_LIST_MUTED,
                                                        )}
                                                    >
                                                        {number(message.threadCount!)}
                                                    </span>
                                                ) : null}
                                                <time
                                                    data-slot="message-list-date"
                                                    dateTime={dates[index]?.iso}
                                                    className={cn(
                                                        MESSAGE_LIST_DATE,
                                                        MESSAGE_LIST_MUTED,
                                                        message.unread && MESSAGE_LIST_DATE_UNREAD,
                                                    )}
                                                >
                                                    {dates[index]?.text ?? ''}
                                                </time>
                                            </span>
                                            <span className={MESSAGE_LIST_LINE}>
                                                <span
                                                    className={cn(
                                                        MESSAGE_LIST_SUBJECT,
                                                        message.unread && MESSAGE_LIST_UNREAD,
                                                    )}
                                                >
                                                    {message.subject}
                                                    {message.preview ? (
                                                        <span
                                                            data-slot="message-list-preview-inline"
                                                            aria-hidden="true"
                                                            className={cn(
                                                                MESSAGE_LIST_PREVIEW_INLINE,
                                                                MESSAGE_LIST_MUTED,
                                                                lines === 3
                                                                    ? MESSAGE_LIST_PREVIEW_INLINE_THREE
                                                                    : MESSAGE_LIST_PREVIEW_INLINE_TWO,
                                                            )}
                                                        >
                                                            {` — ${message.preview}`}
                                                        </span>
                                                    ) : null}
                                                </span>
                                                {hasMarkers(message) ? (
                                                    <span
                                                        data-slot="message-list-markers"
                                                        aria-hidden="true"
                                                        className={cn(
                                                            MESSAGE_LIST_MARKERS,
                                                            MESSAGE_LIST_MUTED,
                                                        )}
                                                    >
                                                        <Markers message={message} />
                                                    </span>
                                                ) : null}
                                            </span>
                                            {message.preview ? (
                                                <span
                                                    id={previewId(index)}
                                                    data-slot="message-list-preview"
                                                    className={cn(
                                                        MESSAGE_LIST_PREVIEW,
                                                        MESSAGE_LIST_MUTED,
                                                        lines === 2 && MESSAGE_LIST_PREVIEW_TWO,
                                                    )}
                                                >
                                                    {message.preview}
                                                </span>
                                            ) : null}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                        {endForm !== null ? (
                            <div
                                ref={setEnd}
                                data-slot="message-list-end"
                                data-state={endForm}
                                className={MESSAGE_LIST_END}
                            >
                                {endForm === 'failed' ? (
                                    <>
                                        <span className={MESSAGE_LIST_END_ERROR}>{failedText}</span>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => onLoadMore?.()}
                                        >
                                            <RotateCcwIcon />
                                            {labels.messageListRetry}
                                        </Button>
                                    </>
                                ) : endForm === 'busy' ? (
                                    <span className={MESSAGE_LIST_END_BUSY}>
                                        <Spinner size="sm" />
                                        {busyText}
                                    </span>
                                ) : endForm === 'more' ? (
                                    <>
                                        {total !== undefined ? <span>{showingText}</span> : null}
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => onLoadMore?.()}
                                        >
                                            {moreText}
                                        </Button>
                                    </>
                                ) : (
                                    <span>{allText}</span>
                                )}
                            </div>
                        ) : null}
                    </>
                )}
            </div>
            <span role="status" aria-live="polite" className={MESSAGE_LIST_STATUS}>
                {status}
            </span>
        </div>
    );
}

const EMPTY_MESSAGES: MessageListItem[] = [];

/** The markers after the subject, in order: the clip, the reply or forward arrow, the star. */
function Markers({ message }: { message: MessageListItem }) {
    const svg = {
        viewBox: '0 0 24 24',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        focusable: false,
    } as const;
    return (
        <>
            {(message.attachments ?? 0) > 0 ? (
                <svg {...svg} data-marker="attachments">
                    <path d="m20 11.5-8.2 8.2a5 5 0 0 1-7.1-7.1l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.8-7.8" />
                </svg>
            ) : null}
            {message.reply === 'forwarded' ? (
                <svg {...svg} data-marker="forwarded">
                    <path d="m15 14 5-5-5-5" />
                    <path d="M20 9H10a6 6 0 0 0-6 6v4" />
                </svg>
            ) : message.reply === 'answered' ? (
                <svg {...svg} data-marker="answered">
                    <path d="M9 14 4 9l5-5" />
                    <path d="M4 9h10a6 6 0 0 1 6 6v4" />
                </svg>
            ) : null}
            {message.flagged ? (
                <StarIcon data-marker="flagged" className={MESSAGE_LIST_STAR} />
            ) : null}
        </>
    );
}

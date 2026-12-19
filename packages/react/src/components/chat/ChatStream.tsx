import {
    CHAT_LABELS,
    captureChatAnchor,
    chatArrivalSentence,
    chatAtBottom,
    chatGroups,
    chatListChange,
    chatPlainText,
    chatRefocus,
    chatStateShown,
    chatTypingText,
    createChatAnnouncer,
    formatChatClock,
    formatChatDay,
    formatLabel,
    restoreChatAnchor,
    subscribeRelativeTimeClock,
    type ChatAnchor,
    type ChatAnnouncer,
    type ChatArrival,
    type ChatKey,
    type ChatMessageItem,
} from '@noix-dev/brix-core';
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentProps, FocusEvent, KeyboardEvent, ReactNode, Ref } from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { CommentEventRow } from '../comments/CommentEventRow';
import { EmptyState, Skeleton } from '../empty-state';
import { ArrowDownToLineIcon, RotateCcwIcon } from '../icon';
import { Spinner } from '../spinner';
import { ChatMessage, type ChatMessageHandlers } from './ChatMessage';
import {
    CHAT_DAY,
    CHAT_JUMP,
    CHAT_JUMP_ICON,
    CHAT_NEW,
    CHAT_OLDER,
    CHAT_OLDER_BUSY,
    CHAT_OLDER_ERROR,
    CHAT_SKELETON_FACE,
    CHAT_SKELETON_LINES,
    CHAT_SKELETON_ROW,
    CHAT_SR_ONLY,
    CHAT_START,
    CHAT_START_TEXT,
    CHAT_STREAM,
    CHAT_STREAM_ROWS,
    CHAT_STREAM_SCROLLER,
    CHAT_SYSTEM,
    CHAT_TYPING,
    CHAT_TYPING_DOT,
    CHAT_TYPING_DOTS,
} from './chatClasses';

/** What the stream's `ref` holds. */
interface ChatStreamHandle {
    /** Scrolls to the bottom. */
    readonly scrollToBottom: () => void;
    /** Scrolls to a loaded message and focuses it. */
    readonly focusMessage: (key: ChatKey) => void;
}

export type ChatStreamProps = Omit<ComponentProps<'div'>, 'children' | 'ref'> &
    Omit<ChatMessageHandlers, 'linkFor'> & {
        /** The log's name: "Messages in Workshop team". */
        label: string;
        /** The loaded messages, oldest first. */
        messages: ChatMessageItem[];
        /** The reader's id. */
        me?: ChatKey;
        /** The key of the last message the reader had seen; the "new" divider follows it. */
        lastSeen?: ChatKey | null;
        /** The names of who is typing. */
        typing?: readonly string[];
        /** Minutes between two messages of one group, at most. */
        groupWithin?: number;
        /** A key to open at: scrolled to and focused when the list is new. */
        scrollTo?: ChatKey | null;
        /** Older messages exist: the top draws Load older messages. */
        hasOlder?: boolean;
        /** Older messages are loading: the spinner, and `aria-busy` on the log. */
        loadingOlder?: boolean;
        /** Older messages failed to load; a string replaces the line. */
        olderError?: boolean | string;
        /** Calls `onLoadOlder` by itself when the top scrolls near. */
        autoLoad?: boolean;
        /** The first load (skeleton messages), or with messages a reload (`aria-busy`). */
        loading?: boolean;
        /** The stream failed to load; a string is the failed state's description. */
        error?: boolean | string;
        /** The present the day dividers are read against. Left out: the clock. */
        now?: Date | number | string;
        /** A link to a message, for More's Copy link. */
        linkFor?: (message: ChatMessageItem) => string | undefined;
        /** BCP 47 tag. Left out: the provided language, else the page's, else the runtime's. */
        locale?: string;
        /** IANA zone the days and times are read in. Left out: the runtime's. */
        timeZone?: string;
        /** Load older messages, Try again at the top, or with `autoLoad` the top scrolled near. */
        onLoadOlder?: () => void;
        /** The latest message seen while the document is visible, at most once a second. */
        onSeen?: (key: ChatKey) => void;
        /** The failed state's Try again, drawn only while this is given. */
        onRetry?: () => void;
        /** The start of the conversation, drawn when nothing older exists. */
        start?: ReactNode;
        /** Scrolls to the bottom, or to a message, from the caller. */
        ref?: Ref<ChatStreamHandle>;
    };

/**
 * The messages of one conversation, oldest first, as rows (never bubbles): core's `chatGroups`
 * puts a day divider before each calendar day and the "new" divider before the first message after
 * `lastSeen` that someone else wrote, and draws the face and the name once per group (one author,
 * each message within `groupWithin` minutes of the one before, nothing between). System lines are
 * the comment family's event row. Each message is a `ChatMessage`; the latest own message and any
 * own message still sending or failed draw their delivery state.
 *
 * SCROLL. The stream follows new messages only while the reader is within 24px of the bottom,
 * read at each scroll and before each change is drawn; away from it nothing moves and the jump
 * pill counts what came ("3 new"), or far from the bottom with nothing new says "Jump to latest".
 * The pill scrolls to the first new message (or the bottom), focuses it and goes. The reader's own
 * new message always scrolls to the bottom. Older messages put above keep the first message in
 * view at its offset (core's `captureChatAnchor`/`restoreChatAnchor`). Opening a conversation (a
 * new list) scrolls to the "new" divider a third of the way down, or to `scrollTo` and focuses it,
 * or to the bottom. `hasOlder` draws Load older messages, `autoLoad` asks by itself when the top
 * scrolls near, `loadingOlder` draws the spinner and sets `aria-busy`, `olderError` the line and
 * Try again; with none, the start (`start`, or the label contract's sentence).
 *
 * The log is silent (`role="log"`, `aria-live="off"`): the family writes one polite status with
 * only these sentences: one message from someone else, a burst collected for a second, arrivals
 * while scrolled up, an own failure, and older messages loaded when the button asked. Nothing is
 * said while the document is hidden.
 *
 * KEYS. The stream is one tab stop with roving focus on the messages and system lines: ArrowUp and
 * ArrowDown, Home and End, PageUp and PageDown move it and clamp at the loaded ends (none loads);
 * Tab from a message goes into its own controls, the only ones in the tab order; Enter on a
 * message focuses its toolbar's first button (on a failed one, Try again); Escape inside it
 * returns to the message; Shift+F10 or the menu key opens its More menu. A focused message that
 * goes hands focus to the next one, else the previous one, only while the stream held focus.
 *
 * `onSeen` is called with the key of the latest message whose bottom has been in view while the
 * document is visible, at most once a second. `loading` draws skeleton messages; `error` the
 * failed state, with Try again while `onRetry` is given. `className` and the other attributes
 * land on the root.
 *
 * SWITCHING. A list drawn empty while not `loading` is a conversation of its own, so its first
 * message is announced as an arrival. A switch to another conversation must therefore go through
 * `loading` (or replace the array with the new page in one step): an empty array with `loading`
 * false, then the new page, reads that page as arrivals.
 */
export function ChatStream({
    label,
    messages,
    me,
    lastSeen,
    typing = [],
    groupWithin = 5,
    scrollTo,
    hasOlder = false,
    loadingOlder = false,
    olderError = false,
    autoLoad = false,
    loading = false,
    error = false,
    now,
    linkFor,
    locale: localeProp,
    timeZone,
    onLoadOlder,
    onSeen,
    onRetry,
    onReact,
    onReply,
    onEdit,
    onDelete,
    onResend,
    onDiscard,
    onJump,
    reactionPicker,
    messageMenu,
    body,
    start,
    className,
    ref,
    ...rest
}: ChatStreamProps) {
    const labels = useFamilyLabels(CHAT_LABELS);
    const provided = useUiLanguage();
    const locale =
        localeProp ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
        new Intl.DateTimeFormat().resolvedOptions().locale;
    const uid = useId();
    const jumpId = `chat-stream-${uid}-jump`;
    const scroller = useRef<HTMLDivElement | null>(null);

    // Read at call time by the callbacks that outlive a render.
    const latest = useRef({ labels, locale, messages, me, onSeen, onLoadOlder });
    useLayoutEffect(() => {
        latest.current = { labels, locale, messages, me, onSeen, onLoadOlder };
    });

    // The present the day dividers are read against: the given `now`, else the shared clock.
    const [clock, setClock] = useState(() => Date.now());
    useEffect(() => subscribeRelativeTimeClock(60_000, (at: number) => setClock(at)), []);
    const given =
        now === undefined ? NaN : now instanceof Date ? now.getTime() : new Date(now).getTime();
    const nowMs = Number.isFinite(given) ? given : clock;

    const failed = error !== false && error !== undefined && error !== null;
    const olderFailed = olderError !== false && olderError !== undefined && olderError !== null;
    const skeleton = loading && messages.length === 0 && !failed;
    const busy = loadingOlder || (loading && messages.length > 0);

    const rows = chatGroups(messages, { me, groupWithin, lastSeen, timeZone });
    const keys = messages.map((message) => message.key);
    const stated = chatStateShown(messages, me);

    const dayText = (date: ChatMessageItem['date']) =>
        formatChatDay(date, { now: nowMs, locale, timeZone }, labels)?.text ?? '';

    /** The words a message's description starts with: the day and "New" drawn just before it. */
    const before = new Map<ChatKey, string[]>();
    let pending: string[] = [];
    for (const row of rows) {
        if (row.kind === 'day') pending.push(dayText(row.date));
        else if (row.kind === 'new') pending.push(labels.chatNew);
        else {
            if (pending.length > 0) before.set(row.key, pending);
            pending = [];
        }
    }

    const systemEvent = (message: ChatMessageItem) => {
        const time = formatChatClock(message.date, { locale, timeZone });
        return {
            kind: 'event' as const,
            id: message.key,
            actor: message.author?.name,
            text: message.text ?? '',
            timestamp: time?.text,
            datetime: time?.iso,
        };
    };

    const typingText = chatTypingText(typing, labels);

    // ---- The status --------------------------------------------------------------------------
    const [status, setStatus] = useState('');
    // The status is a loading word while `loading` holds; what was said before is not said again
    // once it falls (state derived from a prop, set while rendering).
    const [statusLoading, setStatusLoading] = useState(loading);
    if (statusLoading !== loading) {
        setStatusLoading(loading);
        setStatus('');
    }
    const statusTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const announcer = useRef<ChatAnnouncer | null>(null);
    useEffect(() => {
        const made = createChatAnnouncer({
            say: (text) => {
                if (typeof document !== 'undefined' && document.visibilityState === 'hidden')
                    return;
                setStatus('');
                clearTimeout(statusTimer.current);
                statusTimer.current = setTimeout(() => setStatus(text), 0);
            },
            sentence: (arrivals, atBottom) =>
                chatArrivalSentence(
                    arrivals,
                    atBottom,
                    latest.current.labels,
                    latest.current.locale,
                ),
        });
        announcer.current = made;
        return () => {
            made.dispose();
            clearTimeout(statusTimer.current);
            announcer.current = null;
        };
    }, []);

    // ---- Roving focus ------------------------------------------------------------------------
    const [current, setCurrent] = useState<ChatKey | null>(null);
    // A new list moves the roving stop off a message that went, during render (state derived from
    // a prop): to the next message, else the one before; a replaced list starts again at the end.
    const [listed, setListed] = useState(messages);
    if (listed !== messages) {
        setListed(messages);
        if (current !== null && !keys.includes(current)) {
            const change = chatListChange(
                listed.map((message) => message.key),
                keys,
            );
            setCurrent(
                change.replaced
                    ? null
                    : (chatRefocus(
                          listed.map((message) => message.key),
                          keys,
                          current,
                      ) ?? null),
            );
        }
    }
    const focusKey =
        current !== null && keys.includes(current) ? current : (keys[keys.length - 1] ?? null);

    function elementOf(key: ChatKey): HTMLElement | null {
        return (
            Array.from(
                scroller.current?.querySelectorAll<HTMLElement>('[data-chat-key]') ?? [],
            ).find((element) => element.dataset.chatKey === String(key)) ?? null
        );
    }

    /** Scrolls a drawn message into view and focuses it; the focus handler moves the stop. */
    function focusMessage(key: ChatKey, block: ScrollLogicalPosition = 'nearest'): void {
        const element = elementOf(key);
        element?.scrollIntoView?.({ block });
        element?.focus({ preventScroll: true });
    }

    /**
     * Whether focus is in the log. Kept by the focus events rather than read from the document,
     * because a focused message that is taken out of the page leaves the document's focus on the
     * body before anything here can read it.
     */
    const focusInside = useRef(false);
    function onBlur(event: FocusEvent<HTMLDivElement>): void {
        const next = event.relatedTarget;
        focusInside.current = next instanceof Node && event.currentTarget.contains(next);
    }

    function pageCount(): number {
        const box = scroller.current;
        const sample = focusKey === null ? null : elementOf(focusKey);
        const height = sample?.offsetHeight ?? 0;
        if (!box || height <= 0) return 1;
        return Math.max(1, Math.floor(box.clientHeight / height));
    }

    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        const target = event.target instanceof HTMLElement ? event.target : null;
        if (!target) return;
        const item = target.closest<HTMLElement>('[data-chat-key]');
        if (!item) return;
        const key = keys.find((value) => String(value) === item.dataset.chatKey);
        if (key === undefined) return;
        if (target !== item) {
            if (event.key === 'Escape' && !event.defaultPrevented) {
                event.preventDefault();
                focusMessage(key);
            }
            return;
        }
        const command = event.ctrlKey || event.metaKey || event.altKey;
        const index = keys.indexOf(key);
        const last = keys.length - 1;
        let next: number | undefined;
        if (event.key === 'ArrowUp') next = Math.max(0, index - 1);
        else if (event.key === 'ArrowDown') next = Math.min(last, index + 1);
        else if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = last;
        else if (event.key === 'PageUp') next = Math.max(0, index - pageCount());
        else if (event.key === 'PageDown') next = Math.min(last, index + pageCount());
        if (next !== undefined) {
            if (command || event.shiftKey) return;
            event.preventDefault();
            focusMessage(keys[next]!);
            return;
        }
        if (event.key === 'Enter' && !command && !event.shiftKey) {
            const first =
                item.querySelector<HTMLElement>('[data-slot="chat-failed"] button') ??
                item.querySelector<HTMLElement>('[data-slot="chat-message-toolbar"] button');
            if (first) {
                event.preventDefault();
                first.focus();
            }
        }
    }

    function onFocus(event: FocusEvent<HTMLDivElement>): void {
        focusInside.current = true;
        const target = event.target instanceof HTMLElement ? event.target : null;
        const item = target?.closest<HTMLElement>('[data-chat-key]');
        if (!item) return;
        const key = keys.find((value) => String(value) === item.dataset.chatKey);
        if (key !== undefined && current !== key) setCurrent(key);
    }

    // ---- Scroll ------------------------------------------------------------------------------
    const [far, setFar] = useState(false);
    const [unseen, setUnseen] = useState<ChatKey[]>([]);
    const pill = !skeleton && !failed && (unseen.length > 0 || far);
    const pillText =
        unseen.length > 0
            ? formatLabel(labels.chatJumpNew, {
                  count: new Intl.NumberFormat(locale).format(unseen.length),
              })
            : labels.chatJumpLatest;

    function readPlace(): void {
        const box = scroller.current;
        if (!box) return;
        const bottom = chatAtBottom(box);
        setFar(box.scrollHeight - box.scrollTop - box.clientHeight > box.clientHeight);
        if (bottom) setUnseen((was) => (was.length === 0 ? was : []));
    }

    function toBottom(): void {
        const box = scroller.current;
        if (!box) return;
        box.scrollTop = box.scrollHeight;
        readPlace();
    }

    function jump(): void {
        const first = unseen[0];
        if (first !== undefined) {
            const element = elementOf(first);
            const box = scroller.current;
            const fits =
                element && box ? box.scrollHeight - element.offsetTop <= box.clientHeight : true;
            if (fits) toBottom();
            else element?.scrollIntoView?.({ block: 'start' });
            setUnseen([]);
            focusMessage(first, fits ? 'nearest' : 'start');
        } else {
            toBottom();
            const last = keys[keys.length - 1];
            if (last !== undefined) focusMessage(last);
        }
        queueMicrotask(readPlace);
    }

    function onQuote(key: ChatKey): void {
        if (keys.includes(key)) focusMessage(key, 'center');
        onJump?.(key);
    }

    // Older messages: asked by the button (announced) or by `autoLoad` (not).
    const askedByButton = useRef(false);
    const askedAt = useRef(-1);
    function loadOlder(byButton: boolean): void {
        askedByButton.current = byButton;
        askedAt.current = messages.length;
        onLoadOlder?.();
    }
    function nearTop(): void {
        const box = scroller.current;
        if (!autoLoad || !box || !hasOlder || loadingOlder || olderFailed) return;
        if (box.scrollTop > 200 || askedAt.current === messages.length) return;
        loadOlder(false);
    }

    // Seen: the latest message whose bottom is in view, at most once a second.
    const seen = useRef<{
        sent?: ChatKey;
        wanted?: ChatKey;
        at: number;
        timer?: ReturnType<typeof setTimeout>;
    }>({ at: 0 });
    useEffect(() => () => clearTimeout(seen.current.timer), []);
    /** Forgets what was seen and the wait: another conversation is drawn. */
    function resetSeen(): void {
        clearTimeout(seen.current.timer);
        seen.current = { at: 0 };
    }
    function noteSeen(): void {
        const box = scroller.current;
        if (!box || typeof document === 'undefined' || document.visibilityState !== 'visible')
            return;
        const bottom = box.getBoundingClientRect().bottom;
        const known = latest.current.messages.map((message) => message.key);
        let found: ChatKey | undefined;
        for (const element of box.querySelectorAll<HTMLElement>('[data-chat-key]')) {
            if (element.getBoundingClientRect().bottom <= bottom + 1) {
                found = known.find((key) => String(key) === element.dataset.chatKey) ?? found;
            }
        }
        const state = seen.current;
        if (found === undefined || found === state.sent) return;
        state.wanted = found;
        const wait = 1000 - (Date.now() - state.at);
        if (state.timer !== undefined) return;
        const send = () => {
            state.timer = undefined;
            if (state.wanted === undefined || state.wanted === state.sent) return;
            state.sent = state.wanted;
            state.at = Date.now();
            latest.current.onSeen?.(state.sent);
        };
        if (wait <= 0) send();
        else state.timer = setTimeout(send, wait);
    }

    function onScroll(): void {
        readPlace();
        remember();
        nearTop();
        noteSeen();
    }

    /** Opens at the `scrollTo` key, else the "new" divider a third down, else the bottom. */
    function open(): void {
        const box = scroller.current;
        if (!box) return;
        setUnseen([]);
        if (scrollTo !== undefined && scrollTo !== null && keys.includes(scrollTo)) {
            focusMessage(scrollTo, 'center');
            queueMicrotask(readPlace);
            return;
        }
        const divider = box.querySelector<HTMLElement>('[data-slot="chat-new"]');
        if (divider) {
            box.scrollTop = Math.max(0, divider.offsetTop - box.clientHeight / 3);
            readPlace();
            return;
        }
        toBottom();
    }

    const arrivalOf = (message: ChatMessageItem): ChatArrival => ({
        author: message.author?.name ?? '',
        text:
            chatPlainText(message) ||
            (message.attachments ?? []).map((file) => file.name).join(', '),
        mentionsMe:
            me !== undefined && (message.mentions ?? []).some((key) => String(key) === String(me)),
    });

    /**
     * Where the reader was, as last read: at each scroll and after each change is drawn. A change
     * of `messages` reads it rather than the page, which already shows the new list by then.
     */
    const place = useRef<{ atBottom: boolean; anchor: ChatAnchor | null }>({
        atBottom: true,
        anchor: null,
    });
    function remember(): void {
        const box = scroller.current;
        if (!box) return;
        place.current = { atBottom: chatAtBottom(box), anchor: captureChatAnchor(box) };
    }
    const drawn = useRef<ChatMessageItem[] | null>(null);
    /** Whether the empty list last drawn was a conversation of its own, not one still loading. */
    const emptyShown = useRef(false);

    useLayoutEffect(() => {
        const previous = drawn.current;
        drawn.current = messages;
        if (previous === null) {
            open();
            remember();
            noteSeen();
            return;
        }
        if (previous === messages) return;
        const taken = place.current;
        const beforeKeys = previous.map((message) => message.key);
        const afterKeys = messages.map((message) => message.key);
        const change = chatListChange(beforeKeys, afterKeys, { emptyShown: emptyShown.current });
        emptyShown.current = messages.length === 0 && !loading && !failed;
        const wasAtBottom = taken.atBottom;
        if (change.replaced) {
            // Nothing of the conversation before may be said or reported after the switch.
            resetSeen();
            announcer.current?.reset();
            open();
            remember();
            noteSeen();
            return;
        }
        if (change.prepended > 0) {
            if (scroller.current) restoreChatAnchor(scroller.current, taken.anchor);
            if (askedByButton.current) {
                announcer.current?.now(
                    formatLabel(labels.chatOlderLoaded, { count: change.prepended }),
                );
            }
            askedByButton.current = false;
        }
        const failedBefore = new Set(
            previous.filter((message) => message.state === 'failed').map((message) => message.key),
        );
        const fresh = messages.filter((message) => change.appended.includes(message.key));
        const own = fresh.some(
            (message) => me !== undefined && String(message.author?.id) === String(me),
        );
        const others = fresh.filter(
            (message) =>
                message.kind !== 'system' &&
                (me === undefined || String(message.author?.id) !== String(me)),
        );
        if (own || (fresh.length > 0 && wasAtBottom)) toBottom();
        else if (others.length > 0) setUnseen((was) => [...was, ...others.map((m) => m.key)]);
        if (others.length > 0) announcer.current?.add(others.map(arrivalOf), wasAtBottom || own);
        const failedNow = messages.some(
            (message) =>
                message.state === 'failed' &&
                !failedBefore.has(message.key) &&
                me !== undefined &&
                String(message.author?.id) === String(me),
        );
        if (failedNow) announcer.current?.now(labels.chatOwnFailed);
        // The stop already moved while rendering; the focus follows it only if the log held it.
        const box = scroller.current;
        if (
            current !== null &&
            focusInside.current &&
            box &&
            !box.contains(document.activeElement)
        ) {
            elementOf(current)?.focus({ preventScroll: true });
        }
        setUnseen((was) => {
            const kept = was.filter((key) => afterKeys.includes(key));
            return kept.length === was.length ? was : kept;
        });
        readPlace();
        remember();
        noteSeen();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [messages]);
    // A list that stops loading, or that fails, is not an empty conversation the reader saw. After
    // the effect above, so a change of both in one render reads what was drawn before it.
    useLayoutEffect(() => {
        emptyShown.current = messages.length === 0 && !loading && !failed;
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [loading, failed]);

    // A conversation reopened at a key scrolls there.
    const scrolledTo = useRef(scrollTo);
    useEffect(() => {
        if (scrolledTo.current === scrollTo) return;
        scrolledTo.current = scrollTo;
        if (scrollTo !== undefined && scrollTo !== null && keys.includes(scrollTo))
            focusMessage(scrollTo, 'center');
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [scrollTo]);

    useEffect(() => {
        const onVisibility = () => {
            if (document.visibilityState === 'visible') noteSeen();
        };
        document.addEventListener('visibilitychange', onVisibility);
        return () => document.removeEventListener('visibilitychange', onVisibility);
    }, []);

    useImperativeHandle(ref, () => ({
        scrollToBottom: toBottom,
        focusMessage: (key: ChatKey) => focusMessage(key, 'center'),
    }));

    const toolbarNearTop = (key: ChatKey) => keys[0] === key && !hasOlder;

    let top: ReactNode;
    if (olderFailed) {
        top = (
            <>
                <span className={CHAT_OLDER_ERROR}>
                    {typeof olderError === 'string' && olderError !== ''
                        ? olderError
                        : labels.chatOlderFailed}
                </span>
                <Button variant="outline" size="sm" onClick={() => loadOlder(true)}>
                    <RotateCcwIcon />
                    {labels.chatResend}
                </Button>
            </>
        );
    } else if (loadingOlder) {
        top = (
            <span className={CHAT_OLDER_BUSY}>
                <Spinner size="sm" />
                {labels.chatLoadingOlder}
            </span>
        );
    } else if (hasOlder) {
        top = (
            <Button variant="outline" size="sm" onClick={() => loadOlder(true)}>
                {labels.chatLoadOlder}
            </Button>
        );
    } else {
        top = (
            <div data-slot="chat-start" className={CHAT_START}>
                {hasContent(start) ? start : <p className={CHAT_START_TEXT}>{labels.chatStart}</p>}
            </div>
        );
    }

    return (
        <div {...rest} data-slot="chat-stream" className={cn(CHAT_STREAM, className)}>
            {failed ? (
                <EmptyState
                    variant="error"
                    title={labels.chatFailed}
                    description={typeof error === 'string' && error !== '' ? error : undefined}
                    onRetry={onRetry}
                />
            ) : skeleton ? (
                <div aria-hidden="true" data-slot="chat-skeleton">
                    {[1, 2, 3, 4].map((place) => (
                        <div key={place} className={CHAT_SKELETON_ROW}>
                            <Skeleton shape="circle" className={CHAT_SKELETON_FACE} />
                            <span className={CHAT_SKELETON_LINES}>
                                <Skeleton width="30%" />
                                <Skeleton width={place % 2 === 0 ? '85%' : '60%'} />
                            </span>
                        </div>
                    ))}
                </div>
            ) : null}
            <div
                ref={scroller}
                role="log"
                aria-live="off"
                aria-label={label}
                aria-busy={busy ? 'true' : undefined}
                data-slot="chat-stream-log"
                className={CHAT_STREAM_SCROLLER}
                style={failed || skeleton ? { display: 'none' } : undefined}
                onScroll={onScroll}
                onKeyDown={onKeyDown}
                onFocus={onFocus}
                onBlur={onBlur}
            >
                <div className={CHAT_STREAM_ROWS}>
                    <div data-slot="chat-older" className={CHAT_OLDER}>
                        {top}
                    </div>
                    {rows.map((row) => {
                        const id = `${row.kind}-${String(row.key)}`;
                        if (row.kind === 'day')
                            return (
                                <div
                                    key={id}
                                    role="separator"
                                    data-slot="chat-day"
                                    className={CHAT_DAY}
                                >
                                    {dayText(row.date)}
                                </div>
                            );
                        if (row.kind === 'new')
                            return (
                                <div
                                    key={id}
                                    role="separator"
                                    data-slot="chat-new"
                                    className={CHAT_NEW}
                                >
                                    {labels.chatNew}
                                </div>
                            );
                        if (row.kind === 'system')
                            return (
                                <div
                                    key={id}
                                    data-slot="chat-system"
                                    data-chat-key={String(row.key)}
                                    tabIndex={focusKey === row.key ? 0 : -1}
                                    className={CHAT_SYSTEM}
                                >
                                    <CommentEventRow event={systemEvent(row.message)} />
                                </div>
                            );
                        return (
                            <ChatMessage
                                key={id}
                                message={row.message}
                                first={row.first}
                                own={row.own}
                                me={me}
                                showState={stated.has(row.key)}
                                tabbable={focusKey === row.key}
                                before={before.get(row.key)}
                                nearTop={toolbarNearTop(row.key)}
                                linkFor={linkFor}
                                locale={localeProp}
                                timeZone={timeZone}
                                onReact={onReact}
                                onReply={onReply}
                                onEdit={onEdit}
                                onDelete={onDelete}
                                onResend={onResend}
                                onDiscard={onDiscard}
                                onJump={onQuote}
                                reactionPicker={reactionPicker}
                                messageMenu={messageMenu}
                                body={body}
                            />
                        );
                    })}
                </div>
            </div>
            {!failed && !skeleton ? (
                <div data-slot="chat-typing" className={CHAT_TYPING}>
                    {typingText ? (
                        <span aria-hidden="true" className={CHAT_TYPING_DOTS}>
                            <i className={CHAT_TYPING_DOT} />
                            <i className={CHAT_TYPING_DOT} />
                            <i className={CHAT_TYPING_DOT} />
                        </span>
                    ) : null}
                    {typingText}
                </div>
            ) : null}
            {pill ? (
                <button
                    id={jumpId}
                    type="button"
                    data-slot="chat-jump"
                    className={CHAT_JUMP}
                    onClick={jump}
                >
                    <ArrowDownToLineIcon aria-hidden="true" className={CHAT_JUMP_ICON} />
                    {pillText}
                </button>
            ) : null}
            <span role="status" aria-live="polite" className={CHAT_SR_ONLY}>
                {loading ? labels.chatLoading : status}
            </span>
        </div>
    );
}

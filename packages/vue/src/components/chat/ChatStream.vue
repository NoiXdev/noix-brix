<script setup lang="ts">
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
    type ChatArrival,
    type ChatKey,
    type ChatMessageItem,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch } from 'vue';
import type { HTMLAttributes, Slot } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import CommentEventRow from '../comments/CommentEventRow.vue';
import { EmptyState, Skeleton } from '../empty-state';
import { ArrowDownToLineIcon, RotateCcwIcon } from '../icon';
import { Spinner } from '../spinner';
import ChatMessage from './ChatMessage.vue';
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

/**
 * The messages of one conversation, oldest first, as rows (never bubbles): core's `chatGroups`
 * puts a day divider before each calendar day and the "new" divider before the first message after
 * `lastSeen` that someone else wrote, and draws the face and the name once per group (one author,
 * each message within `groupWithin` minutes of the one before, nothing between). System lines are
 * `CommentEventRow`. Each message is a `ChatMessage`; the latest own message and any own message
 * still sending or failed draw their delivery state.
 *
 * SCROLL. The stream follows new messages only while the reader is within 24px of the bottom,
 * read at each scroll and before each change is drawn; away from it nothing moves and the jump
 * pill counts what came ("3 new"), or far from the bottom with nothing new says "Jump to latest".
 * The pill scrolls to the first new message (or the bottom), focuses it and goes. The reader's own
 * new message always scrolls to the bottom. Older messages put above keep the first message in
 * view at its offset (core's `captureChatAnchor`/`restoreChatAnchor`, not the browser's scroll
 * anchoring). Opening a conversation (a new list) scrolls to the "new" divider a third of the way
 * down, or to `scrollTo` and focuses it, or to the bottom. `hasOlder` draws Load older messages,
 * `autoLoad` asks by itself when the top scrolls near, `loadingOlder` draws the spinner and sets
 * `aria-busy`, `olderError` the line and Try again; with none, the start (the `start` slot, or the
 * label contract's sentence).
 *
 * The log is silent (`role="log"`, `aria-live="off"`): the family writes one polite status with
 * only these sentences: one message from someone else ("Jonas Brecht: …", cut at 140 characters,
 * "Mentions you." first when its `mentions` hold `me`), a burst collected for a second ("New
 * messages: 3, from …"), arrivals while scrolled up ("New messages below: 3"), an own failure, and
 * older messages loaded when the button asked. Nothing is said while the document is hidden.
 *
 * KEYS. The stream is one tab stop with roving focus on the messages and system lines: ArrowUp and
 * ArrowDown, Home and End, PageUp and PageDown move it and clamp at the loaded ends (none loads);
 * Tab from a message goes into its own controls, the only ones in the tab order; Enter on a
 * message focuses its toolbar's first button (on a failed one, Try again); Escape inside it
 * returns to the message; Shift+F10 or the menu key opens its More menu. A focused message that
 * goes hands focus to the next one, else the previous one, only while the stream held focus.
 *
 * `seen` emits the key of the latest message whose bottom has been in view while the document is
 * visible, at most once a second. `loading` draws skeleton messages; `error` the failed state,
 * with Try again while `retry` is listened for. `class` and the other attributes land on the root.
 *
 * SWITCHING. A list drawn empty while not `loading` is a conversation of its own, so its first
 * message is announced as an arrival. A switch to another conversation must therefore go through
 * `loading` (or replace the array with the new page in one step): an empty array with `loading`
 * false, then the new page, reads that page as arrivals.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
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
            /** Emits `load-older` by itself when the top scrolls near. */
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
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<
            ElementPassThrough,
            | 'onReact'
            | 'onReply'
            | 'onEdit'
            | 'onDelete'
            | 'onResend'
            | 'onDiscard'
            | 'onJump'
            | 'onRetry'
            | 'onSeen'
        >
    >(),
    {
        me: undefined,
        lastSeen: undefined,
        typing: () => [],
        groupWithin: 5,
        scrollTo: undefined,
        hasOlder: false,
        loadingOlder: false,
        olderError: false,
        autoLoad: false,
        loading: false,
        error: false,
        now: undefined,
        linkFor: undefined,
        locale: undefined,
        timeZone: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Load older messages, Try again at the top, or with `autoLoad` the top scrolled near. */
    'load-older': [];
    /** The latest message seen while the document is visible, at most once a second. */
    seen: [key: ChatKey];
    /** A reaction chip, or the picker's choice: the message's key and the emoji. */
    react: [key: ChatKey, emoji: string];
    /** Reply: the message's key. */
    reply: [key: ChatKey];
    /** Edit, `me`'s messages only. */
    edit: [key: ChatKey];
    /** Delete, `me`'s messages only. The caller confirms. */
    delete: [key: ChatKey];
    /** A failed message's Try again. */
    resend: [key: ChatKey];
    /** A failed message's Delete. */
    discard: [key: ChatKey];
    /** A quote: the original's key. A loaded original is also scrolled to and focused. */
    jump: [key: ChatKey];
    /** The failed state's Try again, drawn only while this is listened for. */
    retry: [];
}>();

const slots = defineSlots<{
    /** The caller's items in a message's More menu. */
    'message-menu'?: (props: { message: ChatMessageItem }) => unknown;
    /** What a message's React and add chip open. */
    'reaction-picker'?: (props: {
        message: ChatMessageItem;
        react: (emoji: string) => void;
        close: () => void;
    }) => unknown;
    /** The start of the conversation, drawn when nothing older exists. */
    start?: () => unknown;
    /** A message's body drawn by the caller. */
    body?: (props: { message: ChatMessageItem }) => unknown;
}>();

const attrs = useAttrs();
const listened = useListened();
const labels = useFamilyLabels(CHAT_LABELS);
const locale = useLanguageOrRuntime(() => props.locale);
const uid = useId();
const jumpId = `chat-stream-${uid}-jump`;

const root = ref<HTMLElement | null>(null);
const scroller = ref<HTMLElement | null>(null);

const clock = ref(Date.now());
const nowMs = computed(() => {
    if (props.now === undefined) return clock.value;
    const given = props.now instanceof Date ? props.now.getTime() : new Date(props.now).getTime();
    return Number.isFinite(given) ? given : clock.value;
});

const failed = computed(
    () => props.error !== false && props.error !== undefined && props.error !== null,
);
const olderFailed = computed(
    () => props.olderError !== false && props.olderError !== undefined && props.olderError !== null,
);
const skeleton = computed(() => props.loading && props.messages.length === 0 && !failed.value);
const busy = computed(() => props.loadingOlder || (props.loading && props.messages.length > 0));

const rows = computed(() =>
    chatGroups(props.messages, {
        me: props.me,
        groupWithin: props.groupWithin,
        lastSeen: props.lastSeen,
        timeZone: props.timeZone,
    }),
);
const keys = computed(() => props.messages.map((message) => message.key));
const stated = computed(() => chatStateShown(props.messages, props.me));

/** The words a message's description starts with: the day and "New" drawn just before it. */
const before = computed(() => {
    const out = new Map<ChatKey, string[]>();
    let pending: string[] = [];
    for (const row of rows.value) {
        if (row.kind === 'day') pending.push(dayText(row.date));
        else if (row.kind === 'new') pending.push(labels.value.chatNew);
        else {
            if (pending.length > 0) out.set(row.key, pending);
            pending = [];
        }
    }
    return out;
});

function dayText(date: ChatMessageItem['date']): string {
    return (
        formatChatDay(
            date,
            { now: nowMs.value, locale: locale.value, timeZone: props.timeZone },
            labels.value,
        )?.text ?? ''
    );
}

function systemEvent(message: ChatMessageItem) {
    const time = formatChatClock(message.date, { locale: locale.value, timeZone: props.timeZone });
    return {
        kind: 'event' as const,
        id: message.key,
        actor: message.author?.name,
        text: message.text ?? '',
        timestamp: time?.text,
        datetime: time?.iso,
    };
}

const typingText = computed(() => chatTypingText(props.typing, labels.value));

// ---- The status ----------------------------------------------------------------------------
const status = ref('');
// The status is a loading word while `loading` holds; what was said before is not said again
// once it falls.
watch(
    () => props.loading,
    () => (status.value = ''),
);
function say(text: string): void {
    if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
    status.value = '';
    void nextTick(() => (status.value = text));
}
const announcer = createChatAnnouncer({
    say,
    sentence: (arrivals, atBottom) =>
        chatArrivalSentence(arrivals, atBottom, labels.value, locale.value),
});
onBeforeUnmount(() => announcer.dispose());

// ---- Roving focus --------------------------------------------------------------------------
const current = ref<ChatKey | null>(null);
const focusKey = computed<ChatKey | null>(() => {
    if (current.value !== null && keys.value.includes(current.value)) return current.value;
    return keys.value[keys.value.length - 1] ?? null;
});

function elementOf(key: ChatKey): HTMLElement | null {
    return (
        Array.from(scroller.value?.querySelectorAll<HTMLElement>('[data-chat-key]') ?? []).find(
            (element) => element.dataset.chatKey === String(key),
        ) ?? null
    );
}

function focusMessage(key: ChatKey, block: ScrollLogicalPosition = 'nearest'): void {
    current.value = key;
    void nextTick(() => {
        const element = elementOf(key);
        element?.scrollIntoView?.({ block });
        element?.focus({ preventScroll: true });
    });
}

function holdsFocus(): boolean {
    if (typeof document === 'undefined') return false;
    const active = document.activeElement;
    return active instanceof Node && (scroller.value?.contains(active) ?? false);
}

function pageCount(): number {
    const box = scroller.value;
    const sample = focusKey.value === null ? null : elementOf(focusKey.value);
    const height = sample?.offsetHeight ?? 0;
    if (!box || height <= 0) return 1;
    return Math.max(1, Math.floor(box.clientHeight / height));
}

function onKeydown(event: KeyboardEvent): void {
    const target = event.target instanceof HTMLElement ? event.target : null;
    if (!target) return;
    const item = target.closest<HTMLElement>('[data-chat-key]');
    if (!item) return;
    const key = keys.value.find((value) => String(value) === item.dataset.chatKey);
    if (key === undefined) return;
    if (target !== item) {
        if (event.key === 'Escape' && !event.defaultPrevented) {
            event.preventDefault();
            focusMessage(key);
        }
        return;
    }
    const command = event.ctrlKey || event.metaKey || event.altKey;
    const index = keys.value.indexOf(key);
    const last = keys.value.length - 1;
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
        focusMessage(keys.value[next]!);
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
        return;
    }
}

function onFocusin(event: FocusEvent): void {
    const target = event.target instanceof HTMLElement ? event.target : null;
    const item = target?.closest<HTMLElement>('[data-chat-key]');
    if (!item) return;
    const key = keys.value.find((value) => String(value) === item.dataset.chatKey);
    if (key !== undefined && current.value !== key) current.value = key;
}

// ---- Scroll --------------------------------------------------------------------------------
const atBottom = ref(true);
const far = ref(false);
const unseen = ref<ChatKey[]>([]);
const pill = computed(
    () => !skeleton.value && !failed.value && (unseen.value.length > 0 || far.value),
);
const pillText = computed(() =>
    unseen.value.length > 0
        ? formatLabel(labels.value.chatJumpNew, {
              count: new Intl.NumberFormat(locale.value).format(unseen.value.length),
          })
        : labels.value.chatJumpLatest,
);

function readPlace(): void {
    const box = scroller.value;
    if (!box) return;
    atBottom.value = chatAtBottom(box);
    far.value = box.scrollHeight - box.scrollTop - box.clientHeight > box.clientHeight;
    if (atBottom.value) unseen.value = [];
}

function toBottom(): void {
    const box = scroller.value;
    if (!box) return;
    box.scrollTop = box.scrollHeight;
    readPlace();
}

function jump(): void {
    const first = unseen.value[0];
    if (first !== undefined) {
        const element = elementOf(first);
        const box = scroller.value;
        const fits =
            element && box ? box.scrollHeight - element.offsetTop <= box.clientHeight : true;
        if (fits) toBottom();
        else element?.scrollIntoView?.({ block: 'start' });
        unseen.value = [];
        focusMessage(first, fits ? 'nearest' : 'start');
    } else {
        toBottom();
        const last = keys.value[keys.value.length - 1];
        if (last !== undefined) focusMessage(last);
    }
    void nextTick(readPlace);
}

function onQuote(key: ChatKey): void {
    if (keys.value.includes(key)) focusMessage(key, 'center');
    emit('jump', key);
}

// Older messages: asked by the button (announced) or by `autoLoad` (not).
let askedByButton = false;
let askedAt = -1;
function loadOlder(byButton: boolean): void {
    askedByButton = byButton;
    askedAt = props.messages.length;
    emit('load-older');
}
function nearTop(): void {
    const box = scroller.value;
    if (!props.autoLoad || !box || !props.hasOlder || props.loadingOlder || olderFailed.value)
        return;
    if (box.scrollTop > 200 || askedAt === props.messages.length) return;
    loadOlder(false);
}

// Seen: the latest message whose bottom is in view, at most once a second.
let seenSent: ChatKey | undefined;
let seenWanted: ChatKey | undefined;
let seenAt = 0;
let seenTimer: ReturnType<typeof setTimeout> | undefined;
function noteSeen(): void {
    const box = scroller.value;
    if (!box || typeof document === 'undefined' || document.visibilityState !== 'visible') return;
    const bottom = box.getBoundingClientRect().bottom;
    let latest: ChatKey | undefined;
    for (const element of box.querySelectorAll<HTMLElement>('[data-chat-key]')) {
        if (element.getBoundingClientRect().bottom <= bottom + 1) {
            latest = keys.value.find((key) => String(key) === element.dataset.chatKey) ?? latest;
        }
    }
    if (latest === undefined || latest === seenSent) return;
    seenWanted = latest;
    const wait = 1000 - (Date.now() - seenAt);
    if (seenTimer !== undefined) return;
    const send = () => {
        seenTimer = undefined;
        if (seenWanted === undefined || seenWanted === seenSent) return;
        seenSent = seenWanted;
        seenAt = Date.now();
        emit('seen', seenSent);
    };
    if (wait <= 0) send();
    else seenTimer = setTimeout(send, wait);
}
onBeforeUnmount(() => clearTimeout(seenTimer));

/** Forgets what was seen and the wait: another conversation is drawn. */
function resetSeen(): void {
    clearTimeout(seenTimer);
    seenTimer = undefined;
    seenWanted = undefined;
    seenSent = undefined;
    seenAt = 0;
}

function onScroll(): void {
    readPlace();
    nearTop();
    noteSeen();
}

/** Opens at the `scrollTo` key, else the "new" divider a third down, else the bottom. */
function open(): void {
    const box = scroller.value;
    if (!box) return;
    unseen.value = [];
    if (
        props.scrollTo !== undefined &&
        props.scrollTo !== null &&
        keys.value.includes(props.scrollTo)
    ) {
        focusMessage(props.scrollTo, 'center');
        void nextTick(readPlace);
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
    text: chatPlainText(message) || (message.attachments ?? []).map((file) => file.name).join(', '),
    mentionsMe:
        props.me !== undefined &&
        (message.mentions ?? []).some((key) => String(key) === String(props.me)),
});

/**
 * What the last change left: the keys, the own messages that had failed, and whether the empty
 * list was drawn as a conversation. Kept here rather than read from the watcher's old value,
 * because a message pushed onto the same array, or a state changed in place, has no old value.
 */
let drawn = {
    keys: props.messages.map((message) => message.key),
    failed: new Set(
        props.messages.filter((message) => message.state === 'failed').map((m) => m.key),
    ),
    emptyShown: props.messages.length === 0 && !props.loading && !failed.value,
};

// The keys and the states are watched, not the array: a caller that pushes onto the same array
// is followed, announced and counted as one that gives a new one.
watch(
    () => props.messages.map((message) => `${String(message.key)}\u0000${message.state ?? ''}`),
    () => {
        const after = props.messages;
        const beforeKeys = drawn.keys;
        const afterKeys = after.map((message) => message.key);
        const change = chatListChange(beforeKeys, afterKeys, { emptyShown: drawn.emptyShown });
        const box = scroller.value;
        const wasAtBottom = box ? chatAtBottom(box) : true;
        const anchor: ChatAnchor | null =
            box && change.prepended > 0 ? captureChatAnchor(box) : null;
        const hadFocus = holdsFocus();
        const focused = current.value;
        const failedBefore = drawn.failed;
        drawn = {
            keys: afterKeys,
            failed: new Set(
                after.filter((message) => message.state === 'failed').map((m) => m.key),
            ),
            emptyShown: after.length === 0 && !props.loading && !failed.value,
        };
        if (change.replaced) {
            // Nothing of the conversation before may be said or reported after the switch.
            resetSeen();
            announcer.reset();
        }
        void nextTick(() => {
            if (props.now === undefined) clock.value = Date.now();
            if (change.replaced) {
                current.value = null;
                open();
                noteSeen();
                return;
            }
            if (change.prepended > 0) {
                restoreChatAnchor(scroller.value!, anchor);
                if (askedByButton) {
                    announcer.now(
                        formatLabel(labels.value.chatOlderLoaded, { count: change.prepended }),
                    );
                }
                askedByButton = false;
            }
            const fresh = after.filter((message) => change.appended.includes(message.key));
            const own = fresh.some(
                (message) =>
                    props.me !== undefined && String(message.author?.id) === String(props.me),
            );
            const others = fresh.filter(
                (message) =>
                    message.kind !== 'system' &&
                    (props.me === undefined || String(message.author?.id) !== String(props.me)),
            );
            if (own || (fresh.length > 0 && wasAtBottom)) toBottom();
            else if (others.length > 0)
                unseen.value = [...unseen.value, ...others.map((m) => m.key)];
            if (others.length > 0) announcer.add(others.map(arrivalOf), wasAtBottom || own);
            const failedNow = after.some(
                (message) =>
                    message.state === 'failed' &&
                    !failedBefore.has(message.key) &&
                    props.me !== undefined &&
                    String(message.author?.id) === String(props.me),
            );
            if (failedNow) announcer.now(labels.value.chatOwnFailed);
            if (focused !== null && !afterKeys.includes(focused)) {
                const next = chatRefocus(beforeKeys, afterKeys, focused);
                current.value = next ?? null;
                if (hadFocus && next !== undefined) focusMessage(next);
            }
            unseen.value = unseen.value.filter((key) => afterKeys.includes(key));
            readPlace();
            noteSeen();
        });
    },
    { flush: 'pre' },
);
// A list that stops loading, or that fails, is not an empty conversation the reader saw.
watch([() => props.loading, failed], () => {
    drawn.emptyShown = props.messages.length === 0 && !props.loading && !failed.value;
});

// A conversation reopened at a key scrolls there.
watch(
    () => props.scrollTo,
    (key) => {
        if (key !== undefined && key !== null && keys.value.includes(key))
            focusMessage(key, 'center');
    },
);

function onVisibility(): void {
    if (document.visibilityState === 'visible') noteSeen();
}

let leaveClock: (() => void) | undefined;
onMounted(() => {
    clock.value = Date.now();
    // The days are read against a clock that moves, so a stream open across midnight says so.
    leaveClock = subscribeRelativeTimeClock(60_000, (at: number) => (clock.value = at));
    open();
    noteSeen();
    document.addEventListener('visibilitychange', onVisibility);
});
onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibility);
    leaveClock?.();
});

const retryListeners = () => (listened('onRetry') ? { retry: () => emit('retry') } : {});
const rootAttrs = (): Record<string, unknown> => ({ ...attrs, class: undefined });
const startSlot = () => hasContent(slots.start as Slot | undefined);
const toolbarNearTop = (key: ChatKey) => keys.value[0] === key && !props.hasOlder;

defineExpose({
    /** Scrolls to the bottom. */
    scrollToBottom: toBottom,
    /** Scrolls to a loaded message and focuses it. */
    focusMessage: (key: ChatKey) => focusMessage(key, 'center'),
});
</script>

<template>
    <div
        ref="root"
        v-bind="rootAttrs()"
        data-slot="chat-stream"
        :class="cn(CHAT_STREAM, props.class)"
    >
        <EmptyState
            v-if="failed"
            variant="error"
            :title="labels.chatFailed"
            :description="typeof error === 'string' && error !== '' ? error : undefined"
            v-on="retryListeners()"
        />
        <div v-else-if="skeleton" aria-hidden="true" data-slot="chat-skeleton">
            <div v-for="row in 4" :key="row" :class="CHAT_SKELETON_ROW">
                <Skeleton shape="circle" :class="CHAT_SKELETON_FACE" />
                <span :class="CHAT_SKELETON_LINES">
                    <Skeleton width="30%" />
                    <Skeleton :width="row % 2 === 0 ? '85%' : '60%'" />
                </span>
            </div>
        </div>
        <div
            v-show="!failed && !skeleton"
            ref="scroller"
            role="log"
            aria-live="off"
            :aria-label="label"
            :aria-busy="busy ? 'true' : undefined"
            data-slot="chat-stream-log"
            :class="CHAT_STREAM_SCROLLER"
            @scroll.passive="onScroll"
            @keydown="onKeydown"
            @focusin="onFocusin"
        >
            <div :class="CHAT_STREAM_ROWS">
                <div data-slot="chat-older" :class="CHAT_OLDER">
                    <template v-if="olderFailed">
                        <span :class="CHAT_OLDER_ERROR">{{
                            typeof olderError === 'string' && olderError !== ''
                                ? olderError
                                : labels.chatOlderFailed
                        }}</span>
                        <Button variant="outline" size="sm" @click="loadOlder(true)">
                            <RotateCcwIcon />{{ labels.chatResend }}
                        </Button>
                    </template>
                    <span v-else-if="loadingOlder" :class="CHAT_OLDER_BUSY">
                        <Spinner size="sm" />{{ labels.chatLoadingOlder }}
                    </span>
                    <Button
                        v-else-if="hasOlder"
                        variant="outline"
                        size="sm"
                        @click="loadOlder(true)"
                        >{{ labels.chatLoadOlder }}</Button
                    >
                    <div v-else data-slot="chat-start" :class="CHAT_START">
                        <slot v-if="startSlot()" name="start" />
                        <p v-else :class="CHAT_START_TEXT">{{ labels.chatStart }}</p>
                    </div>
                </div>
                <template v-for="row in rows" :key="`${row.kind}-${String(row.key)}`">
                    <div
                        v-if="row.kind === 'day'"
                        role="separator"
                        data-slot="chat-day"
                        :class="CHAT_DAY"
                    >
                        {{ dayText(row.date) }}
                    </div>
                    <div
                        v-else-if="row.kind === 'new'"
                        role="separator"
                        data-slot="chat-new"
                        :class="CHAT_NEW"
                    >
                        {{ labels.chatNew }}
                    </div>
                    <div
                        v-else-if="row.kind === 'system'"
                        data-slot="chat-system"
                        :data-chat-key="String(row.key)"
                        :tabindex="focusKey === row.key ? 0 : -1"
                        :class="CHAT_SYSTEM"
                    >
                        <CommentEventRow :event="systemEvent(row.message)" />
                    </div>
                    <ChatMessage
                        v-else
                        :message="row.message"
                        :first="row.first"
                        :own="row.own"
                        :me="me"
                        :show-state="stated.has(row.key)"
                        :tabbable="focusKey === row.key"
                        :before="before.get(row.key)"
                        :near-top="toolbarNearTop(row.key)"
                        :link-for="linkFor"
                        :locale="props.locale"
                        :time-zone="timeZone"
                        @react="(key, emoji) => emit('react', key, emoji)"
                        @reply="emit('reply', $event)"
                        @edit="emit('edit', $event)"
                        @delete="emit('delete', $event)"
                        @resend="emit('resend', $event)"
                        @discard="emit('discard', $event)"
                        @jump="onQuote"
                    >
                        <template v-if="slots['message-menu']" #message-menu="scope"
                            ><slot name="message-menu" v-bind="scope"
                        /></template>
                        <template v-if="slots['reaction-picker']" #reaction-picker="scope"
                            ><slot name="reaction-picker" v-bind="scope"
                        /></template>
                        <template v-if="slots.body" #body="scope"
                            ><slot name="body" v-bind="scope"
                        /></template>
                    </ChatMessage>
                </template>
            </div>
        </div>
        <div v-if="!failed && !skeleton" data-slot="chat-typing" :class="CHAT_TYPING">
            <span v-if="typingText" aria-hidden="true" :class="CHAT_TYPING_DOTS">
                <i :class="CHAT_TYPING_DOT" />
                <i :class="CHAT_TYPING_DOT" />
                <i :class="CHAT_TYPING_DOT" />
            </span>
            {{ typingText }}
        </div>
        <button
            v-if="pill"
            :id="jumpId"
            type="button"
            data-slot="chat-jump"
            :class="CHAT_JUMP"
            @click="jump"
        >
            <ArrowDownToLineIcon aria-hidden="true" :class="CHAT_JUMP_ICON" />{{ pillText }}
        </button>
        <span role="status" aria-live="polite" :class="CHAT_SR_ONLY">{{
            loading ? labels.chatLoading : status
        }}</span>
    </div>
</template>

<script setup lang="ts">
import {
    CHAT_LABELS,
    PRESENCE_WORD_KEYS,
    chatConversationName,
    chatCountText,
    chatPreview,
    formatChatRowTime,
    formatLabel,
    subscribeRelativeTimeClock,
    normalizePresence,
    treeNavTypeAhead,
    type ChatConversationItem,
    type ChatKey,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, useAttrs, useId } from 'vue';
import type { HTMLAttributes, Slot } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useListened } from '../../lib/listened';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { hasContent } from '../../lib/slotContent';
import { EmptyState, Skeleton } from '../empty-state';
import { MessageSquareIcon } from '../icon';
import {
    MESSAGE_LIST_BOX,
    MESSAGE_LIST_BOX_FOCUS,
    MESSAGE_LIST_DATE_UNREAD,
    MESSAGE_LIST_MUTED,
    MESSAGE_LIST_ROW_ACTIVE,
    MESSAGE_LIST_ROW_FOCUS,
    MESSAGE_LIST_ROW_IDLE,
    MESSAGE_LIST_UNREAD,
} from '../message-list/messageListClasses';
import { Avatar } from '../presence';
import { SearchField } from '../search-field';
import {
    CHAT_SR_ONLY,
    CONVERSATION_LIST,
    CONVERSATION_LIST_BODY,
    CONVERSATION_LIST_COUNT,
    CONVERSATION_LIST_COUNT_AT,
    CONVERSATION_LIST_COUNT_MUTED,
    CONVERSATION_LIST_FACES,
    CONVERSATION_LIST_FACE_FIRST,
    CONVERSATION_LIST_FACE_SECOND,
    CONVERSATION_LIST_GLYPH,
    CONVERSATION_LIST_GROUP_HEAD,
    CONVERSATION_LIST_HEAD,
    CONVERSATION_LIST_LINE,
    CONVERSATION_LIST_MARKERS,
    CONVERSATION_LIST_NAME,
    CONVERSATION_LIST_PREVIEW,
    CONVERSATION_LIST_PREVIEW_AUTHOR,
    CONVERSATION_LIST_RECORD,
    CONVERSATION_LIST_ROW,
    CONVERSATION_LIST_ROW_BODY,
    CONVERSATION_LIST_SEARCH,
    CONVERSATION_LIST_SKELETON_FACE,
    CONVERSATION_LIST_SKELETON_LINES,
    CONVERSATION_LIST_SKELETON_ROW,
    CONVERSATION_LIST_TILE,
    CONVERSATION_LIST_TIME,
    CONVERSATION_LIST_UNREAD_INK,
} from './chatClasses';

/**
 * The conversations of a chat, as a single-select listbox in the message list's grammar: one
 * **active** row, the conversation open beside it (`v-model:active`, the listbox's
 * `aria-activedescendant`). A row draws the face (a direct conversation's person with their
 * presence badge, a group's two faces, a room's tile with the caller's `icon` slot), the name, the
 * time of the last message, its author and preview, and the markers: a muted conversation's bell,
 * the @ pill of a mention of the reader and the unread count ("99+" above 99). Unread is three
 * cues: the count, the name at 700, the preview and the time in `--foreground`; a muted
 * conversation takes the weight and the colour away and outlines its count.
 *
 * Pinned conversations are a group above "Conversations" (`role="group"` named by its heading),
 * drawn only while some row is pinned and no query is given.
 *
 * KEYS, with focus on the listbox: ArrowUp and ArrowDown move the active row and clamp at the ends
 * (with no active row, ArrowDown to the first and ArrowUp to the last), Home and End go to the
 * ends, a printable key is type-ahead over the names for 500 ms, Enter emits `open`. Moving does
 * not open: the caller decides whether the detail follows `update:active` or waits for `open`. A
 * press on a row makes it active and emits `open`. An arrow pressed with Alt, Ctrl or Meta is the
 * browser's.
 *
 * With `v-model:query` bound the family draws a `SearchField` in the head as the list's combobox:
 * focus stays in the field, ArrowUp and ArrowDown move the active row from there and Enter opens
 * it. What the query matches is the caller's, which filters `conversations`. The `head` slot holds
 * the caller's other buttons. The time is core's `formatChatRowTime` against `now`, or the shared
 * relative-time clock once mounted, so "today" turns "yesterday" at midnight in `timeZone` without
 * a timer per row. `loading` with no rows draws skeleton rows; `error` the failed state, with Try
 * again while `retry` is listened for; no rows the empty state, or with a query "No conversations
 * match". `class`, `style` and every other attribute land on the root.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The listbox's name: "Chats". */
            label: string;
            /** The conversations, in the order they are drawn. */
            conversations: ChatConversationItem[];
            /** The first load (skeleton rows), or with rows a reload (`aria-busy` only). */
            loading?: boolean;
            /** The list failed to load; a string is the failed state's description. */
            error?: boolean | string;
            /** The empty state's title; "No conversations" when not given. */
            emptyTitle?: string;
            /** The empty state's description. */
            emptyText?: string;
            /** The present the times are read against. Left out: the shared clock. */
            now?: Date | number | string;
            /** BCP 47 tag. Left out: the provided language, else the page's, else the runtime's. */
            locale?: string;
            /** IANA zone the calendar day is read in. Left out: the runtime's. */
            timeZone?: string;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'onRetry' | 'onOpen'>
    >(),
    {
        loading: false,
        error: false,
        emptyTitle: undefined,
        emptyText: undefined,
        now: undefined,
        locale: undefined,
        timeZone: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Enter on the active row, or a press on a row: emitted with its key. */
    (e: 'open', key: ChatKey): void;
    /** The failed state's Try again, drawn only while this is listened for. */
    (e: 'retry'): void;
}>();

/** The key of the open conversation, or `null`. */
const active = defineModel<ChatKey | null>('active', { default: null });
/** The search text. Bound, the family draws the search field in the head. */
const query = defineModel<string | undefined>('query', { default: undefined });

const slots = defineSlots<{
    /** The caller's buttons beside the search: a "new conversation" button. */
    head?: () => unknown;
    /** The empty state, in place of the built-in one. */
    empty?: () => unknown;
    /** A room's glyph, given the conversation; a speech bubble when not given. */
    icon?: (props: { conversation: ChatConversationItem }) => unknown;
}>();

const attrs = useAttrs();
const listened = useListened();
const labels = useFamilyLabels(CHAT_LABELS);
const locale = useLanguageOrRuntime(() => props.locale);
const uid = useId();
const listId = `conversation-list-${uid}`;
const rowId = (index: number) => `${listId}-row-${index}`;
const headId = (group: string) => `${listId}-${group}`;

const listbox = ref<HTMLElement | null>(null);

// The present: the given `now`, else the shared clock, which ticks once a minute while mounted.
const clock = ref(Date.now());
const nowMs = computed(() => {
    if (props.now === undefined) return clock.value;
    const given = props.now instanceof Date ? props.now.getTime() : new Date(props.now).getTime();
    return Number.isFinite(given) ? given : clock.value;
});
let leave: (() => void) | undefined;
onMounted(() => {
    clock.value = Date.now();
    leave = subscribeRelativeTimeClock(60_000, (now: number) => (clock.value = now));
});
onBeforeUnmount(() => leave?.());

const failed = computed(
    () => props.error !== false && props.error !== undefined && props.error !== null,
);
const skeleton = computed(() => props.loading && props.conversations.length === 0 && !failed.value);
const empty = computed(() => !failed.value && !skeleton.value && props.conversations.length === 0);
const searching = computed(() => (query.value ?? '').trim() !== '');

/** The rows in the order they are drawn: the pinned group first, while groups are drawn. */
const grouped = computed(
    () => !searching.value && props.conversations.some((conversation) => conversation.pinned),
);
const ordered = computed(() =>
    grouped.value
        ? [
              ...props.conversations.filter((conversation) => conversation.pinned),
              ...props.conversations.filter((conversation) => !conversation.pinned),
          ]
        : props.conversations,
);
const pinnedCount = computed(() =>
    grouped.value ? props.conversations.filter((conversation) => conversation.pinned).length : 0,
);
const groups = computed(() =>
    grouped.value
        ? [
              { id: 'pinned', title: labels.value.chatListPinned, from: 0, to: pinnedCount.value },
              {
                  id: 'others',
                  title: labels.value.chatListOthers,
                  from: pinnedCount.value,
                  to: ordered.value.length,
              },
          ].filter((group) => group.to > group.from)
        : [{ id: '', title: '', from: 0, to: ordered.value.length }],
);

const keys = computed(() => ordered.value.map((conversation) => conversation.key));
const activeIndex = computed(() => (active.value === null ? -1 : keys.value.indexOf(active.value)));

const number = (value: number) => new Intl.NumberFormat(locale.value).format(value);

const times = computed(() =>
    ordered.value.map((conversation) =>
        conversation.last
            ? formatChatRowTime(
                  conversation.last.date,
                  { now: nowMs.value, locale: locale.value, timeZone: props.timeZone },
                  labels.value,
              )
            : null,
    ),
);

function presenceWord(conversation: ChatConversationItem): string {
    if (conversation.kind !== 'direct') return '';
    const presence = normalizePresence(conversation.faces?.[0]?.presence);
    if (presence === undefined || presence === 'hidden') return '';
    return labels.value[PRESENCE_WORD_KEYS[presence]];
}

const names = computed(() =>
    ordered.value.map((conversation, index) =>
        chatConversationName(
            conversation,
            { time: times.value[index]?.text ?? '', presence: presenceWord(conversation) },
            labels.value,
        ),
    ),
);

const previews = computed(() =>
    ordered.value.map((conversation) => chatPreview(conversation, labels.value)),
);

function rowsOf(group: { from: number; to: number }) {
    return ordered.value
        .slice(group.from, group.to)
        .map((conversation, place) => ({ conversation, index: group.from + place }));
}

function setActive(index: number): void {
    const key = keys.value[index];
    if (key === undefined) return;
    if (active.value !== key) active.value = key;
    void nextTick(() => {
        if (typeof document === 'undefined') return;
        document.getElementById(rowId(index))?.scrollIntoView?.({ block: 'nearest' });
    });
}

// Type-ahead: a prefix collected for 500 ms.
let prefix = '';
let prefixTimer: ReturnType<typeof setTimeout> | undefined;
onBeforeUnmount(() => clearTimeout(prefixTimer));

function onKeydown(event: KeyboardEvent): void {
    const count = keys.value.length;
    if (count === 0) return;
    const command = event.ctrlKey || event.metaKey;
    const index = activeIndex.value;
    let target: number | undefined;
    if (event.key === 'ArrowDown') target = index < 0 ? 0 : Math.min(count - 1, index + 1);
    else if (event.key === 'ArrowUp') target = index < 0 ? count - 1 : Math.max(0, index - 1);
    else if (event.key === 'Home' && event.currentTarget === listbox.value) target = 0;
    else if (event.key === 'End' && event.currentTarget === listbox.value) target = count - 1;
    if (target !== undefined) {
        if (event.altKey || command) return;
        event.preventDefault();
        setActive(target);
        return;
    }
    if (event.key === 'Enter') {
        if (event.altKey || command || event.shiftKey || event.isComposing) return;
        if (index < 0) return;
        event.preventDefault();
        emit('open', keys.value[index]!);
        return;
    }
    if (event.currentTarget !== listbox.value) return;
    if (event.key.length === 1 && !event.altKey && !command && (event.key !== ' ' || prefix)) {
        event.preventDefault();
        prefix += event.key;
        clearTimeout(prefixTimer);
        prefixTimer = setTimeout(() => (prefix = ''), 500);
        const found = treeNavTypeAhead(
            ordered.value.map((conversation) => conversation.name),
            index,
            prefix,
        );
        if (found >= 0) setActive(found);
    }
}

function onRowClick(index: number): void {
    setActive(index);
    emit('open', keys.value[index]!);
}

function rowClass(index: number): string {
    return cn(
        CONVERSATION_LIST_ROW,
        index === activeIndex.value ? MESSAGE_LIST_ROW_ACTIVE : MESSAGE_LIST_ROW_IDLE,
        MESSAGE_LIST_ROW_FOCUS,
    );
}

const loud = (conversation: ChatConversationItem) =>
    (conversation.unread ?? 0) > 0 && !conversation.muted;

const searchAttrs = computed(() => ({
    role: 'combobox',
    'aria-controls': listId,
    'aria-expanded': 'true',
    'aria-autocomplete': 'list',
    'aria-activedescendant': activeIndex.value >= 0 ? rowId(activeIndex.value) : undefined,
    onKeydown,
}));

const status = computed(() => (props.loading ? labels.value.chatListLoading : ''));
const retryListeners = () => (listened('onRetry') ? { retry: () => emit('retry') } : {});
const rootAttrs = (): Record<string, unknown> => ({ ...attrs, class: undefined });
const emptySlot = () => hasContent(slots.empty as Slot | undefined);
const emptyTitleText = computed(() =>
    searching.value
        ? formatLabel(labels.value.chatListNoMatch, { query: (query.value ?? '').trim() })
        : (props.emptyTitle ?? labels.value.chatListEmpty),
);
</script>

<template>
    <div
        v-bind="rootAttrs()"
        data-slot="conversation-list"
        :class="cn(CONVERSATION_LIST, props.class)"
    >
        <div
            v-if="query !== undefined || slots.head"
            data-slot="conversation-list-head"
            :class="CONVERSATION_LIST_HEAD"
        >
            <SearchField
                v-if="query !== undefined"
                v-model="query"
                :label="labels.chatListSearch"
                :placeholder="labels.chatListSearch"
                :debounce="0"
                :class="CONVERSATION_LIST_SEARCH"
                v-bind="searchAttrs"
            />
            <slot name="head" />
        </div>
        <div data-slot="conversation-list-body" :class="CONVERSATION_LIST_BODY">
            <EmptyState
                v-if="failed"
                variant="error"
                :description="typeof error === 'string' && error !== '' ? error : undefined"
                v-on="retryListeners()"
            />
            <template v-else-if="empty">
                <slot v-if="emptySlot() && !searching" name="empty" />
                <EmptyState
                    v-else
                    :variant="searching ? 'no-results' : 'empty'"
                    :title="emptyTitleText"
                    :description="searching ? undefined : emptyText"
                />
            </template>
            <div v-else-if="skeleton" aria-hidden="true">
                <div
                    v-for="row in 6"
                    :key="row"
                    data-slot="conversation-list-skeleton-row"
                    :class="CONVERSATION_LIST_SKELETON_ROW"
                >
                    <Skeleton shape="circle" :class="CONVERSATION_LIST_SKELETON_FACE" />
                    <span :class="CONVERSATION_LIST_SKELETON_LINES">
                        <Skeleton width="45%" />
                        <Skeleton width="80%" />
                    </span>
                </div>
            </div>
            <div
                v-else
                :id="listId"
                ref="listbox"
                role="listbox"
                tabindex="0"
                :aria-label="label"
                :aria-activedescendant="activeIndex >= 0 ? rowId(activeIndex) : undefined"
                :aria-busy="loading ? 'true' : undefined"
                :class="cn(MESSAGE_LIST_BOX, MESSAGE_LIST_BOX_FOCUS)"
                @keydown="onKeydown"
            >
                <div
                    v-for="group in groups"
                    :key="group.id"
                    :role="group.id === '' ? undefined : 'group'"
                    :aria-labelledby="group.id === '' ? undefined : headId(group.id)"
                >
                    <div
                        v-if="group.id !== ''"
                        :id="headId(group.id)"
                        data-slot="conversation-list-group"
                        :class="CONVERSATION_LIST_GROUP_HEAD"
                    >
                        {{ group.title }}
                    </div>
                    <div
                        v-for="{ conversation, index } in rowsOf(group)"
                        :id="rowId(index)"
                        :key="conversation.key"
                        role="option"
                        data-slot="conversation-list-row"
                        :aria-selected="index === activeIndex ? 'true' : 'false'"
                        :aria-label="names[index]"
                        :data-active="index === activeIndex ? '' : undefined"
                        :data-unread="(conversation.unread ?? 0) > 0 ? '' : undefined"
                        :data-muted="conversation.muted ? '' : undefined"
                        :class="rowClass(index)"
                        @click="onRowClick(index)"
                    >
                        <Avatar
                            v-if="conversation.kind === 'direct'"
                            size="md"
                            decorative
                            :name="conversation.faces?.[0]?.name ?? conversation.name"
                            :initials="conversation.faces?.[0]?.initials"
                            :src="conversation.faces?.[0]?.src"
                            :presence="conversation.faces?.[0]?.presence"
                        />
                        <span
                            v-else-if="conversation.kind === 'group'"
                            aria-hidden="true"
                            data-slot="conversation-list-faces"
                            :class="CONVERSATION_LIST_FACES"
                        >
                            <Avatar
                                v-for="(face, place) in (conversation.faces ?? []).slice(0, 2)"
                                :key="place"
                                size="xs"
                                decorative
                                :name="face.name"
                                :initials="face.initials"
                                :src="face.src"
                                :class="
                                    place === 0
                                        ? CONVERSATION_LIST_FACE_FIRST
                                        : CONVERSATION_LIST_FACE_SECOND
                                "
                            />
                        </span>
                        <span
                            v-else
                            aria-hidden="true"
                            data-slot="conversation-list-tile"
                            :class="CONVERSATION_LIST_TILE"
                        >
                            <slot name="icon" :conversation="conversation"
                                ><MessageSquareIcon
                            /></slot>
                        </span>
                        <span aria-hidden="true" :class="CONVERSATION_LIST_ROW_BODY">
                            <span :class="CONVERSATION_LIST_LINE">
                                <span
                                    data-slot="conversation-list-name"
                                    :class="
                                        cn(
                                            CONVERSATION_LIST_NAME,
                                            loud(conversation) && MESSAGE_LIST_UNREAD,
                                        )
                                    "
                                    >{{ conversation.name }}</span
                                >
                                <time
                                    v-if="times[index]"
                                    data-slot="conversation-list-time"
                                    :datetime="times[index]!.iso"
                                    :class="
                                        cn(
                                            CONVERSATION_LIST_TIME,
                                            MESSAGE_LIST_MUTED,
                                            loud(conversation) && MESSAGE_LIST_DATE_UNREAD,
                                        )
                                    "
                                    >{{ times[index]!.text }}</time
                                >
                            </span>
                            <span :class="CONVERSATION_LIST_LINE">
                                <span
                                    data-slot="conversation-list-preview"
                                    :class="
                                        cn(
                                            CONVERSATION_LIST_PREVIEW,
                                            MESSAGE_LIST_MUTED,
                                            loud(conversation) && CONVERSATION_LIST_UNREAD_INK,
                                        )
                                    "
                                    ><template v-if="previews[index]"
                                        ><span
                                            v-if="previews[index]!.author"
                                            :class="CONVERSATION_LIST_PREVIEW_AUTHOR"
                                            >{{ previews[index]!.author }}</span
                                        >{{ previews[index]!.text }}</template
                                    ></span
                                >
                                <span
                                    v-if="
                                        conversation.muted ||
                                        (conversation.mentions ?? 0) > 0 ||
                                        (conversation.unread ?? 0) > 0
                                    "
                                    data-slot="conversation-list-markers"
                                    :class="CONVERSATION_LIST_MARKERS"
                                >
                                    <svg
                                        v-if="conversation.muted"
                                        data-marker="muted"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        stroke-width="2"
                                        stroke-linecap="round"
                                        stroke-linejoin="round"
                                        focusable="false"
                                        :class="cn(CONVERSATION_LIST_GLYPH, MESSAGE_LIST_MUTED)"
                                    >
                                        <path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" />
                                        <path d="M17 17H3s3-2 3-9a4.7 4.7 0 0 1 .3-1.7" />
                                        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                                        <path d="m2 2 20 20" />
                                    </svg>
                                    <span
                                        v-if="(conversation.mentions ?? 0) > 0"
                                        data-slot="conversation-list-mention"
                                        :class="
                                            cn(CONVERSATION_LIST_COUNT, CONVERSATION_LIST_COUNT_AT)
                                        "
                                        >@</span
                                    >
                                    <span
                                        v-if="(conversation.unread ?? 0) > 0"
                                        data-slot="conversation-list-count"
                                        :class="
                                            cn(
                                                CONVERSATION_LIST_COUNT,
                                                conversation.muted && CONVERSATION_LIST_COUNT_MUTED,
                                            )
                                        "
                                        >{{ chatCountText(conversation.unread!, number) }}</span
                                    >
                                </span>
                            </span>
                            <span
                                v-if="conversation.record"
                                data-slot="conversation-list-record"
                                :class="cn(CONVERSATION_LIST_RECORD, MESSAGE_LIST_MUTED)"
                                >{{ conversation.record }}</span
                            >
                        </span>
                    </div>
                </div>
            </div>
        </div>
        <span role="status" aria-live="polite" :class="CHAT_SR_ONLY">{{ status }}</span>
    </div>
</template>

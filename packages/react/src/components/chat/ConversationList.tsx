import {
    CHAT_LABELS,
    PRESENCE_WORD_KEYS,
    chatConversationName,
    chatCountText,
    chatPreview,
    formatChatRowTime,
    formatLabel,
    normalizePresence,
    subscribeRelativeTimeClock,
    treeNavTypeAhead,
    type ChatConversationItem,
    type ChatKey,
} from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState } from 'react';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { hasContent } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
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

export type ConversationListProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The listbox's name: "Chats". */
    label: string;
    /** The conversations, in the order they are drawn. */
    conversations: ChatConversationItem[];
    /** The key of the open conversation. Give it and the caller owns it. */
    active?: ChatKey | null;
    /** The active row moved, by a key or a press. */
    onActiveChange?: (key: ChatKey | null) => void;
    /** The starting active row while the list keeps its own. */
    defaultActive?: ChatKey | null;
    /** The search text. Given (or `defaultQuery`), the family draws the search field in the head. */
    query?: string;
    /** The search text changed. */
    onQueryChange?: (query: string) => void;
    /** The starting search text while the list keeps its own. */
    defaultQuery?: string;
    /** Enter on the active row, or a press on a row: called with its key. */
    onOpen?: (key: ChatKey) => void;
    /** The failed state's Try again, drawn only while this is given. */
    onRetry?: () => void;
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
    /** The caller's buttons beside the search: a "new conversation" button. */
    head?: ReactNode;
    /** The empty state, in place of the built-in one. */
    empty?: ReactNode;
    /** A room's glyph, given the conversation; a speech bubble when not given. */
    icon?: (conversation: ChatConversationItem) => ReactNode;
};

/**
 * The conversations of a chat, as a single-select listbox in the message list's grammar: one
 * **active** row, the conversation open beside it (`active`, the listbox's
 * `aria-activedescendant`). A row draws the face (a direct conversation's person with their
 * presence badge, a group's two faces, a room's tile with the caller's `icon`), the name, the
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
 * ends, a printable key is type-ahead over the names for 500 ms, Enter calls `onOpen`. Moving
 * does not open. A press on a row makes it active and calls `onOpen`. An arrow pressed with Alt,
 * Ctrl or Meta is the browser's.
 *
 * With `query` or `defaultQuery` given the family draws a `SearchField` in the head as the list's
 * combobox: focus stays in the field, ArrowUp and ArrowDown move the active row from there and
 * Enter opens it. What the query matches is the caller's, which filters `conversations`. The time
 * is core's `formatChatRowTime` against `now`, or the shared relative-time clock once mounted.
 * `loading` with no rows draws skeleton rows; `error` the failed state, with Try again while
 * `onRetry` is given; no rows the empty state, or with a query "No conversations match".
 * `className`, `style` and every other attribute land on the root.
 */
export function ConversationList({
    label,
    conversations,
    active: activeProp,
    onActiveChange,
    defaultActive,
    query: queryProp,
    onQueryChange,
    defaultQuery,
    onOpen,
    onRetry,
    loading = false,
    error = false,
    emptyTitle,
    emptyText,
    now,
    locale: localeProp,
    timeZone,
    head,
    empty: emptySlot,
    icon,
    className,
    ...rest
}: ConversationListProps) {
    const labels = useFamilyLabels(CHAT_LABELS);
    const provided = useUiLanguage();
    const locale =
        localeProp ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
        new Intl.DateTimeFormat().resolvedOptions().locale;
    const uid = useId();
    const listId = `conversation-list-${uid}`;
    const rowId = (index: number) => `${listId}-row-${index}`;
    const headId = (group: string) => `${listId}-${group}`;
    const listbox = useRef<HTMLDivElement | null>(null);

    const [active, setActive] = useControllableState<ChatKey | null>({
        value: activeProp,
        defaultValue: defaultActive ?? null,
        onChange: onActiveChange,
    });
    const searchable = queryProp !== undefined || defaultQuery !== undefined;
    const [query, setQuery] = useControllableState<string>({
        value: queryProp,
        defaultValue: defaultQuery ?? '',
        onChange: onQueryChange,
    });

    // The present: the given `now`, else the shared clock, which ticks once a minute while mounted.
    const [clock, setClock] = useState(() => Date.now());
    useEffect(() => subscribeRelativeTimeClock(60_000, (at: number) => setClock(at)), []);
    const given =
        now === undefined ? NaN : now instanceof Date ? now.getTime() : new Date(now).getTime();
    const nowMs = Number.isFinite(given) ? given : clock;

    const failed = error !== false && error !== undefined && error !== null;
    const skeleton = loading && conversations.length === 0 && !failed;
    const empty = !failed && !skeleton && conversations.length === 0;
    const searching = searchable && query.trim() !== '';

    const grouped = !searching && conversations.some((conversation) => conversation.pinned);
    const ordered = grouped
        ? [
              ...conversations.filter((conversation) => conversation.pinned),
              ...conversations.filter((conversation) => !conversation.pinned),
          ]
        : conversations;
    const pinnedCount = grouped ? conversations.filter((c) => c.pinned).length : 0;
    const groups = grouped
        ? [
              { id: 'pinned', title: labels.chatListPinned, from: 0, to: pinnedCount },
              {
                  id: 'others',
                  title: labels.chatListOthers,
                  from: pinnedCount,
                  to: ordered.length,
              },
          ].filter((group) => group.to > group.from)
        : [{ id: '', title: '', from: 0, to: ordered.length }];

    const keys = ordered.map((conversation) => conversation.key);
    const activeIndex = active === null ? -1 : keys.indexOf(active);
    const number = (value: number) => new Intl.NumberFormat(locale).format(value);

    const times = ordered.map((conversation) =>
        conversation.last
            ? formatChatRowTime(conversation.last.date, { now: nowMs, locale, timeZone }, labels)
            : null,
    );
    const presenceWord = (conversation: ChatConversationItem): string => {
        if (conversation.kind !== 'direct') return '';
        const presence = normalizePresence(conversation.faces?.[0]?.presence);
        if (presence === undefined || presence === 'hidden') return '';
        return labels[PRESENCE_WORD_KEYS[presence]];
    };
    const names = ordered.map((conversation, index) =>
        chatConversationName(
            conversation,
            { time: times[index]?.text ?? '', presence: presenceWord(conversation) },
            labels,
        ),
    );
    const previews = ordered.map((conversation) => chatPreview(conversation, labels));

    function moveTo(index: number): void {
        const key = keys[index];
        if (key === undefined) return;
        if (active !== key) setActive(key);
        queueMicrotask(() => {
            if (typeof document === 'undefined') return;
            document.getElementById(rowId(index))?.scrollIntoView?.({ block: 'nearest' });
        });
    }

    // Type-ahead: a prefix collected for 500 ms.
    const prefix = useRef('');
    const prefixTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(prefixTimer.current), []);

    function onKeyDown(event: KeyboardEvent<HTMLElement>): void {
        const count = keys.length;
        if (count === 0) return;
        const command = event.ctrlKey || event.metaKey;
        const index = activeIndex;
        const onList = event.currentTarget === listbox.current;
        let target: number | undefined;
        if (event.key === 'ArrowDown') target = index < 0 ? 0 : Math.min(count - 1, index + 1);
        else if (event.key === 'ArrowUp') target = index < 0 ? count - 1 : Math.max(0, index - 1);
        else if (event.key === 'Home' && onList) target = 0;
        else if (event.key === 'End' && onList) target = count - 1;
        if (target !== undefined) {
            if (event.altKey || command) return;
            event.preventDefault();
            moveTo(target);
            return;
        }
        if (event.key === 'Enter') {
            if (event.altKey || command || event.shiftKey || event.nativeEvent.isComposing) return;
            if (index < 0) return;
            event.preventDefault();
            onOpen?.(keys[index]!);
            return;
        }
        if (!onList) return;
        if (
            event.key.length === 1 &&
            !event.altKey &&
            !command &&
            (event.key !== ' ' || prefix.current)
        ) {
            event.preventDefault();
            prefix.current += event.key;
            clearTimeout(prefixTimer.current);
            prefixTimer.current = setTimeout(() => (prefix.current = ''), 500);
            const found = treeNavTypeAhead(
                ordered.map((conversation) => conversation.name),
                index,
                prefix.current,
            );
            if (found >= 0) moveTo(found);
        }
    }

    function onRowClick(index: number): void {
        moveTo(index);
        onOpen?.(keys[index]!);
    }

    const loud = (conversation: ChatConversationItem) =>
        (conversation.unread ?? 0) > 0 && !conversation.muted;

    const status = loading ? labels.chatListLoading : '';
    const emptyTitleText = searching
        ? formatLabel(labels.chatListNoMatch, { query: query.trim() })
        : (emptyTitle ?? labels.chatListEmpty);

    function row(conversation: ChatConversationItem, index: number): ReactNode {
        const face = conversation.faces?.[0];
        const time = times[index];
        const preview = previews[index];
        return (
            <div
                key={String(conversation.key)}
                id={rowId(index)}
                role="option"
                data-slot="conversation-list-row"
                aria-selected={index === activeIndex ? 'true' : 'false'}
                aria-label={names[index]}
                data-active={index === activeIndex ? '' : undefined}
                data-unread={(conversation.unread ?? 0) > 0 ? '' : undefined}
                data-muted={conversation.muted ? '' : undefined}
                className={cn(
                    CONVERSATION_LIST_ROW,
                    index === activeIndex ? MESSAGE_LIST_ROW_ACTIVE : MESSAGE_LIST_ROW_IDLE,
                    MESSAGE_LIST_ROW_FOCUS,
                )}
                onClick={() => onRowClick(index)}
            >
                {conversation.kind === 'direct' ? (
                    <Avatar
                        size="md"
                        decorative
                        name={face?.name ?? conversation.name}
                        initials={face?.initials}
                        src={face?.src}
                        presence={face?.presence}
                    />
                ) : conversation.kind === 'group' ? (
                    <span
                        aria-hidden="true"
                        data-slot="conversation-list-faces"
                        className={CONVERSATION_LIST_FACES}
                    >
                        {(conversation.faces ?? []).slice(0, 2).map((one, place) => (
                            <Avatar
                                key={place}
                                size="xs"
                                decorative
                                name={one.name}
                                initials={one.initials}
                                src={one.src}
                                className={
                                    place === 0
                                        ? CONVERSATION_LIST_FACE_FIRST
                                        : CONVERSATION_LIST_FACE_SECOND
                                }
                            />
                        ))}
                    </span>
                ) : (
                    <span
                        aria-hidden="true"
                        data-slot="conversation-list-tile"
                        className={CONVERSATION_LIST_TILE}
                    >
                        {icon?.(conversation) ?? <MessageSquareIcon />}
                    </span>
                )}
                <span aria-hidden="true" className={CONVERSATION_LIST_ROW_BODY}>
                    <span className={CONVERSATION_LIST_LINE}>
                        <span
                            data-slot="conversation-list-name"
                            className={cn(
                                CONVERSATION_LIST_NAME,
                                loud(conversation) && MESSAGE_LIST_UNREAD,
                            )}
                        >
                            {conversation.name}
                        </span>
                        {time ? (
                            <time
                                data-slot="conversation-list-time"
                                dateTime={time.iso}
                                className={cn(
                                    CONVERSATION_LIST_TIME,
                                    MESSAGE_LIST_MUTED,
                                    loud(conversation) && MESSAGE_LIST_DATE_UNREAD,
                                )}
                            >
                                {time.text}
                            </time>
                        ) : null}
                    </span>
                    <span className={CONVERSATION_LIST_LINE}>
                        <span
                            data-slot="conversation-list-preview"
                            className={cn(
                                CONVERSATION_LIST_PREVIEW,
                                MESSAGE_LIST_MUTED,
                                loud(conversation) && CONVERSATION_LIST_UNREAD_INK,
                            )}
                        >
                            {preview ? (
                                <>
                                    {preview.author ? (
                                        <span className={CONVERSATION_LIST_PREVIEW_AUTHOR}>
                                            {preview.author}
                                        </span>
                                    ) : null}
                                    {preview.text}
                                </>
                            ) : null}
                        </span>
                        {conversation.muted ||
                        (conversation.mentions ?? 0) > 0 ||
                        (conversation.unread ?? 0) > 0 ? (
                            <span
                                data-slot="conversation-list-markers"
                                className={CONVERSATION_LIST_MARKERS}
                            >
                                {conversation.muted ? (
                                    <svg
                                        data-marker="muted"
                                        viewBox="0 0 24 24"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        strokeLinejoin="round"
                                        focusable="false"
                                        className={cn(CONVERSATION_LIST_GLYPH, MESSAGE_LIST_MUTED)}
                                    >
                                        <path d="M8.7 3A6 6 0 0 1 18 8a21.3 21.3 0 0 0 .6 5" />
                                        <path d="M17 17H3s3-2 3-9a4.7 4.7 0 0 1 .3-1.7" />
                                        <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                                        <path d="m2 2 20 20" />
                                    </svg>
                                ) : null}
                                {(conversation.mentions ?? 0) > 0 ? (
                                    <span
                                        data-slot="conversation-list-mention"
                                        className={cn(
                                            CONVERSATION_LIST_COUNT,
                                            CONVERSATION_LIST_COUNT_AT,
                                        )}
                                    >
                                        @
                                    </span>
                                ) : null}
                                {(conversation.unread ?? 0) > 0 ? (
                                    <span
                                        data-slot="conversation-list-count"
                                        className={cn(
                                            CONVERSATION_LIST_COUNT,
                                            conversation.muted && CONVERSATION_LIST_COUNT_MUTED,
                                        )}
                                    >
                                        {chatCountText(conversation.unread!, number)}
                                    </span>
                                ) : null}
                            </span>
                        ) : null}
                    </span>
                    {conversation.record ? (
                        <span
                            data-slot="conversation-list-record"
                            className={cn(CONVERSATION_LIST_RECORD, MESSAGE_LIST_MUTED)}
                        >
                            {conversation.record}
                        </span>
                    ) : null}
                </span>
            </div>
        );
    }

    let body: ReactNode;
    if (failed) {
        body = (
            <EmptyState
                variant="error"
                description={typeof error === 'string' && error !== '' ? error : undefined}
                onRetry={onRetry}
            />
        );
    } else if (empty) {
        body =
            hasContent(emptySlot) && !searching ? (
                emptySlot
            ) : (
                <EmptyState
                    variant={searching ? 'no-results' : 'empty'}
                    title={emptyTitleText}
                    description={searching ? undefined : emptyText}
                />
            );
    } else if (skeleton) {
        body = (
            <div aria-hidden="true">
                {[1, 2, 3, 4, 5, 6].map((place) => (
                    <div
                        key={place}
                        data-slot="conversation-list-skeleton-row"
                        className={CONVERSATION_LIST_SKELETON_ROW}
                    >
                        <Skeleton shape="circle" className={CONVERSATION_LIST_SKELETON_FACE} />
                        <span className={CONVERSATION_LIST_SKELETON_LINES}>
                            <Skeleton width="45%" />
                            <Skeleton width="80%" />
                        </span>
                    </div>
                ))}
            </div>
        );
    } else {
        body = (
            <div
                id={listId}
                ref={listbox}
                role="listbox"
                tabIndex={0}
                aria-label={label}
                aria-activedescendant={activeIndex >= 0 ? rowId(activeIndex) : undefined}
                aria-busy={loading ? 'true' : undefined}
                className={cn(MESSAGE_LIST_BOX, MESSAGE_LIST_BOX_FOCUS)}
                onKeyDown={onKeyDown}
            >
                {groups.map((group) => (
                    <div
                        key={group.id}
                        role={group.id === '' ? undefined : 'group'}
                        aria-labelledby={group.id === '' ? undefined : headId(group.id)}
                    >
                        {group.id !== '' ? (
                            <div
                                id={headId(group.id)}
                                data-slot="conversation-list-group"
                                className={CONVERSATION_LIST_GROUP_HEAD}
                            >
                                {group.title}
                            </div>
                        ) : null}
                        {ordered
                            .slice(group.from, group.to)
                            .map((conversation, place) => row(conversation, group.from + place))}
                    </div>
                ))}
            </div>
        );
    }

    return (
        <div {...rest} data-slot="conversation-list" className={cn(CONVERSATION_LIST, className)}>
            {searchable || hasContent(head) ? (
                <div data-slot="conversation-list-head" className={CONVERSATION_LIST_HEAD}>
                    {searchable ? (
                        <SearchField
                            value={query}
                            onValueChange={setQuery}
                            label={labels.chatListSearch}
                            placeholder={labels.chatListSearch}
                            debounce={0}
                            className={CONVERSATION_LIST_SEARCH}
                            role="combobox"
                            aria-controls={listId}
                            aria-expanded="true"
                            aria-autocomplete="list"
                            aria-activedescendant={
                                activeIndex >= 0 ? rowId(activeIndex) : undefined
                            }
                            onKeyDown={onKeyDown}
                        />
                    ) : null}
                    {head}
                </div>
            ) : null}
            <div data-slot="conversation-list-body" className={CONVERSATION_LIST_BODY}>
                {body}
            </div>
            <span role="status" aria-live="polite" className={CHAT_SR_ONLY}>
                {status}
            </span>
        </div>
    );
}

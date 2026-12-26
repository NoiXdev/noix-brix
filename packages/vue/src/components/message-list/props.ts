// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { MessageListItem } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface MessageListProps {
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
    formatDate?: (date: Date, context: { now: Date; locale: string; timeZone?: string }) => string;
    /** Draws no head: the caller places `MessageListHead` where it wants. */
    externalHead?: boolean;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

export interface MessageListHeadProps {
    /** The loaded messages, as the list has them. */
    messages: MessageListItem[];
    /** Whether more messages exist than are loaded. */
    hasMore?: boolean;
    /** The folder's size, when the caller knows it. */
    total?: number;
    /** The first load or a reload: the box is disabled. */
    loading?: boolean;
    /** Whether the list is narrow (under 400px of its own width); handed to the slot. */
    narrow?: boolean;
    /** BCP 47 tag for the count. Left out: the provided language, else the page's. */
    locale?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

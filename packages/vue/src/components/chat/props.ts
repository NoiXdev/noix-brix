// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RichEditorMentions } from '../rich-editor';
import type {
    ChatAttachment,
    ChatConversationItem,
    ChatKey,
    ChatMessageItem,
    ChatQuote,
} from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface ChatComposerProps {
    /**
     * The message as HTML: `''` while it is empty, as the editor reports it (and a
     * caller clearing it writes `''`).
     */
    modelValue: string;
    /** The editor's name and placeholder: "Message Workshop team". */
    label: string;
    /** The rich editor's mention list. */
    mentions?: RichEditorMentions;
    /** The message being answered: draws the bar. */
    replyTo?: ChatQuote | null;
    /** The reader's message being edited: draws the bar and fills the box. */
    editing?: ChatMessageItem | null;
    /** The files the caller has taken for the next message. */
    attachments?: readonly ChatAttachment[];
    /** Characters of the HTML, as the server measures them. With it, a counter. */
    limit?: number;
    /** Enter sends and Shift+Enter breaks the line; false on a phone. */
    enterSends?: boolean;
    /** Draws "Enter to send, Shift+Enter for a new line" in the footer. */
    hint?: boolean;
    /** The caller's in-flight flag: nothing is sent while it is true. */
    busy?: boolean;
    /** Fades the box whole and makes the editor read-only. */
    disabled?: boolean;
    /** Why the reader cannot write here; wins over `disabled` and keeps the editor a stop. */
    disabledReason?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

export interface ChatMessageProps {
    /** The message. */
    message: ChatMessageItem;
    /** The first row of a group: the face and the name are drawn. */
    first?: boolean;
    /** The reader's own message: the edge, Edit and Delete. */
    own?: boolean;
    /** The reader's id, for a mention of the reader. */
    me?: ChatKey;
    /** Draws the delivery state; else it is in the description only. */
    showState?: boolean;
    /** The roving tab stop: the message is `tabindex` 0 and its controls are reachable. */
    tabbable?: boolean;
    /** Words the description starts with: the day, "New". */
    before?: readonly string[];
    /** Draws the toolbar inside the message's top edge, near the stream's top. */
    nearTop?: boolean;
    /** A link to the message, for More's Copy link. */
    linkFor?: (message: ChatMessageItem) => string | undefined;
    /** BCP 47 tag. Left out: the provided language, else the page's, else the runtime's. */
    locale?: string;
    /** IANA zone the time is read in. Left out: the runtime's. */
    timeZone?: string;
    /** Merged over the root's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

export interface ChatStreamProps {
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
}

export interface ConversationListProps {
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
}

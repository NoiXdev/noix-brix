// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { Tone } from '../badge';
import type { CommentLevel } from './commentLevels';
import type { CommentThreadEntry } from './commentNode';

export interface CommentComposerProps {
    /**
     * The body as HTML: `''` while it is empty, as the editor reports it (and a caller
     * clearing it writes `''`).
     */
    modelValue: string;
    /** The levels a comment can be posted at; a choice is drawn when there are two or more. */
    levels?: readonly CommentLevel[];
    /** The chosen level's key. Controlled; without it the composer names the narrowest. */
    level?: string;
    /**
     * The level of the comment being answered. `undefined` is a new comment, so nothing
     * constrains the choice; a key that is not in `levels` is an unknown parent, and then
     * only the narrowest level stays enabled.
     */
    parentLevel?: string;
    /** The consumer's own in-flight flag. Falling true to false releases the re-entry latch. */
    busy?: boolean;
    /**
     * Disables the level choice and the send button, and makes the editor read-only: the text can
     * be selected and copied, not changed, and its toolbar is disabled.
     */
    disabled?: boolean;
    /** Characters of the HTML string, as the server measures it. With it, a counter is drawn. */
    limit?: number;
    /** The send button's text; the contract's `commentsSend` when not given. */
    sendLabel?: string;
    /** The send button's text while `busy`; the contract's `commentsSending` when not given. */
    sendingLabel?: string;
    /** The level choice's accessible name; the contract's `commentsLevelName` when not given. */
    levelName?: string;
    /** The writing area's accessible name; the contract's `commentsBody` when not given. */
    bodyLabel?: string;
    class?: string;
}

export interface CommentMessageProps {
    /** Who wrote it. Also the source of the initials, unless `initials` is given. */
    author: string;
    /** One or two letters. Without it the family derives them from `author`. */
    initials?: string;
    /** The author's picture. Null, undefined or empty all mean "no picture". */
    avatarSrc?: string | null;
    // The same contract both of the implementations this family replaces work under.

    /**
     * The body, as HTML. The consumer sanitises it: this family draws what it is given. A
     * consumer that will not hand over HTML uses the `body` slot instead.
     */
    body?: string;
    /** Already formatted, by the consumer. */
    timestamp?: string;
    /** The machine value for `<time datetime>`. Without it no `<time>` element is drawn. */
    datetime?: string;
    /** `card` for a reading surface, `row` for a dense list; `card` when not given. */
    density?: 'card' | 'row';
    /** The answer role: the smaller avatar, at either density. */
    answer?: boolean;
    /** Draws a dot that marks the comment as not yet read. */
    unread?: boolean;
    /** The role pill's text — the consumer's own word for what the author is. */
    role?: string;
    // This file keeps no second copy of `Badge`'s default.

    /** The role pill's tone. Left out, `Badge`'s own default stands. */
    roleTone?: Tone;
    /** Drawn as a 3px edge in the level's tone, plus a badge carrying its label. */
    level?: CommentLevel;
    /** The list the fallback tone is positioned in; only needed when `level.tone` is absent. */
    levels?: readonly CommentLevel[];
    /**
     * The unread dot's accessible name and tooltip; the contract's `commentsUnread` when not
     * given.
     */
    unreadLabel?: string;
    class?: string;
}

export interface CommentThreadProps {
    /**
     * The top-level comments in order, each carrying its answers, with any events between
     * them where they happened.
     */
    comments: readonly CommentThreadEntry[];
    /**
     * The level filter hides an event whose `levelKey` names a declared level, like a
     * top-level comment. Off: every event is shown whatever the filter.
     */
    filterEvents?: boolean;
    /** The levels a comment's `levelKey` is resolved against. */
    levels?: readonly CommentLevel[];
    /**
     * The filter's value: a level key, or `''` for all of them. Controlled — the thread
     * emits `update:filterLevel` and draws what it is then given.
     */
    filterLevel?: string;
    /** `card` for a reading surface, `row` for a dense list; `card` when not given. */
    density?: 'card' | 'row';
    /** The caller is fetching: a status line says so above the comments already given. */
    loading?: boolean;
    /** The status line while loading; the contract's `commentsLoading` when not given. */
    loadingLabel?: string;
    /**
     * Shown when the thread was given nothing, neither a comment nor an event; the contract's
     * `commentsEmpty` when not given.
     */
    emptyLabel?: string;
    /**
     * Shown when the filter hides every comment, or every event of a thread without comments; the
     * contract's `commentsEmptyFiltered` when not given.
     */
    emptyFilteredLabel?: string;
    /**
     * The filter's option for every level; the contract's `commentsAllLevels` when not given.
     */
    allLevelsLabel?: string;
    /** The filter's accessible name; the contract's `commentsFilterName` when not given. */
    filterLabel?: string;
    class?: string;
}

export interface CommentAttachmentsProps {
    /** The list's accessible name; the contract's `commentAttachments` when not given. */
    label?: string;
    class?: string;
}

export interface CommentAttachmentProps {
    /** The file's name, shown and read. */
    name: string;
    /** Where the file is opened or downloaded. */
    href: string;
    /** The file's size in bytes; `null` (an unknown size in a JSON payload) draws none. */
    size?: number | null;
    /** A picture of the file, drawn at 28px; null or not given draws the file glyph. */
    previewUrl?: string | null;
    /** The file's media type, given to the link as its `type`. */
    type?: string;
    /** Where the link opens (`_blank`, a frame's name); drawn with `rel="noopener noreferrer"`. */
    target?: string;
    /** Marks the link as a download, with the name to save under; `''` keeps the address's. */
    download?: string;
    class?: string;
}

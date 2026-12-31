// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { CommentLevel, CommentTone } from './commentLevels';
import type { RichEditorFormat, RichEditorProps, RichEditorValue } from '../rich-editor';
import type { LiHTMLAttributes } from 'vue';
import type { CommentEntryContext, CommentThreadEntry } from './commentNode';

/**
 * What a caller may set on the editor inside the composer: its features, its presets, its
 * extensions and its keys, each as `RichEditor` documents it. The rest is the composer's: the body
 * and its changes (`modelValue`, `format`), whether it can be edited (`disabled`), the area's name
 * (`bodyLabel`), the send key's report (`submit`), and the box, so `invalid` is not one of them.
 */
export type CommentComposerEditorProps = Pick<
    RichEditorProps,
    | 'features'
    | 'preserve'
    | 'trailingParagraph'
    | 'extensions'
    | 'toolbarActions'
    | 'mentions'
    | 'tables'
    | 'mergeFields'
    | 'upload'
    | 'allowImageSrc'
    | 'isAllowedLink'
    | 'placeholder'
    | 'submitKey'
> & {
    /** `RichEditor`'s `escape`. */
    onEscape?: (event: KeyboardEvent) => void;
    /** `RichEditor`'s `preset-error`. */
    onPresetError?: (error: unknown) => void;
};

export interface CommentComposerProps<F extends RichEditorFormat = 'html'> {
    /**
     * The body as HTML: `''` while it is empty, as the editor reports it (and a caller
     * clearing it writes `''`). With `format="json"`, the editor library's JSON, and `null`
     * clears it.
     */
    modelValue: RichEditorValue<F>;
    /**
     * The form the body is bound, reported and sent in: `html` (the default) or `json`. Read once;
     * remount with a `key` to bind the other.
     */
    format?: F;
    /**
     * Props for the editor inside, in one object: `features`, `mentions`, `upload`, `extensions`
     * and the others `CommentComposerEditorProps` names. Read when `RichEditor` reads each, so most
     * of them once. `submitKey` `enter` makes a plain Enter send.
     */
    editorProps?: CommentComposerEditorProps;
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
    /**
     * The most characters, with a counter drawn from it: of the HTML string, as the server
     * measures it, or with `format="json"` of the text the document holds, because most of JSON's
     * own length is structure. It draws the count and refuses nothing.
     */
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

    /**
     * The role pill's tone: a hue, or `info`, `success`, `warning` or `danger` on the theme's role.
     * Left out, `Badge`'s own default stands.
     */
    roleTone?: CommentTone;
    /** Drawn as a 3px edge in the level's tone, plus a badge carrying its label. */
    level?: CommentLevel;
    /** The list the fallback tone is positioned in; only needed when `level.tone` is absent. */
    levels?: readonly CommentLevel[];
    /**
     * The unread dot's accessible name and tooltip; the contract's `commentsUnread` when not
     * given.
     */
    unreadLabel?: string;
    /**
     * Makes the message an `article` with this accessible name ("Comment by Mara"), so that a
     * screen reader's user can move from message to message. Not given or `''`, the root has no role.
     */
    label?: string;
    class?: string;
}

/**
 * The attributes an entry's `li` takes: everything a template can write on it, its listeners
 * included, but no content.
 */
export type CommentEntryAttributes = Omit<LiHTMLAttributes, 'innerHTML'>;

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
    /**
     * Attributes for an entry's `li`, called for every comment, answer and event drawn: an `id` to
     * jump to, a class for a highlight, `data-*`, `aria-*`. The thread's own
     * `data-slot` on an event's item wins over one given here.
     */
    entryAttributes?: (context: CommentEntryContext) => CommentEntryAttributes | undefined;
    /**
     * Names an entry, which makes its message (or its event row) an `article` with that accessible
     * name: "Comment by Mara", "Internal note by Tom". An entry it returns nothing for stays as it
     * is, and so does an event drawn by the `event` slot, whose markup is the caller's.
     */
    entryLabel?: (context: CommentEntryContext) => string | undefined;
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
    /**
     * The language the size is written in; the provided language, else the page's `<html lang>`, when
     * not given. With none of them, and for a tag `Intl` refuses, the number takes a point.
     */
    locale?: string;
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

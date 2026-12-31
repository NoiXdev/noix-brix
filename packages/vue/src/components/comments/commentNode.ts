import type { StateTone } from '../badge';
import type { CommentTone } from './commentLevels';

/**
 * One comment as a consumer hands it over, with at most one level of answers.
 *
 * It is a plain data shape, not a class and not a store: `CommentThread` reads it and draws it.
 * Loading, paging, read state, permissions and masking stay with the consumer (ADR 0017), so
 * there is no `canEdit`, no `masked` and no `page` here.
 */
export interface CommentNode {
    /** What separates a comment from an event in a thread's list; a comment may leave it out. */
    kind?: 'comment';
    id: string | number;
    author: string;
    initials?: string;
    avatarSrc?: string | null;
    /** HTML. **The consumer sanitises it** — see `CommentMessage`'s own contract. */
    body?: string;
    /** Already formatted, by the consumer. */
    timestamp?: string;
    /** The machine value for `<time datetime>`. */
    datetime?: string;
    role?: string;
    /** The role pill's tone: a hue, or `info`, `success`, `warning` or `danger`. */
    roleTone?: CommentTone;
    /**
     * The key of a level in the thread's `levels`. A key that is not in that list draws no
     * marker at all: the server offered the level once and the consumer's list has moved on,
     * and a marker nobody can name is worse than none.
     */
    levelKey?: string;
    unread?: boolean;
    /**
     * **One level deep.** An answer's own `answers` are not drawn, because neither of the two
     * implementations this family replaces draws a second level and the suite pins that.
     */
    answers?: CommentNode[];
}

/**
 * Something that happened, drawn in a thread's list where the caller puts it: a status that
 * changed, a person added, a quote accepted. It has no answers and nothing to do.
 */
export interface CommentEvent {
    kind: 'event';
    /** Keys its item, among the events: a comment may carry the same id. */
    id: string | number;
    /** What happened, after the actor: "changed the status". */
    text: string;
    /** Who did it, drawn at weight 600 before the text. */
    actor?: string;
    /** Already formatted, by the consumer. */
    timestamp?: string;
    /** The machine value for `<time datetime>`. */
    datetime?: string;
    /**
     * A level key. With the thread's `filterEvents`, an event whose key names a declared level is
     * hidden by the level filter like a top-level comment; without a key it is always shown.
     */
    levelKey?: string;
    /** The marker's tone, one of the semantic tones; `neutral` when not given. */
    tone?: StateTone;
}

/** One entry of a thread's list: a comment or an event. */
export type CommentThreadEntry = CommentNode | CommentEvent;

/** What a thread's entry functions (`entryAttributes`, `entryLabel`) are handed. */
export interface CommentEntryContext {
    /** The comment, the answer or the event; `entry.kind === 'event'` tells an event apart. */
    entry: CommentThreadEntry;
    /** Whether the entry is an answer under a comment; `false` for an event. */
    answer: boolean;
}

/** True for an entry that is an event. */
export function isCommentEvent(
    entry: CommentThreadEntry | null | undefined,
): entry is CommentEvent {
    return entry?.kind === 'event';
}

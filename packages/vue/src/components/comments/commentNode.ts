import type { Tone } from '../badge';

/**
 * One comment as a consumer hands it over, with at most one level of answers.
 *
 * It is a plain data shape, not a class and not a store: `CommentThread` reads it and draws it.
 * Loading, paging, read state, permissions and masking stay with the consumer (ADR 0017), so
 * there is no `canEdit`, no `masked` and no `page` here.
 */
export interface CommentNode {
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
    roleTone?: Tone;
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

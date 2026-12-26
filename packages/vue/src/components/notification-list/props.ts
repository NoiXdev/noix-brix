// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { Notification, NotificationFilter } from './notifications';

export interface NotificationListProps {
    /**
     * The notifications to list, in order; the unread count on the trigger is taken from them.
     */
    items: Notification[];
    /**
     * The chips. The family owns the row and the pressed state; the consumer owns the
     * meaning.
     */
    filters: NotificationFilter[];
    /** The key of the chip drawn as pressed; none is pressed when it matches no chip. */
    activeFilter: string;
    // A prop with no default because the two sources this family replaced chose different caps.

    /**
     * How high the trigger's count may read: above it the count reads `cap+`. Without it the
     * count reads in full.
     */
    cap?: number;
    /**
     * The unread count, where the application knows more than the `items` it handed over
     * (a server's total). Without it, or `null`, the count is the unread items among `items`.
     */
    unreadCount?: number | null;
    /** The caller is fetching: the panel says so in place of the list. */
    loading?: boolean;
    /** Replaces the trigger's whole accessible name for this instance. */
    label?: string;
    /** The mark-all button's text; the contract's wording when not given. */
    readAllLabel?: string;
    /**
     * The accessible name of a row's mark-read button; the contract's wording when not given.
     */
    readOneLabel?: string;
    /** Shown when there is nothing to list; the contract's wording when not given. */
    emptyLabel?: string;
    /** Shown while `loading`; the contract's wording when not given. */
    loadingLabel?: string;
    /** A read row draws a button that marks it unread again, in the place of mark-read. */
    unreadable?: boolean;
    /** Every row draws a button after its actions that dismisses it. */
    dismissible?: boolean;
    /** Loading failed: the status line says so, and "Try again" follows it for a `retry` listener. */
    error?: boolean;
    /** The error line's text; the contract's wording when not given. */
    errorLabel?: string;
    /** The retry button's text; the contract's wording when not given. */
    retryLabel?: string;
    /** Takes the mark-all button away, so the `head-action` content can stand in its place. */
    hideReadAll?: boolean;
    /** Names the `after` content: it is then a section under a small heading with this text. */
    afterLabel?: string;
    /**
     * Something unread elsewhere: a non-empty text draws a dot on the bell and joins the
     * bell's accessible name after the count's part.
     */
    marker?: string;
}

/**
 * What the notification list needs to know about an item, and nothing more: a product extends
 * this with its own fields (a title, a body, a link) and draws them through the `row` slot.
 */
export interface Notification {
    id: string;
    /**
     * When it was read; `null` means unread. One nullable field, never a flag beside a timestamp:
     * two fields can disagree, and both sources this family replaces test a read-at value against
     * null and nothing else.
     */
    readAt: string | null;
    /**
     * The row opens in place instead of reporting a press: its button is a disclosure, and the
     * region under it draws the `details` content. A row without it is unchanged.
     */
    expandable?: boolean;
}

/** One chip in the filter row. The family draws and presses it; the consumer owns its meaning. */
export interface NotificationFilter {
    key: string;
    label: string;
    /** Drawn on the chip when given, for example the unread count on an "Unread" chip. */
    count?: number;
}

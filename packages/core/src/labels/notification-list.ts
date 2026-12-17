// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const notificationList = {
    notificationsName: 'Notifications',
    notificationsNameUnread: 'Notifications ({count} unread)',
    notificationsReadAll: 'Mark all as read',
    notificationsReadOne: 'Mark as read',
    notificationsUnreadOne: 'Mark as unread',
    notificationsDismissOne: 'Dismiss',
    notificationsError: 'Notifications could not be loaded.',
    notificationsRetry: 'Try again',
    notificationsEmpty: 'No notifications',
    notificationsLoading: 'Loading notifications',
    notificationsCount: 'Notifications: {count}',
    notificationsShowing: 'Showing the latest unread: {shown} of {total}.',
    notificationsShowingOne: 'Showing the latest of {total} unread.',
} satisfies Partial<UiLabels>;

/** The labels the notification list family reads, with their English defaults. */
export const NOTIFICATION_LIST_LABELS = Object.freeze(notificationList);

/** The notification list family's labels. */
export type NotificationListLabels = typeof NOTIFICATION_LIST_LABELS;

// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const messageList = {
    messageListUnread: 'Unread',
    messageListFlagged: 'Flagged',
    messageListAttachments: 'Attachments: {count}',
    messageListAnswered: 'Answered',
    messageListForwarded: 'Forwarded',
    messageListThread: '{count} in the thread',
    messageListSelected: '{count} selected',
    messageListSelectAll: 'Select all loaded messages',
    messageListClearSelection: 'Clear the selection',
    messageListLoadMore: 'Load more',
    messageListLoadMoreCount: 'Load {count} more',
    messageListLoadingMore: 'Loading more…',
    messageListLoadingMoreCount: 'Loading {count} more…',
    messageListLoadMoreFailed: 'The next messages could not be loaded.',
    messageListLoadMoreFailedCount: 'The next {count} could not be loaded.',
    messageListShowing: 'Showing {shown} of {total}',
    messageListAllShown: 'All {total} shown.',
    messageListLoading: 'Loading messages',
    messageListEmpty: 'No messages',
    messageListRetry: 'Try again',
} satisfies Partial<UiLabels>;

/** The labels the message list family reads, with their English defaults. */
export const MESSAGE_LIST_LABELS = Object.freeze(messageList);

/** The message list family's labels. */
export type MessageListLabels = typeof MESSAGE_LIST_LABELS;

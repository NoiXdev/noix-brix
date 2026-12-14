// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const comments = {
    commentsUnread: 'Unread',
    commentsLoading: 'Loading comments',
    commentsEmpty: 'No comments yet',
    commentsEmptyFiltered: 'No comments at this level',
    commentsAllLevels: 'All levels',
    commentsFilterName: 'Filter comments by level',
    commentsLevelName: 'Who can read this',
    commentsExternalWarning: 'Leaves the house. {label} sees this comment.',
    commentsNoEscalation: 'An answer cannot reach further than the comment it answers.',
    commentsSend: 'Send',
    commentsSending: 'Sending…',
    commentsBody: 'Comment',
    commentAttachments: 'Attachments',
    commentAttachmentName: '{name}, {size}',
} satisfies Partial<UiLabels>;

/** The labels the comments family reads, with their English defaults. */
export const COMMENTS_LABELS = Object.freeze(comments);

/** The comments family's labels. */
export type CommentsLabels = typeof COMMENTS_LABELS;

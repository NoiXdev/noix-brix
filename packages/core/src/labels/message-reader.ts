// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { moreActions } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const messageReader = {
    messageReaderNoSubject: '(no subject)',
    messageReaderSelf: 'me',
    messageReaderTo: 'To',
    messageReaderCc: 'Cc',
    messageReaderBcc: 'Bcc',
    messageReaderMore: 'and {count} more',
    messageReaderShowFewer: 'Show fewer',
    messageReaderBack: 'Back to {label}',
    messageReaderAttachments: 'Attachments: {count}',
    messageReaderBlocked: 'Remote images were blocked.',
    messageReaderBlockedCount: 'Images on another server: {count}',
    messageReaderShowRemote: 'Show them',
    messageReaderAlwaysShow: 'Always for this sender',
    messageReaderShown: 'Images shown',
    messageReaderBlockedImage: 'Blocked image',
    messageReaderFrameTitle: 'Message: {subject}',
    messageReaderEmpty: 'This message has no content.',
    messageReaderUnsafe: 'This message could not be shown safely.',
    moreActions,
} satisfies Partial<UiLabels>;

/** The labels the message reader family reads, with their English defaults. */
export const MESSAGE_READER_LABELS = Object.freeze(messageReader);

/** The message reader family's labels. */
export type MessageReaderLabels = typeof MESSAGE_READER_LABELS;

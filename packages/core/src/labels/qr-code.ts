// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const qrCode = {
    qrCodeLoading: 'Loading the code',
    qrCodeTooLong: 'Too long to draw as a code.',
    qrCodeFailed: 'The code could not be drawn.',
} satisfies Partial<UiLabels>;

/** The labels the QR code family reads, with their English defaults. */
export const QR_CODE_LABELS = Object.freeze(qrCode);

/** The QR code family's labels. */
export type QrCodeLabels = typeof QR_CODE_LABELS;

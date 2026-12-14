// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { copied, copyFailed } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const copy = {
    copied,
    copyFailed,
    copy: 'Copy',
    copyCode: 'Copy the code',
    copyPressKeys: 'Press {keys} to copy.',
    copyRevealFirst: 'Show the value, then press {keys} to copy.',
    copyReveal: 'Show the value',
    copyMasked: 'Hidden value',
    copyOnceTitle: 'Copy this value now.',
    copyOnceText: 'It is shown once and cannot be shown again.',
    codeSnippet: 'Code snippet',
} satisfies Partial<UiLabels>;

/** The labels the copy family reads, with their English defaults. */
export const COPY_LABELS = Object.freeze(copy);

/** The copy family's labels. */
export type CopyLabels = typeof COPY_LABELS;

// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const codeEditor = {
    codeEditorProblemsCount: 'Problems: {count}',
    codeEditorProblem: 'Line {line}, column {column}, {severity}: {message}',
    codeEditorError: 'error',
    codeEditorWarning: 'warning',
    codeEditorHint: 'hint',
    codeEditorTabHintShort: '{tab} indents · {esc} then {tab} leaves',
    codeEditorTabHint: 'Tab indents. Press Escape, then Tab, to leave the editor.',
    codeEditorProblemsMore: 'and {count} more',
} satisfies Partial<UiLabels>;

/** The labels the code editor family reads, with their English defaults. */
export const CODE_EDITOR_LABELS = Object.freeze(codeEditor);

/** The code editor family's labels. */
export type CodeEditorLabels = typeof CODE_EDITOR_LABELS;

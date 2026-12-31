// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { loadingResults, mergeFieldName, mergeFieldUnknown } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const richEditor = {
    editorToolbar: 'Formatting',
    editorBold: 'Bold',
    editorItalic: 'Italic',
    editorUnderline: 'Underline',
    editorBulletList: 'Bullet list',
    editorOrderedList: 'Numbered list',
    editorLink: 'Link',
    editorLinkTitle: 'Add a link',
    editorLinkHint: 'Applies to the selected text.',
    editorLinkEditTitle: 'Edit link',
    editorLinkEditHint: 'The text of the link stays as it is.',
    editorLinkField: 'Link target',
    editorLinkInvalid: 'This link target is not allowed.',
    editorLinkUnavailable: 'Links cannot be added here.',
    editorLinkCancel: 'Cancel',
    editorLinkConfirm: 'Add link',
    editorLinkSave: 'Save link',
    editorLinkRemove: 'Remove link',
    editorStrike: 'Strikethrough',
    editorCode: 'Inline code',
    editorHeading: 'Heading {level}',
    editorBlockquote: 'Quote',
    editorCodeBlock: 'Code block',
    editorClearFormatting: 'Remove formatting',
    editorMentionList: 'Suggestions',
    editorMentionHint: '↑ ↓ to choose · Enter to insert',
    editorMentionCount: 'Suggestions: {count}',
    editorMentionEmpty: 'No one found',
    loadingResults,
    editorTable: 'Table',
    editorTableInsert: 'Insert table',
    editorTableInsertDefault: 'Insert table, {columns} by {rows}',
    editorTableSize: '{columns} by {rows}',
    editorTableRows: 'Rows',
    editorTableColumns: 'Columns',
    editorTableRowAbove: 'Insert row above',
    editorTableRowBelow: 'Insert row below',
    editorTableRowDelete: 'Delete row',
    editorTableColumnBefore: 'Insert column before',
    editorTableColumnAfter: 'Insert column after',
    editorTableColumnDelete: 'Delete column',
    editorTableHeaderRow: 'Header row',
    editorTableDelete: 'Delete table',
    editorUploadProgress: 'Uploading {name}',
    editorUploadFailed: '{name} could not be uploaded',
    editorUploadDone: 'Picture added',
    editorUploadFileDone: '{name} added',
    editorUploadCancel: 'Cancel the upload of {name}',
    editorUploadRetry: 'Try again',
    editorUploadRemove: 'Remove',
    editorMergeField: 'Insert field',
    editorMergeFieldButton: 'Field',
    editorMergeFieldInserted: 'Field {label} inserted',
    editorMergeFieldUnknownInserted: 'Unknown field {token}',
    mergeFieldName,
    mergeFieldUnknown,
} satisfies Partial<UiLabels>;

/** The labels the rich editor family reads, with their English defaults. */
export const RICH_EDITOR_LABELS = Object.freeze(richEditor);

/** The rich editor family's labels. */
export type RichEditorLabels = typeof RICH_EDITOR_LABELS;

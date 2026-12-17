// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { loadingResults, multiSelectListName } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const tagInput = {
    loadingResults,
    multiSelectListName,
    tagInputListLabel: 'Tags',
    tagInputRemove: 'Remove tag {tag}',
    tagInputAdded: 'Tag {tag} added',
    tagInputRemoved: 'Tag {tag} removed',
    tagInputDuplicate: '{tag} is already a tag.',
    tagInputPasted: 'Tags added: {added}, refused: {refused}',
    tagInputPasteDropped: '{count} more not read: one paste adds at most {max}.',
    tagInputCount: 'Tags: {count} of {max}',
    tagInputSuggestionHint: 'Enter adds "{term}" as typed; ↓ picks a suggestion.',
    tagInputNotAdded: 'Tag {tag} was not added',
    tagInputNotRemoved: 'Tag {tag} was not removed',
    tagInputNotSaved: 'The tags were not saved',
} satisfies Partial<UiLabels>;

/** The labels the tag input family reads, with their English defaults. */
export const TAG_INPUT_LABELS = Object.freeze(tagInput);

/** The tag input family's labels. */
export type TagInputLabels = typeof TAG_INPUT_LABELS;

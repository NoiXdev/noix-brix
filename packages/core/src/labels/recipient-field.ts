// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { loadingResults, multiSelectListName, noMatches, tagInputPasteDropped } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const recipientField = {
    loadingResults,
    noMatches,
    multiSelectListName,
    tagInputPasteDropped,
    recipientFieldListLabel: 'Recipients',
    recipientFieldRemove: 'Remove {recipient}',
    recipientFieldAdded: 'Recipient {name} added',
    recipientFieldRemoved: 'Recipient {name} removed',
    recipientFieldDuplicate: '{name} is already a recipient.',
    recipientFieldDuplicateElsewhere: '{name} is already in {field}.',
    recipientFieldPasted: 'Recipients added: {added}, refused: {refused}',
    recipientFieldPasteFull: '{count} more not read: the field holds at most {max}.',
    recipientFieldCount: 'Recipients: {count} of {max}',
    recipientFieldHintAddress: 'Enter adds "{term}" as typed; ↓ picks a suggestion.',
    recipientFieldHintPick: '↓ picks a suggestion.',
    recipientFieldNotAdded: 'Recipient {name} was not added',
    recipientFieldNotRemoved: 'Recipient {name} was not removed',
    recipientFieldNotSaved: 'The recipients were not saved',
    recipientFieldInvalid: '{address} is not a valid address.',
    recipientFieldNotValid: 'not a valid address',
    recipientFieldUnknown: 'not in your contacts',
    recipientFieldGroup: 'group',
    recipientFieldMembers: 'members: {count}',
    recipientFieldGroupHint: 'Group · {count}',
    recipientFieldPeople: 'People',
    recipientFieldGroups: 'Groups',
    recipientFieldAdd: 'Add {address}',
    recipientFieldShowMembers: 'Show the members of {name}',
    recipientFieldMembersHeading: '{name} · members: {count}',
    recipientFieldReplace: 'Replace with members',
    recipientFieldReplaced: '{group} replaced by recipients: {count}',
    recipientFieldInOtherField: 'Already in another field: {count}',
    recipientFieldMembersFailed: 'The members could not be loaded.',
    recipientFieldMoved: '{name} moved to {field}',
    recipientFieldMoveHint:
        'Alt+Arrow Up and Alt+Arrow Down move the recipient to the field before or after.',
} satisfies Partial<UiLabels>;

/** The labels the recipient field family reads, with their English defaults. */
export const RECIPIENT_FIELD_LABELS = Object.freeze(recipientField);

/** The recipient field family's labels. */
export type RecipientFieldLabels = typeof RECIPIENT_FIELD_LABELS;

// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ChipCommit } from '../../lib/chipEntry';
import type { Recipient, RecipientSuggestion } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface RecipientFieldProps {
    /** The recipients, in the order they were added. */
    modelValue: Recipient[];
    /** The input's id, so a `<label for>` can name it. */
    id?: string;
    /** Recipients to offer while typing; the caller filters them, from `search`. */
    suggestions?: readonly RecipientSuggestion[];
    /** Shows a loading line in place of the rows while the caller fetches. */
    loading?: boolean;
    /** Whether a recipient is among the caller's contacts; a recipient it refuses is drawn unknown. */
    isKnown?: (recipient: Recipient) => boolean;
    /** The caller's contact for an address, whose name and face win over a typed or pasted name. */
    resolve?: (address: string) => Recipient | undefined;
    /** Refuses an address with the message it returns; by default `isRecipientAddress`. */
    validate?: (address: string) => string | undefined;
    /** The characters, besides Enter, that commit the text as they are typed. */
    separators?: string[];
    /**
     * The members of a group recipient, or a promise of them. Given, a group chip draws a
     * button that shows them, with an action that replaces the group by them.
     */
    expandGroup?: (recipient: Recipient) => Recipient[] | Promise<Recipient[]>;
    /** Commits the text when the input loses focus. */
    commitOnBlur?: boolean;
    /** The most recipients the field holds. At the limit the input is read only. */
    max?: number;
    /** What the chips are called in the chip list's name; the label contract's "Recipients". */
    listLabel?: string;
    /** Fades the field and takes every part of it out of use. */
    disabled?: boolean;
    /** Draws the chips without remove buttons; the input takes focus and commits nothing. */
    readonly?: boolean;
    /** The input's placeholder; dropped at `max`. */
    placeholder?: string;
    class?: HTMLAttributes['class'];
    /**
     * Called with every change the field itself accepts, before it is reported, as the tag
     * input's `commit`: a promise holds the field busy, and a string or a rejection refuses.
     */
    commit?: ChipCommit<Recipient>;
}

export interface RecipientFieldGroupProps {
    class?: string;
}

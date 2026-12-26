// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { IconEntry, IconPickerLabels } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface IconPickerProps {
    /** The symbol itself; `''` for none. */
    modelValue?: string;
    /**
     * The visible label. It also names the trigger, so two pickers on one form can be told
     * apart.
     */
    label?: string;
    /** Marks the field as required. */
    required?: boolean;
    /** Greys the field out; the panel does not open. */
    disabled?: boolean;
    /** The error message. It marks the field invalid and is announced with it. */
    error?: string;
    /** A line under the field, announced with it. */
    hint?: string;
    /** Overrides the wording member by member; the rest keep the contract's. */
    labels?: Partial<IconPickerLabels>;
    /**
     * A symbol mapped to further search terms, which ADD to its built-in English keys. Keys are
     * compared with the emoji variation selectors (U+FE0E, U+FE0F) removed on both sides, so
     * `🏋` finds `🏋️`; nothing else is normalised, so copy a symbol from the catalogue rather
     * than typing a lookalike.
     */
    searchNames?: Record<string, readonly string[]>;
    /**
     * The symbols on offer, in place of the built-in catalogue. Each carries its own group
     * identifier and search keys. A group whose identifier is one of the built-in ones takes
     * its heading from the labels contract; any other group is headed by its identifier, so
     * name the group as it should read. An entry's optional `name` is its option's accessible name
     * (the symbol stays its text) and names the chosen symbol on the trigger; a search matches it
     * like a key.
     */
    icons?: readonly IconEntry[];
    /**
     * The order of the groups, top to bottom. A group the symbols use and this leaves out
     * follows, in the order they first use it. Without `icons` the built-in order applies;
     * with `icons` and no order, the order of first use does.
     */
    groupOrder?: readonly string[];
    /**
     * A group id mapped to its heading. It wins over the contract's heading for a built-in id
     * and over the id itself for any other, and it is what the search matches as the group's
     * name.
     */
    groupNames?: Record<string, string>;
    /**
     * Also matches a term and a key with `ä`, `ö` and `ü` written `ae`, `oe` and `ue`, so
     * `baeume` finds `bäume` and the other way round. It only adds matches. `false` by default.
     */
    foldDigraphs?: boolean;
    /**
     * Offers a search text that is one emoji as a symbol of its own ("Use 🦄"), so the user
     * can choose a symbol the set does not hold. An emoji the set holds is shown as its own
     * cell rather than offered again. `false` by default.
     */
    allowCustom?: boolean;
    class?: HTMLAttributes['class'];
}

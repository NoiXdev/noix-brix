// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ColourSwatch, HexCase } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface ColourPickerLabels {
    colourPickerChoose: string;
    colourPickerNone: string;
    colourPickerCustom: string;
    colourPickerMix: string;
}

export interface ColourPickerProps {
    /** `'#RRGGBB'`; `''` for no colour. */
    modelValue?: string;
    /**
     * The visible label. It also names the trigger, so two pickers on one form can be told
     * apart.
     */
    label?: string;
    /**
     * Marks the field as required, and takes the "No colour" entry out of the panel: a
     * required field offers no way to empty it. The caller can still set `''`.
     */
    required?: boolean;
    /** Greys the field out; the panel does not open. */
    disabled?: boolean;
    /** The error message. It marks the field invalid and is announced with it. */
    error?: string;
    /** A line under the field, announced with it. */
    hint?: string;
    /** Overrides the three words below member by member; the rest keep the contract's. */
    labels?: Partial<ColourPickerLabels>;
    /**
     * The swatches on offer, in place of the built-in fifty. Each is a hex and an optional
     * `label` it is announced by; without one it is announced by its hex.
     */
    palette?: readonly ColourSwatch[];
    /**
     * How a picked colour is written: `'upper'` (`#RRGGBB`), `'lower'` (`#rrggbb`) or
     * `'preserve'` (a swatch exactly as the palette spells it, a typed hex as typed). `'upper'` by
     * default.
     */
    hexCase?: HexCase;
    /**
     * Puts the system's colour picker in the custom row, where its dot sits, so a colour can be
     * mixed by eye. `false` by default: the native picker differs by system.
     */
    mixable?: boolean;
    class?: HTMLAttributes['class'];
}

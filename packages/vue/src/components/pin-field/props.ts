// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { PinFieldCharset } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface PinFieldLabels {
    pinFieldGroup: string;
    pinFieldDigit: string;
    pinFieldFilled: string;
    pinFieldRepeat: string;
    pinFieldMatch: string;
    pinFieldMismatch: string;
    pinFieldCharacter: string;
    pinFieldCharactersFilled: string;
}

export interface PinFieldProps {
    /** The characters, as a string. */
    modelValue?: string | null;
    /** The number of boxes, 6 by default; 4 for a four-digit PIN. */
    length?: number;
    /** Boxes you type into (`true`), or boxes that only reflect the value (`false`). */
    interactive?: boolean;
    /** Draw a bullet for a character, and use a password input for the typed ones. */
    masked?: boolean;
    /** Focus the first empty box on mount (interactive only). */
    autofocus?: boolean;
    /** Greys the boxes out and takes them out of the tab order. */
    disabled?: boolean;
    /** The visible label above the boxes, which names the field. */
    label?: string;
    /** Overrides the eight phrases below member by member; the rest keep the contract's. */
    labels?: Partial<PinFieldLabels>;
    /**
     * The `autocomplete` of the first box (or of the one input with `variant="single"`); the
     * other boxes keep `off`. `'off'` by default. Any other value lets a whole filled code in.
     */
    autocomplete?: string;
    /**
     * `'boxes'` (one input per character, the default) or `'single'` (one input under drawn boxes,
     * which a password manager can see as one field). Ignored when not interactive.
     */
    variant?: 'boxes' | 'single';
    /**
     * Ask for the code a second time, in a second row under the first (interactive only).
     * `complete` then fires only when both rows hold the same code. Off by default.
     */
    confirm?: boolean;
    /**
     * The browser's own check: every box is `required` (an empty box fails the form) and takes
     * a one-character `pattern` of `charset`; with `variant="single"` the one input is
     * `required`, with a `pattern` of `length` such characters and `minlength` equal to
     * `length`. The repeat row of `confirm` is never required, its own mismatch message
     * being its check. Off by default.
     */
    required?: boolean;
    /**
     * With `variant="single"`, the one input's `pattern`, with or without `required`; with it,
     * it replaces the pattern built from `length`. Ignored with boxes, which keep their one
     * character.
     */
    pattern?: string;
    /**
     * The characters the boxes take: `'digits'` (the default) or `'alphanumeric'`, ASCII
     * letters and digits. `inputmode`, the native `pattern`, the paste filter and the boxes'
     * names follow it. A paste is filtered character by character, so with letters the words
     * around a code are kept: `Code: K7RX2M4Q` fills eight boxes with `CodeK7RX`.
     */
    charset?: PinFieldCharset;
    /** Upper-case letters as they are typed or pasted (alphanumeric only). Off by default. */
    uppercase?: boolean;
    class?: HTMLAttributes['class'];
}

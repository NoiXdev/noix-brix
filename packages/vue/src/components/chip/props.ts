// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { ChipTone } from '../../lib/chipTone';
import type { HTMLAttributes } from 'vue';

export interface ChipProps {
    /** The visible text, and the base of the remove button's name. */
    label: string;
    /** `static`, `removable` (with a remove button) or `toggle` (a pressed-or-not button). */
    kind?: 'static' | 'removable' | 'toggle';
    /**
     * Static and removable chips only: a toggle ignores any tone, without a word. One of the
     * badge's five semantic tones; or a consumer's own pair,
     * `{ wash: '--rental', ink: '--rental-on-wash' }`, the names of two custom properties
     * starting with `--`, drawn as a 10% wash; or a colour, `{ colour: '#f97316' }` (hex,
     * `rgb()`, `oklch()` or `oklab()`), drawn as its 10% wash under an ink derived from it:
     * the colour moved in OKLCH lightness, hue kept, until it reads 4.5:1 on the wash in light
     * and in dark (`@noix-dev/brix-tokens/tone`). The colour is never announced. A tone the
     * chip cannot use (a name that is no tone, a pair that is not two such names, a colour the
     * maths cannot read or a translucent one) draws the neutral tone and is said once in
     * development; a colour outside sRGB is mapped into it, said once too. The derived ink is
     * measured against the shipped themes' grounds; for a theme of your own pass a
     * `DerivedTone` made with `toneFromColour(colour, { grounds })`, and hold its `readings`
     * in your own test, as you add a pair to your own run of the exported theme check.
     */
    tone?: ChipTone;
    /** A number drawn after the label. */
    count?: number;
    /** Fades the chip and takes its button out of use. */
    disabled?: boolean;
    /** Draws a lock and no remove button, at full strength. */
    locked?: boolean;
    /** Why the chip is locked, read by assistive technology after "Locked". */
    lockedReason?: string;
    /** The remove button's whole name, in place of "Remove {label}". */
    removeLabel?: string;
    /**
     * The id of an element that describes the remove button, such as the hint naming the keys that
     * move the chip.
     */
    removeDescribedBy?: string;
    /**
     * A removal under way. The remove button stays, and keeps focus, but draws an 11px spinner
     * in place of its cross, is `aria-disabled` and ignores its presses. Nothing fades: busy
     * is not unavailable. Removable chips only.
     */
    busy?: boolean;
    /**
     * Whether a toggle chip is pressed, as `v-model:pressed`. Toggle only. With no value given
     * the chip keeps its own state, starting unpressed. Once a value has been given the parent
     * owns it, and a later `undefined` is drawn as not pressed.
     */
    pressed?: boolean;
}

export interface ChipGroupProps {
    /** The group's name, written as `aria-label`. */
    label?: string;
    /** Merged over the group's own classes, through `tailwind-merge`. */
    class?: HTMLAttributes['class'];
}

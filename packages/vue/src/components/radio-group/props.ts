// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RadioOption } from './radioOption';

export interface RadioGroupProps {
    /**
     * The value of the chosen option, as `v-model`. With none given the group keeps its own.
     * Once a value has been given the parent owns it, and a later `undefined` is nothing chosen.
     */
    modelValue?: string;
    /**
     * The options: each a `value` and a `label`, optionally a description, a reason and `disabled`.
     * Leave it out to draw the default slot instead, with a `Radio` wherever an option goes.
     */
    options?: RadioOption[];
    /**
     * Names the group for a screen reader. May be left out when the group is given an
     * `aria-labelledby` (a `FormField`'s `attrs` carry one), which names it instead.
     */
    groupLabel?: string;
    /** `vertical` stacks the options, `horizontal` lays them in a row that wraps. */
    orientation?: 'vertical' | 'horizontal';
    /** Greys every option out; none can be chosen. */
    disabled?: boolean;
    /** Sets `aria-required` on the group; an explicit `aria-required` attribute wins over it. */
    required?: boolean;
    /**
     * When given, a hidden input of this name carries the value for a native form while the
     * chosen option is still among the options and neither it nor the group is disabled;
     * otherwise nothing is submitted, as a disabled native radio submits nothing. `required`
     * blocks no submit. In a group drawn
     * from free content the chosen `Radio` carries the input, on the same terms.
     */
    name?: string;
    /** The group's `id`, for a `FormField`'s label and message. */
    id?: string;
    class?: string;
}

export interface RadioProps {
    /** The value the group is given when this radio is chosen. */
    value: string;
    /** Takes the radio out of use: it stays drawn and is skipped by the keys. */
    disabled?: boolean;
    /**
     * The radio's visible name, drawn beside the circle. Leave it out to draw the circle alone,
     * and name the radio with an `aria-label` or `aria-labelledby` instead.
     */
    label?: string;
    /** Merged over the radio's own classes. */
    class?: string;
}

export interface ChoiceCardsProps {
    /**
     * The value of the chosen option, as `v-model`. With none given the group keeps its own.
     * Once a value has been given the parent owns it, and a later `undefined` is nothing chosen.
     */
    modelValue?: string;
    /** The options: each a `value` and a `label`, optionally a description, badge, reason and `disabled`. */
    options: RadioOption[];
    /**
     * Names the group for a screen reader. May be left out when the group is given an
     * `aria-labelledby` (a `FormField`'s `attrs` carry one), which names it instead.
     */
    groupLabel?: string;
    /** Greys every card out; none can be chosen. */
    disabled?: boolean;
    /** Sets `aria-required` on the group; an explicit `aria-required` attribute wins over it. */
    required?: boolean;
    /**
     * When given, a hidden input of this name carries the value for a native form while the
     * chosen option is still among the options and neither it nor the group is disabled;
     * otherwise nothing is submitted, as a disabled native radio submits nothing. `required`
     * blocks no submit.
     */
    name?: string;
    /** The group's `id`, for a `FormField`'s label and message. */
    id?: string;
    class?: string;
}

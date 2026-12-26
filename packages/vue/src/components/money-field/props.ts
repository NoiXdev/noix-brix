// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { HTMLAttributes } from 'vue';

export interface MoneyFieldProps {
    /**
     * The amount in whole minor units, `null` when empty. Leave it out and the field keeps
     * its own.
     */
    modelValue?: number | null;
    /** The currency, an ISO 4217 code such as `EUR`. */
    currency: string;
    /** How many minor digits the value carries: what your backend stores. Else ISO 4217's. */
    fractionDigits?: number;
    /**
     * A BCP 47 tag, such as `de-DE`; else the provided language, else the document's `lang`.
     */
    locale?: string;
    /** Takes a negative amount (a credit); refused otherwise. */
    allowNegative?: boolean;
    /** The smallest amount taken, in minor units; a smaller one is refused. */
    min?: number;
    /** The largest amount taken, in minor units; a larger one is refused. */
    max?: number;
    /** Shown while the field is empty. */
    placeholder?: string;
    /** Greys the field out. */
    disabled?: boolean;
    class?: HTMLAttributes['class'];
}

// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { NumericKeypadLabels } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface NumericKeypadProps {
    /** The digits typed so far. `''` by default. */
    modelValue?: string;
    /** Digits that would make the value longer than this are refused. No limit when left out. */
    maxLength?: number;
    /** OK stays unavailable while the value is shorter than this. 1 by default. */
    minLength?: number;
    /** Disables every key: faded, out of the tab order, taking nothing. Wins over `busy`. */
    disabled?: boolean;
    /** The caller is working: every press refused, keys at full strength, OK a spinner. */
    busy?: boolean;
    /**
     * Take digits, Backspace, Delete and Enter from a hardware keyboard while the pad is
     * mounted (the last pad mounted takes them). On by default.
     */
    hardwareKeys?: boolean;
    /** Overrides the five phrases member by member; the rest keep the contract's. */
    labels?: Partial<NumericKeypadLabels>;
    class?: HTMLAttributes['class'];
}

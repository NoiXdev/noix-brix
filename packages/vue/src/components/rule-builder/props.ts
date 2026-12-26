// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { RuleField, RuleGroup, RuleWordsOptions } from '@noix-dev/brix-core';

export interface RuleBuilderProps {
    /** The rules. Leave it out and the builder keeps its own, starting empty. */
    modelValue?: RuleGroup;
    /** The fields a rule can test, listed in this order and grouped by their `group`. */
    fields: readonly RuleField[];
    /** How deep groups nest, the outer group being 1: 2 by default, clamped to 1 to 3. */
    maxDepth?: number;
    /** Names the builder (its `role="group"`); "All of these" or "Any of these" when not given. */
    label?: string;
    /** Draws every rule as its words, at full strength, with no remove or add buttons. */
    readonly?: boolean;
    /**
     * Words a value is read as, in a rule's name and under `readonly`: return `undefined`
     * to keep the builder's (an option's label, Yes or No, an amount, else the value).
     */
    formatValue?: RuleWordsOptions['formatValue'];
    /** Shows the problems: the message under a rule with no value, and the invalid edges. */
    invalid?: boolean;
    class?: string;
}

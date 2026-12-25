import type { Rule, RuleField } from '@noix-dev/brix-core';

/** What `renderValue` is given for one rule. */
export interface RuleBuilderValueSlotProps {
    /** The rule, as the model holds it. */
    rule: Rule;
    /** The field it names, or `undefined` while none is chosen or the fields do not hold it. */
    field: RuleField | undefined;
    /** Writes the rule's value; `undefined` takes it away. */
    update: (value: unknown) => void;
    /** Whether the rule has no value and the builder is showing its message (`invalid`). */
    invalid: boolean;
    /** The id of the message under the rule, for the control's `aria-describedby`, while it shows. */
    describedBy: string | undefined;
    /** The value part's name, the label contract's "Value". */
    label: string;
    /**
     * Whether the builder is `readonly`: the rule is drawn as its words, and what `renderValue`
     * returns stands for its value in them, so return the value to be read rather than a control.
     */
    readonly: boolean;
}

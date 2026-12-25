import type {
    Rule,
    RuleBuilderLabels,
    RuleField,
    RuleGroup,
    RuleProblem,
    RuleWordsOptions,
} from '@noix-dev/brix-core';
import type { ComputedRef, InjectionKey, Slot } from 'vue';

/** What the value slot is given for one rule. Private to the family; `index.ts` exports the type. */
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
     * Whether the builder is `readonly`: the rule is drawn as its words, and what the slot draws
     * stands for its value in them, so draw the value to be read rather than a control.
     */
    readonly: boolean;
}

/** What every group of one builder reads. Private to the family. */
export interface RuleBuilderContext {
    fields: ComputedRef<readonly RuleField[]>;
    labels: ComputedRef<RuleBuilderLabels>;
    maxDepth: ComputedRef<number>;
    readonly: ComputedRef<boolean>;
    problems: ComputedRef<Map<string, RuleProblem['kind']>>;
    showProblems: ComputedRef<boolean>;
    formatValue: ComputedRef<RuleWordsOptions['formatValue']>;
    idFor: (key: string, part: string) => string;
    valueSlot: () => Slot | undefined;
    setMatch: (groupKey: string, match: RuleGroup['match']) => void;
    addRule: (groupKey: string) => void;
    addGroup: (groupKey: string) => void;
    remove: (key: string) => void;
    update: (key: string, patch: Partial<Omit<Rule, 'key'>>) => void;
}

/** Private to the family: one builder's context, provided by `RuleBuilder` to its groups. */
export const RULE_BUILDER_CONTEXT: InjectionKey<RuleBuilderContext> = Symbol('brix.rule-builder');

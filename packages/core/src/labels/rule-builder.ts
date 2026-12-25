// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const ruleBuilder = {
    ruleBuilderAll: 'All of these',
    ruleBuilderAny: 'Any of these',
    ruleBuilderMatch: 'Match',
    ruleBuilderAnd: 'and',
    ruleBuilderOr: 'or',
    ruleBuilderAddRule: 'Add a rule',
    ruleBuilderAddGroup: 'Add a group',
    ruleBuilderField: 'Field',
    ruleBuilderOperator: 'Operator',
    ruleBuilderValue: 'Value',
    ruleBuilderRemove: 'Remove rule',
    ruleBuilderChooseValue: 'Choose a value',
    ruleBuilderYes: 'Yes',
    ruleBuilderNo: 'No',
    ruleBuilderIs: 'is',
    ruleBuilderIsNot: 'is not',
    ruleBuilderContains: 'contains',
    ruleBuilderIsMoreThan: 'is more than',
    ruleBuilderIsLessThan: 'is less than',
    ruleBuilderIsBefore: 'is before',
    ruleBuilderIsAfter: 'is after',
    ruleBuilderHasAnyOf: 'has any of',
    ruleBuilderIsEmpty: 'is empty',
    ruleBuilderIsNotEmpty: 'is not empty',
    ruleBuilderEmptyRule: 'Field: Not set',
    ruleBuilderDuplicate: 'This rule is listed twice',
} satisfies Partial<UiLabels>;

/** The labels the rule builder family reads, with their English defaults. */
export const RULE_BUILDER_LABELS = Object.freeze(ruleBuilder);

/** The rule builder family's labels. */
export type RuleBuilderLabels = typeof RULE_BUILDER_LABELS;

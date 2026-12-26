// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import {
    ruleBuilderAnd,
    ruleBuilderContains,
    ruleBuilderEmptyRule,
    ruleBuilderField,
    ruleBuilderHasAnyOf,
    ruleBuilderIs,
    ruleBuilderIsAfter,
    ruleBuilderIsBefore,
    ruleBuilderIsEmpty,
    ruleBuilderIsLessThan,
    ruleBuilderIsMoreThan,
    ruleBuilderIsNot,
    ruleBuilderIsNotEmpty,
    ruleBuilderNo,
    ruleBuilderOr,
    ruleBuilderYes,
} from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const ruleBuilder = {
    ruleBuilderAll: 'All of these',
    ruleBuilderAny: 'Any of these',
    ruleBuilderMatch: 'Match',
    ruleBuilderAnd,
    ruleBuilderOr,
    ruleBuilderAddRule: 'Add a rule',
    ruleBuilderAddGroup: 'Add a group',
    ruleBuilderField,
    ruleBuilderOperator: 'Operator',
    ruleBuilderValue: 'Value',
    ruleBuilderRemove: 'Remove rule',
    ruleBuilderChooseValue: 'Choose a value',
    ruleBuilderYes,
    ruleBuilderNo,
    ruleBuilderIs,
    ruleBuilderIsNot,
    ruleBuilderContains,
    ruleBuilderIsMoreThan,
    ruleBuilderIsLessThan,
    ruleBuilderIsBefore,
    ruleBuilderIsAfter,
    ruleBuilderHasAnyOf,
    ruleBuilderIsEmpty,
    ruleBuilderIsNotEmpty,
    ruleBuilderEmptyRule,
    ruleBuilderDuplicate: 'This rule is listed twice',
} satisfies Partial<UiLabels>;

/** The labels the rule builder family reads, with their English defaults. */
export const RULE_BUILDER_LABELS = Object.freeze(ruleBuilder);

/** The rule builder family's labels. */
export type RuleBuilderLabels = typeof RULE_BUILDER_LABELS;

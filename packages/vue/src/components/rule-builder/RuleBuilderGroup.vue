<script setup lang="ts">
import {
    isRuleGroup,
    ruleField,
    ruleFieldName,
    ruleOperatorTakesValue,
    ruleOperatorWord,
    ruleOperators,
    ruleValueFits,
    ruleWords,
    type Rule,
    type RuleField,
    type RuleGroup,
} from '@noix-dev/brix-core';
import { computed, createTextVNode, inject, type FunctionalComponent, type VNode } from 'vue';
import { Comment, Fragment } from 'vue';
import { PlusIcon, XIcon } from '../icon';
import { DatePicker } from '../date-picker';
import { Input } from '../input';
import { MoneyField } from '../money-field';
import { SearchSelect } from '../search-select';
import { SegmentedChoice } from '../segmented-choice';
import { SelectField } from '../select';
import { TagInput } from '../tag-input';
import { RULE_BUILDER_CONTEXT, type RuleBuilderValueSlotProps } from './context';
import {
    RULE_BUILDER_ADD,
    RULE_BUILDER_FOOT,
    RULE_BUILDER_GROUP,
    RULE_BUILDER_HEAD,
    RULE_BUILDER_JOIN,
    RULE_BUILDER_MESSAGE,
    RULE_BUILDER_PARTS,
    RULE_BUILDER_REMOVE,
    RULE_BUILDER_ROW,
    RULE_BUILDER_RULES,
    RULE_BUILDER_VALUE,
    RULE_BUILDER_WORDS,
} from './ruleBuilderClasses';

/**
 * One group of a `RuleBuilder`: its head, its rules with the join word between them, its nested
 * groups and its foot. Private to the family: it reads the builder's context and draws itself for
 * a nested group.
 */
const props = defineProps<{
    /** The group to draw. */
    group: RuleGroup;
    /** Its depth: the outer group is 1. */
    depth: number;
}>();

const ctx = inject(RULE_BUILDER_CONTEXT)!;
const labels = ctx.labels;

const matchOptions = computed(() => [
    { value: 'all' as const, label: labels.value.ruleBuilderAll },
    { value: 'any' as const, label: labels.value.ruleBuilderAny },
]);
const join = computed(() =>
    props.group.match === 'all' ? labels.value.ruleBuilderAnd : labels.value.ruleBuilderOr,
);
const name = computed(() =>
    props.group.match === 'all' ? labels.value.ruleBuilderAll : labels.value.ruleBuilderAny,
);

const fieldOf = (rule: Rule): RuleField | undefined => ruleField(rule, ctx.fields.value);

const fieldOptions = computed(() =>
    ctx.fields.value.map((f) => ({ value: f.key, label: f.label, group: f.group })),
);

function operatorOptions(rule: Rule): { value: string; label: string }[] {
    const field = fieldOf(rule);
    const ops: string[] = field ? [...ruleOperators(field.type)] : [];
    if (rule.operator !== '' && !ops.includes(rule.operator)) ops.push(rule.operator);
    return ops.map((op) => ({ value: op, label: ruleOperatorWord(op, labels.value) }));
}

const booleanOptions = computed(() => [
    { value: 'true', label: labels.value.ruleBuilderYes },
    { value: 'false', label: labels.value.ruleBuilderNo },
]);

const problemOf = (rule: Rule) =>
    ctx.showProblems.value ? ctx.problems.value.get(rule.key) : undefined;
const valueMissing = (rule: Rule): boolean => problemOf(rule) === 'value';
const duplicate = (rule: Rule): boolean => problemOf(rule) === 'duplicate';
// A key another rule already holds is the field's problem: the rule is told apart by nothing else.
const partInvalid = (rule: Rule, part: 'field' | 'operator'): 'true' | undefined =>
    problemOf(rule) === part || (part === 'field' && duplicate(rule)) ? 'true' : undefined;
const messageId = (rule: Rule): string | undefined =>
    valueMissing(rule) || duplicate(rule) ? ctx.idFor(rule.key, 'message') : undefined;

// The control a rule's value is drawn in: its field's type, or `shown` (the value as it is, read
// only) for a field the caller's fields do not hold or a value its type cannot draw.
const controlOf = (rule: Rule): string => {
    const field = fieldOf(rule);
    return field && ruleValueFits(rule.value, field.type) ? field.type : 'shown';
};

function shown(value: unknown): string {
    if (value === undefined || value === null) return '';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

const setValue = (rule: Rule, value: unknown): void => ctx.update(rule.key, { value });

const words = (item: Rule | RuleGroup): string =>
    ruleWords(item, ctx.fields.value, labels.value, { formatValue: ctx.formatValue.value });

function hasContent(nodes: VNode[] | undefined): boolean {
    return (nodes ?? []).some(
        (n) =>
            n.type !== Comment &&
            !(
                n.type === Fragment &&
                Array.isArray(n.children) &&
                !hasContent(n.children as VNode[])
            ),
    );
}

// The caller's value control, or the builder's own when the slot draws nothing for the rule. Under
// `readonly` the default is the rule's words, and what the slot draws follows the rule's words
// without the value, standing for it.
const ValueSlot: FunctionalComponent<{ rule: Rule }> = (p, { slots }) => {
    const rule = p.rule;
    const slot = ctx.valueSlot();
    const readonly = ctx.readonly.value;
    const given: RuleBuilderValueSlotProps = {
        rule,
        field: fieldOf(rule),
        update: (value: unknown) => setValue(rule, value),
        invalid: readonly ? false : valueMissing(rule),
        describedBy: readonly ? undefined : messageId(rule),
        label: labels.value.ruleBuilderValue,
        readonly,
    };
    const out = slot?.(given);
    if (!hasContent(out)) return slots.default?.();
    if (!ctx.readonly.value) return out;
    return [createTextVNode(`${words({ ...rule, value: undefined })} `), ...(out as VNode[])];
};
ValueSlot.props = ['rule'];
</script>

<template>
    <div
        data-slot="rule-builder-group"
        :data-depth="props.depth"
        :role="props.depth === 1 ? undefined : 'group'"
        :aria-label="props.depth === 1 ? undefined : name"
        :class="props.depth === 1 ? RULE_BUILDER_RULES : RULE_BUILDER_GROUP"
    >
        <div data-slot="rule-builder-head" :class="RULE_BUILDER_HEAD">
            <span aria-hidden="true">{{ labels.ruleBuilderMatch }}</span>
            <span v-if="ctx.readonly.value">{{ name }}</span>
            <SegmentedChoice
                v-else
                :model-value="props.group.match"
                :options="matchOptions"
                :group-label="labels.ruleBuilderMatch"
                :testid-prefix="`rule-builder-match-${props.group.key}`"
                @update:model-value="ctx.setMatch(props.group.key, $event)"
            />
        </div>
        <template v-for="(item, index) in props.group.rules" :key="`${index}:${item.key}`">
            <span v-if="index > 0" data-slot="rule-builder-join" :class="RULE_BUILDER_JOIN">
                {{ join }}
            </span>
            <RuleBuilderGroup v-if="isRuleGroup(item)" :group="item" :depth="props.depth + 1" />
            <div
                v-else-if="ctx.readonly.value"
                data-slot="rule-builder-rule"
                :data-rule-key="item.key"
                :class="RULE_BUILDER_WORDS"
            >
                <ValueSlot v-if="ruleOperatorTakesValue(item.operator)" :rule="item">{{
                    words(item)
                }}</ValueSlot>
                <template v-else>{{ words(item) }}</template>
            </div>
            <div
                v-else
                role="group"
                data-slot="rule-builder-rule"
                :data-rule-key="item.key"
                :aria-label="words(item)"
                :class="RULE_BUILDER_ROW"
            >
                <div :class="RULE_BUILDER_PARTS">
                    <SearchSelect
                        :model-value="item.field === '' ? null : item.field"
                        :options="fieldOptions"
                        :placeholder="labels.ruleBuilderField"
                        :selected-label="
                            fieldOf(item) ? ruleFieldName(fieldOf(item)!) : item.field || undefined
                        "
                        :selected-unavailable="item.field !== '' && !fieldOf(item)"
                        :aria-label="labels.ruleBuilderField"
                        :aria-invalid="partInvalid(item, 'field')"
                        :aria-describedby="duplicate(item) ? messageId(item) : undefined"
                        data-rule-part="field"
                        @update:model-value="
                            (v: string | number | null) =>
                                v !== null && ctx.update(item.key, { field: String(v) })
                        "
                    />
                    <SelectField
                        :model-value="item.operator"
                        :options="operatorOptions(item)"
                        :placeholder="labels.ruleBuilderOperator"
                        :disabled="!fieldOf(item)"
                        :aria-label="labels.ruleBuilderOperator"
                        :aria-invalid="partInvalid(item, 'operator')"
                        data-rule-part="operator"
                        @update:model-value="(v: string) => ctx.update(item.key, { operator: v })"
                    />
                    <div data-slot="rule-builder-value" :class="RULE_BUILDER_VALUE">
                        <ValueSlot v-if="ruleOperatorTakesValue(item.operator)" :rule="item">
                            <SelectField
                                v-if="controlOf(item) === 'choice'"
                                :model-value="typeof item.value === 'string' ? item.value : ''"
                                :options="fieldOf(item)?.options ?? []"
                                :placeholder="labels.ruleBuilderChooseValue"
                                :aria-label="labels.ruleBuilderValue"
                                :aria-invalid="valueMissing(item) ? 'true' : undefined"
                                :aria-describedby="messageId(item)"
                                data-rule-part="value"
                                @update:model-value="(v: string) => setValue(item, v)"
                            />
                            <SelectField
                                v-else-if="controlOf(item) === 'boolean'"
                                :model-value="
                                    item.value === true
                                        ? 'true'
                                        : item.value === false
                                          ? 'false'
                                          : ''
                                "
                                :options="booleanOptions"
                                :placeholder="labels.ruleBuilderChooseValue"
                                :aria-label="labels.ruleBuilderValue"
                                :aria-invalid="valueMissing(item) ? 'true' : undefined"
                                :aria-describedby="messageId(item)"
                                data-rule-part="value"
                                @update:model-value="(v: string) => setValue(item, v === 'true')"
                            />
                            <MoneyField
                                v-else-if="controlOf(item) === 'money'"
                                :model-value="typeof item.value === 'number' ? item.value : null"
                                :currency="fieldOf(item)?.currency ?? 'EUR'"
                                :placeholder="labels.ruleBuilderChooseValue"
                                :aria-label="labels.ruleBuilderValue"
                                :aria-invalid="valueMissing(item) ? 'true' : undefined"
                                :aria-describedby="messageId(item)"
                                data-rule-part="value"
                                @update:model-value="
                                    (v: number | null) => setValue(item, v === null ? undefined : v)
                                "
                            />
                            <Input
                                v-else-if="controlOf(item) === 'number'"
                                type="number"
                                :model-value="typeof item.value === 'number' ? item.value : ''"
                                :placeholder="labels.ruleBuilderChooseValue"
                                :aria-label="labels.ruleBuilderValue"
                                :aria-invalid="valueMissing(item) ? 'true' : undefined"
                                :aria-describedby="messageId(item)"
                                data-rule-part="value"
                                @update:model-value="
                                    (v: string | number) =>
                                        setValue(item, v === '' ? undefined : Number(v))
                                "
                            />
                            <TagInput
                                v-else-if="controlOf(item) === 'set'"
                                :model-value="
                                    Array.isArray(item.value) ? (item.value as string[]) : []
                                "
                                :suggestions="fieldOf(item)?.options ?? []"
                                :placeholder="labels.ruleBuilderChooseValue"
                                :list-label="labels.ruleBuilderValue"
                                :aria-label="labels.ruleBuilderValue"
                                :aria-invalid="valueMissing(item) ? 'true' : undefined"
                                :aria-describedby="messageId(item)"
                                data-rule-part="value"
                                @update:model-value="
                                    (v: string[]) => setValue(item, v.length === 0 ? undefined : v)
                                "
                            />
                            <DatePicker
                                v-else-if="controlOf(item) === 'date'"
                                :model-value="typeof item.value === 'string' ? item.value : ''"
                                :aria-label="labels.ruleBuilderValue"
                                :aria-invalid="valueMissing(item) ? 'true' : undefined"
                                :aria-describedby="messageId(item)"
                                data-rule-part="value"
                                @update:model-value="
                                    (v: string) => setValue(item, v === '' ? undefined : v)
                                "
                            />
                            <Input
                                v-else-if="controlOf(item) === 'text'"
                                :model-value="typeof item.value === 'string' ? item.value : ''"
                                :placeholder="labels.ruleBuilderChooseValue"
                                :aria-label="labels.ruleBuilderValue"
                                :aria-invalid="valueMissing(item) ? 'true' : undefined"
                                :aria-describedby="messageId(item)"
                                data-rule-part="value"
                                @update:model-value="
                                    (v: string | number) =>
                                        setValue(item, v === '' ? undefined : String(v))
                                "
                            />
                            <Input
                                v-else
                                readonly
                                :model-value="shown(item.value)"
                                :aria-label="labels.ruleBuilderValue"
                                :aria-invalid="valueMissing(item) ? 'true' : undefined"
                                :aria-describedby="messageId(item)"
                                data-rule-part="value"
                            />
                        </ValueSlot>
                        <p
                            v-if="valueMissing(item) || duplicate(item)"
                            :id="messageId(item)"
                            data-slot="rule-builder-message"
                            :class="RULE_BUILDER_MESSAGE"
                        >
                            {{
                                duplicate(item)
                                    ? labels.ruleBuilderDuplicate
                                    : labels.ruleBuilderChooseValue
                            }}
                        </p>
                    </div>
                </div>
                <button
                    type="button"
                    data-slot="rule-builder-remove"
                    :aria-label="labels.ruleBuilderRemove"
                    :class="RULE_BUILDER_REMOVE"
                    @click="ctx.remove(item.key)"
                >
                    <XIcon />
                </button>
            </div>
        </template>
        <div
            v-if="!ctx.readonly.value"
            data-slot="rule-builder-foot"
            :data-depth="props.depth"
            :class="RULE_BUILDER_FOOT"
        >
            <button
                type="button"
                data-slot="rule-builder-add-rule"
                :class="RULE_BUILDER_ADD"
                @click="ctx.addRule(props.group.key)"
            >
                <PlusIcon />{{ labels.ruleBuilderAddRule }}
            </button>
            <button
                v-if="props.depth < ctx.maxDepth.value"
                type="button"
                data-slot="rule-builder-add-group"
                :class="RULE_BUILDER_ADD"
                @click="ctx.addGroup(props.group.key)"
            >
                <PlusIcon />{{ labels.ruleBuilderAddGroup }}
            </button>
        </div>
    </div>
</template>

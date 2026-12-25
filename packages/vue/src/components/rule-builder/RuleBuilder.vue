<script setup lang="ts">
import {
    RULE_BUILDER_LABELS,
    addRule,
    addRuleGroup,
    emptyRuleGroup,
    removeRule,
    ruleFocusAfterRemove,
    ruleMaxDepth,
    ruleProblems,
    setRuleMatch,
    updateRule,
    type Rule,
    type RuleField,
    type RuleGroup,
    type RuleWordsOptions,
} from '@noix-dev/brix-core';
import { computed, nextTick, provide, ref, useId, useSlots } from 'vue';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { latchedModel } from '../../lib/latchedModel';
import type { ElementPassThrough } from '../../lib/passThrough';
import { RULE_BUILDER_CONTEXT, type RuleBuilderValueSlotProps } from './context';
import { RULE_BUILDER } from './ruleBuilderClasses';
import RuleBuilderGroup from './RuleBuilderGroup.vue';

/**
 * A rule builder: groups of field, operator and value rules joined by "All of these" or "Any of
 * these" (a segmented choice, in words, never the symbols), with "and" or "or" between a group's
 * rules, as stage 24's approved page draws it. A group nests to `maxDepth` (2 by default, up to
 * 3), drawn indented behind a 2px start rule.
 *
 * A RULE is three shipped fields and a remove button. The field is a search select over `fields`,
 * grouped by each field's `group`; the operator is a select of the operators the field's type
 * allows (core's `ruleOperators`); the value is drawn by the type: a choice and a yes or no a
 * select, a number an input, an amount a money field, a text an input, a set a tag input and a
 * date a date field, or the caller's own control through the `value` slot. An operator that takes
 * no value ("is empty") draws none. Under 520px of the builder's own width a rule's three parts
 * stack, the remove button beside them.
 *
 * THE MODEL is a `RuleGroup` (core's), written whole on every change (`update:modelValue`). Left
 * out, the builder starts from an empty group and keeps its own. A field of another type takes
 * the first operator its type allows and drops the value; a rule whose field, operator or keys
 * the builder does not know is drawn and kept as it is. Removing a nested group's last rule
 * removes the group.
 *
 * READING: the builder is a `role="group"` named by `label`, each nested group one named "All of
 * these" or "Any of these", each rule one named by its words ("Customer wants a text is Yes",
 * core's `ruleWords`). Tab moves through the match choice, each rule's three parts and its
 * remove button, then "Add a rule" and "Add a group". A new rule's field takes the focus and opens
 * its list; removing a rule moves it to the next rule's field, else the one before, else to "Add
 * a rule". `formatValue` words a value as the caller reads it (a date, an amount, a reference).
 * There is no reordering: order does not change what a group means.
 *
 * `invalid` shows the problems (core's `ruleProblems`): a rule with no value draws "Choose a
 * value" under itself, `aria-describedby` on its value, with the field's invalid edge; a missing
 * field or operator draws the invalid edge on its part, and a rule whose key another rule already
 * holds (loaded data only: the builder never makes one) draws it on its field, with "This rule is
 * listed twice" under itself. A value its field's type cannot draw (an object, say) is shown read
 * only, as it is, and kept. `readonly` draws each rule as its words in the body ink, at full
 * strength, each group's match in the muted head, with no remove or add buttons; the value slot is
 * still asked, with `readonly`, and what it draws stands for the value.
 *
 * Every attribute, `class` and `style` included, lands on the root. Wording is the label
 * contract's (`ruleBuilder*`); the parts read their own families' labels.
 *
 * It is a door, `@noix-dev/brix-vue/rule-builder`, because a date rule draws the date field,
 * which carries the date library (ADR 0014).
 */
const props = withDefaults(
    defineProps<
        {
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
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        modelValue: undefined,
        maxDepth: 2,
        label: undefined,
        readonly: false,
        formatValue: undefined,
        invalid: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The whole group, after every change. */
    (e: 'update:modelValue', value: RuleGroup): void;
}>();

defineSlots<{
    /**
     * The caller's control for a rule's value, given the rule, its field, `update`, whether its
     * message shows, the message's id and the part's name. Draw nothing for a rule (a `v-if`) and
     * the builder draws its own.
     */
    value?: (props: RuleBuilderValueSlotProps) => unknown;
}>();

const slots = useSlots();
const labels = useFamilyLabels(RULE_BUILDER_LABELS);
const model = latchedModel<RuleGroup>(() => props.modelValue, emptyRuleGroup());
const group = computed<RuleGroup>(() => model.current.value ?? emptyRuleGroup());
const fields = computed(() => props.fields);
const depth = computed(() => ruleMaxDepth(props.maxDepth));
const problems = computed(
    () => new Map(ruleProblems(group.value, props.fields).map((p) => [p.key, p.kind] as const)),
);
const root = ref<HTMLElement | null>(null);
const base = useId();

// Whether the write changed the group: a focus is moved only after one that did.
function write(next: RuleGroup): boolean {
    if (next === group.value) return false;
    model.set(next);
    emit('update:modelValue', next);
    return true;
}

// Moves the focus once `written` is drawn, and only while it is the group shown: a parent that
// ignores the change keeps its own, and the focus stays where it was. `open` presses the new
// rule's field once it holds the focus, which opens its list. The press waits a task, because an
// event dispatched in the render's own tick reaches no listener.
function focusRule(written: RuleGroup, key: string | null, open = false): void {
    void nextTick(() => {
        const el = root.value;
        if (!el || group.value !== written) return;
        const target =
            key === null
                ? el.querySelector<HTMLElement>(
                      '[data-slot="rule-builder-foot"][data-depth="1"] [data-slot="rule-builder-add-rule"]',
                  )
                : Array.from(el.querySelectorAll<HTMLElement>('[data-slot="rule-builder-rule"]'))
                      .find((row) => row.dataset.ruleKey === key)
                      ?.querySelector<HTMLElement>('[role="combobox"]');
        target?.focus();
        if (open && target) setTimeout(() => target.isConnected && target.click(), 0);
    });
}

provide(RULE_BUILDER_CONTEXT, {
    fields,
    labels,
    maxDepth: depth,
    readonly: computed(() => props.readonly),
    problems,
    showProblems: computed(() => props.invalid),
    formatValue: computed(() => props.formatValue),
    idFor: (key, part) => `${base}-${key}-${part}`,
    valueSlot: () => slots.value,
    setMatch: (key, match) => write(setRuleMatch(group.value, key, match)),
    addRule: (key) => {
        const added = addRule(group.value, key);
        if (write(added.group)) focusRule(added.group, added.key, true);
    },
    addGroup: (key) => {
        const added = addRuleGroup(group.value, key, depth.value);
        if (write(added.group) && added.ruleKey !== '') focusRule(added.group, added.ruleKey, true);
    },
    remove: (key) => {
        const next = ruleFocusAfterRemove(group.value, key);
        const removed = removeRule(group.value, key);
        if (write(removed)) focusRule(removed, next);
    },
    update: (key: string, patch: Partial<Omit<Rule, 'key'>>) =>
        write(updateRule(group.value, key, patch, props.fields)),
});
</script>

<template>
    <div
        ref="root"
        data-slot="rule-builder"
        role="group"
        :aria-label="
            props.label ?? (group.match === 'all' ? labels.ruleBuilderAll : labels.ruleBuilderAny)
        "
        :class="cn(RULE_BUILDER, props.class)"
    >
        <RuleBuilderGroup :group="group" :depth="1" />
    </div>
</template>

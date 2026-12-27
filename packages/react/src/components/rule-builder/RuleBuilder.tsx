import {
    RULE_BUILDER_LABELS,
    addRule,
    addRuleGroup,
    emptyRuleGroup,
    isRuleGroup,
    removeRule,
    ruleField,
    ruleFieldName,
    ruleFocusAfterRemove,
    ruleMaxDepth,
    ruleOperatorTakesValue,
    ruleOperatorWord,
    ruleOperators,
    ruleProblems,
    ruleValueFits,
    ruleWords,
    setRuleMatch,
    updateRule,
    type Rule,
    type RuleBuilderLabels,
    type RuleField,
    type RuleGroup,
    type RuleProblem,
    type RuleWordsOptions,
} from '@noix-dev/brix-core';
import {
    Fragment,
    useEffect,
    useId,
    useMemo,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type ReactNode,
} from 'react';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { DatePicker } from '../date-picker';
import { PlusIcon, XIcon } from '../icon';
import { Input } from '../input';
import { MoneyField } from '../money-field';
import { SearchSelect } from '../search-select';
import { SegmentedChoice } from '../segmented-choice';
import { SelectField } from '../select';
import { TagInput } from '../tag-input';
import {
    RULE_BUILDER,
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
import type { RuleBuilderValueSlotProps } from './types';

export type RuleBuilderProps = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'defaultValue' | 'onChange'
> & {
    /** The rules. Give it and the caller owns it; leave it out and the builder keeps its own. */
    value?: RuleGroup;
    /** The rules the builder starts from while it keeps its own: an empty group when not given. */
    defaultValue?: RuleGroup;
    /** Called with the whole group after every change. */
    onValueChange?: (value: RuleGroup) => void;
    /** The fields a rule can test, listed in this order and grouped by their `group`. */
    fields: readonly RuleField[];
    /** How deep groups nest, the outer group being 1: 2 by default, clamped to 1 to 3. */
    maxDepth?: number;
    /** Names the builder (its `role="group"`); "All of these" or "Any of these" when not given. */
    label?: string;
    /** Draws every rule as its words, at full strength, with no remove or add buttons. */
    readonly?: boolean;
    /**
     * Words a value is read as, in a rule's name and under `readonly`: return `undefined` to keep
     * the builder's (an option's label, Yes or No, an amount, else the value).
     */
    formatValue?: RuleWordsOptions['formatValue'];
    /** Shows the problems: the message under a rule with no value, and the invalid edges. */
    invalid?: boolean;
    /**
     * The caller's control for a rule's value, the Vue family's `value` slot. Return `undefined`
     * or `null` for a rule and the builder draws its own.
     */
    renderValue?: (props: RuleBuilderValueSlotProps) => ReactNode;
};

/** What every group of one builder reads. */
interface Ctx {
    fields: readonly RuleField[];
    labels: RuleBuilderLabels;
    maxDepth: number;
    readonly: boolean;
    problems: Map<string, RuleProblem['kind']>;
    showProblems: boolean;
    formatValue: RuleWordsOptions['formatValue'];
    idFor: (key: string, part: string) => string;
    renderValue: RuleBuilderProps['renderValue'];
    setMatch: (groupKey: string, match: RuleGroup['match']) => void;
    addRule: (groupKey: string) => void;
    addGroup: (groupKey: string) => void;
    remove: (key: string) => void;
    update: (key: string, patch: Partial<Omit<Rule, 'key'>>) => void;
}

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
 * date a date field, or the caller's own control through `renderValue`. An operator that takes
 * no value ("is empty") draws none. Under 520px of the builder's own width a rule's three parts
 * stack, the remove button beside them.
 *
 * THE MODEL is a `RuleGroup` (core's), written whole on every change (`onValueChange`). Left
 * out, the builder starts from `defaultValue` or an empty group and keeps its own. A field of
 * another type takes the first operator its type allows and drops the value; a rule whose field,
 * operator or keys the builder does not know is drawn and kept as it is. Removing a nested
 * group's last rule removes the group.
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
 * strength, each group's match in the muted head, with no remove or add buttons; `renderValue` is
 * still asked, with `readonly`, and what it returns stands for the value.
 *
 * Every other prop, `className` and `style` included, lands on the root. Wording is the label
 * contract's (`ruleBuilder*`); the parts read their own families' labels.
 *
 * It is a door, `@noix-dev/brix-react/rule-builder`, because a date rule draws the date field,
 * which carries the date libraries (ADR 0014).
 */
export function RuleBuilder({
    value,
    defaultValue,
    onValueChange,
    fields,
    maxDepth = 2,
    label,
    readonly = false,
    formatValue,
    invalid = false,
    renderValue,
    className,
    ref,
    ...rest
}: RuleBuilderProps) {
    const labels = useFamilyLabels(RULE_BUILDER_LABELS);
    const [start] = useState(() => defaultValue ?? emptyRuleGroup());
    const [held, setGroup] = useControllableState<RuleGroup>({
        value,
        defaultValue: start,
        onChange: onValueChange,
        latch: true,
    });
    // A parent that gave a group and then gives `undefined` keeps the state (`latch`), so the
    // hook hands that `undefined` back, which its type does not say: it is drawn an empty group,
    // as the Vue builder draws it. One empty group per builder, so the identity the focus waits
    // on holds across renders.
    const [empty] = useState(emptyRuleGroup);
    const group = (held as RuleGroup | undefined) ?? empty;
    const depth = ruleMaxDepth(maxDepth);
    const problems = useMemo(
        () => new Map(ruleProblems(group, fields).map((p) => [p.key, p.kind] as const)),
        [group, fields],
    );
    const base = useId();
    const root = useRef<HTMLDivElement | null>(null);
    // The rule whose field takes the focus once `after`, the group written, is drawn; `null` is
    // "Add a rule". With `open` the field is pressed too, which opens its list. A render that draws
    // another group drops it: a parent that ignores the change keeps its own, and the focus stays.
    const focus = useRef<{ key: string | null; open?: boolean; after: RuleGroup } | undefined>(
        undefined,
    );

    useEffect(() => {
        const wanted = focus.current;
        if (wanted === undefined) return;
        focus.current = undefined;
        const el = root.current;
        if (!el || wanted.after !== group) return;
        const target =
            wanted.key === null
                ? el.querySelector<HTMLElement>(
                      '[data-slot="rule-builder-foot"][data-depth="1"] [data-slot="rule-builder-add-rule"]',
                  )
                : Array.from(el.querySelectorAll<HTMLElement>('[data-slot="rule-builder-rule"]'))
                      .find((row) => row.dataset.ruleKey === wanted.key)
                      ?.querySelector<HTMLElement>('[role="combobox"]');
        target?.focus();
        if (wanted.open) target?.click();
    });

    // Whether the write changed the group: a focus is moved only after one that did, and a
    // pending one is dropped after one that did not.
    const write = (next: RuleGroup, then?: { key: string | null; open?: boolean }): void => {
        if (next === group) {
            focus.current = undefined;
            return;
        }
        focus.current = then && { ...then, after: next };
        setGroup(next);
    };

    const ctx: Ctx = {
        fields,
        labels,
        maxDepth: depth,
        readonly,
        problems,
        showProblems: invalid,
        formatValue,
        idFor: (key, part) => `${base}-${key}-${part}`,
        renderValue,
        setMatch: (key, match) => write(setRuleMatch(group, key, match)),
        addRule: (key) => {
            const added = addRule(group, key);
            write(added.group, { key: added.key, open: true });
        },
        addGroup: (key) => {
            const added = addRuleGroup(group, key, depth);
            write(
                added.group,
                added.ruleKey === '' ? undefined : { key: added.ruleKey, open: true },
            );
        },
        remove: (key) => {
            const next = ruleFocusAfterRemove(group, key);
            write(removeRule(group, key), { key: next });
        },
        update: (key, patch) => write(updateRule(group, key, patch, fields)),
    };

    return (
        <div
            {...rest}
            ref={(el) => {
                root.current = el;
                if (typeof ref === 'function') ref(el);
                else if (ref) ref.current = el;
            }}
            data-slot="rule-builder"
            role="group"
            aria-label={
                label ?? (group.match === 'all' ? labels.ruleBuilderAll : labels.ruleBuilderAny)
            }
            className={cn(RULE_BUILDER, className)}
        >
            <RuleBuilderGroup ctx={ctx} group={group} depth={1} />
        </div>
    );
}

/** One group: its head, its rules with the join word between them, its nested groups and foot. */
function RuleBuilderGroup({ ctx, group, depth }: { ctx: Ctx; group: RuleGroup; depth: number }) {
    const { labels } = ctx;
    const join = group.match === 'all' ? labels.ruleBuilderAnd : labels.ruleBuilderOr;
    const name = group.match === 'all' ? labels.ruleBuilderAll : labels.ruleBuilderAny;
    return (
        <div
            data-slot="rule-builder-group"
            data-depth={depth}
            role={depth === 1 ? undefined : 'group'}
            aria-label={depth === 1 ? undefined : name}
            className={depth === 1 ? RULE_BUILDER_RULES : RULE_BUILDER_GROUP}
        >
            <div data-slot="rule-builder-head" className={RULE_BUILDER_HEAD}>
                <span aria-hidden="true">{labels.ruleBuilderMatch}</span>
                {ctx.readonly ? (
                    <span>{name}</span>
                ) : (
                    <SegmentedChoice<RuleGroup['match']>
                        value={group.match}
                        options={[
                            { value: 'all', label: labels.ruleBuilderAll },
                            { value: 'any', label: labels.ruleBuilderAny },
                        ]}
                        groupLabel={labels.ruleBuilderMatch}
                        testidPrefix={`rule-builder-match-${group.key}`}
                        onValueChange={(match) => ctx.setMatch(group.key, match)}
                    />
                )}
            </div>
            {group.rules.map((item, index) => (
                <Fragment key={`${index}:${item.key}`}>
                    {index > 0 && (
                        <span data-slot="rule-builder-join" className={RULE_BUILDER_JOIN}>
                            {join}
                        </span>
                    )}
                    {isRuleGroup(item) ? (
                        <RuleBuilderGroup ctx={ctx} group={item} depth={depth + 1} />
                    ) : ctx.readonly ? (
                        <RuleWords ctx={ctx} rule={item} />
                    ) : (
                        <RuleRow ctx={ctx} rule={item} />
                    )}
                </Fragment>
            ))}
            {!ctx.readonly && (
                <div data-slot="rule-builder-foot" data-depth={depth} className={RULE_BUILDER_FOOT}>
                    <button
                        type="button"
                        data-slot="rule-builder-add-rule"
                        className={RULE_BUILDER_ADD}
                        onClick={() => ctx.addRule(group.key)}
                    >
                        <PlusIcon />
                        {labels.ruleBuilderAddRule}
                    </button>
                    {depth < ctx.maxDepth && (
                        <button
                            type="button"
                            data-slot="rule-builder-add-group"
                            className={RULE_BUILDER_ADD}
                            onClick={() => ctx.addGroup(group.key)}
                        >
                            <PlusIcon />
                            {labels.ruleBuilderAddGroup}
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}

const words = (ctx: Ctx, item: Rule | RuleGroup): string =>
    ruleWords(item, ctx.fields, ctx.labels, { formatValue: ctx.formatValue });

const valueGiven = (node: ReactNode): boolean =>
    node !== undefined && node !== null && node !== false;

/**
 * One rule under `readonly`: its words in the body ink. What `renderValue` returns follows the
 * rule's words without the value, standing for it.
 */
function RuleWords({ ctx, rule }: { ctx: Ctx; rule: Rule }) {
    const given = ruleOperatorTakesValue(rule.operator)
        ? ctx.renderValue?.({
              rule,
              field: ruleField(rule, ctx.fields),
              update: (value) => ctx.update(rule.key, { value }),
              invalid: false,
              describedBy: undefined,
              label: ctx.labels.ruleBuilderValue,
              readonly: true,
          })
        : undefined;
    return (
        <div data-slot="rule-builder-rule" data-rule-key={rule.key} className={RULE_BUILDER_WORDS}>
            {valueGiven(given) ? (
                <>
                    {`${words(ctx, { ...rule, value: undefined })} `}
                    {given}
                </>
            ) : (
                words(ctx, rule)
            )}
        </div>
    );
}

function shown(value: unknown): string {
    if (value === undefined || value === null) return '';
    return typeof value === 'object' ? JSON.stringify(value) : String(value);
}

/** One rule: its field, its operator, its value and its remove button. */
function RuleRow({ ctx, rule }: { ctx: Ctx; rule: Rule }) {
    const { labels } = ctx;
    const field = ruleField(rule, ctx.fields);
    const problem = ctx.showProblems ? ctx.problems.get(rule.key) : undefined;
    const missing = problem === 'value';
    // A key another rule already holds is the field's problem: the rule is told apart by nothing
    // else.
    const duplicate = problem === 'duplicate';
    const messageId = missing || duplicate ? ctx.idFor(rule.key, 'message') : undefined;
    const setValue = (value: unknown): void => ctx.update(rule.key, { value });

    const ops: string[] = field ? [...ruleOperators(field.type)] : [];
    if (rule.operator !== '' && !ops.includes(rule.operator)) ops.push(rule.operator);
    const operatorOptions = ops.map((op) => ({ value: op, label: ruleOperatorWord(op, labels) }));

    const valueProps = {
        'aria-label': labels.ruleBuilderValue,
        'aria-invalid': missing ? (true as const) : undefined,
        'aria-describedby': messageId,
        'data-rule-part': 'value',
    };

    // A field the caller's fields do not hold, or a value its type cannot draw, takes the default:
    // the value as it is, read only.
    const control = field && ruleValueFits(rule.value, field.type) ? field.type : undefined;

    function own(): ReactNode {
        switch (control) {
            case 'choice':
                return (
                    <SelectField
                        {...valueProps}
                        value={typeof rule.value === 'string' ? rule.value : ''}
                        options={field?.options ?? []}
                        placeholder={labels.ruleBuilderChooseValue}
                        onValueChange={(v) => setValue(v)}
                    />
                );
            case 'boolean':
                return (
                    <SelectField
                        {...valueProps}
                        value={rule.value === true ? 'true' : rule.value === false ? 'false' : ''}
                        options={[
                            { value: 'true', label: labels.ruleBuilderYes },
                            { value: 'false', label: labels.ruleBuilderNo },
                        ]}
                        placeholder={labels.ruleBuilderChooseValue}
                        onValueChange={(v) => setValue(v === 'true')}
                    />
                );
            case 'money':
                return (
                    <MoneyField
                        {...valueProps}
                        value={typeof rule.value === 'number' ? rule.value : null}
                        currency={field?.currency ?? 'EUR'}
                        placeholder={labels.ruleBuilderChooseValue}
                        onValueChange={(v) => setValue(v === null ? undefined : v)}
                    />
                );
            case 'number':
                return (
                    <Input
                        {...valueProps}
                        type="number"
                        value={typeof rule.value === 'number' ? rule.value : ''}
                        placeholder={labels.ruleBuilderChooseValue}
                        onValueChange={(v) => setValue(v === '' ? undefined : Number(v))}
                    />
                );
            case 'set':
                return (
                    <TagInput
                        {...valueProps}
                        value={Array.isArray(rule.value) ? (rule.value as string[]) : []}
                        suggestions={field?.options ?? []}
                        placeholder={labels.ruleBuilderChooseValue}
                        listLabel={labels.ruleBuilderValue}
                        onValueChange={(v) => setValue(v.length === 0 ? undefined : v)}
                    />
                );
            case 'date':
                return (
                    <DatePicker
                        {...valueProps}
                        value={typeof rule.value === 'string' ? rule.value : ''}
                        onValueChange={(v) => setValue(v === '' ? undefined : v)}
                    />
                );
            case 'text':
                return (
                    <Input
                        {...valueProps}
                        value={typeof rule.value === 'string' ? rule.value : ''}
                        placeholder={labels.ruleBuilderChooseValue}
                        onValueChange={(v) => setValue(v === '' ? undefined : v)}
                    />
                );
            default:
                return <Input {...valueProps} readOnly value={shown(rule.value)} />;
        }
    }

    // The caller's value control, or the builder's own when it draws nothing for the rule.
    function valueControl(): ReactNode {
        const given = ctx.renderValue?.({
            rule,
            field,
            update: setValue,
            invalid: missing,
            describedBy: messageId,
            label: labels.ruleBuilderValue,
            readonly: false,
        });
        return valueGiven(given) ? given : own();
    }

    return (
        <div
            role="group"
            data-slot="rule-builder-rule"
            data-rule-key={rule.key}
            aria-label={words(ctx, rule)}
            className={RULE_BUILDER_ROW}
        >
            <div className={RULE_BUILDER_PARTS}>
                <SearchSelect
                    value={rule.field === '' ? null : rule.field}
                    options={ctx.fields.map((f) => ({
                        value: f.key,
                        label: f.label,
                        group: f.group,
                    }))}
                    placeholder={labels.ruleBuilderField}
                    selectedLabel={field ? ruleFieldName(field) : rule.field || undefined}
                    selectedUnavailable={rule.field !== '' && !field}
                    aria-label={labels.ruleBuilderField}
                    aria-invalid={problem === 'field' || duplicate ? true : undefined}
                    aria-describedby={duplicate ? messageId : undefined}
                    data-rule-part="field"
                    onValueChange={(v) => {
                        if (v !== null) ctx.update(rule.key, { field: String(v) });
                    }}
                />
                <SelectField
                    value={rule.operator}
                    options={operatorOptions}
                    placeholder={labels.ruleBuilderOperator}
                    disabled={!field}
                    aria-label={labels.ruleBuilderOperator}
                    aria-invalid={problem === 'operator' ? true : undefined}
                    data-rule-part="operator"
                    onValueChange={(v) => ctx.update(rule.key, { operator: v })}
                />
                <div data-slot="rule-builder-value" className={RULE_BUILDER_VALUE}>
                    {ruleOperatorTakesValue(rule.operator) && valueControl()}
                    {(missing || duplicate) && (
                        <p
                            id={messageId}
                            data-slot="rule-builder-message"
                            className={RULE_BUILDER_MESSAGE}
                        >
                            {duplicate
                                ? labels.ruleBuilderDuplicate
                                : labels.ruleBuilderChooseValue}
                        </p>
                    )}
                </div>
            </div>
            <button
                type="button"
                data-slot="rule-builder-remove"
                aria-label={labels.ruleBuilderRemove}
                className={RULE_BUILDER_REMOVE}
                onClick={() => ctx.remove(rule.key)}
            >
                <XIcon />
            </button>
        </div>
    );
}

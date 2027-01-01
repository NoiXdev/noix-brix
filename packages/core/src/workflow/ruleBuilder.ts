// The rule builder's model: a group of field, operator and value rules joined by "all of" or
// "any of", nested to a depth the caller sets. Framework-free, so both component packages and the
// workflow builder's checks read the same table. Every editing function returns a new group and
// leaves the one it was given untouched; a key, an operator or a field it does not know is kept.

/** The shape of a value a rule's field holds, which says which operators and which control it takes. */
export type RuleFieldType = 'choice' | 'boolean' | 'number' | 'money' | 'text' | 'set' | 'date';

/** An operator of the shipped table; a rule may hold any other string, which is kept as it is. */
export type RuleOperator =
    | 'is'
    | 'isNot'
    | 'contains'
    | 'isMoreThan'
    | 'isLessThan'
    | 'isBefore'
    | 'isAfter'
    | 'hasAnyOf'
    | 'isEmpty'
    | 'isNotEmpty';

/** One choice of a `choice` field (or a suggestion of a `set` field). */
export interface RuleFieldOption {
    /** What the rule's value becomes. */
    value: string;
    /** The choice's words. */
    label: string;
}

/** A field a rule can test, as the caller describes it. */
export interface RuleField {
    /** What a rule stores in `field`; unique among the fields. */
    key: string;
    /** The field's name in the list ("Wants a text"). */
    label: string;
    /** The kind of value it holds. */
    type: RuleFieldType;
    /** The heading the field is listed under ("Customer"), and the first half of its name. */
    group?: string;
    /** The field as a sentence names it ("Customer wants a text"); `group › label` when not given. */
    phrase?: string;
    /** The choices of a `choice` field, and the suggestions of a `set` field. */
    options?: readonly RuleFieldOption[];
    /** The currency of a `money` field, an ISO 4217 code; a money value is in minor units. */
    currency?: string;
}

/** One rule: a field, an operator and, for an operator that takes one, a value. */
export interface Rule {
    /** Unique in the whole group. */
    key: string;
    /** A field's `key`, or `''` while none is chosen. */
    field: string;
    /** An operator of the field's type, or `''` while none is chosen. */
    operator: string;
    /**
     * The value: a string for a choice, a text and a date (`YYYY-MM-DD`), a boolean, a number (a
     * money value in minor units), a string array for a set. Anything else is kept as it is (a
     * workflow's `{ "$data": … }` reference among them).
     */
    value?: unknown;
}

/** A group of rules joined by "all of" or "any of"; its rules may be groups in turn. */
export interface RuleGroup {
    /** Unique in the whole group. */
    key: string;
    /** `all`: every rule must hold; `any`: one is enough. */
    match: 'all' | 'any';
    /** The rules and nested groups, in reading order. */
    rules: (Rule | RuleGroup)[];
}

/** What is wrong with one rule. */
export interface RuleProblem {
    /** The rule's key. */
    key: string;
    /**
     * `duplicate`: a rule whose key an earlier rule or group already holds; `field`: no field, or
     * one the caller's fields do not hold; `operator`: none, or one the field's type does not
     * take; `value`: an operator that takes a value has none, or a choice's value is none of the
     * field's options.
     */
    kind: 'duplicate' | 'field' | 'operator' | 'value';
}

/** The labels `ruleWords` and `ruleOperatorWord` read. */
export interface RuleWordsLabels {
    ruleBuilderEmptyRule: string;
    ruleBuilderAnd: string;
    ruleBuilderOr: string;
    ruleBuilderYes: string;
    ruleBuilderNo: string;
    ruleBuilderField: string;
    ruleBuilderIs: string;
    ruleBuilderIsNot: string;
    ruleBuilderContains: string;
    ruleBuilderIsMoreThan: string;
    ruleBuilderIsLessThan: string;
    ruleBuilderIsBefore: string;
    ruleBuilderIsAfter: string;
    ruleBuilderHasAnyOf: string;
    ruleBuilderIsEmpty: string;
    ruleBuilderIsNotEmpty: string;
}

/** The deepest a group may nest: the outer group is 1. */
export const RULE_BUILDER_MAX_DEPTH = 3;

const OPERATORS: Readonly<Record<RuleFieldType, readonly RuleOperator[]>> = Object.freeze({
    choice: Object.freeze(['is', 'isNot', 'isEmpty', 'isNotEmpty'] as const),
    boolean: Object.freeze(['is'] as const),
    number: Object.freeze([
        'is',
        'isNot',
        'isMoreThan',
        'isLessThan',
        'isEmpty',
        'isNotEmpty',
    ] as const),
    money: Object.freeze([
        'is',
        'isNot',
        'isMoreThan',
        'isLessThan',
        'isEmpty',
        'isNotEmpty',
    ] as const),
    text: Object.freeze(['is', 'isNot', 'contains', 'isEmpty', 'isNotEmpty'] as const),
    set: Object.freeze(['hasAnyOf', 'isEmpty', 'isNotEmpty'] as const),
    date: Object.freeze(['is', 'isBefore', 'isAfter', 'isEmpty', 'isNotEmpty'] as const),
});

const OPERATOR_LABEL: Readonly<Record<RuleOperator, keyof RuleWordsLabels>> = Object.freeze({
    is: 'ruleBuilderIs',
    isNot: 'ruleBuilderIsNot',
    contains: 'ruleBuilderContains',
    isMoreThan: 'ruleBuilderIsMoreThan',
    isLessThan: 'ruleBuilderIsLessThan',
    isBefore: 'ruleBuilderIsBefore',
    isAfter: 'ruleBuilderIsAfter',
    hasAnyOf: 'ruleBuilderHasAnyOf',
    isEmpty: 'ruleBuilderIsEmpty',
    isNotEmpty: 'ruleBuilderIsNotEmpty',
});

/** The operators a field of `type` takes, in the order a list offers them; empty for an unknown type. */
export function ruleOperators(type: RuleFieldType): readonly RuleOperator[] {
    return OPERATORS[type] ?? [];
}

/** Whether `operator` is one of the shipped table's. */
export function isRuleOperator(operator: string): operator is RuleOperator {
    return Object.prototype.hasOwnProperty.call(OPERATOR_LABEL, operator);
}

/**
 * Whether `operator` takes a value: every operator but `''` (none chosen), `isEmpty` and
 * `isNotEmpty`. An operator the table does not know is taken to, so its value is kept.
 */
export function ruleOperatorTakesValue(operator: string): boolean {
    return operator !== '' && operator !== 'isEmpty' && operator !== 'isNotEmpty';
}

/** An operator's words from the labels ("is more than"); an unknown operator is given as written. */
export function ruleOperatorWord(operator: string, labels: RuleWordsLabels): string {
    return isRuleOperator(operator) ? labels[OPERATOR_LABEL[operator]] : operator;
}

/** Whether an item of a group's `rules` is a nested group. */
export function isRuleGroup(item: Rule | RuleGroup): item is RuleGroup {
    return Array.isArray((item as RuleGroup).rules);
}

/** A field's name in a list's trigger and in a sentence: its `phrase`, else `group › label`, else `label`. */
export function ruleFieldName(field: RuleField, phrase = false): string {
    if (phrase && field.phrase) return field.phrase;
    return field.group ? `${field.group} › ${field.label}` : field.label;
}

/** The field a rule names, or `undefined` while none is chosen or the fields do not hold it. */
export function ruleField(rule: Rule, fields: readonly RuleField[]): RuleField | undefined {
    return rule.field === '' ? undefined : fields.find((f) => f.key === rule.field);
}

/**
 * Whether a value is missing: `undefined`, `null`, a text of white space only, an empty array or a
 * number that is not one.
 */
export function ruleValueMissing(value: unknown): boolean {
    if (value === undefined || value === null) return true;
    if (typeof value === 'string') return value.trim() === '';
    if (Array.isArray(value)) return value.length === 0;
    if (typeof value === 'number') return Number.isNaN(value);
    return false;
}

/**
 * Whether a value is one a field of `type` can draw in its control: a text for a choice, a text
 * and a date, a number for a number and an amount, `true` or `false` for a yes or no, and an array
 * of texts for a set. A missing value (`ruleValueMissing`) fits every type. One that does not fit
 * (an object a caller's own control wrote, say) is drawn read only, as it is, and kept.
 */
export function ruleValueFits(value: unknown, type: RuleFieldType): boolean {
    if (ruleValueMissing(value)) return true;
    switch (type) {
        case 'choice':
        case 'text':
        case 'date':
            return typeof value === 'string';
        case 'number':
        case 'money':
            return typeof value === 'number';
        case 'boolean':
            return typeof value === 'boolean';
        case 'set':
            return Array.isArray(value) && value.every((v) => typeof v === 'string');
    }
}

/** Every rule (not group) of a group, depth first, in reading order. */
export function ruleLeaves(group: RuleGroup): Rule[] {
    const out: Rule[] = [];
    const walk = (g: RuleGroup): void => {
        for (const item of g.rules) {
            if (isRuleGroup(item)) walk(item);
            else out.push(item);
        }
    };
    walk(group);
    return out;
}

/**
 * What is wrong with each rule, in reading order, one entry a rule at most: a key an earlier rule
 * or group already holds first, then a missing or unknown field, then a missing or unknown
 * operator, then a missing value (or a choice's value none of its options holds). A rule with a
 * field the caller's fields do not hold is kept by the builder and counted here.
 */
export function ruleProblems(group: RuleGroup, fields: readonly RuleField[]): RuleProblem[] {
    const out: RuleProblem[] = [];
    const seen = new Set<string>([group.key]);
    const duplicates = new Set<Rule>();
    const walk = (g: RuleGroup): void => {
        for (const item of g.rules) {
            if (seen.has(item.key) && !isRuleGroup(item)) duplicates.add(item);
            seen.add(item.key);
            if (isRuleGroup(item)) walk(item);
        }
    };
    walk(group);
    for (const rule of ruleLeaves(group)) {
        const field = ruleField(rule, fields);
        if (duplicates.has(rule)) out.push({ key: rule.key, kind: 'duplicate' });
        else if (!field) out.push({ key: rule.key, kind: 'field' });
        else if (!ruleOperators(field.type).includes(rule.operator as RuleOperator)) {
            out.push({ key: rule.key, kind: 'operator' });
        } else if (
            ruleOperatorTakesValue(rule.operator) &&
            (ruleValueMissing(rule.value) ||
                (field.type === 'choice' &&
                    field.options !== undefined &&
                    !field.options.some((o) => o.value === rule.value)))
        ) {
            out.push({ key: rule.key, kind: 'value' });
        }
    }
    return out;
}

/** Options of `ruleWords`. */
export interface RuleWordsOptions {
    /**
     * Words a value is read as, for the types the builder cannot word on its own (a money amount,
     * a date in the reader's format, a caller's `$data` reference). Returns `undefined` to keep
     * the builder's: an option's label, Yes or No, a set's values joined by a comma, else the
     * value as text.
     */
    formatValue?: (value: unknown, field: RuleField | undefined) => string | undefined;
}

/**
 * A money amount held in minor units, in words: "EUR 120.00". The digits are ISO 4217's for the
 * currency (EUR when the field names none), and the form is the same in every language, so a
 * server and a browser word it alike.
 */
function moneyWords(minor: number, field: RuleField): string {
    const currency = field.currency ?? 'EUR';
    let digits = 2;
    try {
        digits =
            new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions()
                .maximumFractionDigits ?? 2;
    } catch {
        // A code Intl does not know keeps two digits.
    }
    return `${currency} ${(minor / 10 ** digits).toFixed(digits)}`;
}

function valueWords(
    value: unknown,
    field: RuleField | undefined,
    labels: RuleWordsLabels,
    options: RuleWordsOptions,
): string {
    const own = options.formatValue?.(value, field);
    if (own !== undefined) return own;
    if (typeof value === 'boolean') return value ? labels.ruleBuilderYes : labels.ruleBuilderNo;
    if (field?.type === 'money' && typeof value === 'number') return moneyWords(value, field);
    const label = (v: unknown): string =>
        field?.options?.find((o) => o.value === v)?.label ?? String(v);
    if (Array.isArray(value)) return value.map(label).join(', ');
    if (value !== null && typeof value === 'object') return JSON.stringify(value);
    return label(value);
}

/**
 * A rule or a group in words: "Customer wants a text is Yes", and a group's rules joined by its
 * "and" or "or", a nested group in parentheses. A part not chosen yet is left out, and a rule
 * with no field reads the field label's word; a field the caller's fields do not hold reads its
 * key.
 */
export function ruleWords(
    item: Rule | RuleGroup,
    fields: readonly RuleField[],
    labels: RuleWordsLabels,
    options: RuleWordsOptions = {},
): string {
    if (isRuleGroup(item)) {
        const join = ` ${item.match === 'all' ? labels.ruleBuilderAnd : labels.ruleBuilderOr} `;
        return item.rules
            .map((r) => {
                const words = ruleWords(r, fields, labels, options);
                return isRuleGroup(r) && r.rules.length > 1 ? `(${words})` : words;
            })
            .filter((w) => w !== '' && w !== '()')
            .join(join);
    }
    const field = ruleField(item, fields);
    // A rule with nothing chosen yet reads "Field: Not set" rather than a bare "Field".
    if (item.field === '' && item.operator === '') {
        return labels.ruleBuilderEmptyRule;
    }
    const parts = [field ? ruleFieldName(field, true) : item.field || labels.ruleBuilderField];
    if (item.operator !== '') parts.push(ruleOperatorWord(item.operator, labels));
    if (ruleOperatorTakesValue(item.operator) && !ruleValueMissing(item.value)) {
        parts.push(valueWords(item.value, field, labels, options));
    }
    return parts.join(' ');
}

function allKeys(group: RuleGroup, into: Set<string> = new Set()): Set<string> {
    into.add(group.key);
    for (const item of group.rules) {
        if (isRuleGroup(item)) allKeys(item, into);
        else into.add(item.key);
    }
    return into;
}

/** A key no rule or group of `group` holds, `prefix` and the first free number: `r1`, `r2`, … */
export function ruleKey(group: RuleGroup, prefix = 'r'): string {
    const taken = allKeys(group);
    for (let n = 1; ; n += 1) {
        const key = `${prefix}${n}`;
        if (!taken.has(key)) return key;
    }
}

/** An empty group with the given key and match. */
export function emptyRuleGroup(key = 'g1', match: RuleGroup['match'] = 'all'): RuleGroup {
    return { key, match, rules: [] };
}

/** A rule with nothing chosen yet. */
export function emptyRule(key: string): Rule {
    return { key, field: '', operator: '' };
}

/** The depth of the group `key` names: the outer group is 1; `0` when no group holds that key. */
export function ruleGroupDepth(group: RuleGroup, key: string, depth = 1): number {
    if (group.key === key) return depth;
    for (const item of group.rules) {
        if (isRuleGroup(item)) {
            const found = ruleGroupDepth(item, key, depth + 1);
            if (found > 0) return found;
        }
    }
    return 0;
}

/** `maxDepth` clamped to 1 to `RULE_BUILDER_MAX_DEPTH`, a fraction floored; 2 when not a number. */
export function ruleMaxDepth(maxDepth: number | undefined): number {
    if (typeof maxDepth !== 'number' || Number.isNaN(maxDepth)) return 2;
    return Math.min(RULE_BUILDER_MAX_DEPTH, Math.max(1, Math.floor(maxDepth)));
}

function mapGroup(group: RuleGroup, key: string, fn: (g: RuleGroup) => RuleGroup): RuleGroup {
    if (group.key === key) return fn(group);
    let changed = false;
    const rules = group.rules.map((item) => {
        if (!isRuleGroup(item)) return item;
        const next = mapGroup(item, key, fn);
        if (next !== item) changed = true;
        return next;
    });
    return changed ? { ...group, rules } : group;
}

/**
 * The group with a new empty rule at the end of the group `parentKey` names (the outer group when
 * not given), and the new rule's key. Unchanged, with the key `''`, when no group holds that key.
 */
export function addRule(
    group: RuleGroup,
    parentKey: string = group.key,
): { group: RuleGroup; key: string } {
    if (ruleGroupDepth(group, parentKey) === 0) return { group, key: '' };
    const key = ruleKey(group);
    return {
        group: mapGroup(group, parentKey, (g) => ({ ...g, rules: [...g.rules, emptyRule(key)] })),
        key,
    };
}

/**
 * The group with a nested group at the end of the group `parentKey` names, holding one empty rule,
 * its match the other one of its parent's ("all of" under "any of", "any of" under "all of"), and
 * the keys of the group and its rule. Unchanged, with both keys `''`, when no group holds
 * `parentKey` or it is already at `maxDepth`.
 */
export function addRuleGroup(
    group: RuleGroup,
    parentKey: string = group.key,
    maxDepth = 2,
): { group: RuleGroup; key: string; ruleKey: string } {
    const depth = ruleGroupDepth(group, parentKey);
    const key = ruleKey(group, 'g');
    if (depth === 0 || depth >= ruleMaxDepth(maxDepth)) return { group, key: '', ruleKey: '' };
    const withGroup = mapGroup(group, parentKey, (g) => ({
        ...g,
        rules: [
            ...g.rules,
            { key, match: g.match === 'all' ? 'any' : 'all', rules: [] } as RuleGroup,
        ],
    }));
    const added = addRule(withGroup, key);
    return { group: added.group, key, ruleKey: added.key };
}

/**
 * The group without the rule or nested group `key` names. A nested group left with no rules goes
 * too; the outer group stays, empty.
 */
export function removeRule(group: RuleGroup, key: string): RuleGroup {
    const walk = (g: RuleGroup): RuleGroup => {
        let changed = false;
        const rules: (Rule | RuleGroup)[] = [];
        for (const item of g.rules) {
            if (item.key === key) {
                changed = true;
                continue;
            }
            if (isRuleGroup(item)) {
                const next = walk(item);
                if (next !== item) changed = true;
                if (next.rules.length === 0 && next !== item) continue;
                rules.push(next);
            } else rules.push(item);
        }
        return changed ? { ...g, rules } : g;
    };
    return walk(group);
}

/**
 * Where the focus goes once the rule `key` is removed: the key of the next rule in reading order
 * that is left, else of the one before, else `null` (the outer group's "Add a rule").
 */
export function ruleFocusAfterRemove(group: RuleGroup, key: string): string | null {
    const before = ruleLeaves(group).map((r) => r.key);
    const left = new Set(ruleLeaves(removeRule(group, key)).map((r) => r.key));
    const at = before.indexOf(key);
    if (at < 0) return null;
    const kept = (k: string): boolean => left.has(k);
    return before.slice(at + 1).find(kept) ?? before.slice(0, at).reverse().find(kept) ?? null;
}

/** The group with the match of the group `key` names set. */
export function setRuleMatch(group: RuleGroup, key: string, match: RuleGroup['match']): RuleGroup {
    return mapGroup(group, key, (g) => (g.match === match ? g : { ...g, match }));
}

/**
 * The group with the rule `key` names changed. A new `field` always drops the value, because a
 * value is the old field's (a choice's option, an amount in another currency's units); its
 * operator is the patch's when the new field's type takes it, else the rule's when it does, else
 * the first the type takes (`''` for a field the fields do not hold). A new `operator` that takes
 * no value drops the value. Unknown keys of the rule are kept.
 */
export function updateRule(
    group: RuleGroup,
    key: string,
    patch: Partial<Omit<Rule, 'key'>>,
    fields: readonly RuleField[],
): RuleGroup {
    const change = (rule: Rule): Rule => {
        const next: Rule = { ...rule, ...patch };
        if ('field' in patch && patch.field !== rule.field) {
            const after = ruleField(next, fields);
            const takes = after ? ruleOperators(after.type) : [];
            const wanted = [patch.operator, rule.operator].find(
                (op): op is string => op !== undefined && takes.includes(op as RuleOperator),
            );
            next.operator = wanted ?? takes[0] ?? '';
            delete next.value;
        }
        if (!ruleOperatorTakesValue(next.operator)) delete next.value;
        return next;
    };
    const walk = (g: RuleGroup): RuleGroup => {
        let changed = false;
        const rules = g.rules.map((item) => {
            if (isRuleGroup(item)) {
                const next = walk(item);
                if (next !== item) changed = true;
                return next;
            }
            if (item.key !== key) return item;
            changed = true;
            return change(item);
        });
        return changed ? { ...g, rules } : g;
    };
    return walk(group);
}

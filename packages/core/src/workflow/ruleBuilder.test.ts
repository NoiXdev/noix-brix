import { describe, expect, it } from 'vitest';
import { RULE_BUILDER_LABELS } from '../labels/rule-builder';
import {
    addRule,
    addRuleGroup,
    emptyRule,
    emptyRuleGroup,
    isRuleGroup,
    isRuleOperator,
    removeRule,
    ruleFieldName,
    ruleFocusAfterRemove,
    ruleGroupDepth,
    ruleKey,
    ruleLeaves,
    ruleMaxDepth,
    ruleOperatorTakesValue,
    ruleOperatorWord,
    ruleOperators,
    ruleProblems,
    ruleValueFits,
    ruleValueMissing,
    ruleWords,
    setRuleMatch,
    updateRule,
    type RuleField,
    type RuleGroup,
} from './ruleBuilder';

const fields: RuleField[] = [
    {
        key: 'customer.wantsText',
        label: 'Wants a text',
        group: 'Customer',
        type: 'boolean',
        phrase: 'Customer wants a text',
    },
    { key: 'bill.paid', label: 'Paid', group: 'Bill', type: 'boolean', phrase: 'The bill is paid' },
    { key: 'job.total', label: 'Total', group: 'Job', type: 'money', currency: 'EUR' },
    { key: 'customer.tags', label: 'Tags', group: 'Customer', type: 'set' },
    { key: 'job.readySince', label: 'Ready since', group: 'Job', type: 'date' },
    {
        key: 'job.bench',
        label: 'Bench',
        type: 'choice',
        options: [
            { value: 'b1', label: 'Bench 1' },
            { value: 'b2', label: 'Bench 2' },
        ],
    },
    { key: 'job.note', label: 'Note', group: 'Job', type: 'text' },
    { key: 'job.hours', label: 'Hours', group: 'Job', type: 'number' },
];

// The approved page's example: a text and paid, and an "any of" group with one value missing.
const sample = (): RuleGroup => ({
    key: 'g1',
    match: 'all',
    rules: [
        { key: 'r1', field: 'customer.wantsText', operator: 'is', value: true },
        { key: 'r2', field: 'bill.paid', operator: 'is', value: true },
        {
            key: 'g2',
            match: 'any',
            rules: [
                { key: 'r3', field: 'job.total', operator: 'isMoreThan', value: 12000 },
                {
                    key: 'r4',
                    field: 'customer.tags',
                    operator: 'hasAnyOf',
                    value: ['club', 'regular'],
                },
                { key: 'r5', field: 'job.readySince', operator: 'isBefore' },
            ],
        },
    ],
});

describe('ruleOperators', () => {
    it('offers each type the operators the page names, in its order', () => {
        expect(ruleOperators('boolean')).toEqual(['is']);
        expect(ruleOperators('choice')).toEqual(['is', 'isNot', 'isEmpty', 'isNotEmpty']);
        expect(ruleOperators('number')).toEqual([
            'is',
            'isNot',
            'isMoreThan',
            'isLessThan',
            'isEmpty',
            'isNotEmpty',
        ]);
        expect(ruleOperators('money')).toEqual(ruleOperators('number'));
        expect(ruleOperators('text')).toEqual(['is', 'isNot', 'contains', 'isEmpty', 'isNotEmpty']);
        expect(ruleOperators('set')).toEqual(['hasAnyOf', 'isEmpty', 'isNotEmpty']);
        expect(ruleOperators('date')).toEqual([
            'is',
            'isBefore',
            'isAfter',
            'isEmpty',
            'isNotEmpty',
        ]);
    });

    it('offers nothing for a type it does not know', () => {
        expect(ruleOperators('colour' as never)).toEqual([]);
    });

    it('words every operator from the labels and keeps an unknown one as written', () => {
        expect(ruleOperatorWord('isMoreThan', RULE_BUILDER_LABELS)).toBe('is more than');
        expect(ruleOperatorWord('isNotEmpty', RULE_BUILDER_LABELS)).toBe('is not empty');
        expect(ruleOperatorWord('near', RULE_BUILDER_LABELS)).toBe('near');
        expect(isRuleOperator('near')).toBe(false);
        expect(isRuleOperator('toString')).toBe(false);
    });

    it('takes a value for every operator but the two of emptiness', () => {
        expect(ruleOperatorTakesValue('is')).toBe(true);
        expect(ruleOperatorTakesValue('isEmpty')).toBe(false);
        expect(ruleOperatorTakesValue('isNotEmpty')).toBe(false);
        expect(ruleOperatorTakesValue('')).toBe(false);
        expect(ruleOperatorTakesValue('near')).toBe(true);
    });
});

describe('ruleValueFits', () => {
    it('takes a missing value for every type and a value of the right kind only', () => {
        expect(ruleValueFits(undefined, 'number')).toBe(true);
        expect(ruleValueFits('  ', 'number')).toBe(true);
        expect(ruleValueFits('Bell', 'text')).toBe(true);
        expect(ruleValueFits({ $data: 'frame' }, 'text')).toBe(false);
        expect(ruleValueFits(12, 'money')).toBe(true);
        expect(ruleValueFits('12', 'number')).toBe(false);
        expect(ruleValueFits(false, 'boolean')).toBe(true);
        expect(ruleValueFits('false', 'boolean')).toBe(false);
        expect(ruleValueFits(['brake'], 'set')).toBe(true);
        expect(ruleValueFits([1], 'set')).toBe(false);
        expect(ruleValueFits('2026-12-01', 'date')).toBe(true);
        expect(ruleValueFits(3, 'choice')).toBe(false);
    });
});

describe('ruleValueMissing', () => {
    it('reads nothing, an empty text, an empty set and NaN as missing, and false and 0 as given', () => {
        for (const v of [undefined, null, '', '   ', [], Number.NaN])
            expect(ruleValueMissing(v)).toBe(true);
        for (const v of [false, 0, 'a', ['a'], { $data: 'steps.x' }])
            expect(ruleValueMissing(v)).toBe(false);
    });
});

describe('ruleWords', () => {
    it('reads a rule by its phrase, its operator and its value', () => {
        const g = sample();
        expect(ruleWords(g.rules[0]!, fields, RULE_BUILDER_LABELS)).toBe(
            'Customer wants a text is Yes',
        );
        expect(
            ruleWords(
                { key: 'x', field: 'bill.paid', operator: 'is', value: false },
                fields,
                RULE_BUILDER_LABELS,
            ),
        ).toBe('The bill is paid is No');
    });

    it('reads a group with its join, a nested group in parentheses, and leaves a missing value out', () => {
        expect(ruleWords(sample(), fields, RULE_BUILDER_LABELS)).toBe(
            'Customer wants a text is Yes and The bill is paid is Yes and ' +
                '(Job › Total is more than EUR 120.00 or Customer › Tags has any of club, regular or Job › Ready since is before)',
        );
    });

    it("reads a choice by its option's label and takes the caller's words for a value", () => {
        const rule = { key: 'x', field: 'job.bench', operator: 'is', value: 'b2' };
        expect(ruleWords(rule, fields, RULE_BUILDER_LABELS)).toBe('Bench is Bench 2');
        const money = { key: 'y', field: 'job.total', operator: 'isMoreThan', value: 12000 };
        expect(
            ruleWords(money, fields, RULE_BUILDER_LABELS, {
                formatValue: (v, f) =>
                    f?.type === 'money' ? `€ ${(Number(v) / 100).toFixed(2)}` : undefined,
            }),
        ).toBe('Job › Total is more than € 120.00');
    });

    it('reads a rule with nothing chosen, and one whose field is unknown, without losing it', () => {
        expect(ruleWords(emptyRule('x'), fields, RULE_BUILDER_LABELS)).toBe('Field: Not set');
        expect(
            ruleWords(
                { key: 'x', field: 'gone', operator: 'is', value: 'a' },
                fields,
                RULE_BUILDER_LABELS,
            ),
        ).toBe('gone is a');
        expect(
            ruleWords(
                { key: 'x', field: 'job.note', operator: 'isEmpty', value: 'kept' },
                fields,
                RULE_BUILDER_LABELS,
            ),
        ).toBe('Job › Note is empty');
    });
});

describe('ruleFieldName', () => {
    it('names a field by its group and label, or by its phrase in a sentence', () => {
        expect(ruleFieldName(fields[0]!)).toBe('Customer › Wants a text');
        expect(ruleFieldName(fields[0]!, true)).toBe('Customer wants a text');
        expect(ruleFieldName(fields[5]!, true)).toBe('Bench');
    });
});

describe('ruleProblems', () => {
    it('names the rule with no value in the sample, and nothing else', () => {
        expect(ruleProblems(sample(), fields)).toEqual([{ key: 'r5', kind: 'value' }]);
    });

    it('names a missing or unknown field, then a missing or wrong operator', () => {
        const g: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [
                emptyRule('a'),
                { key: 'b', field: 'gone', operator: 'is', value: 1 },
                { key: 'c', field: 'job.note', operator: '' },
                { key: 'd', field: 'job.note', operator: 'isMoreThan', value: 'x' },
                { key: 'e', field: 'job.note', operator: 'isEmpty' },
                { key: 'f', field: 'bill.paid', operator: 'is', value: false },
            ],
        };
        expect(ruleProblems(g, fields)).toEqual([
            { key: 'a', kind: 'field' },
            { key: 'b', kind: 'field' },
            { key: 'c', kind: 'operator' },
            { key: 'd', kind: 'operator' },
        ]);
    });
});

describe('editing', () => {
    it('adds an empty rule under a free key, to the outer group or to a nested one', () => {
        const g = sample();
        const outer = addRule(g);
        expect(outer.key).toBe('r6');
        expect(outer.group.rules.at(-1)).toEqual({ key: 'r6', field: '', operator: '' });
        const inner = addRule(g, 'g2');
        expect((inner.group.rules[2] as RuleGroup).rules.at(-1)).toEqual(emptyRule('r6'));
        expect(g.rules).toHaveLength(3);
        expect(addRule(g, 'nowhere')).toEqual({ group: g, key: '' });
    });

    it('adds a nested group with one rule and the other match, never past maxDepth', () => {
        const g = emptyRuleGroup('g1', 'all');
        const added = addRuleGroup(g);
        expect(added.key).toBe('g2');
        expect(added.group.rules).toEqual([{ key: 'g2', match: 'any', rules: [emptyRule('r1')] }]);
        expect(added.ruleKey).toBe('r1');
        const deeper = addRuleGroup(added.group, 'g2');
        expect(deeper.group).toBe(added.group);
        expect(deeper.key).toBe('');
        expect(deeper.ruleKey).toBe('');
        expect(addRuleGroup(g, 'nowhere')).toEqual({ group: g, key: '', ruleKey: '' });
        const three = addRuleGroup(added.group, 'g2', 3);
        expect(ruleGroupDepth(three.group, three.key)).toBe(3);
    });

    it('removes a rule, and a nested group its last rule leaves empty, but never the outer group', () => {
        const g = sample();
        const once = removeRule(g, 'r3');
        expect(ruleLeaves(once).map((r) => r.key)).toEqual(['r1', 'r2', 'r4', 'r5']);
        const lone: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'h', match: 'any', rules: [emptyRule('x')] }],
        };
        expect(removeRule(lone, 'x')).toEqual({ key: 'g', match: 'all', rules: [] });
        expect(removeRule(g, 'missing')).toBe(g);
        const empty: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'h', match: 'any', rules: [] }, emptyRule('y')],
        };
        expect(removeRule(empty, 'y').rules).toEqual([{ key: 'h', match: 'any', rules: [] }]);
    });

    it('sends the focus to the next rule, else the one before, else to Add a rule', () => {
        const g = sample();
        expect(ruleFocusAfterRemove(g, 'r2')).toBe('r3');
        expect(ruleFocusAfterRemove(g, 'r5')).toBe('r4');
        expect(
            ruleFocusAfterRemove({ key: 'g', match: 'all', rules: [emptyRule('a')] }, 'a'),
        ).toBeNull();
        expect(ruleFocusAfterRemove(g, 'missing')).toBeNull();
    });

    it('sets a match only on the group it names', () => {
        const g = sample();
        const next = setRuleMatch(g, 'g2', 'all');
        expect((next.rules[2] as RuleGroup).match).toBe('all');
        expect(next.match).toBe('all');
        expect(setRuleMatch(g, 'g1', 'all')).toBe(g);
    });

    it('drops the value on any field change, keeping the operator only where the type takes it', () => {
        const g = sample();
        const next = updateRule(g, 'r1', { field: 'job.note' }, fields);
        expect(next.rules[0]).toEqual({ key: 'r1', field: 'job.note', operator: 'is' });
        const same = updateRule(g, 'r1', { field: 'bill.paid' }, fields);
        expect(same.rules[0]).toEqual({ key: 'r1', field: 'bill.paid', operator: 'is' });
        const set: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'r', field: 'job.note', operator: 'contains', value: 'x' }],
        };
        // A set takes no "contains", so the first it takes.
        expect(updateRule(set, 'r', { field: 'customer.tags' }, fields).rules[0]).toEqual({
            key: 'r',
            field: 'customer.tags',
            operator: 'hasAnyOf',
        });
        // The patch's operator wins where the new type takes it.
        expect(
            updateRule(set, 'r', { field: 'job.hours', operator: 'isMoreThan' }, fields).rules[0],
        ).toEqual({ key: 'r', field: 'job.hours', operator: 'isMoreThan' });
        expect(updateRule(set, 'r', { field: 'frame.size' }, fields).rules[0]).toEqual({
            key: 'r',
            field: 'frame.size',
            operator: '',
        });
    });

    it('drops a choice value when the field moves to another choice', () => {
        const other: RuleField = {
            key: 'job.stand',
            label: 'Stand',
            type: 'choice',
            options: [{ value: 's1', label: 'Stand 1' }],
        };
        const g: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'r', field: 'job.bench', operator: 'isNot', value: 'b2' }],
        };
        expect(updateRule(g, 'r', { field: 'job.stand' }, [...fields, other]).rules[0]).toEqual({
            key: 'r',
            field: 'job.stand',
            operator: 'isNot',
        });
        // A value none of the options holds is a problem.
        const stale: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'r', field: 'job.stand', operator: 'is', value: 'b2' }],
        };
        expect(ruleProblems(stale, [...fields, other])).toEqual([{ key: 'r', kind: 'value' }]);
    });

    it('drops an amount when the field moves to another currency', () => {
        const jpy: RuleField = {
            key: 'job.yen',
            label: 'Total in yen',
            type: 'money',
            currency: 'JPY',
        };
        const g: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'r', field: 'job.total', operator: 'isMoreThan', value: 12000 }],
        };
        expect(updateRule(g, 'r', { field: 'job.yen' }, [...fields, jpy]).rules[0]).toEqual({
            key: 'r',
            field: 'job.yen',
            operator: 'isMoreThan',
        });
    });

    it('leaves every other node of the group identical after one edit', () => {
        const g = sample();
        const next = updateRule(g, 'r4', { value: ['club'] }, fields);
        expect(next).not.toBe(g);
        expect(next.rules[0]).toBe(g.rules[0]);
        expect(next.rules[1]).toBe(g.rules[1]);
        const [inner, was] = [next.rules[2] as RuleGroup, g.rules[2] as RuleGroup];
        expect(inner.rules[0]).toBe(was.rules[0]);
        expect(inner.rules[2]).toBe(was.rules[2]);
    });

    it('counts a duplicate key and a text of white space only', () => {
        const g: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [
                { key: 'r', field: 'job.note', operator: 'is', value: 'x' },
                { key: 'r', field: 'job.note', operator: 'is', value: 'y' },
                { key: 's', field: 'job.note', operator: 'is', value: '  ' },
            ],
        };
        expect(ruleProblems(g, fields)).toEqual([
            { key: 'r', kind: 'duplicate' },
            { key: 's', kind: 'value' },
        ]);
    });

    it('drops the value for an operator that takes none and keeps unknown keys', () => {
        const g: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'r', field: 'job.note', operator: 'is', value: 'x', extra: 1 } as never],
        };
        expect(updateRule(g, 'r', { operator: 'isEmpty' }, fields).rules[0]).toEqual({
            key: 'r',
            field: 'job.note',
            operator: 'isEmpty',
            extra: 1,
        });
        expect(updateRule(g, 'r', { value: 'y' }, fields).rules[0]).toMatchObject({
            value: 'y',
            extra: 1,
        });
    });

    it('keeps the value and the keys of a rule whose operator it does not know', () => {
        const g: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [
                { key: 'r', field: 'job.note', operator: 'near', value: 'x', extra: 1 } as never,
            ],
        };
        expect(updateRule(g, 'r', { value: 'y' }, fields).rules[0]).toEqual({
            key: 'r',
            field: 'job.note',
            operator: 'near',
            value: 'y',
            extra: 1,
        });
        expect(ruleWords(g.rules[0]!, fields, RULE_BUILDER_LABELS)).toBe('Job › Note near x');
        expect(ruleProblems(g, fields)).toEqual([{ key: 'r', kind: 'operator' }]);
    });

    it('finds a free key past every key in the group and reads depths', () => {
        expect(ruleKey(sample())).toBe('r6');
        expect(ruleKey(sample(), 'g')).toBe('g3');
        expect(ruleGroupDepth(sample(), 'g2')).toBe(2);
        expect(ruleGroupDepth(sample(), 'r1')).toBe(0);
        expect(isRuleGroup(sample().rules[2]!)).toBe(true);
    });

    it('clamps maxDepth to one to three', () => {
        expect(ruleMaxDepth(undefined)).toBe(2);
        expect(ruleMaxDepth(0)).toBe(1);
        expect(ruleMaxDepth(9)).toBe(3);
        expect(ruleMaxDepth(2.7)).toBe(2);
    });
    it('words a money amount from its minor units, by its currency', () => {
        const eur: RuleField = { key: 'job.total', label: 'Total', type: 'money', currency: 'EUR' };
        const jpy: RuleField = { key: 'job.total', label: 'Total', type: 'money', currency: 'JPY' };
        const rule = {
            key: 'r1',
            field: 'job.total',
            operator: 'isMoreThan' as const,
            value: 12000,
        };
        expect(ruleWords(rule, [eur], RULE_BUILDER_LABELS)).toBe('Total is more than EUR 120.00');
        expect(ruleWords(rule, [jpy], RULE_BUILDER_LABELS)).toBe('Total is more than JPY 12000');
    });
});

import type { RuleField, RuleGroup } from '@noix-dev/brix-core';
import { enableAutoUnmount, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';
import RuleBuilder from './RuleBuilder.vue';
import RuleBuilderGroup from './RuleBuilderGroup.vue';

afterEach(() => {
    document.body.innerHTML = '';
});
enableAutoUnmount(afterEach);

/** The engines mount their lists across turns, so a step waits on a real timer. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 30));

// The bicycle workshop's repair job, its customer and its bill.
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
    { key: 'job.note', label: 'Note', group: 'Job', type: 'text' },
    { key: 'job.hours', label: 'Hours', group: 'Job', type: 'number' },
    {
        key: 'job.bench',
        label: 'Bench',
        group: 'Job',
        type: 'choice',
        options: [
            { value: 'b1', label: 'Bench 1' },
            { value: 'b2', label: 'Bench 2' },
        ],
    },
];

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

function mountBuilder(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const values: RuleGroup[] = [];
    const wrapper = mount(RuleBuilder, {
        props: {
            modelValue: sample(),
            fields,
            label: 'If',
            'onUpdate:modelValue': (value: RuleGroup) => {
                values.push(value);
                if (props.modelValue !== undefined || !('modelValue' in props)) {
                    void wrapper.setProps({ modelValue: value });
                }
            },
            ...props,
        },
        slots: slots as never,
        attachTo: document.body,
    });
    return { wrapper, values };
}

const rule = (key: string): HTMLElement =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="rule-builder-rule"]')].find(
        (row) => row.dataset.ruleKey === key,
    )!;
const fieldOf = (key: string): HTMLElement => rule(key).querySelector('[role="combobox"]')!;
const ruleKeys = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="rule-builder-rule"]')].map(
        (row) => row.dataset.ruleKey,
    );
const emptyRuleOf = (key: string) => ({ key, field: '', operator: '' });
const press = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true }));

describe('RuleBuilder', () => {
    it('draws the approved example: groups, rules named by their words and the joins', async () => {
        const { wrapper } = mountBuilder();
        await settle();
        const root = wrapper.get('[data-slot="rule-builder"]');
        expect(root.attributes('role')).toBe('group');
        expect(root.attributes('aria-label')).toBe('If');
        expect(root.classes()).toContain('@container');
        expect(rule('r1').getAttribute('aria-label')).toBe('Customer wants a text is Yes');
        expect(rule('r4').getAttribute('aria-label')).toBe(
            'Customer › Tags has any of club, regular',
        );
        const nested = wrapper.get('[data-slot="rule-builder-group"][data-depth="2"]');
        expect(nested.attributes('role')).toBe('group');
        expect(nested.attributes('aria-label')).toBe('Any of these');
        expect(nested.classes()).toEqual(
            expect.arrayContaining(['border-s-2', 'border-muted-foreground', 'ps-3']),
        );
        const joins = wrapper.findAll('[data-slot="rule-builder-join"]').map((j) => j.text());
        expect(joins).toEqual(['and', 'and', 'or', 'or']);
        expect(fieldOf('r1').textContent).toContain('Wants a text');
        expect(rule('r1').querySelector('[data-rule-part="value"]')?.textContent).toContain('Yes');
    });

    it('shows a missing value only with invalid, described on the value', async () => {
        const { wrapper } = mountBuilder();
        await settle();
        expect(wrapper.find('[data-slot="rule-builder-message"]').exists()).toBe(false);
        await wrapper.setProps({ invalid: true });
        const message = wrapper.get('[data-slot="rule-builder-message"]');
        expect(message.text()).toBe('Choose a value');
        expect(message.classes()).toContain('text-destructive');
        const input = rule('r5').querySelector('input')!;
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toContain(message.attributes('id'));
    });

    it('writes the match of the group it changes', async () => {
        const { wrapper, values } = mountBuilder();
        await settle();
        const any = wrapper.get('[data-testid="rule-builder-match-g1-any"]');
        await any.trigger('click');
        expect(values.at(-1)?.match).toBe('any');
        expect(wrapper.findAll('[data-slot="rule-builder-join"]').map((j) => j.text())[0]).toBe(
            'or',
        );
    });

    it('adds a rule to the group whose button is pressed and gives its field the focus', async () => {
        const { wrapper, values } = mountBuilder();
        await settle();
        const [inner, outer] = [
            wrapper.get(
                '[data-slot="rule-builder-foot"][data-depth="2"] [data-slot="rule-builder-add-rule"]',
            ),
            wrapper.get(
                '[data-slot="rule-builder-foot"][data-depth="1"] [data-slot="rule-builder-add-rule"]',
            ),
        ];
        await outer.trigger('click');
        await settle();
        expect(values.at(-1)?.rules.at(-1)).toEqual({ key: 'r6', field: '', operator: '' });
        // The new rule's field opens its list, and the list's search field takes the focus.
        expect(fieldOf('r6').getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement?.tagName).toBe('INPUT');
        expect(document.activeElement?.getAttribute('aria-controls')).toBeTruthy();
        expect(rule('r6').getAttribute('aria-label')).toBe('Field: Not set');
        await inner.trigger('click');
        await settle();
        expect(ruleKeys()).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r7', 'r6']);
        expect(fieldOf('r7').getAttribute('aria-expanded')).toBe('true');
    });

    it('offers Add a group only below maxDepth, and adds one with the other match', async () => {
        const { wrapper, values } = mountBuilder();
        await settle();
        expect(wrapper.findAll('[data-slot="rule-builder-add-group"]')).toHaveLength(1);
        await wrapper.get('[data-slot="rule-builder-add-group"]').trigger('click');
        await settle();
        expect(values.at(-1)?.rules.at(-1)).toEqual({
            key: 'g3',
            match: 'any',
            rules: [{ key: 'r6', field: '', operator: '' }],
        });
        expect(fieldOf('r6').getAttribute('aria-expanded')).toBe('true');
        await wrapper.setProps({ maxDepth: 1 });
        expect(wrapper.find('[data-slot="rule-builder-add-group"]').exists()).toBe(false);
        await wrapper.setProps({ maxDepth: 3 });
        expect(wrapper.findAll('[data-slot="rule-builder-add-group"]')).toHaveLength(3);
    });

    it('moves the focus to the next rule, else the one before, else Add a rule', async () => {
        const { wrapper } = mountBuilder();
        await settle();
        press(rule('r2').querySelector('[data-slot="rule-builder-remove"]')!);
        await settle();
        expect(ruleKeys()).toEqual(['r1', 'r3', 'r4', 'r5']);
        expect(document.activeElement).toBe(fieldOf('r3'));
        press(rule('r5').querySelector('[data-slot="rule-builder-remove"]')!);
        await settle();
        expect(document.activeElement).toBe(fieldOf('r4'));
        for (const key of ['r1', 'r3', 'r4']) {
            press(rule(key).querySelector('[data-slot="rule-builder-remove"]')!);
            await settle();
        }
        expect(ruleKeys()).toEqual([]);
        expect(wrapper.find('[data-slot="rule-builder-group"][data-depth="2"]').exists()).toBe(
            false,
        );
        expect(document.activeElement).toBe(
            wrapper.get(
                '[data-slot="rule-builder-foot"][data-depth="1"] [data-slot="rule-builder-add-rule"]',
            ).element,
        );
    });

    it('names every part and its remove button from the label contract', async () => {
        mountBuilder();
        await settle();
        expect(fieldOf('r1').getAttribute('aria-label')).toBe('Field');
        expect(
            rule('r1').querySelector('[data-rule-part="operator"]')?.getAttribute('aria-label'),
        ).toBe('Operator');
        expect(
            rule('r1')
                .querySelector('[data-slot="rule-builder-remove"]')
                ?.getAttribute('aria-label'),
        ).toBe('Remove rule');
    });

    it('chooses a field from the list and takes the first operator of its type', async () => {
        const { values } = mountBuilder();
        await settle();
        press(fieldOf('r1'));
        await settle();
        const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
            o.textContent?.includes('Note'),
        )!;
        press(option);
        await settle();
        expect(values.at(-1)?.rules[0]).toEqual({ key: 'r1', field: 'job.note', operator: 'is' });
        expect(rule('r1').querySelector('input')).not.toBeNull();
    });

    it('draws a value control by the field type, and none for an operator that takes none', async () => {
        const group: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [
                { key: 'a', field: 'job.bench', operator: 'is', value: 'b2' },
                { key: 'b', field: 'job.hours', operator: 'isMoreThan', value: 3 },
                { key: 'c', field: 'job.note', operator: 'isEmpty' },
                { key: 'd', field: 'job.note', operator: 'contains', value: 'brake' },
            ],
        };
        mountBuilder({ modelValue: group });
        await settle();
        expect(rule('a').querySelector('[data-rule-part="value"]')?.textContent).toContain(
            'Bench 2',
        );
        expect(rule('b').querySelector<HTMLInputElement>('input[type="number"]')?.value).toBe('3');
        expect(rule('c').querySelector('[data-rule-part="value"]')).toBeNull();
        expect(
            rule('d').querySelector<HTMLInputElement>('input[data-rule-part="value"]')?.value,
        ).toBe('brake');
    });

    it('writes a typed text, and takes a cleared one away', async () => {
        const group: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'd', field: 'job.note', operator: 'contains', value: 'brake' }],
        };
        const { values } = mountBuilder({ modelValue: group });
        await settle();
        const input = rule('d').querySelector<HTMLInputElement>('input[data-rule-part="value"]')!;
        input.value = 'chain';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await settle();
        expect(values.at(-1)?.rules[0]).toEqual({
            key: 'd',
            field: 'job.note',
            operator: 'contains',
            value: 'chain',
        });
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await settle();
        expect(values.at(-1)?.rules[0]).toEqual({
            key: 'd',
            field: 'job.note',
            operator: 'contains',
        });
    });

    it('keeps a rule whose field it does not know', async () => {
        const group: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'z', field: 'frame.size', operator: 'is', value: 54 }],
        };
        mountBuilder({ modelValue: group });
        await settle();
        expect(fieldOf('z').textContent).toContain('frame.size');
        expect(
            rule('z').querySelector<HTMLInputElement>('[data-rule-part="value"]')?.readOnly,
        ).toBe(true);
        expect(rule('z').getAttribute('aria-label')).toBe('frame.size is 54');
    });

    it("draws the caller's value control, and its own for a rule the slot leaves out", async () => {
        mountBuilder(
            {},
            {
                value: (p: {
                    rule: { key: string };
                    label: string;
                    update: (v: unknown) => void;
                }) =>
                    p.rule.key === 'r1'
                        ? h('output', { 'data-own': 'yes', 'aria-label': p.label }, 'data')
                        : undefined,
            },
        );
        await settle();
        expect(rule('r1').querySelector('[data-own]')?.getAttribute('aria-label')).toBe('Value');
        expect(rule('r1').querySelector('[data-rule-part="value"]')).toBeNull();
        expect(rule('r2').querySelector('[data-rule-part="value"]')).not.toBeNull();
    });

    it('draws every rule as its words at full strength, with no controls, when readonly', async () => {
        const { wrapper } = mountBuilder({ readonly: true });
        await settle();
        expect(wrapper.find('[data-slot="rule-builder-remove"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="rule-builder-foot"]').exists()).toBe(false);
        expect(wrapper.find('[role="combobox"]').exists()).toBe(false);
        expect(wrapper.find('[role="radiogroup"]').exists()).toBe(false);
        expect(rule('r1').textContent?.trim()).toBe('Customer wants a text is Yes');
        expect(rule('r3').textContent?.trim()).toBe('Job › Total is more than EUR 120.00');
        expect(rule('r1').className).toBe('text-sm text-foreground');
        expect(wrapper.html()).not.toContain('opacity-50');
        const head = wrapper.get('[data-slot="rule-builder-group"][data-depth="2"]');
        expect(head.get('[data-slot="rule-builder-head"]').text()).toContain('Any of these');
    });

    it('hands the value slot readonly, and draws what it gives for the value', async () => {
        const seen: boolean[] = [];
        const problems: unknown[] = [];
        // r5 has no value, which `invalid` would mark were the builder not read only.
        mountBuilder(
            { readonly: true, invalid: true },
            {
                value: (p: {
                    rule: { key: string };
                    readonly: boolean;
                    invalid: boolean;
                    describedBy?: string;
                }) => {
                    seen.push(p.readonly);
                    problems.push([p.invalid, p.describedBy]);
                    return p.rule.key === 'r1' ? h('mark', 'the reply') : undefined;
                },
            },
        );
        await settle();
        expect(seen.every(Boolean) && seen.length > 0).toBe(true);
        // Under readonly no problem is drawn, so none is handed on either.
        expect(problems).toEqual(problems.map(() => [false, undefined]));
        expect(rule('r1').textContent?.trim()).toBe('Customer wants a text is the reply');
        expect(rule('r1').querySelector('mark')).not.toBeNull();
        expect(rule('r2').textContent?.trim()).toBe('The bill is paid is Yes');
    });

    it('words a value through formatValue, in a rule name', async () => {
        const group: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [
                { key: 'a', field: 'job.note', operator: 'is', value: { $data: 'steps.ask' } },
                { key: 'b', field: 'job.readySince', operator: 'isBefore', value: '2026-12-24' },
            ],
        };
        mountBuilder({
            modelValue: group,
            formatValue: (value: unknown) =>
                typeof value === 'object' && value !== null
                    ? 'the reply'
                    : value === '2026-12-24'
                      ? '24 December'
                      : undefined,
        });
        await settle();
        expect(rule('a').getAttribute('aria-label')).toBe('Job › Note is the reply');
        expect(rule('b').getAttribute('aria-label')).toBe(
            'Job › Ready since is before 24 December',
        );
    });

    it('drops the value when the field moves to another field', async () => {
        const stand: RuleField = {
            key: 'job.stand',
            label: 'Stand',
            group: 'Job',
            type: 'choice',
            options: [{ value: 's1', label: 'Stand 1' }],
        };
        const group: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'a', field: 'job.bench', operator: 'isNot', value: 'b2' }],
        };
        const { values } = mountBuilder({ modelValue: group, fields: [...fields, stand] });
        await settle();
        press(fieldOf('a'));
        await settle();
        press(
            [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
                o.textContent?.includes('Stand'),
            )!,
        );
        await settle();
        expect(values.at(-1)?.rules[0]).toEqual({
            key: 'a',
            field: 'job.stand',
            operator: 'isNot',
        });
    });

    it('writes nothing on load, and gives back what it was given', async () => {
        const group = {
            key: 'g',
            match: 'all',
            note: 'kept',
            rules: [
                { key: 'a', field: 'job.note', operator: 'is', value: { $data: 'steps.ask' } },
                { key: 'h', match: 'any', extra: 1, rules: [emptyRuleOf('b')] },
            ],
        } as unknown as RuleGroup;
        const before = JSON.stringify(group);
        const { values } = mountBuilder({ modelValue: group });
        await settle();
        expect(values).toEqual([]);
        expect(JSON.stringify(group)).toBe(before);
        await settle();
        const match = document.querySelector<HTMLElement>(
            '[data-testid="rule-builder-match-g-any"]',
        )!;
        press(match);
        await settle();
        expect(values.at(-1)).toEqual({ ...JSON.parse(before), match: 'any' });
        expect(values.at(-1)?.rules[1]).toBe(group.rules[1]);
    });

    it('marks a missing field and a missing operator invalid on their parts', async () => {
        const group: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [emptyRuleOf('a'), { key: 'b', field: 'job.note', operator: '' }],
        };
        const { wrapper } = mountBuilder({ modelValue: group });
        await settle();
        expect(fieldOf('a').getAttribute('aria-invalid')).toBeNull();
        await wrapper.setProps({ invalid: true });
        expect(fieldOf('a').getAttribute('aria-invalid')).toBe('true');
        expect(
            rule('b').querySelector('[data-rule-part="operator"]')?.getAttribute('aria-invalid'),
        ).toBe('true');
    });

    it('moves no focus and opens no list when the parent ignores the change', async () => {
        const values: RuleGroup[] = [];
        const wrapper = mount(RuleBuilder, {
            props: {
                fields,
                modelValue: sample(),
                'onUpdate:modelValue': (v: RuleGroup) => values.push(v),
            },
            attachTo: document.body,
        });
        await settle();
        fieldOf('r1').focus();
        press(rule('r2').querySelector('[data-slot="rule-builder-remove"]')!);
        await settle();
        expect(values).toHaveLength(1);
        expect(ruleKeys()).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
        expect(document.activeElement).toBe(fieldOf('r1'));
        await wrapper.get('[data-slot="rule-builder-add-rule"]').trigger('click');
        await settle();
        expect(values).toHaveLength(2);
        expect(document.activeElement).toBe(fieldOf('r1'));
        expect(document.querySelector('[aria-expanded="true"]')).toBeNull();
    });

    it('marks a key two rules hold on both fields, with its message, and draws both', async () => {
        const group: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [
                { key: 'a', field: 'job.note', operator: 'is', value: 'chain' },
                { key: 'a', field: 'job.hours', operator: 'isMoreThan', value: 2 },
            ],
        };
        const { wrapper } = mountBuilder({ modelValue: group, invalid: true });
        await settle();
        const rows = wrapper.findAll('[data-slot="rule-builder-rule"]');
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            const field = row.get('[data-rule-part="field"]');
            expect(field.attributes('aria-invalid')).toBe('true');
            const message = row.get('[data-slot="rule-builder-message"]');
            expect(message.text()).toBe('This rule is listed twice');
            expect(field.attributes('aria-describedby')).toContain(message.attributes('id'));
        }
    });

    it('shows a value its field cannot draw read only, as it is', async () => {
        const group: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'a', field: 'job.note', operator: 'is', value: { $data: 'steps.ask' } }],
        };
        mountBuilder({ modelValue: group });
        await settle();
        const input = rule('a').querySelector<HTMLInputElement>('input[data-rule-part="value"]')!;
        expect(input.readOnly).toBe(true);
        expect(input.value).toBe('{"$data":"steps.ask"}');
    });

    it('keeps its own group when the parent gives none', async () => {
        const values: RuleGroup[] = [];
        const wrapper = mount(RuleBuilder, {
            props: { fields, 'onUpdate:modelValue': (v: RuleGroup) => values.push(v) },
            attachTo: document.body,
        });
        await settle();
        expect(wrapper.get('[data-slot="rule-builder"]').attributes('aria-label')).toBe(
            'All of these',
        );
        await wrapper.get('[data-slot="rule-builder-add-rule"]').trigger('click');
        await settle();
        expect(values.at(-1)).toEqual({
            key: 'g1',
            match: 'all',
            rules: [{ key: 'r1', field: '', operator: '' }],
        });
        expect(ruleKeys()).toEqual(['r1']);
    });

    it('draws an empty group, and keeps the parent in charge, once the parent gives undefined', async () => {
        const values: RuleGroup[] = [];
        const wrapper = mount(RuleBuilder, {
            props: {
                fields,
                modelValue: sample(),
                'onUpdate:modelValue': (v: RuleGroup) => values.push(v),
            },
            attachTo: document.body,
        });
        await settle();
        expect(ruleKeys()).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
        await wrapper.setProps({ modelValue: undefined });
        await settle();
        expect(ruleKeys()).toEqual([]);
        expect(wrapper.get('[data-slot="rule-builder"]').attributes('aria-label')).toBe(
            'All of these',
        );
        await wrapper.get('[data-slot="rule-builder-add-rule"]').trigger('click');
        await settle();
        expect(values.at(-1)?.rules).toHaveLength(1);
        // The parent still owns the state: it gave nothing back, so nothing is drawn.
        expect(ruleKeys()).toEqual([]);
    });

    it('lands every attribute on the root', () => {
        const wrapper = mount(RuleBuilder, {
            props: { fields, class: 'mt-4' },
            attrs: { id: 'rules', 'data-testid': 'rules' },
        });
        const root = wrapper.get('[data-slot="rule-builder"]');
        expect(root.attributes('id')).toBe('rules');
        expect(root.classes()).toEqual(expect.arrayContaining(['mt-4', 'grid']));
    });

    it('draws each group with its own part, one level deeper per nested group', () => {
        const wrapper = mount(RuleBuilder, { props: { fields, modelValue: sample() } });
        const groups = wrapper.findAllComponents(RuleBuilderGroup);
        expect(groups.map((g) => g.props('depth'))).toEqual([1, 2]);
    });
});

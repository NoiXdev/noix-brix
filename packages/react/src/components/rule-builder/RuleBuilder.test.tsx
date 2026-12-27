import type { RuleField, RuleGroup } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RuleBuilder } from './RuleBuilder';

installDomShims();

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

/** The engines mount their lists across effects, so a step waits on a real timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));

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

type Props = Partial<ComponentProps<typeof RuleBuilder>>;

/** A parent that owns the rules, as an application does, and records what the builder wrote. */
function Wired({ heard, start, ...props }: Props & { heard: RuleGroup[]; start?: RuleGroup }) {
    const [value, setValue] = useState<RuleGroup>(start ?? sample());
    return (
        <RuleBuilder
            fields={fields}
            label="If"
            {...props}
            value={value}
            onValueChange={(next) => {
                heard.push(next);
                setValue(next);
            }}
        />
    );
}

function mountBuilder(props: Props & { start?: RuleGroup } = {}) {
    const heard: RuleGroup[] = [];
    const view = render(
        <StrictMode>
            <Wired heard={heard} {...props} />
        </StrictMode>,
    );
    return { heard, view };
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
const $ = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

describe('RuleBuilder', () => {
    it('draws the approved example: groups, rules named by their words and the joins', async () => {
        mountBuilder();
        await settle();
        const root = $('[data-slot="rule-builder"]');
        expect(root.getAttribute('role')).toBe('group');
        expect(root.getAttribute('aria-label')).toBe('If');
        expect(root.classList).toContain('@container');
        expect(rule('r1').getAttribute('aria-label')).toBe('Customer wants a text is Yes');
        expect(rule('r3').getAttribute('aria-label')).toBe('Job › Total is more than EUR 120.00');
        const nested = $('[data-slot="rule-builder-group"][data-depth="2"]');
        expect(nested.getAttribute('role')).toBe('group');
        expect(nested.getAttribute('aria-label')).toBe('Any of these');
        expect(nested.className).toContain('border-s-2 border-muted-foreground ps-3');
        const joins = [...document.querySelectorAll('[data-slot="rule-builder-join"]')].map(
            (j) => j.textContent,
        );
        expect(joins).toEqual(['and', 'and', 'or', 'or']);
        expect(fieldOf('r1').textContent).toContain('Wants a text');
        expect(rule('r1').querySelector('[data-rule-part="value"]')?.textContent).toContain('Yes');
    });

    it('shows a missing value only with invalid, described on the value', async () => {
        const { view } = mountBuilder();
        await settle();
        expect(document.querySelector('[data-slot="rule-builder-message"]')).toBeNull();
        view.rerender(
            <StrictMode>
                <Wired heard={[]} invalid />
            </StrictMode>,
        );
        await settle();
        const message = $('[data-slot="rule-builder-message"]');
        expect(message.textContent).toBe('Choose a value');
        expect(message.className).toContain('text-destructive');
        const input = rule('r5').querySelector('input')!;
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(input.getAttribute('aria-describedby')).toContain(message.id);
    });

    it('writes the match of the group it changes', async () => {
        const { heard } = mountBuilder();
        await settle();
        fireEvent.click($('[data-testid="rule-builder-match-g1-any"]'));
        expect(heard.at(-1)?.match).toBe('any');
        expect($('[data-slot="rule-builder-join"]').textContent).toBe('or');
    });

    it('adds a rule to the group whose button is pressed and gives its field the focus', async () => {
        const { heard } = mountBuilder();
        await settle();
        fireEvent.click(
            $(
                '[data-slot="rule-builder-foot"][data-depth="1"] [data-slot="rule-builder-add-rule"]',
            ),
        );
        await settle();
        expect(heard.at(-1)?.rules.at(-1)).toEqual({ key: 'r6', field: '', operator: '' });
        // The new rule's field opens its list, and the list's search field takes the focus.
        expect(fieldOf('r6').getAttribute('aria-expanded')).toBe('true');
        expect(document.activeElement?.tagName).toBe('INPUT');
        expect(document.activeElement?.getAttribute('aria-controls')).toBeTruthy();
        expect(rule('r6').getAttribute('aria-label')).toBe('Field: Not set');
        fireEvent.click(
            $(
                '[data-slot="rule-builder-foot"][data-depth="2"] [data-slot="rule-builder-add-rule"]',
            ),
        );
        await settle();
        expect(ruleKeys()).toEqual(['r1', 'r2', 'r3', 'r4', 'r5', 'r7', 'r6']);
        expect(fieldOf('r7').getAttribute('aria-expanded')).toBe('true');
    });

    it('offers Add a group only below maxDepth, and adds one with the other match', async () => {
        const { heard, view } = mountBuilder();
        await settle();
        expect(document.querySelectorAll('[data-slot="rule-builder-add-group"]')).toHaveLength(1);
        fireEvent.click($('[data-slot="rule-builder-add-group"]'));
        await settle();
        expect(heard.at(-1)?.rules.at(-1)).toEqual({
            key: 'g3',
            match: 'any',
            rules: [{ key: 'r6', field: '', operator: '' }],
        });
        expect(fieldOf('r6').getAttribute('aria-expanded')).toBe('true');
        view.rerender(
            <StrictMode>
                <RuleBuilder fields={fields} value={sample()} maxDepth={1} />
            </StrictMode>,
        );
        expect(document.querySelector('[data-slot="rule-builder-add-group"]')).toBeNull();
        view.rerender(
            <StrictMode>
                <RuleBuilder fields={fields} value={sample()} maxDepth={3} />
            </StrictMode>,
        );
        expect(document.querySelectorAll('[data-slot="rule-builder-add-group"]')).toHaveLength(2);
    });

    it('moves the focus to the next rule, else the one before, else Add a rule', async () => {
        mountBuilder();
        await settle();
        const remove = (key: string) =>
            fireEvent.click(rule(key).querySelector('[data-slot="rule-builder-remove"]')!);
        remove('r2');
        await settle();
        expect(ruleKeys()).toEqual(['r1', 'r3', 'r4', 'r5']);
        expect(document.activeElement).toBe(fieldOf('r3'));
        remove('r5');
        await settle();
        expect(document.activeElement).toBe(fieldOf('r4'));
        for (const key of ['r1', 'r3', 'r4']) {
            remove(key);
            await settle();
        }
        expect(ruleKeys()).toEqual([]);
        expect(
            document.querySelector('[data-slot="rule-builder-group"][data-depth="2"]'),
        ).toBeNull();
        expect(document.activeElement).toBe(
            $(
                '[data-slot="rule-builder-foot"][data-depth="1"] [data-slot="rule-builder-add-rule"]',
            ),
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
        const { heard } = mountBuilder();
        await settle();
        fireEvent.click(fieldOf('r1'));
        await settle();
        const option = [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
            o.textContent?.includes('Note'),
        )!;
        fireEvent.click(option);
        await settle();
        expect(heard.at(-1)?.rules[0]).toEqual({ key: 'r1', field: 'job.note', operator: 'is' });
        expect(rule('r1').querySelector('input[data-rule-part="value"]')).not.toBeNull();
    });

    it('draws a value control by the field type, and none for an operator that takes none', async () => {
        mountBuilder({
            start: {
                key: 'g',
                match: 'all',
                rules: [
                    { key: 'a', field: 'job.bench', operator: 'is', value: 'b2' },
                    { key: 'b', field: 'job.hours', operator: 'isMoreThan', value: 3 },
                    { key: 'c', field: 'job.note', operator: 'isEmpty' },
                    { key: 'd', field: 'job.note', operator: 'contains', value: 'brake' },
                ],
            },
        });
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
        const { heard } = mountBuilder({
            start: {
                key: 'g',
                match: 'all',
                rules: [{ key: 'd', field: 'job.note', operator: 'contains', value: 'brake' }],
            },
        });
        await settle();
        const input = () =>
            rule('d').querySelector<HTMLInputElement>('input[data-rule-part="value"]')!;
        fireEvent.change(input(), { target: { value: 'chain' } });
        expect(heard.at(-1)?.rules[0]).toEqual({
            key: 'd',
            field: 'job.note',
            operator: 'contains',
            value: 'chain',
        });
        fireEvent.change(input(), { target: { value: '' } });
        expect(heard.at(-1)?.rules[0]).toEqual({
            key: 'd',
            field: 'job.note',
            operator: 'contains',
        });
    });

    it('keeps a rule whose field it does not know', async () => {
        mountBuilder({
            start: {
                key: 'g',
                match: 'all',
                rules: [{ key: 'z', field: 'frame.size', operator: 'is', value: 54 }],
            },
        });
        await settle();
        expect(fieldOf('z').textContent).toContain('frame.size');
        expect(
            rule('z').querySelector<HTMLInputElement>('[data-rule-part="value"]')?.readOnly,
        ).toBe(true);
        expect(rule('z').getAttribute('aria-label')).toBe('frame.size is 54');
    });

    it("draws the caller's value control, and its own for a rule it leaves out", async () => {
        mountBuilder({
            renderValue: (p) =>
                p.rule.key === 'r1' ? (
                    <output data-own="yes" aria-label={p.label}>
                        data
                    </output>
                ) : undefined,
        });
        await settle();
        expect(rule('r1').querySelector('[data-own]')?.getAttribute('aria-label')).toBe('Value');
        expect(rule('r1').querySelector('[data-rule-part="value"]')).toBeNull();
        expect(rule('r2').querySelector('[data-rule-part="value"]')).not.toBeNull();
    });

    it('draws every rule as its words at full strength, with no controls, when readonly', async () => {
        const { view } = mountBuilder({ readonly: true });
        await settle();
        expect(document.querySelector('[data-slot="rule-builder-remove"]')).toBeNull();
        expect(document.querySelector('[data-slot="rule-builder-foot"]')).toBeNull();
        expect(document.querySelector('[role="combobox"]')).toBeNull();
        expect(document.querySelector('[role="radiogroup"]')).toBeNull();
        expect(rule('r1').textContent?.trim()).toBe('Customer wants a text is Yes');
        expect(rule('r3').textContent?.trim()).toBe('Job › Total is more than EUR 120.00');
        expect(rule('r1').className).toBe('text-sm text-foreground');
        expect(view.container.innerHTML).not.toContain('opacity-50');
        expect(
            $('[data-slot="rule-builder-group"][data-depth="2"] [data-slot="rule-builder-head"]')
                .textContent,
        ).toContain('Any of these');
    });

    it('hands renderValue readonly, and draws what it returns for the value', async () => {
        const seen: boolean[] = [];
        mountBuilder({
            readonly: true,
            renderValue: (p) => {
                seen.push(p.readonly);
                return p.rule.key === 'r1' ? <mark>the reply</mark> : undefined;
            },
        });
        await settle();
        expect(seen.length > 0 && seen.every(Boolean)).toBe(true);
        expect(rule('r1').textContent?.trim()).toBe('Customer wants a text is the reply');
        expect(rule('r1').querySelector('mark')).not.toBeNull();
        expect(rule('r2').textContent?.trim()).toBe('The bill is paid is Yes');
    });

    it('words a value through formatValue, in a rule name', async () => {
        mountBuilder({
            start: {
                key: 'g',
                match: 'all',
                rules: [
                    { key: 'a', field: 'job.note', operator: 'is', value: { $data: 'steps.ask' } },
                    {
                        key: 'b',
                        field: 'job.readySince',
                        operator: 'isBefore',
                        value: '2026-12-24',
                    },
                ],
            },
            formatValue: (value) =>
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
        const { heard } = mountBuilder({
            fields: [...fields, stand],
            start: {
                key: 'g',
                match: 'all',
                rules: [{ key: 'a', field: 'job.bench', operator: 'isNot', value: 'b2' }],
            },
        });
        await settle();
        fireEvent.click(fieldOf('a'));
        await settle();
        fireEvent.click(
            [...document.querySelectorAll<HTMLElement>('[role="option"]')].find((o) =>
                o.textContent?.includes('Stand'),
            )!,
        );
        await settle();
        expect(heard.at(-1)?.rules[0]).toEqual({ key: 'a', field: 'job.stand', operator: 'isNot' });
    });

    it('writes nothing on load, and gives back what it was given', async () => {
        const group = {
            key: 'g',
            match: 'all',
            note: 'kept',
            rules: [
                { key: 'a', field: 'job.note', operator: 'is', value: { $data: 'steps.ask' } },
                {
                    key: 'h',
                    match: 'any',
                    extra: 1,
                    rules: [{ key: 'b', field: '', operator: '' }],
                },
            ],
        } as unknown as RuleGroup;
        const before = JSON.stringify(group);
        const { heard } = mountBuilder({ start: group });
        await settle();
        expect(heard).toEqual([]);
        expect(JSON.stringify(group)).toBe(before);
        fireEvent.click($('[data-testid="rule-builder-match-g-any"]'));
        await settle();
        expect(heard.at(-1)).toEqual({ ...JSON.parse(before), match: 'any' });
        expect(heard.at(-1)?.rules[1]).toBe(group.rules[1]);
    });

    it('marks a missing field and a missing operator invalid on their parts', async () => {
        const start: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [
                { key: 'a', field: '', operator: '' },
                { key: 'b', field: 'job.note', operator: '' },
            ],
        };
        const { view } = mountBuilder({ start });
        await settle();
        expect(fieldOf('a').getAttribute('aria-invalid')).toBeNull();
        view.rerender(
            <StrictMode>
                <RuleBuilder fields={fields} value={start} invalid />
            </StrictMode>,
        );
        await settle();
        expect(fieldOf('a').getAttribute('aria-invalid')).toBe('true');
        expect(
            rule('b').querySelector('[data-rule-part="operator"]')?.getAttribute('aria-invalid'),
        ).toBe('true');
    });

    it('moves no focus and opens no list when the parent ignores the change', async () => {
        const heard: RuleGroup[] = [];
        const start = sample();
        const view = render(
            <StrictMode>
                <RuleBuilder fields={fields} value={start} onValueChange={(v) => heard.push(v)} />
            </StrictMode>,
        );
        await settle();
        // A later render of the same group, for another reason, moves nothing either.
        const again = (invalid: boolean) =>
            view.rerender(
                <StrictMode>
                    <RuleBuilder
                        fields={fields}
                        value={start}
                        invalid={invalid}
                        onValueChange={(v) => heard.push(v)}
                    />
                </StrictMode>,
            );
        act(() => fieldOf('r1').focus());
        fireEvent.click(rule('r2').querySelector('[data-slot="rule-builder-remove"]')!);
        await settle();
        again(true);
        await settle();
        expect(ruleKeys()).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
        expect(document.activeElement).toBe(fieldOf('r1'));
        fireEvent.click($('[data-slot="rule-builder-add-rule"]'));
        await settle();
        again(false);
        await settle();
        expect(heard).toHaveLength(2);
        expect(document.activeElement).toBe(fieldOf('r1'));
        expect(document.querySelector('[aria-expanded="true"]')).toBeNull();
    });

    it('marks a key two rules hold on both fields, with its message, and draws both', async () => {
        const start: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [
                { key: 'a', field: 'job.note', operator: 'is', value: 'chain' },
                { key: 'a', field: 'job.hours', operator: 'isMoreThan', value: 2 },
            ],
        };
        mountBuilder({ start, invalid: true });
        await settle();
        const rows = [...document.querySelectorAll('[data-slot="rule-builder-rule"]')];
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            const field = row.querySelector('[data-rule-part="field"]')!;
            expect(field.getAttribute('aria-invalid')).toBe('true');
            const message = row.querySelector('[data-slot="rule-builder-message"]')!;
            expect(message.textContent).toBe('This rule is listed twice');
            expect(field.getAttribute('aria-describedby')).toContain(message.id);
        }
    });

    it('shows a value its field cannot draw read only, as it is', async () => {
        const start: RuleGroup = {
            key: 'g',
            match: 'all',
            rules: [{ key: 'a', field: 'job.note', operator: 'is', value: { $data: 'steps.ask' } }],
        };
        mountBuilder({ start });
        await settle();
        const input = rule('a').querySelector<HTMLInputElement>('input[data-rule-part="value"]')!;
        expect(input.readOnly).toBe(true);
        expect(input.value).toBe('{"$data":"steps.ask"}');
    });

    it('keeps its own group when the parent gives none', async () => {
        const heard: RuleGroup[] = [];
        render(
            <StrictMode>
                <RuleBuilder fields={fields} onValueChange={(v) => heard.push(v)} />
            </StrictMode>,
        );
        await settle();
        expect($('[data-slot="rule-builder"]').getAttribute('aria-label')).toBe('All of these');
        fireEvent.click($('[data-slot="rule-builder-add-rule"]'));
        await settle();
        expect(heard.at(-1)).toEqual({
            key: 'g1',
            match: 'all',
            rules: [{ key: 'r1', field: '', operator: '' }],
        });
        expect(ruleKeys()).toEqual(['r1']);
    });

    it('draws an empty group, and keeps the parent in charge, once the parent gives undefined', async () => {
        const heard: RuleGroup[] = [];
        const draw = (value: RuleGroup | undefined) => (
            <StrictMode>
                <RuleBuilder fields={fields} value={value} onValueChange={(v) => heard.push(v)} />
            </StrictMode>
        );
        const view = render(draw(sample()));
        await settle();
        expect(ruleKeys()).toEqual(['r1', 'r2', 'r3', 'r4', 'r5']);
        view.rerender(draw(undefined));
        await settle();
        expect(ruleKeys()).toEqual([]);
        expect($('[data-slot="rule-builder"]').getAttribute('aria-label')).toBe('All of these');
        fireEvent.click($('[data-slot="rule-builder-add-rule"]'));
        await settle();
        expect(heard.at(-1)?.rules).toHaveLength(1);
        // The parent still owns the state: it gave nothing back, so nothing is drawn.
        expect(ruleKeys()).toEqual([]);
    });

    it('lands every other prop on the root', () => {
        render(<RuleBuilder fields={fields} className="mt-4" id="rules" data-testid="rules" />);
        const root = $('[data-slot="rule-builder"]');
        expect(root.id).toBe('rules');
        expect(root.className).toContain('mt-4');
        expect(root.className).toContain('grid');
    });
});

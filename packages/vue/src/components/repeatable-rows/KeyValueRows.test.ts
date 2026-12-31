import { dragCopyOf } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import KeyValueRows from './KeyValueRows.vue';
import type { KeyValueRow, RowErrors } from './types';

const SPECS: KeyValueRow[] = [
    { key: 'frame size', value: '56 cm' },
    { key: 'wheel', value: '28 in' },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function make(props: Record<string, unknown> = {}) {
    const wrapper = mount(KeyValueRows, {
        props: { modelValue: SPECS, label: 'Specs', ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    await wait();
    return wrapper;
}
const byName = (name: string) => {
    const found =
        document.querySelector<HTMLElement>(`[aria-label="${name}"]`) ??
        [...document.querySelectorAll<HTMLElement>('button')].find(
            (button) => button.textContent?.trim() === name,
        );
    if (!found) throw new Error(`nothing named ${name}`);
    return found;
};
const last = (wrapper: VueWrapper) =>
    wrapper.emitted('update:modelValue')!.at(-1)![0] as KeyValueRow[];
async function type(target: HTMLElement, text: string): Promise<void> {
    (target as HTMLInputElement).value = text;
    target.dispatchEvent(new Event('input', { bubbles: true }));
    await flushPromises();
    await wait();
}
async function click(target: HTMLElement): Promise<void> {
    target.click();
    await flushPromises();
    await wait();
}

describe('KeyValueRows', () => {
    it('draws a name and a value per row, named by the column and the row', async () => {
        await make();
        expect((byName('Name, row 2') as HTMLInputElement).value).toBe('wheel');
        expect((byName('Value, row 2') as HTMLInputElement).value).toBe('28 in');
        expect(document.querySelector('[data-slot="repeatable-rows-head"]')!.textContent).toBe(
            'NameValue',
        );
        expect(byName('Remove row 2: wheel=28 in')).toBeInstanceOf(HTMLButtonElement);
    });

    it('takes its own column headings', async () => {
        await make({ keyLabel: 'Setting', valueLabel: 'Reading' });
        expect(byName('Setting, row 1')).toBeInstanceOf(HTMLInputElement);
        expect(byName('Reading, row 1')).toBeInstanceOf(HTMLInputElement);
    });

    it('focuses the new row and leaves an empty row out of the value', async () => {
        const wrapper = await make();
        await click(byName('Add a row'));
        expect(document.activeElement).toBe(byName('Name, row 3'));
        expect(last(wrapper)).toEqual(SPECS);
        await type(byName('Value, row 1'), '58 cm');
        expect(last(wrapper)).toEqual([{ key: 'frame size', value: '58 cm' }, SPECS[1]]);
    });

    it('wires a field error to its control', async () => {
        const validate = (rows: KeyValueRow[]): (RowErrors | undefined)[] =>
            rows.map((row, index) =>
                rows.findIndex((other) => other.key === row.key) !== index
                    ? { fields: { key: 'Each name is used once.' } }
                    : undefined,
            );
        await make({ modelValue: [SPECS[0], { key: 'frame size', value: '58 cm' }], validate });
        const key = byName('Name, row 2');
        expect(key.getAttribute('aria-invalid')).toBe('true');
        expect(document.getElementById(key.getAttribute('aria-describedby')!)!.textContent).toBe(
            'Each name is used once.',
        );
    });

    it('edits as key=value text, and refuses a line without =', async () => {
        const wrapper = await make({ textView: true });
        const text = document.querySelectorAll<HTMLElement>(
            '[data-slot="repeatable-rows-view"] [role="radio"]',
        )[1]!;
        await click(text);
        const area = byName('Specs as text') as HTMLTextAreaElement;
        expect(area.value).toBe('frame size=56 cm\nwheel=28 in');
        await type(area, 'frame size=56 cm\ntyre=40 mm=wide');
        expect(last(wrapper)).toEqual([
            { key: 'frame size', value: '56 cm' },
            { key: 'tyre', value: '40 mm=wide' },
        ]);
        await type(area, 'frame size=56 cm\nwheel');
        expect(document.querySelector('[role="alert"]')!.textContent).toBe(
            'Line 2: a row needs a = between the name and the value.',
        );
    });

    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no server errors and no row key, which RepeatableRows alone takes', () => {
        const written: Partial<InstanceType<typeof KeyValueRows>['$props']>[] = [
            // @ts-expect-error — the built-in pair takes no server messages
            { errors: { 0: { fields: { key: 'Taken.' } } } },
            // @ts-expect-error — the built-in pair takes no row key
            { rowKey: (row: KeyValueRow) => row.key },
        ];
        expect(written).toHaveLength(2);
    });

    it('passes no server errors or row key on to the rows, given as attributes', async () => {
        await make({
            errors: { wheel: { fields: { key: 'Taken.' } }, 0: { fields: { key: 'Taken.' } } },
            rowKey: (row: KeyValueRow) => row.key,
            'row-key': (row: KeyValueRow) => row.key,
        });
        expect(document.querySelectorAll('[aria-invalid="true"]')).toHaveLength(0);
        expect(document.body.textContent).not.toContain('Taken.');
        expect(document.querySelector('[errors], [rowkey], [row-key]')).toBeNull();
    });

    it('takes no move buttons, which RepeatableRows alone takes', () => {
        const written: Partial<InstanceType<typeof KeyValueRows>['$props']>[] = [
            // @ts-expect-error — the built-in pair draws no move buttons
            { moveButtons: true },
        ];
        expect(written).toHaveLength(1);
    });

    it('passes no move buttons on to the rows, given as attributes', async () => {
        await make({ moveButtons: true, 'move-buttons': true, movebuttons: true });
        expect(document.querySelector('[data-slot="repeatable-rows-row"]')).not.toBeNull();
        expect(document.querySelector('[data-slot="repeatable-rows-move"]')).toBeNull();
        expect(document.querySelector('[movebuttons], [move-buttons]')).toBeNull();
    });

    it('keeps a pair the caller names, with its reason', async () => {
        await make({
            canRemove: (row: KeyValueRow) => row.key !== 'wheel' || 'Every bike has one.',
        });
        const kept = byName('Remove row 2: wheel=28 in') as HTMLButtonElement;
        expect(kept.getAttribute('aria-disabled')).toBe('true');
        expect(document.getElementById(kept.getAttribute('aria-describedby')!)!.textContent).toBe(
            'Every bike has one.',
        );
        await click(kept);
        expect(document.querySelectorAll('[data-slot="repeatable-rows-row"]')).toHaveLength(2);
    });

    it('opens on a stored text it cannot read, and says which view is shown', async () => {
        const views: string[] = [];
        const wrapper = await make({
            textView: true,
            modelValue: [],
            defaultText: 'frame size',
            'onUpdate:view': (view: string) => views.push(view),
        });
        const area = byName('Specs as text') as HTMLTextAreaElement;
        expect(area.value).toBe('frame size');
        expect(document.querySelector('[role="alert"]')!.textContent).toBe(
            'Line 1: a row needs a = between the name and the value.',
        );
        await type(area, 'frame size=56 cm');
        expect(last(wrapper)).toEqual([{ key: 'frame size', value: '56 cm' }]);
        await click(document.querySelectorAll<HTMLElement>('[role="radio"]')[0]!);
        expect(views).toEqual(['rows']);
        expect(document.querySelector('[data-slot="repeatable-rows-text"]')).toBeNull();
    });

    it('shows the view the caller holds', async () => {
        const views: string[] = [];
        await make({
            textView: true,
            view: 'text',
            'onUpdate:view': (view: string) => views.push(view),
        });
        await click(document.querySelectorAll<HTMLElement>('[role="radio"]')[0]!);
        expect(views).toEqual(['rows']);
        expect(byName('Specs as text')).toBeInstanceOf(HTMLTextAreaElement);
    });

    it('takes its own words for the add button and a row', async () => {
        await make({ addLabel: 'Add a spec', itemLabel: 'Spec' });
        expect(document.querySelector('[aria-label="Spec 2 of 2"]')).not.toBeNull();
        await click(byName('Add a spec'));
        expect(document.querySelector('[role="status"]')!.textContent).toBe('Spec 3 added');
    });

    describe('with masked values', () => {
        const CODES: KeyValueRow[] = [
            { key: 'cargo bike', value: 'sesame-4711' },
            { key: 'tandem', value: 'sesame-0815' },
        ];
        /** Every place outside a field's own value the text `sesame` has reached. */
        const leaks = () => [
            ...(document.body.textContent!.includes('sesame') ? ['text'] : []),
            ...[...document.querySelectorAll('*')].flatMap((element) =>
                [...element.attributes]
                    .filter((each) => each.name !== 'value' && each.value.includes('sesame'))
                    .map((each) => each.name),
            ),
        ];
        const status = () => document.querySelector('[role="status"]')!.textContent;
        const key = async (target: Element, name: string) => {
            const down = new KeyboardEvent('keydown', {
                key: name,
                bubbles: true,
                cancelable: true,
            });
            target.dispatchEvent(down);
            await flushPromises();
            await wait();
        };

        it('draws the value as a password no browser fills in', async () => {
            const wrapper = await make({ modelValue: CODES, maskValues: true });
            const value = byName('Value, row 1') as HTMLInputElement;
            expect(value.type).toBe('password');
            expect(value.getAttribute('autocomplete')).toBe('new-password');
            expect(value.value).toBe('sesame-4711');
            const name = byName('Name, row 1') as HTMLInputElement;
            expect(name.type).not.toBe('password');
            expect(name.getAttribute('autocomplete')).toBe('off');
            await type(value, 'sesame-1234');
            expect(last(wrapper)[0]).toEqual({ key: 'cargo bike', value: 'sesame-1234' });
        });

        it('leaves both fields as they were without it', async () => {
            await make();
            for (const name of ['Name, row 1', 'Value, row 1']) {
                expect(byName(name).hasAttribute('autocomplete')).toBe(false);
                expect((byName(name) as HTMLInputElement).type).toBe('text');
            }
        });

        it('names a row by its name only, and lets no value out', async () => {
            await make({ modelValue: CODES, maskValues: true, reorder: true });
            expect(leaks()).toEqual([]);
            const handle = byName('Reorder row 1: cargo bike');
            handle.focus();
            await key(handle, ' ');
            expect(status()).toBe('cargo bike picked up, position 1 of 2.');
            await key(document.activeElement!, 'Escape');
            expect(leaks()).toEqual([]);
            await click(byName('Remove row 2: tandem'));
            expect(status()).toBe('Row 2 removed: tandem');
            expect(leaks()).toEqual([]);
        });

        it('gives a row without a name none, and a rowLabel no value', async () => {
            await make({
                modelValue: [{ key: ' ', value: 'sesame-4711' }, CODES[1]!],
                maskValues: true,
            });
            expect(byName('Remove row 1')).toBeInstanceOf(HTMLButtonElement);
            mounted.splice(0).forEach((wrapper) => wrapper.unmount());
            await make({
                modelValue: CODES,
                maskValues: true,
                rowLabel: (row: KeyValueRow) => `${row.key}/${row.value}`,
            });
            expect(byName('Remove row 1: cargo bike/')).toBeInstanceOf(HTMLButtonElement);
            expect(leaks()).toEqual([]);
        });

        it('has no text view, whatever asks for one', async () => {
            await make({
                modelValue: CODES,
                maskValues: true,
                textView: true,
                view: 'text',
                defaultText: 'sesame',
            });
            expect(document.querySelector('[data-slot="repeatable-rows-view"]')).toBeNull();
            expect(document.querySelector('textarea')).toBeNull();
            expect(document.querySelectorAll('[data-slot="repeatable-rows-row"]')).toHaveLength(2);
            expect(leaks()).toEqual([]);
        });

        it('takes an open text view away as the values are masked, and brings it back', async () => {
            const held = { modelValue: CODES, textView: true, defaultView: 'text' as const };
            const wrapper = await make(held);
            expect(byName('Specs as text')).toBeInstanceOf(HTMLTextAreaElement);
            await wrapper.setProps({ maskValues: true });
            expect(document.querySelector('textarea')).toBeNull();
            expect(leaks()).toEqual([]);
            await type(byName('Value, row 1'), 'sesame-1234');
            await wrapper.setProps({ maskValues: false, modelValue: last(wrapper) });
            expect((byName('Specs as text') as HTMLTextAreaElement).value).toBe(
                'cargo bike=sesame-1234\ntandem=sesame-0815',
            );
        });

        it('keeps the value masked in the picture a drag carries', async () => {
            await make({ modelValue: CODES, maskValues: true, reorder: true });
            const copy = dragCopyOf(document.querySelector('[data-slot="repeatable-rows-cells"]')!);
            expect(copy.querySelectorAll('input')[1]!.type).toBe('password');
            expect(copy.textContent).toBe('');
        });
    });

    it('shows its label, which names it', async () => {
        await make({ showLabel: true });
        const field = document.querySelector('[data-slot="repeatable-rows"]')!;
        const words = document.getElementById(field.getAttribute('aria-labelledby')!)!;
        expect(words.textContent).toBe('Specs');
    });

    it('stacks below a width of its own', async () => {
        await make({ stackBelow: 'sm' });
        expect(
            [...document.querySelectorAll('[data-slot="repeatable-rows-cell-label"]')]
                .slice(0, 2)
                .map((each) => each.textContent),
        ).toEqual(['Name', 'Value']);
    });
});

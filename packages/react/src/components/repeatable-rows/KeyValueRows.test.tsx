import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { KeyValueRows, type KeyValueRowsProps } from './KeyValueRows';
import type { KeyValueRow, RowErrors } from './types';

const SPECS: KeyValueRow[] = [
    { key: 'frame size', value: '56 cm' },
    { key: 'wheel', value: '28 in' },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
let changes: KeyValueRow[][] = [];

async function make(props: Partial<KeyValueRowsProps> = {}) {
    changes = [];
    render(
        <KeyValueRows
            defaultValue={SPECS}
            label="Specs"
            onValueChange={(next) => changes.push(next)}
            {...props}
        />,
    );
    await settle();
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
const last = () => changes.at(-1)!;
async function type(target: HTMLElement, text: string): Promise<void> {
    await act(async () => {
        fireEvent.change(target, { target: { value: text } });
    });
    await settle();
}
async function click(target: HTMLElement): Promise<void> {
    await act(async () => target.click());
    await settle();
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
        await make();
        await click(byName('Add a row'));
        expect(document.activeElement).toBe(byName('Name, row 3'));
        expect(last()).toEqual(SPECS);
        await type(byName('Value, row 1'), '58 cm');
        expect(last()).toEqual([{ key: 'frame size', value: '58 cm' }, SPECS[1]]);
    });

    it('wires a field error to its control', async () => {
        const validate = (rows: KeyValueRow[]): (RowErrors | undefined)[] =>
            rows.map((row, index) =>
                rows.findIndex((other) => other.key === row.key) !== index
                    ? { fields: { key: 'Each name is used once.' } }
                    : undefined,
            );
        await make({ defaultValue: [SPECS[0]!, { key: 'frame size', value: '58 cm' }], validate });
        const key = byName('Name, row 2');
        expect(key.getAttribute('aria-invalid')).toBe('true');
        expect(document.getElementById(key.getAttribute('aria-describedby')!)!.textContent).toBe(
            'Each name is used once.',
        );
    });

    it('edits as key=value text, and refuses a line without =', async () => {
        await make({ textView: true });
        const text = document.querySelectorAll<HTMLElement>(
            '[data-slot="repeatable-rows-view"] [role="radio"]',
        )[1]!;
        await click(text);
        const area = byName('Specs as text') as HTMLTextAreaElement;
        expect(area.value).toBe('frame size=56 cm\nwheel=28 in');
        await type(area, 'frame size=56 cm\ntyre=40 mm=wide');
        expect(last()).toEqual([
            { key: 'frame size', value: '56 cm' },
            { key: 'tyre', value: '40 mm=wide' },
        ]);
        await type(area, 'frame size=56 cm\nwheel');
        expect(document.querySelector('[role="alert"]')!.textContent).toBe(
            'Line 2: a row needs a = between the name and the value.',
        );
    });

    // Checked by the typecheck gate: an `@ts-expect-error` that stops matching is an error.
    it('takes no server errors, row key, details line or move buttons, which RepeatableRows alone takes', () => {
        const written: Partial<KeyValueRowsProps>[] = [
            // @ts-expect-error — the built-in pair takes no server messages
            { errors: { 0: { fields: { key: 'Taken.' } } } },
            // @ts-expect-error — the built-in pair takes no row key
            { rowKey: (row: KeyValueRow) => row.key },
            // @ts-expect-error — the built-in pair draws no details line
            { renderDetails: () => null },
            // @ts-expect-error — the built-in pair draws no move buttons
            { moveButtons: true },
        ];
        expect(written).toHaveLength(4);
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
        await make({
            textView: true,
            defaultValue: [],
            defaultText: 'frame size',
            onViewChange: (view: string) => views.push(view),
        });
        const area = byName('Specs as text') as HTMLTextAreaElement;
        expect(area.value).toBe('frame size');
        expect(document.querySelector('[role="alert"]')!.textContent).toBe(
            'Line 1: a row needs a = between the name and the value.',
        );
        await type(area, 'frame size=56 cm');
        await click(document.querySelectorAll<HTMLElement>('[role="radio"]')[0]!);
        expect(views).toEqual(['rows']);
        expect((byName('Name, row 1') as HTMLInputElement).value).toBe('frame size');
    });

    it('shows the view the caller holds', async () => {
        const views: string[] = [];
        await make({
            textView: true,
            view: 'text',
            onViewChange: (view: string) => views.push(view),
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
});

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it } from 'vitest';
import { Input } from '../input';
import { RepeatableRows, type RepeatableRowsProps } from './RepeatableRows';
import type { RepeatableRowsColumn, RowErrors } from './types';

interface Part {
    name: string;
    qty: string;
}

const COLUMNS: RepeatableRowsColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'qty', label: 'Quantity', width: '6rem' },
];
const PARTS: Part[] = [
    { name: 'Brake pads', qty: '2' },
    { name: 'Chain', qty: '1' },
    { name: 'Inner tube', qty: '3' },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 5)));
const emitted: Part[][] = [];

function Host({
    start = PARTS,
    ...rowsProps
}: { start?: Part[] } & Partial<RepeatableRowsProps<Part>>) {
    const [value, setValue] = useState(start);
    return (
        <RepeatableRows<Part>
            value={value}
            columns={COLUMNS}
            create={() => ({ name: '', qty: '' })}
            rowLabel={(row) => row.name}
            isEmpty={(row) => row.name === '' && row.qty === ''}
            {...rowsProps}
            onValueChange={(next) => {
                emitted.push(next);
                setValue(next);
            }}
            renderRow={(row, { update, field }) => (
                <>
                    <Input
                        {...field('name')}
                        value={row.name}
                        onValueChange={(name) => update({ ...row, name })}
                    />
                    <Input
                        {...field('qty')}
                        value={row.qty}
                        onValueChange={(qty) => update({ ...row, qty })}
                    />
                </>
            )}
        />
    );
}

async function make(rowsProps: Partial<RepeatableRowsProps<Part>> = {}, start = PARTS) {
    emitted.length = 0;
    const view = render(<Host start={start} {...rowsProps} />);
    await settle();
    return view;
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
const live = () =>
    (document.querySelector('[data-slot="repeatable-rows-live"]')?.textContent ?? '')
        .replaceAll(String.fromCharCode(0xa0), '')
        .trim();
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="repeatable-rows-row"]')];

async function press(target: Element, key: string): Promise<KeyboardEvent> {
    const down = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    await act(async () => {
        target.dispatchEvent(down);
        target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, cancelable: true }));
    });
    await settle();
    return down;
}
async function click(target: Element): Promise<void> {
    await act(async () => (target as HTMLElement).click());
    await settle();
}
async function type(target: HTMLInputElement | HTMLTextAreaElement, text: string): Promise<void> {
    await act(async () => {
        fireEvent.change(target, { target: { value: text } });
    });
    await settle();
}
const focus = (element: HTMLElement) => act(() => element.focus());

describe('RepeatableRows', () => {
    it('draws a group of rows under one grid, with hidden headings', async () => {
        await make();
        const root = document.querySelector<HTMLElement>('[data-slot="repeatable-rows"]')!;
        expect(root.getAttribute('role')).toBe('group');
        const head = document.querySelector<HTMLElement>('[data-slot="repeatable-rows-head"]')!;
        expect(head.getAttribute('aria-hidden')).toBe('true');
        expect(head.textContent).toBe('PartQuantity');
        expect(head.style.gridTemplateColumns).toBe('minmax(0,1fr) 6rem 2rem');
        expect(rows()).toHaveLength(3);
        expect(rows()[1]!.getAttribute('role')).toBe('group');
        expect(rows()[1]!.getAttribute('aria-label')).toBe('Row 2 of 3');
        expect(rows()[1]!.style.gridTemplateColumns).toBe('minmax(0,1fr) 6rem 2rem');
        expect(byName('Part, row 2')).toBeInstanceOf(HTMLInputElement);
    });

    it('takes the name of the field it is in', async () => {
        await make({ 'aria-labelledby': 'parts-label' });
        expect(
            document
                .querySelector('[data-slot="repeatable-rows"]')!
                .getAttribute('aria-labelledby'),
        ).toBe('parts-label');
    });

    it('adds a row, focuses its first control and says so', async () => {
        await make();
        await click(byName('Add a row'));
        expect(rows()).toHaveLength(4);
        expect(document.activeElement).toBe(byName('Part, row 4'));
        expect(live()).toBe('Row 4 added');
        // An empty row stays on screen and out of the value.
        expect(emitted.at(-1)).toEqual(PARTS);
        await type(byName('Part, row 4') as HTMLInputElement, 'Cable');
        expect(emitted.at(-1)).toEqual([...PARTS, { name: 'Cable', qty: '' }]);
    });

    it('keeps an empty row in the value with keepEmpty', async () => {
        await make({ keepEmpty: true });
        await click(byName('Add a row'));
        expect(emitted.at(-1)).toEqual([...PARTS, { name: '', qty: '' }]);
    });

    it('removes a row, names it, and moves the focus to the row that took its place', async () => {
        await make();
        await click(byName('Remove row 2: Chain'));
        expect(emitted.at(-1)).toEqual([PARTS[0], PARTS[2]]);
        expect(live()).toBe('Row 2 removed: Chain');
        expect(document.activeElement).toBe(byName('Remove row 2: Inner tube'));
        await click(byName('Remove row 2: Inner tube'));
        // No row below: the row above.
        expect(document.activeElement).toBe(byName('Remove row 1: Brake pads'));
        await click(byName('Remove row 1: Brake pads'));
        // No row at all: the add button, inside the empty state.
        expect(document.activeElement).toBe(byName('Add a row'));
        const empty = document.querySelector('[data-slot="repeatable-rows-empty"]')!;
        expect(empty.textContent).toContain('No rows yet.');
        expect(empty.contains(byName('Add a row'))).toBe(true);
        expect(document.querySelector('[data-slot="repeatable-rows-head"]')).toBeNull();
    });

    it('holds the fewest and the most, and counts them', async () => {
        await make({ min: 3, max: 4 });
        const removes = [
            ...document.querySelectorAll<HTMLButtonElement>(
                '[data-slot="repeatable-rows-remove"] button',
            ),
        ];
        expect(removes.every((button) => button.disabled)).toBe(true);
        expect(document.querySelector('[data-slot="repeatable-rows-count"]')!.textContent).toBe(
            '3 of 4 (at least 3)',
        );
        await click(byName('Add a row'));
        expect((byName('Add a row') as HTMLButtonElement).disabled).toBe(true);
        expect(document.querySelector('[data-slot="repeatable-rows-count"]')!.textContent).toBe(
            '4 of 4 (at least 3)',
        );
    });

    it('wires a field message and a row message to the controls', async () => {
        const validate = (list: Part[]): (RowErrors | undefined)[] =>
            list.map((row, index) =>
                index === 1
                    ? {
                          row: 'Check this part.',
                          fields: { qty: 'Use a whole number.', name: true },
                      }
                    : undefined,
            );
        await make({ validate }, [PARTS[0]!, { name: 'Chain', qty: 'one' }]);
        const qty = byName('Quantity, row 2');
        expect(qty.getAttribute('aria-invalid')).toBe('true');
        const described = qty.getAttribute('aria-describedby')!.split(' ');
        const texts = described.map((id) => document.getElementById(id)!.textContent);
        expect(texts).toEqual(['Use a whole number.', 'Check this part.']);
        const name = byName('Part, row 2');
        expect(name.getAttribute('aria-invalid')).toBe('true');
        expect(
            name
                .getAttribute('aria-describedby')!
                .split(' ')
                .map((id) => document.getElementById(id)!.textContent),
        ).toEqual(['Check this part.']);
        expect(byName('Part, row 1').hasAttribute('aria-invalid')).toBe(false);
        expect(document.querySelectorAll('[data-slot="repeatable-rows-field-error"]')).toHaveLength(
            1,
        );
    });

    it('re-seeds its rows from a value it did not emit, and not from its own', async () => {
        let own: Part[] = [];
        const props = {
            columns: COLUMNS,
            create: () => ({ name: '', qty: '' }),
            isEmpty: (row: Part) => row.name === '',
            onValueChange: (next: Part[]) => (own = next),
        };
        const view = render(
            <RepeatableRows<Part> value={PARTS} {...props} renderRow={() => null} />,
        );
        await settle();
        await click(byName('Add a row'));
        view.rerender(<RepeatableRows<Part> value={own} {...props} renderRow={() => null} />);
        await settle();
        // Its own value back: the empty draft row stays.
        expect(rows()).toHaveLength(4);
        view.rerender(
            <RepeatableRows<Part> value={[PARTS[0]!]} {...props} renderRow={() => null} />,
        );
        await settle();
        expect(rows()).toHaveLength(1);
    });

    it('moves a row with its handle', async () => {
        await make({ reorder: true });
        const handle = byName('Reorder row 3: Inner tube');
        expect(rows()[0]!.style.gridTemplateColumns).toBe('1.5rem minmax(0,1fr) 6rem 2rem');
        await focus(handle);
        await press(handle, ' ');
        expect(live()).toBe('Inner tube picked up, position 3 of 3.');
        await press(document.activeElement!, 'ArrowUp');
        expect(document.activeElement!.getAttribute('aria-label')).toBe(
            'Reorder row 2: Inner tube',
        );
        expect(emitted).toHaveLength(0);
        await press(document.activeElement!, ' ');
        expect(emitted.at(-1)!.map((part) => part.name)).toEqual([
            'Brake pads',
            'Inner tube',
            'Chain',
        ]);
        expect(live()).toBe('Inner tube dropped at position 2 of 3.');
    });

    it('puts a row back on Escape and consumes it', async () => {
        await make({ reorder: true });
        const handle = byName('Reorder row 1: Brake pads');
        await focus(handle);
        await press(handle, ' ');
        await press(document.activeElement!, 'ArrowDown');
        const escape = await press(document.activeElement!, 'Escape');
        expect(escape.defaultPrevented).toBe(true);
        expect(emitted).toHaveLength(0);
        expect(byName('Reorder row 1: Brake pads')).toBe(document.activeElement);
    });

    it('switches to a text view, keeps unreadable text and locks the rows view', async () => {
        const parse = (text: string) =>
            text.includes('!')
                ? { error: 'Line 1 cannot be read.' }
                : {
                      rows: text
                          .split('\n')
                          .filter(Boolean)
                          .map((line) => ({ name: line, qty: '1' })),
                  };
        const format = (list: Part[]) => list.map((part) => part.name).join('\n');
        await make({ parse, format, label: 'Parts' });
        const view = document.querySelector('[data-slot="repeatable-rows-view"]')!;
        expect(view.querySelector('[role="radiogroup"]')!.getAttribute('aria-label')).toBe(
            'Edit Parts as',
        );
        const [rowsOption, textOption] = [...view.querySelectorAll<HTMLElement>('[role="radio"]')];
        await click(textOption!);
        const text = byName('Parts as text') as HTMLTextAreaElement;
        expect(text.value).toBe('Brake pads\nChain\nInner tube');
        expect(text.className).toContain('font-mono');
        await type(text, 'Saddle\nBell');
        expect(emitted.at(-1)).toEqual([
            { name: 'Saddle', qty: '1' },
            { name: 'Bell', qty: '1' },
        ]);
        await type(text, 'Saddle!');
        expect(text.getAttribute('aria-invalid')).toBe('true');
        const error = document.querySelector('[data-slot="repeatable-rows-text"] [role="alert"]')!;
        expect(error.textContent).toBe('Line 1 cannot be read.');
        expect(text.value).toBe('Saddle!');
        expect((rowsOption as HTMLButtonElement).disabled).toBe(true);
        await type(text, 'Saddle');
        await click(rowsOption!);
        expect(rows()).toHaveLength(1);
        expect((byName('Part, row 1') as HTMLInputElement).value).toBe('Saddle');
    });

    it('draws no view switch without both parse and format', async () => {
        await make({ parse: () => ({ rows: [] }) });
        expect(document.querySelector('[data-slot="repeatable-rows-view"]')).toBeNull();
    });
});

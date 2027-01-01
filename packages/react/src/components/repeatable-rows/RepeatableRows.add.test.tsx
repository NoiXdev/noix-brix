import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RepeatableRows } from './RepeatableRows';

afterEach(cleanup);

const LONG = 'Add front_derailleur_cable_housing_replacement_2026';

function addOf(rows: string[]) {
    const { container } = render(
        <RepeatableRows<string>
            value={rows}
            columns={[{ key: 'part', label: 'Part' }]}
            create={() => ''}
            renderRow={(row) => <span>{row}</span>}
            addLabel={LONG}
        />,
    );
    const slot = container.querySelector<HTMLElement>('[data-slot="repeatable-rows-add"]')!;
    return { slot, button: slot.querySelector('button')! };
}

describe('RepeatableRows add button', () => {
    it.each([
        ['under the rows', ['Chain']],
        ['in the empty state', []],
    ])('wraps a long label inside the width it has, %s', (_where, rows) => {
        const { slot, button } = addOf(rows);
        expect([...slot.classList]).toEqual(expect.arrayContaining(['min-w-0', 'max-w-full']));
        expect([...button.classList]).toEqual(
            expect.arrayContaining(['h-auto', 'max-w-full', 'whitespace-normal', 'wrap-anywhere']),
        );
        expect([...button.classList]).not.toContain('whitespace-nowrap');
        expect(button.textContent).toBe(LONG);
    });

    it('keeps the small button for a short label: at least its 28px, and its type', () => {
        const { button } = addOf(['Chain']);
        expect([...button.classList]).toEqual(
            expect.arrayContaining(['min-h-7', 'px-2.5', 'text-[0.8rem]']),
        );
        expect([...button.classList]).not.toContain('h-7');
        expect(button.dataset.size).toBe('sm');
    });
});

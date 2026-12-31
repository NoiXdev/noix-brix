import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { RepeatableRowsView } from './RepeatableRowsView';

afterEach(cleanup);

describe('the repeatable rows page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<RepeatableRowsView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Bike specs, with a text view',
            'Parts on a job',
            "Parts with a note and the stockroom's answer",
            'A name used twice',
            'No rows yet',
            'A row that must stay',
            'Rows stacked in a narrow field',
            'A visible label',
            'Values that must not show',
            'Add a fitting',
            'A stored text that cannot be read',
            'In a form',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="repeatable-rows"]')).toHaveLength(11);
        expect(
            container.querySelector('[data-slot="repeatable-rows-field-error"]')!.textContent,
        ).toBe('Each name is used once.');
    });

    it('adds a part from its button', () => {
        const { container } = render(<RepeatableRowsView />);
        const parts = container.querySelectorAll('[data-slot="repeatable-rows"]')[1]!;
        fireEvent.click(parts.querySelector('[data-slot="repeatable-rows-add"] button')!);
        expect(parts.querySelectorAll('[data-slot="repeatable-rows-row"]')).toHaveLength(3);
    });

    it('moves a part with its buttons', () => {
        const { container } = render(<RepeatableRowsView />);
        const parts = container.querySelectorAll('[data-slot="repeatable-rows"]')[1]!;
        const pair = parts.querySelector('[data-slot="repeatable-rows-move"]')!;
        fireEvent.click(pair.querySelectorAll('button')[1]!);
        const first = parts.querySelector('[data-slot="repeatable-rows-row"]')!;
        expect(first.querySelector('input')!.value).toBe('Chain');
    });

    it('draws the details and stock answer section', () => {
        const { container } = render(<RepeatableRowsView />);
        const ordered = container.querySelectorAll('[data-slot="repeatable-rows"]')[2]!;
        expect(ordered.querySelectorAll('[data-slot="repeatable-rows-details"]')).toHaveLength(3);
        expect(ordered.querySelector('[aria-label="Fitter’s note, row 3"]')).not.toBeNull();
    });

    it("shows the stockroom's answer after Check stock and hides a row's message once that row is edited", async () => {
        const { container } = render(<RepeatableRowsView />);
        const ordered = container.querySelectorAll('[data-slot="repeatable-rows"]')[2]!;
        expect(ordered.querySelector('[data-slot="repeatable-rows-field-error"]')).toBeNull();
        const check = [...container.querySelectorAll('button')].find(
            (button) => button.textContent === 'Check stock',
        )!;
        await act(async () => check.click());
        expect(
            ordered.querySelector('[data-slot="repeatable-rows-field-error"]')!.textContent,
        ).toBe('Only 2 in stock.');
        expect(
            ordered.querySelector('[data-slot="repeatable-rows-detail-error"]')!.textContent,
        ).toBe('Keep the note under 40 characters.');
        await act(async () => {
            fireEvent.change(ordered.querySelector('[aria-label="Quantity, row 2"]')!, {
                target: { value: '2' },
            });
        });
        expect(ordered.querySelector('[data-slot="repeatable-rows-field-error"]')).toBeNull();
        expect(ordered.querySelector('[data-slot="repeatable-rows-detail-error"]')).not.toBeNull();
    });

    it('names each row’s supplier switch apart', () => {
        const { container } = render(<RepeatableRowsView />);
        const ordered = container.querySelectorAll('[data-slot="repeatable-rows"]')[2]!;
        const names = [...ordered.querySelectorAll('[role="switch"]')].map((control) =>
            container.querySelector(`label[for="${control.id}"]`)!.textContent!.trim(),
        );
        expect(names).toEqual([
            'Order from the supplier, row 1',
            'Order from the supplier, row 2',
            'Order from the supplier, row 3',
        ]);
    });
});

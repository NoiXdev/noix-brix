import { cleanup, fireEvent, render } from '@testing-library/react';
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
            'A name used twice',
            'No rows yet',
            'In a form',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="repeatable-rows"]')).toHaveLength(5);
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
});

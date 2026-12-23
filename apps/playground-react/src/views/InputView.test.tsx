import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { InputView } from './InputView';

afterEach(cleanup);

describe('the input page', () => {
    it('renders its four sections and the family it takes its facts from', () => {
        const { container } = render(<InputView />);

        const text = container.textContent ?? '';
        expect(text).toContain('Every size, every state');
        expect(text).toContain('A filter bar in a card');
        expect(text).toContain('With a label, as a form field');
        expect(text).toContain('In a card, beside a button');
        expect(text).toContain('The entry surface');
    });

    it('draws the real field, in both sizes, and edits it', () => {
        const { container } = render(<InputView />);

        const fields = container.querySelectorAll<HTMLInputElement>('input[data-slot="input"]');
        expect(fields.length).toBeGreaterThan(10);
        expect(container.querySelectorAll('input[data-slot="input"].h-12').length).toBeGreaterThan(
            3,
        );
        const bike = container.querySelector<HTMLInputElement>(
            '[aria-label="Bike, default size"]',
        )!;
        fireEvent.change(bike, { target: { value: 'Tandem' } });
        expect(bike.value).toBe('Tandem');
    });

    it('draws the sm states and the filter bar at 28px', () => {
        const { container } = render(<InputView />);
        const states = container.querySelectorAll('[data-testid="input-sm-states"] input');
        expect(states).toHaveLength(4);
        for (const field of states) {
            expect(field.getAttribute('data-size')).toBe('sm');
            expect(field.classList).toContain('h-7');
        }
        const bar = container.querySelector('[data-testid="input-filter-bar"]')!;
        expect(bar.querySelector('input[data-size="sm"]')).not.toBeNull();
        expect(bar.querySelector('[role="combobox"][data-size="sm"]')).not.toBeNull();
    });
});

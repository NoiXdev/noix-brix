import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { DisclosureView } from './DisclosureView';

afterEach(cleanup);

describe('the disclosure page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<DisclosureView />);
        // `FamilyPage` throws for a family with no generated facts.
        const text = container.textContent ?? '';
        for (const title of [
            'In a card',
            'On the page, alone',
            'Controlled',
            'As a heading',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the four rows of a card, one of them open', () => {
        const { container } = render(<DisclosureView />);
        const rows = [...container.querySelectorAll('[data-slot="card"] [data-slot="disclosure"]')];
        expect(rows).toHaveLength(4);
        expect(rows.filter((row) => row.getAttribute('data-state') === 'open')).toHaveLength(1);
    });

    it('closes the controlled one from inside its panel and returns the focus', () => {
        const { container } = render(<DisclosureView />);
        const buttons = () => [...container.querySelectorAll('button')];
        fireEvent.click(buttons().find((b) => b.textContent === 'Open the notes')!);
        const done = buttons().find((b) => b.textContent === 'Done')!;
        done.focus();
        act(() => done.click());
        const notes = [...container.querySelectorAll('[data-slot="disclosure"]')].find((row) =>
            row.textContent?.includes('Handover notes'),
        )!;
        expect(notes.getAttribute('data-state')).toBe('closed');
        expect(document.activeElement).toBe(
            notes.querySelector('[data-slot="disclosure-trigger"]'),
        );
    });

    it('wraps one button in a heading', () => {
        const { container } = render(<DisclosureView />);
        expect(container.querySelector('h3 [data-slot="disclosure-trigger"]')).not.toBeNull();
    });
});

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FilterBarView } from './FilterBarView';

afterEach(cleanup);

describe('the filter bar page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<FilterBarView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain("The bar in a table's toolbar");
        expect(text).toContain('Nothing filtered');
        expect(text).toContain('Folded, as on a phone');
        expect(
            Array.from(container.querySelectorAll('[role="search"]')).map((bar) =>
                bar.getAttribute('aria-label'),
            ),
        ).toEqual(['Filter jobs', 'Filter parts', 'Filter jobs, folded']);
    });

    it('keeps the count and Reset outside the fold, and opens it onto its pills', () => {
        // jsdom has no matchMedia, so every bar on the page is in its folded form.
        const { container } = render(<FilterBarView />);
        const bar = container.querySelector('[data-slot="filter-bar"]')!;
        const summary = bar.querySelector('[data-slot="filter-bar-summary"]')!;
        expect(summary.querySelector('[data-slot="result-count"]')!.textContent).toBe(
            '12 of 137 jobs',
        );

        const fold = bar.querySelector('[data-slot="filter-bar-fold"]')!;
        expect(fold.getAttribute('aria-label')).toBe('Filter, 4 active');
        fireEvent.click(fold);
        const region = bar.querySelector('[data-slot="filter-bar-region"]')!;
        expect(
            Array.from(region.querySelectorAll('[data-slot="chip-remove"]')).map((b) =>
                b.getAttribute('aria-label'),
            ),
        ).toEqual(['Remove filter Mechanic: Pavel Idris', 'Remove filter Booked: this week']);

        fireEvent.click(summary.querySelector('[data-slot="filter-bar-reset"]')!);
        expect(
            bar.querySelector('[data-slot="filter-bar-fold"]')!.getAttribute('aria-label'),
        ).toBeNull();
        expect(bar.querySelector('[data-slot="result-count"]')).toBeNull();
        expect(bar.querySelector('[data-slot="filter-bar-reset"]')).toBeNull();
    });
});

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AvailabilityGridView } from './AvailabilityGridView';

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

const within = (root: ParentNode, selector: string) => root.querySelector<HTMLElement>(selector)!;
const button = (root: ParentNode, words: string) =>
    [...root.querySelectorAll('button')].find((b) => b.textContent?.trim() === words)!;

describe('the availability grid page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<AvailabilityGridView />);
        const text = container.textContent ?? '';
        for (const title of [
            'One day',
            'Several days',
            'A wider hour',
            'Without its toolbar',
            'Benches, a closed morning and an overlap',
            'A month in day columns',
            'A month with labels and marks',
            'A week that opens at today',
            'A month under a row of notices',
            'On a phone',
            'Rows that show no blocks',
            'Read-only, disabled and invalid',
            'No one added yet',
            'Beside a subject field',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(container.querySelectorAll('[data-slot="availability-grid"]')).toHaveLength(19);
    });

    it('prints the summary and moves the range to the suggestion', async () => {
        const { container } = render(<AvailabilityGridView />);
        const day = within(container, '[data-testid="availability-grid-day"]');
        expect(within(day, '[data-slot="availability-grid-summary"]').textContent).toContain(
            '2 free, 1 busy, 1 tentative, 1 not shown',
        );
        fireEvent.click(button(day, 'Use this time'));
        await act(async () => {});
        expect(within(day, '[data-slot="availability-grid-band"]').textContent).toBe('13:00–14:00');
        expect(within(day, '[data-slot="availability-grid-summary"]').textContent).toContain(
            '4 free, 0 busy, 0 tentative, 1 not shown',
        );
        expect(container.textContent).toContain('Suggestion used: 2026-12-10T13:00:00+01:00');
    });

    it('draws three days, the phone and the rows that show no blocks', () => {
        const { container } = render(<AvailabilityGridView />);
        const days = within(container, '[data-testid="availability-grid-days"]');
        expect(within(days, '[data-slot="availability-grid-title"]').textContent).toBe(
            'Thursday, 10 December 2026 – Saturday, 12 December 2026',
        );
        const phone = within(container, '[data-testid="availability-grid-phone"]');
        expect(phone.dataset.layout).toBe('compact');
        expect(phone.querySelector('[data-slot="availability-grid-controls"]')).not.toBeNull();
        const states = within(container, '[data-testid="availability-grid-states"]');
        expect(
            [...states.querySelectorAll<HTMLElement>('[data-slot="availability-grid-row"]')].map(
                (row) => row.dataset.access,
            ),
        ).toEqual(['loading', 'error', 'no-permission']);
        fireEvent.click(button(states, 'Try again'));
        expect(container.textContent).toContain('Last retry: lea');
        const readOnly = within(container, '[data-testid="availability-grid-read-only"]');
        expect(readOnly.querySelector('[data-slot="availability-grid-draft"]')).toBeNull();
    });

    it('marks the overlap, says a press on a bench and draws the month', () => {
        const { container } = render(<AvailabilityGridView />);
        const benches = within(container, '[data-testid="availability-grid-benches"]');
        expect(within(benches, '[data-slot="availability-grid-conflict"]').textContent).toBe(
            'Overlaps Frame alignment #1041 (Bench 1) and more: 1',
        );
        expect(benches.querySelectorAll('[data-slot="availability-grid-closure"]')).toHaveLength(1);
        const month = within(container, '[data-testid="availability-grid-month"]');
        expect(within(month, '[data-slot="availability-grid-title"]').textContent).toBe(
            'December 2026',
        );
        const days = [...month.querySelectorAll<HTMLElement>('[role="gridcell"]')];
        expect(days).toHaveLength(62);
        expect(days[23]!.dataset.state).toBe('closed');
        expect(days[13]!.dataset.state).toBe('busy');
        fireEvent.click(days[9]!);
        expect(container.textContent).toContain('Created: bench-1 at 2026-12-10T08:00:00+01:00');
        // The 15th holds three bookings: its first and +2.
        expect(
            days[14]!.querySelectorAll('[data-slot="availability-grid-day-entry"]'),
        ).toHaveLength(1);
        expect(within(days[14]!, '[data-slot="availability-grid-day-more"]').textContent).toBe(
            '+2',
        );
        fireEvent.click(within(days[9]!, '[data-slot="availability-grid-day-entry"]'));
        expect(container.textContent).toContain(
            'Opened: Bench 1, 2026-12-10T10:00:00+01:00 to 2026-12-10T11:00:00+01:00',
        );
        const labelled = within(container, '[data-testid="availability-grid-month-labelled"]');
        const marked = [...labelled.querySelectorAll<HTMLElement>('[role="gridcell"]')];
        // The respray's second day prints cont.; the 15th fits its four bookings in four places.
        expect(marked[8]!.textContent).toContain('cont.');
        expect(
            marked[14]!.querySelectorAll('[data-slot="availability-grid-day-entry"]'),
        ).toHaveLength(4);
        expect(
            marked[16]!.querySelector('[data-slot="availability-grid-day-mark"]'),
        ).not.toBeNull();
        const phone = within(container, '[data-testid="availability-grid-phone"]');
        const bars = [
            ...phone.querySelectorAll<HTMLElement>('[data-slot="availability-grid-block"]'),
        ];
        expect(bars.every((bar) => bar.tagName === 'BUTTON')).toBe(true);
        expect(bars.filter((bar) => bar.tabIndex === 0)).toHaveLength(1);
    });
});

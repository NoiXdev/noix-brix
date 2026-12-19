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
            'On a phone',
            'Rows that show no blocks',
            'Read-only, disabled and invalid',
            'No one added yet',
            'Beside a subject field',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(container.querySelectorAll('[data-slot="availability-grid"]')).toHaveLength(9);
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
});

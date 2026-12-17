import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MonthNavigatorView } from './MonthNavigatorView';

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

describe('the month navigator page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<MonthNavigatorView />);
        const text = container.textContent ?? '';
        for (const title of [
            'With marks',
            'Week numbers',
            'Large',
            'Bounded',
            'Navigation only',
            'In a navigation column',
            'Beside the calendar view',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(container.querySelectorAll('[data-slot="month-navigator"]')).toHaveLength(7);
    });

    it('marks the bench days and bands the week the calendar view shows', () => {
        const { container } = render(<MonthNavigatorView />);
        const marked = container.querySelector('[data-testid="month-navigator-marks"]')!;
        expect(
            marked.querySelectorAll('[data-slot="month-navigator-mark"]').length,
        ).toBeGreaterThan(0);
        const paired = container.querySelector('[data-testid="month-navigator-paired"]')!;
        const band = () =>
            [...paired.querySelectorAll('[data-slot="month-navigator-day"]')]
                .filter((day) => day.classList.contains('bg-muted'))
                .map((day) => day.getAttribute('data-day'));
        // The selected day keeps its fill inside the band.
        expect(band()).toEqual([
            '2026-12-07',
            '2026-12-08',
            '2026-12-10',
            '2026-12-11',
            '2026-12-12',
            '2026-12-13',
        ]);
        fireEvent.click(paired.querySelector('[data-day="2026-12-16"]')!);
        expect(band()[0]).toBe('2026-12-14');
    });

    it('asks for a day in the navigation-only demo and fills nothing', () => {
        const { container } = render(<MonthNavigatorView />);
        const only = container.querySelector('[data-testid="month-navigator-navigation-only"]')!;
        fireEvent.click(only.querySelector('[data-day="2026-12-16"]')!);
        expect(only.querySelectorAll('[aria-selected="true"]')).toHaveLength(0);
        expect(container.textContent).toContain('Last day asked for: 2026-12-16');
    });
});

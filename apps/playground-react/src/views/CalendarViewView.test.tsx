import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarViewView } from './CalendarViewView';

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

describe('the calendar view page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<CalendarViewView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Month',
            'Week',
            'Agenda with status badges',
            'An empty week',
            'Sunday first',
            'Beside a date field',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the three views, the badges and the empty week', () => {
        const { container } = render(<CalendarViewView />);
        const views = [...container.querySelectorAll('[data-slot="calendar-view"]')];
        expect(views.map((v) => v.getAttribute('data-view'))).toEqual([
            'month',
            'week',
            'agenda',
            'agenda',
            'month',
            'month',
        ]);
        expect(container.textContent).toContain('On the bench');
        expect(container.textContent).toContain('Nothing planned');
        expect(views[4]!.querySelector('[role="columnheader"]')!.textContent).toBe('Sun');
    });

    it('lets every demo switch its view and move its range', () => {
        const { container } = render(<CalendarViewView />);
        const calendars = () => [...container.querySelectorAll('[data-slot="calendar-view"]')];
        const title = (index: number) =>
            calendars()[index]!.querySelector('[data-slot="calendar-view-title"]')!.textContent;
        for (const index of [1, 2, 3, 4]) {
            const before = title(index);
            fireEvent.click(calendars()[index]!.querySelector('[aria-label^="Next"]')!);
            expect(title(index)).not.toBe(before);
            fireEvent.click(
                calendars()[index]!.querySelector('[data-testid="calendar-view-switch-week"]')!,
            );
            expect(calendars()[index]!.getAttribute('data-view')).toBe('week');
        }
    });
});

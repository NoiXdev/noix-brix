import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CalendarViewView } from './CalendarViewView';

// The package says a mapped colour once per process, so the whole file's warnings are kept.
const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
afterAll(() => warn.mockRestore());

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
            'Linked jobs with their bench',
            'On a phone',
            'An empty week',
            'Sunday first',
            'Beside a date field',
            'Colour tones',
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
            'month',
            'month',
            'agenda',
            'month',
            'month',
            'month',
            'week',
        ]);
        expect(container.textContent).toContain('On the bench');
        expect(container.textContent).toContain('Nothing planned');
        expect(views[6]!.querySelector('[role="columnheader"]')!.textContent).toBe('Sun');
    });

    it('lets every demo switch its view and move its range', () => {
        const { container } = render(<CalendarViewView />);
        const calendars = () => [...container.querySelectorAll('[data-slot="calendar-view"]')];
        const title = (index: number) =>
            calendars()[index]!.querySelector('[data-slot="calendar-view-title"]')!.textContent;
        for (const index of [1, 2, 5, 6]) {
            const before = title(index);
            fireEvent.click(calendars()[index]!.querySelector('[aria-label^="Next"]')!);
            expect(title(index)).not.toBe(before);
            fireEvent.click(
                calendars()[index]!.querySelector('[data-testid="calendar-view-switch-week"]')!,
            );
            expect(calendars()[index]!.getAttribute('data-view')).toBe('week');
        }
    });

    it("draws the compact week with the respray's last part on the chosen day", () => {
        const { getByTestId } = render(<CalendarViewView />);
        const phone = getByTestId('calendar-phone');
        expect(phone.querySelector('[data-slot="calendar-view-strip"]')).not.toBeNull();
        expect(
            phone
                .querySelector('[data-slot="calendar-view-strip-day"][aria-pressed="true"]')!
                .getAttribute('data-day'),
        ).toBe('2026-12-10');
        const respray = phone.querySelector<HTMLElement>(
            '[data-slot="calendar-view-event"][data-event="respray"]',
        )!;
        expect(respray.textContent).toContain('00:00–11:00');
    });

    it('draws the linked month with every booking and its bench', () => {
        const { getByTestId } = render(<CalendarViewView />);
        const linked = getByTestId('calendar-linked');
        expect(linked.querySelector('[data-slot="calendar-view-more"]')).toBeNull();
        const job = linked.querySelector<HTMLElement>(
            'a[href$="/jobs/w-1042"][data-slot="calendar-view-event"]',
        )!;
        expect(job.getAttribute('aria-label')).toMatch(/, Bench 2$/);
        expect(job.textContent).toContain('Wheel build #1042 · Bench 2');
        expect(
            linked.querySelectorAll('[data-day="2026-12-09"] [data-slot="calendar-view-event"]'),
        ).toHaveLength(4);
        fireEvent.click(job);
        expect(linked.parentElement!.textContent).toContain('Last route: /jobs/w-1042');
    });

    it('draws the job categories in colour tones in a month and a week', () => {
        const { container } = render(<CalendarViewView />);
        const month = container.querySelector('[data-testid="calendar-colour-month"]')!;
        const week = container.querySelector('[data-testid="calendar-colour-week"]')!;
        expect(month.getAttribute('data-view')).toBe('month');
        expect(week.getAttribute('data-view')).toBe('week');
        for (const view of [month, week]) {
            const drawn = [...view.querySelectorAll('[data-slot="calendar-view-event"]')];
            expect(drawn.length).toBeGreaterThan(0);
            for (const event of drawn) expect(event.getAttribute('data-tone')).toBe('colour');
        }
        // The frame repair runs from Tuesday into Wednesday, its edge on the first day.
        const frame = month.querySelectorAll('[data-event="cat-frame"]');
        expect(frame).toHaveLength(2);
        expect(frame[0]!.classList).toContain('dark:border-s-(color:--brix-tone-edge-dark)');
        expect(week.querySelectorAll('[data-kind="block"]')).toHaveLength(4);
        const said = warn.mock.calls
            .map((call: unknown[]) => String(call[0]))
            .filter((message) => message.startsWith('[brix]'));
        expect(said).toHaveLength(1);
        expect(said[0]).toContain('"oklch(0.72 0.3 145)" is outside sRGB');
    });
});

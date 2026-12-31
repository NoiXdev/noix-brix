import { act, cleanup, fireEvent, render } from '@testing-library/react';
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
            'Day header and details',
            'A day header that grows',
            'On a wall',
            'Editing',
            'An agenda over a month',
            'A press on a day starts a job',
            'Three days of the bench',
            'Three lines: the job, its time and bench, its note',
            'Taller hours: a one-hour job with its bench',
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
            'month',
            'month',
            'week',
            'workweek',
            'days',
            'workweek',
            'agenda',
            'month',
            'days',
            'month',
            'workweek',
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

    it('draws the day headers and the details on one or two lines', () => {
        const { container } = render(<CalendarViewView />);
        const block = container.querySelector('[data-testid="calendar-details"]')!;
        expect(block.getAttribute('data-lines')).toBe('2');
        const parts = block.querySelector(
            '[data-day="2026-12-10"] [data-slot="calendar-view-day-header"]',
        )!;
        expect(parts.textContent).toBe('Parts day');
        expect(
            block.querySelector('[data-day="2026-12-10"]')!.getAttribute('aria-describedby'),
        ).toBe(parts.id);
        expect(block.querySelector('[data-day="2026-12-12"]')!.textContent).toContain(
            'Bench closed',
        );
        const wheel = block.querySelector('[data-event="wheel"]')!;
        expect(wheel.getAttribute('aria-label')).toContain('Wheel build #1042, Bench 2');
        expect(wheel.textContent).toContain('· Bench 2');
        fireEvent.click(container.querySelector('[data-testid="calendar-lines-1"]')!);
        expect(block.hasAttribute('data-lines')).toBe(false);
    });

    it('grows the day header in the month, the work week and the agenda', async () => {
        const { container } = render(<CalendarViewView />);
        const block = container.querySelector<HTMLElement>('[data-testid="calendar-grow"]')!;
        // The month: Wednesday's header, its cell a subgrid of the week row that sizes its head.
        const wednesday = block.querySelector('[data-day="2026-12-09"]')!;
        expect(wednesday.querySelector('[data-slot="calendar-view-day-header"]')!.textContent).toBe(
            'Workshop closed from 15:00 for the stock count',
        );
        expect(wednesday.classList).toContain('grid-rows-subgrid');
        expect(wednesday.parentElement!.getAttribute('data-slot')).toBe('calendar-view-week');
        // The work week: the heads read the measured height, 52px at the least.
        fireEvent.click(block.querySelector('[data-testid="calendar-view-switch-workweek"]')!);
        expect(block.style.getPropertyValue('--brix-calendar-head')).toBe('52px');
        expect(block.querySelector('[data-kind="column"]')!.classList).toContain('wrap-anywhere');
        // The agenda: a line of its own beneath the day's heading, which it describes.
        fireEvent.click(block.querySelector('[data-testid="calendar-view-switch-agenda"]')!);
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        const note = [...block.querySelectorAll('[data-slot="calendar-view-day-header"]')].find(
            (box) => box.textContent === 'Open 10:00 to 14:00 only',
        )!;
        expect(note.previousElementSibling!.getAttribute('aria-describedby')).toBe(note.id);
    });

    it('draws the wall: the week, the work week and a narrow box right to left', () => {
        const { container } = render(<CalendarViewView />);
        const block = container.querySelector('[data-testid="calendar-wall"]')!;
        const week = block.querySelector('[data-testid="calendar-wall-week"]')!;
        expect(week.getAttribute('data-layout')).toBe('wall');
        expect(week.querySelectorAll('[data-slot="calendar-view-wall-day"]')).toHaveLength(7);
        expect(week.querySelector('[data-slot="calendar-view-toolbar"]')).toBeNull();
        expect(block.querySelectorAll('button, a')).toHaveLength(0);
        expect(week.querySelector('[data-today]')!.getAttribute('data-day')).toBe('2026-12-09');
        expect(
            week.querySelector('[data-day="2026-12-09"] [data-slot="calendar-view-day-header"]')!
                .textContent,
        ).toBe('Workshop closed from 15:00 for the stock count');
        expect(
            block.querySelectorAll(
                '[data-testid="calendar-wall-work"] [data-slot="calendar-view-wall-day"]',
            ),
        ).toHaveLength(5);
        const narrow = block.querySelector('[data-testid="calendar-wall-narrow"]')!;
        expect(narrow.parentElement!.getAttribute('dir')).toBe('rtl');
        expect(narrow.querySelectorAll('[data-slot="calendar-view-wall-day"]')).toHaveLength(3);
    });

    it('lists every day of December that has a booking in the month agenda', () => {
        const { container } = render(<CalendarViewView />);
        const agenda = container.querySelector('[data-testid="calendar-month-agenda"]')!;
        const title = () => agenda.querySelector('[data-slot="calendar-view-title"]')!.textContent;
        expect(title()).toBe('December 2026');
        const days = [...agenda.querySelectorAll('[data-slot="calendar-view-agenda-day"]')].map(
            (day) => day.getAttribute('data-day'),
        );
        expect(days[0]).toBe('2026-12-08');
        expect(days).toContain('2026-12-16');
        expect(days).toContain('2026-12-24');
        fireEvent.click(agenda.querySelector('[aria-label="Next month"]')!);
        expect(title()).toBe('January 2027');
    });

    it('starts a new job on the day pressed', () => {
        const { container } = render(<CalendarViewView />);
        const month = container.querySelector('[data-testid="calendar-new-job"]')!;
        fireEvent.click(
            month.querySelector('[data-slot="calendar-view-day"][data-day="2026-12-17"]')!,
        );
        expect(container.querySelector('[data-testid="calendar-new-job-log"]')!.textContent).toBe(
            'New job on: 2026-12-17',
        );
    });

    it('draws three days of hours and moves them by three', () => {
        const { container } = render(<CalendarViewView />);
        const span = container.querySelector('[data-testid="calendar-span"]')!;
        const columns = () =>
            [...span.querySelectorAll('[data-slot="calendar-view-day"]')].map((day) =>
                day.getAttribute('data-day'),
            );
        expect(columns()).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
        fireEvent.click(span.querySelector('[aria-label="Next days"]')!);
        expect(columns()).toEqual(['2026-12-12', '2026-12-13', '2026-12-14']);
    });

    it('draws a job on three lines: its title, its time and bench, its note', () => {
        const { container } = render(<CalendarViewView />);
        const wheel = container.querySelector(
            '[data-testid="calendar-notes"] [data-slot="calendar-view-event"][data-event="wheel"]',
        )!;
        expect(wheel.getAttribute('data-lines')).toBe('3');
        expect([...wheel.children].slice(1).map((line) => line.textContent)).toEqual([
            'Wheel build #1042',
            '11:30–13:00 · Bench 2',
            'Spokes arrive at 11:00',
        ]);
    });

    it('gives a one-hour job its bench at 56px an hour and takes it away at 40', () => {
        const { container, getByTestId } = render(<CalendarViewView />);
        const job = () =>
            container.querySelector(
                '[data-testid="calendar-hour-height"] [data-slot="calendar-view-event"][data-event="brakes"]',
            )!;
        expect(job().textContent).toContain('Bench 1');
        fireEvent.click(getByTestId('calendar-hour-height-40'));
        expect(job().textContent).toContain('10:00–11:00');
        expect(job().textContent).not.toContain('Bench 1');
    });

    it('edits week 50 by keyboard, keeps the cancelled service still and logs the change', () => {
        const { container } = render(<CalendarViewView />);
        const root = container.querySelector('[data-testid="calendar-edit"]')!;
        expect(root.getAttribute('data-view')).toBe('workweek');
        const blockOf = (id: string) =>
            root.querySelector<HTMLElement>(
                `[data-slot="calendar-view-event"][data-kind="block"][data-event="${id}"]`,
            )!;
        expect(blockOf('ride').getAttribute('data-state')).toBe('tentative');
        expect(blockOf('ride').querySelector('[data-slot="calendar-view-grip"]')).not.toBeNull();
        expect(blockOf('svc-ida').getAttribute('data-state')).toBe('cancelled');
        expect(blockOf('svc-ida').querySelector('[data-slot="calendar-view-grip"]')).toBeNull();
        const send = (name: string) =>
            act(() => {
                document.activeElement!.dispatchEvent(
                    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
                );
            });
        act(() => blockOf('brakes').focus());
        send(' ');
        send('ArrowDown');
        send(' ');
        expect(container.querySelector('[data-testid="calendar-edit-log"]')!.textContent).toBe(
            'Last change: move by key: Brake bleed #1045, 2026-12-10T10:15:00+01:00 to 2026-12-10T11:15:00+01:00',
        );
        expect(blockOf('brakes').textContent).toContain('10:15');
        fireEvent.click(
            container.querySelector('[data-testid="calendar-editing"] [role="switch"]')!,
        );
        expect(root.querySelector('[data-slot="calendar-view-grip"]')).toBeNull();
    });
});

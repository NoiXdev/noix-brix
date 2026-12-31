import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import CalendarViewView from './CalendarViewView.vue';

enableAutoUnmount(afterEach);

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
    vi.unstubAllGlobals();
});

describe('the calendar view page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('calendar-view');
        const text = page.text();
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

    it('draws the three views, the badges and the empty week', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();

        const views = page
            .findAll('[data-slot="calendar-view"]')
            .map((v) => v.attributes('data-view'));
        expect(views).toEqual([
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
        expect(page.text()).toContain('On the bench');
        expect(page.text()).toContain('Nothing planned');
        const sunday = page.findAll('[data-slot="calendar-view"]')[6]!;
        expect(sunday.find('[role="columnheader"]').text()).toBe('Sun');
    });

    it('lets every demo switch its view and move its range', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const calendars = () => page.findAll('[data-slot="calendar-view"]');
        for (const index of [1, 2, 5, 6]) {
            const before = calendars()[index]!.get('[data-slot="calendar-view-title"]').text();
            await calendars()[index]!.get('[aria-label^="Next"]').trigger('click');
            await flushPromises();
            expect(calendars()[index]!.get('[data-slot="calendar-view-title"]').text()).not.toBe(
                before,
            );
            await calendars()
                [index]!.get('[data-testid="calendar-view-switch-week"]')
                .trigger('click');
            await flushPromises();
            expect(calendars()[index]!.attributes('data-view')).toBe('week');
        }
    });

    it("draws the compact week with the respray's last part on the chosen day", async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const phone = page.get('[data-testid="calendar-phone"]');
        expect(phone.find('[data-slot="calendar-view-strip"]').exists()).toBe(true);
        expect(
            phone
                .get('[data-slot="calendar-view-strip-day"][aria-pressed="true"]')
                .attributes('data-day'),
        ).toBe('2026-12-10');
        const respray = phone.get('[data-slot="calendar-view-event"][data-event="respray"]');
        expect(respray.text()).toContain('00:00–11:00');
    });

    it('draws the linked month with every booking and its bench', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const linked = page.get('[data-testid="calendar-linked"]');
        expect(linked.find('[data-slot="calendar-view-more"]').exists()).toBe(false);
        const job = linked.get('a[href$="/jobs/w-1042"][data-slot="calendar-view-event"]');
        expect(job.attributes('aria-label')).toMatch(/, Bench 2$/);
        expect(job.text()).toContain('Wheel build #1042 · Bench 2');
        expect(
            linked.findAll('[data-day="2026-12-09"] [data-slot="calendar-view-event"]'),
        ).toHaveLength(4);
    });

    it('draws the job categories in colour tones in a month and a week', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const month = page.get('[data-testid="calendar-colour-month"]');
        const week = page.get('[data-testid="calendar-colour-week"]');
        expect(month.attributes('data-view')).toBe('month');
        expect(week.attributes('data-view')).toBe('week');
        for (const view of [month, week]) {
            const drawn = view.findAll('[data-slot="calendar-view-event"]');
            expect(drawn.length).toBeGreaterThan(0);
            for (const event of drawn) expect(event.attributes('data-tone')).toBe('colour');
        }
        // The frame repair runs from Tuesday into Wednesday, its edge on the first day.
        const frame = month.findAll('[data-event="cat-frame"]');
        expect(frame).toHaveLength(2);
        expect(frame[0]!.classes()).toContain('dark:border-s-(color:--brix-tone-edge-dark)');
        expect(week.findAll('[data-kind="block"]').length).toBe(4);
        const said = warn.mock.calls
            .map((call) => String(call[0]))
            .filter((message) => message.startsWith('[brix]'));
        expect(said).toHaveLength(1);
        expect(said[0]).toContain('"oklch(0.72 0.3 145)" is outside sRGB');
    });

    it('draws the day headers and the details on one or two lines', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const block = page.get('[data-testid="calendar-details"]');
        expect(block.attributes('data-lines')).toBe('2');
        const parts = block.get('[data-day="2026-12-10"] [data-slot="calendar-view-day-header"]');
        expect(parts.text()).toBe('Parts day');
        expect(block.get('[data-day="2026-12-10"]').attributes('aria-describedby')).toBe(
            parts.attributes('id'),
        );
        expect(block.get('[data-day="2026-12-12"]').text()).toContain('Bench closed');
        const wheel = block.get('[data-event="wheel"]');
        expect(wheel.attributes('aria-label')).toContain('Wheel build #1042, Bench 2');
        expect(wheel.text()).toContain('· Bench 2');
        await page.get('[data-testid="calendar-lines-1"]').trigger('click');
        await flushPromises();
        expect(block.attributes('data-lines')).toBeUndefined();
    });

    it('grows the day header in the month, the work week and the agenda', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const block = page.get('[data-testid="calendar-grow"]');
        // The month: Wednesday's header, its cell a subgrid of the week row that sizes its head.
        const wednesday = block.get('[data-day="2026-12-09"]');
        expect(wednesday.get('[data-slot="calendar-view-day-header"]').text()).toBe(
            'Workshop closed from 15:00 for the stock count',
        );
        expect(wednesday.classes()).toContain('grid-rows-subgrid');
        expect(wednesday.element.parentElement!.getAttribute('data-slot')).toBe(
            'calendar-view-week',
        );
        // The work week: the heads read the measured height, 52px at the least.
        await block.get('[data-testid="calendar-view-switch-workweek"]').trigger('click');
        await flushPromises();
        expect((block.element as HTMLElement).style.getPropertyValue('--brix-calendar-head')).toBe(
            '52px',
        );
        expect(block.find('[data-kind="column"]').classes()).toContain('wrap-anywhere');
        // The agenda: a line of its own beneath the day's heading, which it describes.
        await block.get('[data-testid="calendar-view-switch-agenda"]').trigger('click');
        await flushPromises();
        const note = block
            .findAll('[data-slot="calendar-view-day-header"]')
            .find((box) => box.text() === 'Open 10:00 to 14:00 only')!;
        const heading = note.element.previousElementSibling!;
        expect(heading.getAttribute('aria-describedby')).toBe(note.attributes('id'));
    });

    it('draws the wall: the week, the work week and a narrow box right to left', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const block = page.get('[data-testid="calendar-wall"]');
        const week = block.get('[data-testid="calendar-wall-week"]');
        expect(week.attributes('data-layout')).toBe('wall');
        expect(week.findAll('[data-slot="calendar-view-wall-day"]')).toHaveLength(7);
        expect(week.find('[data-slot="calendar-view-toolbar"]').exists()).toBe(false);
        expect(block.findAll('button, a')).toHaveLength(0);
        expect(week.get('[data-today]').attributes('data-day')).toBe('2026-12-09');
        expect(
            week.get('[data-day="2026-12-09"] [data-slot="calendar-view-day-header"]').text(),
        ).toBe('Workshop closed from 15:00 for the stock count');
        expect(
            block
                .get('[data-testid="calendar-wall-work"]')
                .findAll('[data-slot="calendar-view-wall-day"]'),
        ).toHaveLength(5);
        const narrow = block.get('[data-testid="calendar-wall-narrow"]');
        expect(narrow.element.parentElement!.getAttribute('dir')).toBe('rtl');
        expect(narrow.findAll('[data-slot="calendar-view-wall-day"]')).toHaveLength(3);
    });

    it('lists every day of December that has a booking in the month agenda', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const agenda = page.get('[data-testid="calendar-month-agenda"]');
        expect(agenda.get('[data-slot="calendar-view-title"]').text()).toBe('December 2026');
        const days = agenda
            .findAll('[data-slot="calendar-view-agenda-day"]')
            .map((day) => day.attributes('data-day'));
        expect(days[0]).toBe('2026-12-08');
        expect(days).toContain('2026-12-16');
        expect(days).toContain('2026-12-24');
        await agenda.get('[aria-label="Next month"]').trigger('click');
        await flushPromises();
        expect(agenda.get('[data-slot="calendar-view-title"]').text()).toBe('January 2027');
    });

    it('starts a new job on the day pressed', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const month = page.get('[data-testid="calendar-new-job"]');
        await month.get('[data-slot="calendar-view-day"][data-day="2026-12-17"]').trigger('click');
        await flushPromises();
        expect(page.get('[data-testid="calendar-new-job-log"]').text()).toBe(
            'New job on: 2026-12-17',
        );
    });

    it('draws three days of hours and moves them by three', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const span = page.get('[data-testid="calendar-span"]');
        const columns = () =>
            span
                .findAll('[data-slot="calendar-view-day"]')
                .map((day) => day.attributes('data-day'));
        expect(columns()).toEqual(['2026-12-09', '2026-12-10', '2026-12-11']);
        await span.get('[aria-label="Next days"]').trigger('click');
        await flushPromises();
        expect(columns()).toEqual(['2026-12-12', '2026-12-13', '2026-12-14']);
    });

    it('draws a job on three lines: its title, its time and bench, its note', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const wheel = page.get(
            '[data-testid="calendar-notes"] [data-slot="calendar-view-event"][data-event="wheel"]',
        );
        expect(wheel.attributes('data-lines')).toBe('3');
        expect(
            wheel
                .findAll('span')
                .slice(1)
                .map((line) => line.text()),
        ).toEqual(['Wheel build #1042', '11:30–13:00 · Bench 2', 'Spokes arrive at 11:00']);
    });

    it('gives a one-hour job its bench at 56px an hour and takes it away at 40', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const job = () =>
            page.get(
                '[data-testid="calendar-hour-height"] [data-slot="calendar-view-event"][data-event="brakes"]',
            );
        expect(job().text()).toContain('Bench 1');
        await page.get('[data-testid="calendar-hour-height-40"]').trigger('click');
        expect(job().text()).toContain('10:00–11:00');
        expect(job().text()).not.toContain('Bench 1');
    });

    it('edits week 50 by keyboard, keeps the cancelled service still and logs the change', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const root = page.get('[data-testid="calendar-edit"]');
        expect(root.attributes('data-view')).toBe('workweek');
        const blockOf = (id: string) =>
            root.element.querySelector<HTMLElement>(
                `[data-slot="calendar-view-event"][data-kind="block"][data-event="${id}"]`,
            )!;
        expect(blockOf('ride').getAttribute('data-state')).toBe('tentative');
        expect(blockOf('ride').querySelector('[data-slot="calendar-view-grip"]')).not.toBeNull();
        expect(blockOf('svc-ida').getAttribute('data-state')).toBe('cancelled');
        expect(blockOf('svc-ida').querySelector('[data-slot="calendar-view-grip"]')).toBeNull();
        const send = async (name: string) => {
            document.activeElement!.dispatchEvent(
                new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
            );
            await flushPromises();
        };
        blockOf('brakes').focus();
        await send(' ');
        await send('ArrowDown');
        await send(' ');
        expect(page.get('[data-testid="calendar-edit-log"]').text()).toBe(
            'Last change: move by key: Brake bleed #1045, 2026-12-10T10:15:00+01:00 to 2026-12-10T11:15:00+01:00',
        );
        expect(blockOf('brakes').textContent).toContain('10:15');
        await page.get('[data-testid="calendar-editing"] [role="switch"]').trigger('click');
        await flushPromises();
        expect(root.element.querySelector('[data-slot="calendar-view-grip"]')).toBeNull();
    });
});

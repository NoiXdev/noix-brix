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
});

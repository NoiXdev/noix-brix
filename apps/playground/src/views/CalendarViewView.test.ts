import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import CalendarViewView from './CalendarViewView.vue';

enableAutoUnmount(afterEach);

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
            'An empty week',
            'Sunday first',
            'Beside a date field',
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
        expect(views).toEqual(['month', 'week', 'agenda', 'month', 'agenda', 'month', 'month']);
        expect(page.text()).toContain('On the bench');
        expect(page.text()).toContain('Nothing planned');
        const sunday = page.findAll('[data-slot="calendar-view"]')[5]!;
        expect(sunday.find('[role="columnheader"]').text()).toBe('Sun');
    });

    it('lets every demo switch its view and move its range', async () => {
        const page = mount(CalendarViewView, { attachTo: document.body });
        await flushPromises();
        const calendars = () => page.findAll('[data-slot="calendar-view"]');
        for (const index of [1, 2, 4, 5]) {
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
});

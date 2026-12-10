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
        expect(views).toEqual(['month', 'week', 'agenda', 'agenda', 'month', 'month']);
        expect(page.text()).toContain('On the bench');
        expect(page.text()).toContain('Nothing planned');
        const sunday = page.findAll('[data-slot="calendar-view"]')[4]!;
        expect(sunday.find('[role="columnheader"]').text()).toBe('Sun');
    });
});

import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { nextTick } from 'vue';
import CalendarView from './CalendarView.vue';
import type { CalendarEvent } from './calendarEvent';

const NOW = '2026-12-09T10:40:00Z';

const events: CalendarEvent[] = [
    { id: 'a', title: 'Service, Mara Linden', start: '2026-12-09T09:00:00Z' },
    { id: 'b', title: 'Brake bleed #1045', start: '2026-12-11T14:00:00Z' },
];

let wrapper: VueWrapper | undefined;

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}) {
    wrapper = mount(CalendarView, {
        props: { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09', ...props },
        attachTo: document.body,
    });
    return wrapper;
}

const options = () =>
    [...document.querySelectorAll<HTMLElement>('[data-testid^="calendar-view-switch-"]')].map(
        (option) => option.textContent?.trim(),
    );
const columns = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="calendar-view-day"]')].map((column) =>
        column.getAttribute('data-day'),
    );
const grid = () => document.querySelector<HTMLElement>('[data-slot="calendar-view-grid"]')!;
const key = async (w: VueWrapper, day: string, k: string) => {
    await w
        .get(`[data-slot="calendar-view-day"][data-day="${day}"]`)
        .trigger('keydown', { key: k });
    await nextTick();
    await nextTick();
};

describe('CalendarView, the day and work-week views', () => {
    it('offers only the given views', () => {
        draw({ views: ['agenda', 'week', 'day', 'workweek'] });
        // The fixed order, whatever order they are given in.
        expect(options()).toEqual(['Day', 'Work week', 'Week', 'Agenda']);
    });

    it('hides the switch for one view', () => {
        draw({ view: 'day', views: ['day'] });
        expect(document.querySelector('[data-slot="segmented-choice"]')).toBeNull();
        expect(options()).toEqual([]);
    });

    it('draws a view outside views with no option chosen', () => {
        draw({ view: 'day', views: ['month', 'week'] });
        expect(columns()).toEqual(['2026-12-09']);
        expect(options()).toEqual(['Week', 'Month']);
        const checked = document.querySelectorAll(
            '[data-testid^="calendar-view-switch-"][aria-checked="true"]',
        );
        expect(checked).toHaveLength(0);
    });

    it('draws one column in the day view', () => {
        draw({ view: 'day' });
        expect(columns()).toEqual(['2026-12-09']);
        expect(grid().style.getPropertyValue('--brix-calendar-days')).toBe('1');
        expect(document.querySelector('[data-slot="calendar-view-title"]')!.textContent).toContain(
            '9',
        );
        const names = [...document.querySelectorAll('button')].map((b) =>
            b.getAttribute('aria-label'),
        );
        expect(names).toContain('Previous day');
        expect(names).toContain('Next day');
    });

    it('draws five columns in the work week and writes the days variable', () => {
        draw({ view: 'workweek' });
        expect(columns()).toEqual([
            '2026-12-07',
            '2026-12-08',
            '2026-12-09',
            '2026-12-10',
            '2026-12-11',
        ]);
        expect(grid().style.getPropertyValue('--brix-calendar-days')).toBe('5');
        // The week writes nothing: its seven columns are the variable's fallback.
        wrapper!.unmount();
        draw({ view: 'week' });
        expect(grid().style.getPropertyValue('--brix-calendar-days')).toBe('');
    });

    it('steps a day with PageDown in the day view', async () => {
        const w = draw({ view: 'day' });
        await key(w, '2026-12-09', 'PageDown');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-10']);
    });

    it('crosses to the next work week from Friday with ArrowRight', async () => {
        const w = draw({ view: 'workweek', date: '2026-12-11' });
        await key(w, '2026-12-11', 'ArrowRight');
        expect(w.emitted('update:date')?.at(-1)).toEqual(['2026-12-14']);
    });

    it("emits the work week's range", () => {
        const w = draw({ view: 'workweek', workDays: [2, 3, 4] });
        expect(w.emitted('range-change')?.at(0)).toEqual([
            { view: 'workweek', start: '2026-12-08', end: '2026-12-10', layout: 'full' },
        ]);
        expect(columns()).toEqual(['2026-12-08', '2026-12-09', '2026-12-10']);
    });
});

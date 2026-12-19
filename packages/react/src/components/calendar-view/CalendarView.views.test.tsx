import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarView, type CalendarViewProps } from './CalendarView';
import type { CalendarEvent } from './calendarEvent';

afterEach(cleanup);

const NOW = '2026-12-09T10:40:00Z';

const events: CalendarEvent[] = [
    { id: 'a', title: 'Service, Mara Linden', start: '2026-12-09T09:00:00Z' },
    { id: 'b', title: 'Brake bleed #1045', start: '2026-12-11T14:00:00Z' },
];

const base = { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' };
const draw = (props: Partial<CalendarViewProps> = {}) =>
    render(<CalendarView {...base} {...props} />);

const options = () =>
    [...document.querySelectorAll<HTMLElement>('[data-testid^="calendar-view-switch-"]')].map(
        (option) => option.textContent?.trim(),
    );
const columns = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="calendar-view-day"]')].map((column) =>
        column.getAttribute('data-day'),
    );
const grid = () => document.querySelector<HTMLElement>('[data-slot="calendar-view-grid"]')!;
const key = (day: string, k: string) =>
    act(() => {
        fireEvent.keyDown(
            document.querySelector(`[data-slot="calendar-view-day"][data-day="${day}"]`)!,
            { key: k },
        );
    });

describe('CalendarView, the day and work-week views', () => {
    it('offers only the given views', () => {
        draw({ views: ['agenda', 'week', 'day', 'workweek'] });
        // The fixed order, whatever order they are given in.
        expect(options()).toEqual(['Day', 'Work week', 'Week', 'Agenda']);
    });

    it('hides the switch for one view', () => {
        draw({ view: 'day', views: ['day'] });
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
        const names = [...document.querySelectorAll('button')].map((b) =>
            b.getAttribute('aria-label'),
        );
        expect(names).toContain('Previous day');
        expect(names).toContain('Next day');
    });

    it('draws five columns in the work week and writes the days variable', () => {
        const { unmount } = draw({ view: 'workweek' });
        expect(columns()).toEqual([
            '2026-12-07',
            '2026-12-08',
            '2026-12-09',
            '2026-12-10',
            '2026-12-11',
        ]);
        expect(grid().style.getPropertyValue('--brix-calendar-days')).toBe('5');
        unmount();
        // The week writes nothing: its seven columns are the variable's fallback.
        draw({ view: 'week' });
        expect(grid().style.getPropertyValue('--brix-calendar-days')).toBe('');
    });

    it('steps a day with PageDown in the day view', () => {
        const onDateChange = vi.fn();
        draw({ view: 'day', onDateChange });
        key('2026-12-09', 'PageDown');
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-10');
    });

    it('crosses to the next work week from Friday with ArrowRight', () => {
        const onDateChange = vi.fn();
        draw({ view: 'workweek', date: '2026-12-11', onDateChange });
        key('2026-12-11', 'ArrowRight');
        expect(onDateChange).toHaveBeenLastCalledWith('2026-12-14');
    });

    it("emits the work week's range", () => {
        const onRangeChange = vi.fn();
        draw({ view: 'workweek', workDays: [2, 3, 4], onRangeChange });
        expect(onRangeChange).toHaveBeenNthCalledWith(1, {
            view: 'workweek',
            start: '2026-12-08',
            end: '2026-12-10',
            layout: 'full',
        });
        expect(columns()).toEqual(['2026-12-08', '2026-12-09', '2026-12-10']);
    });
});

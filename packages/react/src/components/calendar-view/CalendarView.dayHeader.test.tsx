import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CalendarView, type CalendarViewProps } from './CalendarView';
import {
    CALENDAR_COLUMN_DAY_TWO,
    CALENDAR_DAY_HEAD,
    CALENDAR_DAY_HEADER,
    CALENDAR_HEADING_HEADER,
} from './calendarClasses';
import type { CalendarDayScope, CalendarEvent } from './calendarEvent';

afterEach(cleanup);

const NOW = '2026-12-09T10:40:00Z';

const events: CalendarEvent[] = [
    { id: 'a', title: 'Service, Mara Linden', start: '2026-12-09T09:00:00Z' },
    { id: 'b', title: 'Wheel build', start: '2026-12-09T10:00:00Z' },
    { id: 'c', title: 'Fitting, Ida Roth', start: '2026-12-09T11:00:00Z' },
    { id: 'd', title: 'Pick-up #1042', start: '2026-12-09T12:00:00Z' },
    { id: 'e', title: 'Brake bleed #1045', start: '2026-12-10T09:00:00Z' },
];

/** The header the workshop draws: two days with words, the rest nothing. */
const header = ({ day }: CalendarDayScope) =>
    day === '2026-12-09' ? 'Bench closed' : day === '2026-12-10' ? <b>Parts day</b> : null;

const base = { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' };
const draw = (props: Partial<CalendarViewProps> = {}) =>
    render(<CalendarView {...base} {...props} />);
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const cell = (day: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-day"][data-day="${day}"]`)!;
const headers = (kind: string) => [
    ...document.querySelectorAll<HTMLElement>(
        `[data-slot="calendar-view-day-header"][data-kind="${kind}"]`,
    ),
];

describe('day header', () => {
    it('draws nothing new without the slot', () => {
        const { unmount } = draw();
        const before = cell('2026-12-08').innerHTML;
        expect(document.querySelector('[data-slot="calendar-view-day-header"]')).toBeNull();
        expect(cell('2026-12-08').firstElementChild!.tagName).toBe('SPAN');
        expect(cell('2026-12-08').hasAttribute('aria-describedby')).toBe(false);
        expect(document.querySelector('[data-slot="calendar-view"]')!.hasAttribute('style')).toBe(
            false,
        );
        unmount();
        draw();
        expect(cell('2026-12-08').innerHTML).toBe(before);
    });

    it('draws the header beside the number', () => {
        draw({ dayHeader: header });
        const head = cell('2026-12-09').firstElementChild as HTMLElement;
        expect(head.className).toBe(CALENDAR_DAY_HEAD);
        const [number, box] = [...head.children] as HTMLElement[];
        expect(number!.textContent).toBe('9');
        expect(box!.className).toBe(CALENDAR_DAY_HEADER);
        expect(box!.getAttribute('aria-hidden')).toBe('true');
        expect(box!.textContent).toBe('Bench closed');
    });

    it('describes the day by the header only when it drew something', () => {
        draw({ dayHeader: header });
        const box = cell('2026-12-09').querySelector('[data-slot="calendar-view-day-header"]')!;
        expect(cell('2026-12-09').getAttribute('aria-describedby')).toBe(box.id);
        const parts = cell('2026-12-10').querySelector('[data-slot="calendar-view-day-header"]')!;
        expect(cell('2026-12-10').getAttribute('aria-describedby')).toBe(parts.id);
        expect(box.id).not.toBe(parts.id);
        expect(cell('2026-12-11').hasAttribute('aria-describedby')).toBe(false);
    });

    it('grows every week head to 52px', () => {
        draw({ view: 'week', dayHeader: header });
        const heads = [...document.querySelectorAll('[data-slot="calendar-view-day"]')].map(
            (column) => column.querySelector('[aria-hidden="true"]')!,
        );
        expect(heads).toHaveLength(7);
        for (const head of heads) expect(head.className).toContain(CALENDAR_COLUMN_DAY_TWO);
        expect(heads[0]!.className).not.toContain('h-9');
        const root = document.querySelector<HTMLElement>('[data-slot="calendar-view"]')!;
        expect(root.style.getPropertyValue('--brix-calendar-head')).toBe('52px');
        const box = headers('column').find((b) => b.textContent === 'Bench closed')!;
        expect(cell('2026-12-09').getAttribute('aria-describedby')).toBe(box.id);
    });

    it('passes cell, column and heading kinds with today and outside', () => {
        const seen: CalendarDayScope[] = [];
        const spy = (scope: CalendarDayScope) => {
            seen.push(scope);
            return null;
        };
        const { rerender } = draw({ dayHeader: spy });
        expect(seen.find((s) => s.day === '2026-11-30')).toMatchObject({
            kind: 'cell',
            view: 'month',
            outside: true,
            today: false,
        });
        expect(seen.find((s) => s.day === '2026-12-09')).toMatchObject({
            kind: 'cell',
            today: true,
            outside: false,
        });
        seen.length = 0;
        rerender(<CalendarView {...base} view="week" dayHeader={spy} />);
        expect(seen.find((s) => s.day === '2026-12-09')).toMatchObject({
            kind: 'column',
            view: 'week',
            today: true,
        });
        seen.length = 0;
        rerender(<CalendarView {...base} view="agenda" dayHeader={spy} />);
        expect(seen.find((s) => s.day === '2026-12-10')).toMatchObject({
            kind: 'heading',
            view: 'agenda',
            today: false,
        });
    });

    it('draws the header in the agenda, the more panel and the phone day list headings', async () => {
        const { rerender } = draw({ dayHeader: header });
        const more = cell('2026-12-09').querySelector<HTMLElement>(
            '[data-slot="calendar-view-more"]',
        )!;
        fireEvent.click(more);
        await settle();
        const panel = document.querySelector('[data-slot="popover-panel"]')!;
        const panelBox = panel.querySelector<HTMLElement>(
            '[data-slot="calendar-view-day-header"][data-kind="heading"]',
        )!;
        expect(panelBox.className).toBe(CALENDAR_HEADING_HEADER);
        expect(panelBox.textContent).toBe('Bench closed');
        expect(panelBox.parentElement!.getAttribute('aria-describedby')).toBe(panelBox.id);

        rerender(<CalendarView {...base} view="agenda" dayHeader={header} />);
        const agendaBox = headers('heading').find((b) => b.textContent === 'Parts day')!;
        expect(agendaBox.parentElement!.tagName).toBe('H3');
        expect(agendaBox.parentElement!.getAttribute('aria-describedby')).toBe(agendaBox.id);

        rerender(<CalendarView {...base} layout="compact" date="2026-12-10" dayHeader={header} />);
        const list = document.querySelector('[data-slot="calendar-view-day-list"]')!;
        const listBox = list.querySelector<HTMLElement>('[data-slot="calendar-view-day-header"]')!;
        expect(listBox.textContent).toBe('Parts day');
        expect(listBox.getAttribute('aria-hidden')).toBe('true');
        expect(listBox.parentElement!.getAttribute('aria-describedby')).toBe(listBox.id);
    });
});

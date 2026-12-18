import { cleanup, render } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CalendarDayList } from './CalendarDayList';
import type { CalendarDayListRow, CalendarEvent } from './calendarEvent';
import {
    CALENDAR_AGENDA_TIME,
    CALENDAR_DAY_ROW,
    CALENDAR_DAY_ROW_STATUS,
    CALENDAR_DAY_ROW_TIME,
    CALENDAR_DAY_ROW_TITLE,
} from './calendarClasses';

afterEach(cleanup);

const wheel: CalendarEvent = {
    id: 'wheel',
    title: 'Wheel build',
    start: '2026-12-10T11:30:00Z',
    status: 'On the bench',
};
const rows: CalendarDayListRow[] = [
    {
        key: 'wheel',
        event: wheel,
        name: '11:30, Wheel build, On the bench',
        time: '11:30',
        tone: 'info',
        dot: 'bg-primary',
    },
];

function draw(props: Partial<ComponentProps<typeof CalendarDayList>> = {}) {
    const onOpen = vi.fn();
    const view = render(
        <CalendarDayList
            day="2026-12-10"
            view="month"
            heading="Thursday 10 December"
            today
            todayLabel="Today"
            headingAs="h3"
            emptyTitleAs="h4"
            rows={rows}
            emptyTitle="Nothing planned"
            emptyText="There are no events on Thursday 10 December."
            onOpen={onOpen}
            {...props}
        />,
    );
    return { onOpen, view };
}

const row = () => document.querySelector<HTMLElement>('[data-slot="calendar-view-event"]')!;

describe('CalendarDayList', () => {
    it('draws the heading with the Today badge and a button per row, title over time', () => {
        draw();
        expect(
            document
                .querySelector('[data-slot="calendar-view-day-list"]')!
                .getAttribute('data-day'),
        ).toBe('2026-12-10');
        expect(document.querySelector('h3')!.textContent).toBe('Thursday 10 DecemberToday');
        const button = row();
        expect(button.tagName).toBe('BUTTON');
        expect(button.getAttribute('type')).toBe('button');
        expect(button.getAttribute('data-kind')).toBe('day');
        expect(button.getAttribute('data-tone')).toBe('info');
        expect(button.getAttribute('data-event')).toBe('wheel');
        expect(button.getAttribute('aria-label')).toBe('11:30, Wheel build, On the bench');
        expect(button.className).toBe(CALENDAR_DAY_ROW);
        const [dot, title, time] = [...button.children] as HTMLElement[];
        expect(dot!.classList.contains('bg-primary')).toBe(true);
        expect(title!.className).toBe(CALENDAR_DAY_ROW_TITLE);
        expect(title!.textContent).toBe('Wheel build');
        expect(time!.className).toBe(`${CALENDAR_AGENDA_TIME} ${CALENDAR_DAY_ROW_TIME}`);
        expect(time!.textContent).toBe('11:30');
        cleanup();
        draw({ today: false });
        expect(document.querySelector('h3')!.textContent).toBe('Thursday 10 December');
    });

    it('draws the status slot at the end of a row, inside its button, only when given', () => {
        draw();
        expect(row().children).toHaveLength(3);
        cleanup();
        draw({ eventStatus: ({ event }) => <i>{event.status}</i> });
        const status = row().lastElementChild as HTMLElement;
        expect(row().children).toHaveLength(4);
        expect(status.className).toBe(CALENDAR_DAY_ROW_STATUS);
        expect(status.textContent).toBe('On the bench');
    });

    it("draws a row with href as a link with the row's look, and opens nothing", () => {
        const { onOpen } = draw({ rows: [{ ...rows[0]!, href: '#w-1042' }] });
        const link = row();
        expect(link.tagName).toBe('A');
        expect(link.getAttribute('href')).toBe('#w-1042');
        expect(link.hasAttribute('type')).toBe(false);
        expect(link.className).toBe(CALENDAR_DAY_ROW);
        link.click();
        expect(onOpen).not.toHaveBeenCalled();
    });

    it("draws the caller's content in place of the title, with kind day", () => {
        draw({ eventContent: (scope) => <b>{`${scope.kind}:${String(scope.event.id)}`}</b> });
        expect(row().children[1]!.textContent).toBe('day:wheel');
    });

    it("opens a row's event on a press", () => {
        const { onOpen } = draw();
        row().click();
        expect(onOpen.mock.calls).toEqual([[wheel]]);
    });

    it('acts once on a held Enter and returns to the chosen strip day on Escape', () => {
        render(
            <div data-slot="calendar-view">
                <button data-slot="calendar-view-strip-day" aria-pressed="false" />
                <button data-slot="calendar-view-strip-day" aria-pressed="true" id="chosen" />
                <CalendarDayList
                    day="2026-12-10"
                    view="month"
                    heading="Thursday 10 December"
                    today={false}
                    todayLabel="Today"
                    headingAs="h3"
                    emptyTitleAs="h4"
                    rows={rows}
                    emptyTitle="Nothing planned"
                    emptyText=""
                    onOpen={() => {}}
                />
            </div>,
        );
        const held = new KeyboardEvent('keydown', {
            key: 'Enter',
            repeat: true,
            bubbles: true,
            cancelable: true,
        });
        row().dispatchEvent(held);
        expect(held.defaultPrevented).toBe(true);
        row().focus();
        const escape = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        row().dispatchEvent(escape);
        expect(escape.defaultPrevented).toBe(true);
        expect(document.activeElement?.id).toBe('chosen');
    });

    it('draws the empty state naming the day when there are no rows', () => {
        draw({ rows: [] });
        expect(document.querySelector('h3')!.textContent).toBe('Thursday 10 DecemberToday');
        expect(document.querySelector('h4')!.textContent).toBe('Nothing planned');
        expect(document.body.textContent).toContain('There are no events on Thursday 10 December.');
        expect(document.querySelector('ol')).toBeNull();
    });
});

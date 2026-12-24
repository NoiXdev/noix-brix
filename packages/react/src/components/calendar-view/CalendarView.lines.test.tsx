import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CalendarView, type CalendarViewProps } from './CalendarView';
import {
    CALENDAR_AGENDA_DETAIL,
    CALENDAR_BLOCK_DETAIL,
    CALENDAR_BLOCK_TIME,
    CALENDAR_WEEK_SIX,
    CALENDAR_ROW_DETAIL,
} from './calendarClasses';
import type { CalendarEvent } from './calendarEvent';

afterEach(cleanup);

const NOW = '2026-12-09T10:40:00Z';
const at = (day: string, time: string) => `2026-12-${day}T${time}:00Z`;

const events: CalendarEvent[] = [
    {
        id: 'bleed',
        title: 'Brake bleed #1045',
        detail: 'Bench 2',
        start: at('09', '09:00'),
        end: at('09', '10:00'),
    },
    {
        id: 'wheel',
        title: 'Wheel build',
        detail: 'Parts on order',
        start: at('09', '11:00'),
        end: at('09', '12:00'),
    },
    { id: 'fit', title: 'Fitting, Ida Roth', start: at('09', '13:00'), end: at('09', '14:00') },
    { id: 'pick', title: 'Pick-up #1042', start: at('09', '15:00') },
    { id: 'rack', title: 'Rack sale', start: '2026-12-10', allDay: true, detail: 'Front shop' },
];

const base = { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09' };
let rerenderWith: (props: Partial<CalendarViewProps>) => void = () => {};
function draw(props: Partial<CalendarViewProps> = {}) {
    const result = render(<CalendarView {...base} {...props} />);
    rerenderWith = (next) => result.rerender(<CalendarView {...base} {...props} {...next} />);
}
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));

const eventsOf = (id: string) => [
    ...document.querySelectorAll<HTMLElement>(
        `[data-slot="calendar-view-event"][data-event="${id}"]`,
    ),
];
const cell = (day: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-day"][data-day="${day}"]`)!;

describe('detail and eventLines', () => {
    it('joins the detail in every name', () => {
        draw();
        expect(eventsOf('bleed')[0]!.getAttribute('aria-label')).toBe(
            '09:00, Brake bleed #1045, Bench 2',
        );
        rerenderWith({ view: 'week' });
        expect(eventsOf('bleed')[0]!.getAttribute('aria-label')).toBe(
            '09:00, Brake bleed #1045, Bench 2',
        );
        rerenderWith({ view: 'agenda' });
        expect(eventsOf('bleed')[0]!.getAttribute('aria-label')).toBe(
            '09:00–10:00, Brake bleed #1045, Bench 2',
        );
    });

    it('draws a two-line month row in two lanes', () => {
        draw({ eventLines: 2, events: events.filter((event) => event.id !== 'pick') });
        // The week row carries the six lanes; its cells take them as a subgrid.
        expect(
            cell('2026-12-09').closest<HTMLElement>('[data-slot="calendar-view-week"]')!.className,
        ).toContain(CALENDAR_WEEK_SIX);
        expect(cell('2026-12-09').className).toContain('grid-rows-subgrid');
        const [bleed] = eventsOf('bleed');
        expect(bleed!.className).toContain('row-span-2');
        expect(bleed!.className).toContain('grid');
        expect(bleed!.className.split(' ')).not.toContain('flex');
        expect(bleed!.style.gridRow).toBe('2 / span 2');
        const second = bleed!.querySelector(`.${CALENDAR_ROW_DETAIL.split(' ')[0]}`)!;
        expect(second.className).toBe(CALENDAR_ROW_DETAIL);
        expect(second.textContent).toBe('09:00–10:00 · Bench 2');
        // A row with no detail still takes two lanes and shows its range alone.
        const [fit] = eventsOf('fit');
        expect(fit!.style.gridRow).toBe('6 / span 2');
        expect(fit!.textContent).toContain('13:00–14:00');
        // Three two-line rows fill the six lanes, so nothing is cut.
        expect(cell('2026-12-09').querySelector('[data-slot="calendar-view-more"]')).toBeNull();
    });

    it('cuts a fourth two-line row to "+n more" in the last lane', () => {
        draw({ eventLines: 2 });
        const more = cell('2026-12-09').querySelector<HTMLElement>(
            '[data-slot="calendar-view-more"]',
        )!;
        expect(more.textContent).toBe('+2 more');
        expect(more.style.gridRow).toBe('7');
        expect(eventsOf('fit')).toHaveLength(0);
    });

    it('keeps a bar in one lane with two lines', () => {
        draw({ eventLines: 2 });
        const [rack] = eventsOf('rack');
        expect(rack!.getAttribute('data-kind')).toBe('bar');
        expect(rack!.style.gridRow).toBe('2');
        expect(rack!.className).not.toContain('row-span-2');
    });

    it("shows the block's detail only from three lines", () => {
        const block = (id: string, minutes: number): CalendarEvent => ({
            id,
            title: id,
            detail: 'Bench 2',
            start: at('08', '09:00'),
            end: new Date(Date.parse(at('08', '09:00')) + minutes * 60_000).toISOString(),
        });
        draw({
            view: 'week',
            events: [block('short', 48), block('two', 58), block('tall', 155)],
            date: '2026-12-08',
        });
        const parts = (id: string) => {
            const element = eventsOf(id)[0]!;
            return {
                height: element.style.height,
                time: element.querySelector(`[class="${CALENDAR_BLOCK_TIME}"]`) !== null,
                detail: element.querySelector<HTMLElement>(`[class="${CALENDAR_BLOCK_DETAIL}"]`),
            };
        };
        expect(parts('short')).toMatchObject({ height: '30px', time: false, detail: null });
        expect(parts('two')).toMatchObject({ height: '37px', time: true, detail: null });
        const tall = parts('tall');
        expect(tall.height).toBe('101px');
        expect(tall.time).toBe(true);
        expect(tall.detail!.textContent).toBe('Bench 2');
        expect(tall.detail!.style.getPropertyValue('--brix-block-lines')).toBe('4');
    });

    it('draws the agenda detail under the title', () => {
        draw({ view: 'agenda' });
        const detail = eventsOf('bleed')[0]!.querySelector<HTMLElement>(
            `[class="${CALENDAR_AGENDA_DETAIL}"]`,
        )!;
        expect(detail.textContent).toBe('Bench 2');
        expect(eventsOf('fit')[0]!.querySelector(`[class="${CALENDAR_AGENDA_DETAIL}"]`)).toBeNull();
    });

    it('draws two-line rows in the more panel for events with a detail', async () => {
        draw();
        fireEvent.click(
            cell('2026-12-09').querySelector<HTMLElement>('[data-slot="calendar-view-more"]')!,
        );
        await settle();
        const panel = document.querySelector('[data-slot="popover-panel"]')!;
        const row = (id: string) =>
            panel.querySelector<HTMLElement>(
                `[data-slot="calendar-view-event"][data-event="${id}"]`,
            )!;
        expect(row('bleed').className).toContain('row-span-2');
        expect(row('bleed').querySelector(`[class="${CALENDAR_ROW_DETAIL}"]`)!.textContent).toBe(
            '09:00–10:00 · Bench 2',
        );
        expect(row('fit').className).not.toContain('row-span-2');
        expect(row('fit').querySelector(`[class="${CALENDAR_ROW_DETAIL}"]`)).toBeNull();
    });

    it('joins the time and detail with a middle dot in the phone row', () => {
        draw({ layout: 'compact' });
        expect(eventsOf('bleed')[0]!.textContent).toContain('09:00–10:00 · Bench 2');
        expect(eventsOf('fit')[0]!.textContent).not.toContain('·');
    });

    it('writes data-lines on the root', () => {
        draw();
        const root = () => document.querySelector('[data-slot="calendar-view"]')!;
        expect(root().hasAttribute('data-lines')).toBe(false);
        rerenderWith({ eventLines: 2 });
        expect(root().getAttribute('data-lines')).toBe('2');
    });
});

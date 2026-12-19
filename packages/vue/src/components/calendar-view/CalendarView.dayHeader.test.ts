import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { h } from 'vue';
import CalendarView from './CalendarView.vue';
import {
    CALENDAR_COLUMN_DAY_TWO,
    CALENDAR_DAY_HEAD,
    CALENDAR_DAY_HEADER,
    CALENDAR_HEADING_HEADER,
} from './calendarClasses';
import type { CalendarDayScope, CalendarEvent } from './calendarEvent';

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
    day === '2026-12-09' ? 'Bench closed' : day === '2026-12-10' ? h('b', 'Parts day') : [];

let wrapper: VueWrapper | undefined;

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function draw(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    wrapper = mount(CalendarView, {
        props: { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09', ...props },
        slots: slots as never,
        attachTo: document.body,
    });
    return wrapper;
}

const cell = (day: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-day"][data-day="${day}"]`)!;
const headers = (kind: string) => [
    ...document.querySelectorAll<HTMLElement>(
        `[data-slot="calendar-view-day-header"][data-kind="${kind}"]`,
    ),
];

describe('day header', () => {
    it('draws nothing new without the slot', async () => {
        draw();
        await flushPromises();
        const before = cell('2026-12-08').innerHTML;
        expect(document.querySelector('[data-slot="calendar-view-day-header"]')).toBeNull();
        expect(cell('2026-12-08').firstElementChild!.tagName).toBe('SPAN');
        expect(cell('2026-12-08').hasAttribute('aria-describedby')).toBe(false);
        expect(
            document.querySelector<HTMLElement>('[data-slot="calendar-view"]')!.style.cssText,
        ).toBe('');
        // A second draw with no slot gives the same markup.
        wrapper!.unmount();
        draw();
        await flushPromises();
        expect(cell('2026-12-08').innerHTML).toBe(before);
    });

    it('draws the header beside the number', async () => {
        draw({}, { 'day-header': header });
        await flushPromises();
        const head = cell('2026-12-09').firstElementChild as HTMLElement;
        expect(head.className).toBe(CALENDAR_DAY_HEAD);
        const [number, box] = [...head.children] as HTMLElement[];
        expect(number!.textContent).toBe('9');
        expect(box!.className).toBe(CALENDAR_DAY_HEADER);
        expect(box!.getAttribute('aria-hidden')).toBe('true');
        expect(box!.textContent).toBe('Bench closed');
    });

    it('describes the day by the header only when it drew something', async () => {
        draw({}, { 'day-header': header });
        await flushPromises();
        const box = cell('2026-12-09').querySelector('[data-slot="calendar-view-day-header"]')!;
        expect(cell('2026-12-09').getAttribute('aria-describedby')).toBe(box.id);
        const parts = cell('2026-12-10').querySelector('[data-slot="calendar-view-day-header"]')!;
        expect(cell('2026-12-10').getAttribute('aria-describedby')).toBe(parts.id);
        expect(box.id).not.toBe(parts.id);
        expect(cell('2026-12-11').hasAttribute('aria-describedby')).toBe(false);
    });

    it('grows every week head to 52px', async () => {
        draw({ view: 'week' }, { 'day-header': header });
        await flushPromises();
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

    it('passes cell, column and heading kinds with today and outside', async () => {
        const seen: CalendarDayScope[] = [];
        const spy = (scope: CalendarDayScope) => {
            seen.push(scope);
            return [];
        };
        draw({}, { 'day-header': spy });
        await flushPromises();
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
        await wrapper!.setProps({ view: 'week' });
        await flushPromises();
        expect(seen.find((s) => s.day === '2026-12-09')).toMatchObject({
            kind: 'column',
            view: 'week',
            today: true,
        });
        seen.length = 0;
        await wrapper!.setProps({ view: 'agenda' });
        await flushPromises();
        expect(seen.find((s) => s.day === '2026-12-10')).toMatchObject({
            kind: 'heading',
            view: 'agenda',
            today: false,
        });
    });

    it('draws the header in the agenda, the more panel and the phone day list headings', async () => {
        const w = draw({}, { 'day-header': header });
        await flushPromises();
        const more = cell('2026-12-09').querySelector<HTMLElement>(
            '[data-slot="calendar-view-more"]',
        )!;
        more.click();
        await flushPromises();
        const panel = document.querySelector('[data-slot="popover-panel"]')!;
        const panelBox = panel.querySelector<HTMLElement>(
            '[data-slot="calendar-view-day-header"][data-kind="heading"]',
        )!;
        expect(panelBox.className).toBe(CALENDAR_HEADING_HEADER);
        expect(panelBox.textContent).toBe('Bench closed');
        expect(panelBox.parentElement!.getAttribute('aria-describedby')).toBe(panelBox.id);

        await w.setProps({ view: 'agenda' });
        await flushPromises();
        const agendaBox = headers('heading').find((b) => b.textContent === 'Parts day')!;
        expect(agendaBox.parentElement!.tagName).toBe('H3');
        expect(agendaBox.parentElement!.getAttribute('aria-describedby')).toBe(agendaBox.id);

        await w.setProps({ layout: 'compact', date: '2026-12-10' });
        await flushPromises();
        const list = document.querySelector('[data-slot="calendar-view-day-list"]')!;
        const listBox = list.querySelector<HTMLElement>('[data-slot="calendar-view-day-header"]')!;
        expect(listBox.textContent).toBe('Parts day');
        expect(listBox.getAttribute('aria-hidden')).toBe('true');
        expect(listBox.parentElement!.getAttribute('aria-describedby')).toBe(listBox.id);
    });
});

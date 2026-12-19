import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import { stateToneClasses } from '../badge';
import CalendarView from './CalendarView.vue';
import {
    CALENDAR_BAR_TENTATIVE,
    CALENDAR_CANCELLED,
    CALENDAR_DOT_TENTATIVE,
    CALENDAR_EDGE,
    CALENDAR_TENTATIVE,
    CALENDAR_TIME,
    tentativeDotInk,
    toneParts,
} from './calendarClasses';
import type { CalendarEvent } from './calendarEvent';

const NOW = '2026-12-09T08:00:00Z';

const events: CalendarEvent[] = [
    {
        id: 'fit',
        title: 'Fitting, Ida Roth',
        start: '2026-12-09T09:00:00Z',
        end: '2026-12-09T10:00:00Z',
        tone: 'success',
        state: 'tentative',
    },
    {
        id: 'parts',
        title: 'Parts on order',
        start: '2026-12-10',
        allDay: true,
        tone: 'warning',
        state: 'tentative',
    },
    {
        id: 'pick',
        title: 'Pick-up #1042',
        start: '2026-12-09T11:00:00Z',
        end: '2026-12-09T12:00:00Z',
        state: 'cancelled',
    },
    {
        id: 'own',
        title: 'Wheel build',
        start: '2026-12-11T09:00:00Z',
        end: '2026-12-11T10:00:00Z',
        tone: { colour: '#2563eb' },
        state: 'tentative',
    },
];

const tokens = (value: string) => value.split(' ').filter(Boolean);
const event = (id: string) =>
    document.querySelector<HTMLElement>(`[data-slot="calendar-view-event"][data-event="${id}"]`)!;
const hasAll = (element: Element, value: string) =>
    tokens(value).every((token) => element.classList.contains(token));

let wrapper: VueWrapper | undefined;

afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
});

function draw(view: 'month' | 'week') {
    wrapper = mount(CalendarView, {
        props: { events, now: NOW, timeZone: 'UTC', locale: 'en-GB', date: '2026-12-09', view },
        attachTo: document.body,
    });
}

describe('CalendarView, tentative and cancelled events', () => {
    it('drops the wash and dashes the edge of a tentative block', () => {
        draw('week');
        const block = event('fit');
        expect(block.getAttribute('data-state')).toBe('tentative');
        expect(hasAll(block, CALENDAR_TENTATIVE.replace('py-[2px] pe-[5px]', ''))).toBe(true);
        expect(block.classList.contains('bg-success/10')).toBe(false);
        // The ink stays the tone's.
        expect(block.classList.contains('text-success-on-wash')).toBe(true);
    });

    it('draws a solid edge on a tentative bar', () => {
        draw('week');
        const bar = event('parts');
        expect(hasAll(bar, CALENDAR_BAR_TENTATIVE)).toBe(true);
        expect(bar.classList.contains('border-dashed')).toBe(false);
        expect(bar.classList.contains('bg-warning/10')).toBe(false);
        expect(hasAll(bar, CALENDAR_EDGE)).toBe(true);
    });

    it('draws a hollow dot on a tentative month row', () => {
        draw('month');
        const dot = event('fit').querySelector('span')!;
        expect(hasAll(dot, CALENDAR_DOT_TENTATIVE)).toBe(true);
        expect(dot.classList.contains(tentativeDotInk('success'))).toBe(true);
        expect(dot.classList.contains('bg-success')).toBe(false);
        // A dot that is not tentative stays filled.
        const filled = event('pick').querySelector('span')!;
        expect(filled.classList.contains('bg-transparent')).toBe(false);
    });

    it('strikes a cancelled title and block time but not the month row time', () => {
        draw('week');
        const spans = [...event('pick').querySelectorAll(':scope > span')];
        expect(spans[0]!.classList.contains(CALENDAR_CANCELLED)).toBe(true);
        expect(spans[1]!.classList.contains(CALENDAR_CANCELLED)).toBe(true);
        wrapper!.unmount();
        draw('month');
        const row = event('pick');
        const time = row.querySelector(`:scope > span.${CALENDAR_TIME.split(' ')[0]}`)!;
        expect(time.classList.contains(CALENDAR_CANCELLED)).toBe(false);
        const label = row.querySelector(':scope > span:last-child')!;
        expect(label.classList.contains(CALENDAR_CANCELLED)).toBe(true);
    });

    it('names the state', () => {
        draw('week');
        expect(event('fit').getAttribute('aria-label')).toBe('09:00, Fitting, Ida Roth, tentative');
        expect(event('pick').getAttribute('aria-label')).toBe('11:00, Pick-up #1042, cancelled');
    });

    it("keeps a colour tone's tentative edge in its own edge role", () => {
        draw('week');
        const block = event('own');
        const style = toneParts({ colour: '#2563eb' }).style;
        expect(block.style.getPropertyValue('--brix-tone-edge')).toBe(style['--brix-tone-edge']);
        expect(block.style.getPropertyValue('--brix-tone-edge-dark')).toBe(
            style['--brix-tone-edge-dark'],
        );
        expect(block.classList.contains('border-(color:--brix-tone-edge)')).toBe(true);
    });

    it('keeps a solid 3px start edge on a tentative block', () => {
        draw('week');
        const merged = tokens(event('fit').className);
        expect(merged).toContain('border-s-3');
        expect(merged).toContain('border');
        expect(merged).toContain('bg-transparent');
        expect(merged).toContain('[border-inline-start-style:solid]');
        expect(merged).toContain('ps-[3px]');
        for (const wash of tokens(stateToneClasses.success).filter((t) => t.startsWith('bg-')))
            expect(merged).not.toContain(wash);
    });
});

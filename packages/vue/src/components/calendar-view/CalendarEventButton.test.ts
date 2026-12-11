import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CalendarEventButton from './CalendarEventButton.vue';
import { toneParts } from './calendarClasses';

const event = { id: 7, title: 'Wheel build', start: '2026-12-09T11:30:00Z', tone: 'info' as const };

describe('CalendarEventButton', () => {
    it('draws a timed row with the dot in the tone and the title as text', () => {
        const w = mount(CalendarEventButton, {
            props: {
                kind: 'timed',
                event,
                name: '11:30, Wheel build',
                time: '11:30',
                tabindex: -1,
            },
        });
        expect(w.attributes('type')).toBe('button');
        expect(w.attributes('data-tone')).toBe('info');
        expect(w.find('.bg-info').exists()).toBe(true);
        expect(w.text()).toBe('11:30Wheel build');
    });

    it('draws a bar piece that joins its neighbours with the start edge only where it begins', () => {
        const w = mount(CalendarEventButton, {
            props: {
                kind: 'bar',
                event,
                name: 'x',
                tabindex: 0,
                starts: false,
                ends: false,
                joinsBefore: true,
                joinsAfter: true,
                lead: false,
            },
        });
        expect(w.classes()).toEqual(
            expect.arrayContaining(['rounded-s-none', 'rounded-e-none', '-ms-[5px]', '-me-1']),
        );
        expect(w.classes()).not.toContain('border-s-(color:--brix-tone-edge)');
        expect(w.text()).toBe('');
        expect((w.element as HTMLElement).style.getPropertyValue('--brix-tone-edge')).toBe(
            'var(--info, var(--primary))',
        );
    });

    it('places a block by its minutes and columns, and ignores a held Enter', async () => {
        const w = mount(CalendarEventButton, {
            props: {
                kind: 'block',
                event,
                name: 'x',
                time: '11:30–13:00',
                tabindex: 0,
                top: 140,
                height: 58,
                column: 1,
                columns: 2,
            },
        });
        const style = (w.element as HTMLElement).style;
        expect(style.top).toBe('140px');
        expect(style.width).toMatch(/calc\(/);
        const held = new KeyboardEvent('keydown', { key: 'Enter', repeat: true, cancelable: true });
        w.element.dispatchEvent(held);
        expect(held.defaultPrevented).toBe(true);
        await w.trigger('click');
        expect(w.emitted('open')?.[0]?.[0]).toBe(event);
    });
});

describe('toneParts', () => {
    // Fails if: a state tone's start edge stops naming its role, or info loses its fallback.
    it('draws each state tone edge in its role, info with the primary as fallback', () => {
        const edge = (tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger') =>
            toneParts(tone).style['--brix-tone-edge'];
        expect(edge('neutral')).toBe('var(--muted-foreground)');
        expect(edge('info')).toBe('var(--info, var(--primary))');
        expect(edge('success')).toBe('var(--success)');
        expect(edge('warning')).toBe('var(--warning)');
        expect(edge('danger')).toBe('var(--destructive)');
    });
});

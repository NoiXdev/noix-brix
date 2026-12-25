import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import CalendarView from './CalendarView.vue';
import type { CalendarEvent } from './calendarEvent';

afterEach(() => {
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

const events: CalendarEvent[] = [
    {
        id: 1,
        title: 'Wheel build',
        start: '2026-12-09T11:30:00+01:00',
        end: '2026-12-09T13:00:00+01:00',
        tone: { colour: '#f97316' },
        status: 'Wheels',
    },
    {
        id: 2,
        title: 'Supplier visit',
        start: '2026-12-11',
        allDay: true,
        tone: { colour: '#14161a' },
        status: 'Stock',
    },
];

/**
 * A month with events in a colour tone, which the usage example does not draw: rendered to a
 * string and hydrated from it in jsdom. The derived style is the colour's alone, so the server
 * writes what the client would; any warning, a hydration mismatch among them, fails.
 */
const Probe = { render: () => h(CalendarView, { date: '2026-12-09', events }) };

describe('CalendarView under a server', () => {
    it('hydrates an event in a colour tone without a warning', async () => {
        const html = await renderToString(createSSRApp(Probe));
        expect(html).toContain('--brix-tone-edge-dark:');
        const warn = vi.spyOn(console, 'warn');
        const error = vi.spyOn(console, 'error');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(Probe);
        app.config.warnHandler = (message) => console.warn(message);
        app.mount(host);
        await nextTick();
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        app.unmount();
    });

    it('hydrates the wall without a warning, its server markup marking no today', async () => {
        const Wall = {
            render: () =>
                h(CalendarView, {
                    date: '2026-12-09',
                    view: 'week',
                    layout: 'wall',
                    events,
                    timeZone: 'Europe/Berlin',
                }),
        };
        const html = await renderToString(createSSRApp(Wall));
        expect(html).toContain('data-layout="wall"');
        expect(html).not.toContain('data-today');
        const warn = vi.spyOn(console, 'warn');
        const error = vi.spyOn(console, 'error');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(Wall);
        app.config.warnHandler = (message) => console.warn(message);
        app.mount(host);
        await nextTick();
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        app.unmount();
    });
});

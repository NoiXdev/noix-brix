// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import CalendarView from './CalendarView.vue';
import type { CalendarEvent } from './calendarEvent';

const events: CalendarEvent[] = [
    {
        id: 'wheel',
        title: 'Wheel build',
        start: '2026-12-09T11:30:00Z',
        end: '2026-12-09T13:00:00Z',
    },
];

async function render(layout: 'auto' | 'compact') {
    const app = createSSRApp({
        render: () =>
            h(CalendarView, {
                events,
                now: '2026-12-09T10:40:00Z',
                timeZone: 'UTC',
                locale: 'en-GB',
                date: '2026-12-09',
                layout,
            }),
    });
    return renderToString(app);
}

describe('CalendarView on the server', () => {
    it('renders compact on a server with layout="compact" and full with auto', async () => {
        expect(typeof window).toBe('undefined');
        const compact = await render('compact');
        expect(compact).toContain('data-layout="compact"');
        expect(compact).toContain('data-slot="calendar-view-strip"');
        expect(compact).toContain('Wheel build');
        const auto = await render('auto');
        expect(auto).toContain('data-layout="full"');
        expect(auto).not.toContain('data-slot="calendar-view-strip"');
    });
});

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

async function render(layout: 'auto' | 'compact', slots?: Record<string, () => unknown>) {
    const app = createSSRApp({
        render: () =>
            h(
                CalendarView,
                {
                    events,
                    now: '2026-12-09T10:40:00Z',
                    timeZone: 'UTC',
                    locale: 'en-GB',
                    date: '2026-12-09',
                    layout,
                },
                slots,
            ),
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

    it('draws a month cell as before without the day header, and describes nothing on a server', async () => {
        const plain = await render('auto');
        expect(plain).not.toContain('calendar-view-day-header');
        // The number is the cell's first child, with no wrapper and no fragment around it.
        expect(plain).toMatch(/role="gridcell"[^>]*><span aria-hidden="true" class="ms-0\.5/);
        const headed = await render('auto', { 'day-header': () => 'Bench closed' });
        expect(headed).toContain('Bench closed');
        expect(headed).not.toContain('aria-describedby');
    });
});

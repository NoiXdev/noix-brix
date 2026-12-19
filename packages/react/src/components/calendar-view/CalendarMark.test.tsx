import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CalendarMark } from './CalendarMark';
import { CALENDAR_MARK, CALENDAR_MARK_TIME } from './calendarClasses';

afterEach(cleanup);

describe('CalendarMark', () => {
    it('draws the range in bold over its words, hidden and placed in its column', () => {
        const { container } = render(
            <CalendarMark time="11:00–12:30" label="New event" top={440} height={60} />,
        );
        const root = container.querySelector<HTMLElement>('[data-slot="calendar-view-mark"]')!;
        expect(root.getAttribute('aria-hidden')).toBe('true');
        expect(root.className).toBe(CALENDAR_MARK);
        expect(root.getAttribute('style')).toBe('top: 440px; height: 60px;');
        const time = root.querySelector('b')!;
        expect(time.className).toBe(CALENDAR_MARK_TIME);
        expect(time.textContent).toBe('11:00–12:30');
        expect(root.textContent).toBe('11:00–12:30New event');
    });
});

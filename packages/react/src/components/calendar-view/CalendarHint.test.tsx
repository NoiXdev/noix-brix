import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CalendarHint } from './CalendarHint';
import { CALENDAR_HINT, CALENDAR_HINT_GROUP } from './calendarClasses';

const labels = {
    move: 'move',
    day: 'day',
    end: 'end',
    drop: 'drop',
    cancel: 'cancel',
    space: 'Space',
};

afterEach(cleanup);

describe('CalendarHint', () => {
    it('draws the carry keys in order, hidden from assistive technology', () => {
        const { container } = render(<CalendarHint labels={labels} />);
        const root = container.querySelector('[data-slot="calendar-view-hint"]')!;
        expect(root.getAttribute('aria-hidden')).toBe('true');
        expect(root.className).toBe(CALENDAR_HINT);
        const groups = [
            ...root.querySelectorAll(`:scope > span.${CALENDAR_HINT_GROUP.split(' ')[0]}`),
        ];
        expect(groups.map((group) => group.textContent!.replace(/\s+/g, ''))).toEqual([
            '↑↓move',
            '←→day',
            'Shift↑↓end',
            'Spacedrop',
            'Esccancel',
        ]);
        expect([...root.querySelectorAll('kbd')].map((kbd) => kbd.textContent)).toEqual([
            '↑',
            '↓',
            '←',
            '→',
            'Shift',
            '↑',
            '↓',
            'Space',
            'Esc',
        ]);
    });
});

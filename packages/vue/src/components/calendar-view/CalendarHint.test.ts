import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CalendarHint from './CalendarHint.vue';
import { CALENDAR_HINT, CALENDAR_HINT_GROUP } from './calendarClasses';

const labels = {
    move: 'move',
    day: 'day',
    end: 'end',
    drop: 'drop',
    cancel: 'cancel',
    space: 'Space',
};

describe('CalendarHint', () => {
    it('draws the carry keys in order, hidden from assistive technology', () => {
        const wrapper = mount(CalendarHint, { props: { labels } });
        const root = wrapper.get('[data-slot="calendar-view-hint"]');
        expect(root.attributes('aria-hidden')).toBe('true');
        expect(root.classes().join(' ')).toBe(CALENDAR_HINT);
        const groups = [
            ...root.element.querySelectorAll(`:scope > span.${CALENDAR_HINT_GROUP.split(' ')[0]}`),
        ];
        expect(groups.map((group) => group.textContent!.replace(/\s+/g, ''))).toEqual([
            '↑↓move',
            '←→day',
            'Shift↑↓end',
            'Spacedrop',
            'Esccancel',
        ]);
        expect(root.findAll('kbd').map((kbd) => kbd.text())).toEqual([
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

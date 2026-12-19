import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CalendarMark from './CalendarMark.vue';
import { CALENDAR_MARK, CALENDAR_MARK_TIME } from './calendarClasses';

describe('CalendarMark', () => {
    it('draws the range in bold over its words, hidden and placed in its column', () => {
        const wrapper = mount(CalendarMark, {
            props: { time: '11:00–12:30', label: 'New event', top: 440, height: 60 },
        });
        const root = wrapper.get('[data-slot="calendar-view-mark"]');
        expect(root.attributes('aria-hidden')).toBe('true');
        expect(root.classes().join(' ')).toBe(CALENDAR_MARK);
        expect(root.attributes('style')).toBe('top: 440px; height: 60px;');
        const time = root.get('b');
        expect(time.classes().join(' ')).toBe(CALENDAR_MARK_TIME);
        expect(time.text()).toBe('11:00–12:30');
        expect(root.text()).toBe('11:00–12:30 New event');
    });
});

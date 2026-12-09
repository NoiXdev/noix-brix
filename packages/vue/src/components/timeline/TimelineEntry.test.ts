import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import TimelineEntry from './TimelineEntry.vue';

const NOW = Date.parse('2026-12-09T15:00:00Z');

describe('TimelineEntry', () => {
    it('renders one entry as a div', () => {
        const wrapper = mount(TimelineEntry, {
            props: {
                item: { id: 1, at: '2026-12-09T10:40:00Z', actor: 'Jonas', text: 'started work' },
                now: NOW,
                timeZone: 'Europe/Berlin',
                density: 'compact',
            },
        });
        const root = wrapper.get('[data-slot="timeline-entry"]');
        expect(root.element.tagName).toBe('DIV');
        expect(root.attributes('data-density')).toBe('compact');
        expect(wrapper.find('li').exists()).toBe(false);
        expect(wrapper.get('[data-slot="timeline-actor"]').text()).toBe('Jonas');
        // Ungrouped, the time keeps the relative wording.
        expect(wrapper.get('time').text()).toBe('4 hr. ago');
    });

    it('draws no body at compact density', () => {
        const wrapper = mount(TimelineEntry, {
            props: {
                item: { id: 1, at: NOW, text: 'noted', body: 'kept out' },
                now: NOW,
                density: 'compact',
            },
        });
        expect(wrapper.find('[data-slot="timeline-body"]').exists()).toBe(false);
    });

    it('merges a consumer class', () => {
        const wrapper = mount(TimelineEntry, {
            props: { item: { id: 1, at: NOW, text: 'noted' }, now: NOW },
            attrs: { class: 'py-2' },
        });
        expect(wrapper.get('[data-slot="timeline-entry"]').classes()).toContain('py-2');
    });
});

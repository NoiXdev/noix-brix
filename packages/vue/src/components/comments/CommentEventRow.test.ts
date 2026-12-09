import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import CommentEventRow from './CommentEventRow.vue';

describe('CommentEventRow', () => {
    it('draws the actor at 600, the text and a plain time without a datetime', () => {
        const wrapper = mount(CommentEventRow, {
            props: {
                event: {
                    kind: 'event',
                    id: 1,
                    actor: 'Front desk',
                    text: 'added Hannah Voss',
                    timestamp: '11:05',
                },
            },
        });
        expect(wrapper.get('.font-semibold').text()).toBe('Front desk');
        expect(wrapper.find('time').exists()).toBe(false);
        expect(wrapper.text()).toContain('11:05');
        expect(wrapper.get('[data-slot="comment-event-text"]').classes()).toContain(
            'text-[12.5px]',
        );
    });

    it('draws a dot in the marker when no icon is given', () => {
        const wrapper = mount(CommentEventRow, {
            props: { event: { kind: 'event', id: 1, text: 'Quote accepted', tone: 'success' } },
        });
        const marker = wrapper.get('[data-slot="comment-event-marker"]');
        expect(marker.classes()).toContain('w-[34px]');
        expect(marker.find('.size-1\\.5').exists()).toBe(true);
        expect(marker.get('span').classes()).toEqual(
            expect.arrayContaining(['bg-success/10', 'text-success-on-wash']),
        );
    });
});

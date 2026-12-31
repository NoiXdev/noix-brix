import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import MessageHeaderActions from './MessageHeaderActions.vue';

describe('MessageHeaderActions', () => {
    it('draws the row and emits the key; below, it is aligned to the start', async () => {
        const split = { shown: [{ key: 'reply', label: 'Reply' }], more: [] };
        const beside = mount(MessageHeaderActions, {
            props: { split, below: false, moreLabel: 'More actions', backLabel: 'Back to {label}' },
        });
        expect(beside.classes()).toContain('ms-auto');
        await beside.get('[data-action="reply"]').trigger('click');
        expect(beside.emitted('action')?.map(([key]) => key)).toEqual(['reply']);
        const below = mount(MessageHeaderActions, {
            props: { split, below: true, moreLabel: 'More actions', backLabel: 'Back to {label}' },
        });
        expect(below.classes()).toContain('ms-0');
        expect(below.classes()).not.toContain('ms-auto');
        expect(below.find('[data-action="more"]').exists()).toBe(false);
    });
});

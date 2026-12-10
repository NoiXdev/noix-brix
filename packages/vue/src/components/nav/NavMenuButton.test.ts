import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import NavMenuButton from './NavMenuButton.vue';

describe('NavMenuButton', () => {
    // Fails if: the dot is the only thing that says something waits, or the name says a number
    // nobody can see.
    it('names the menu button with the waiting count', () => {
        const waiting = mount(NavMenuButton, { props: { waiting: 3 } });
        const button = waiting.get('button');
        expect(button.attributes('aria-label')).toBe('Menu, 3 waiting');
        expect(button.attributes('type')).toBe('button');
        const dot = button.get('[aria-hidden="true"].rounded-full');
        expect(dot.classes()).toEqual(
            expect.arrayContaining(['bg-destructive', 'ring-background', 'size-2']),
        );
    });

    it('is named Menu and draws no dot when nothing waits', () => {
        for (const waiting of [undefined, 0, -1, Number.NaN]) {
            const button = mount(NavMenuButton, { props: { waiting } }).get('button');
            expect(button.attributes('aria-label')).toBe('Menu');
            expect(button.find('span[aria-hidden="true"]').exists()).toBe(false);
        }
    });

    // Fails if: a consumer's aria-expanded or click does not reach the button it binds.
    it('hands attributes and listeners to the button', async () => {
        let pressed = 0;
        const wrapper = mount(NavMenuButton, {
            attrs: { 'aria-expanded': 'false', onClick: () => pressed++ },
        });
        await wrapper.get('button').trigger('click');
        expect(pressed).toBe(1);
        expect(wrapper.get('button').attributes('aria-expanded')).toBe('false');
    });
});

import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import ExpandCaret from './ExpandCaret.vue';

describe('ExpandCaret', () => {
    it('is a button that says whether it is open and turns its chevron down', () => {
        const open = mount(ExpandCaret, { props: { expanded: true } });
        expect(open.get('button').attributes('type')).toBe('button');
        expect(open.get('button').attributes('aria-expanded')).toBe('true');
        expect(open.get('[data-testid="expand-caret-glyph"]').classes()).toContain('rotate-90');

        const closed = mount(ExpandCaret, { props: { expanded: false } });
        expect(closed.get('button').attributes('aria-expanded')).toBe('false');
        expect(closed.get('[data-testid="expand-caret-glyph"]').classes()).not.toContain(
            'rotate-90',
        );
    });

    it('draws its own chevron, and a slot replaces it', async () => {
        const own = mount(ExpandCaret, { props: { expanded: false } });
        expect(own.findAll('svg')).toHaveLength(1);

        const custom = mount(ExpandCaret, {
            props: { expanded: false },
            slots: { icon: '<i data-testid="custom-glyph" />' },
        });
        expect(custom.find('[data-testid="custom-glyph"]').exists()).toBe(true);
        expect(custom.find('svg').exists()).toBe(false);
        // A glyph of the caller's turns with the state, the way the default one does.
        expect(custom.get('[data-testid="expand-caret-glyph"]').classes()).not.toContain(
            'rotate-90',
        );
        await custom.setProps({ expanded: true });
        expect(custom.get('[data-testid="expand-caret-glyph"]').classes()).toContain('rotate-90');
    });

    it('passes the label, test id and click of the caller to the button', async () => {
        let clicks = 0;
        const wrapper = mount(ExpandCaret, {
            props: { expanded: false },
            attrs: { 'aria-label': 'Expand', 'data-testid': 'caret', onClick: () => clicks++ },
        });

        expect(wrapper.get('[data-testid="caret"]').attributes('aria-label')).toBe('Expand');
        await wrapper.get('button').trigger('click');
        expect(clicks).toBe(1);
    });

    it('is a pointer target only when it is not focusable, and still turns', () => {
        const caret = mount(ExpandCaret, { props: { expanded: true, focusable: false } });
        const button = caret.get('button');
        expect(button.attributes('tabindex')).toBe('-1');
        expect(button.attributes('aria-hidden')).toBe('true');
        expect(button.attributes('aria-expanded')).toBeUndefined();
        expect(caret.get('[data-testid="expand-caret-glyph"]').classes()).toContain('rotate-90');

        const own = mount(ExpandCaret, { props: { expanded: false } });
        expect(own.get('button').attributes('tabindex')).toBeUndefined();
        expect(own.get('button').attributes('aria-hidden')).toBeUndefined();
    });
});

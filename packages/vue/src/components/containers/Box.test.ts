import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Box from './Box.vue';

describe('Box', () => {
    it('renders its content inside one element', () => {
        const wrapper = mount(Box, { slots: { default: '<p>Rear wheel</p>' } });
        expect(wrapper.element.tagName).toBe('DIV');
        expect(wrapper.text()).toBe('Rear wheel');
    });

    it('carries the border, radius and padding derived from Card’s scale', () => {
        const classes = mount(Box).classes();
        // Whole tokens through classes(), so `rounded-xl` cannot be satisfied by `rounded-xl/50`.
        expect(classes).toContain('border');
        expect(classes).toContain('border-border');
        expect(classes).toContain('rounded-xl');
        expect(classes).toContain('p-4');
    });

    // The record paints `.uibox` with the page surface; Card paints `bg-card`.
    // Fails if: `bg-background` is dropped (the Box goes transparent) or becomes `bg-card`.
    it('paints the page surface, not the card surface', () => {
        const classes = mount(Box).classes();
        expect(classes).toContain('bg-background');
        expect(classes).not.toContain('bg-card');
    });

    // "No head, no divider" is the definition, and a divider would live on the class list
    // (`divide-y`, a `border-b`), so the list is pinned whole.
    // Fails if: any class is added to the root, divider or otherwise.
    it('carries exactly its five classes and so no divider', () => {
        expect([...mount(Box).classes()].sort()).toEqual(
            ['bg-background', 'border', 'border-border', 'p-4', 'rounded-xl'].sort(),
        );
    });

    it("lets a caller's class win a conflict with its own", () => {
        const classes = mount(Box, { props: { class: 'p-6 rounded-md' } }).classes();
        expect(classes).toContain('p-6');
        expect(classes).toContain('rounded-md');
        expect(classes).not.toContain('p-4');
        expect(classes).not.toContain('rounded-xl');
    });

    it('does not claim the form-section slot', () => {
        const wrapper = mount(Box);
        expect(wrapper.attributes('data-slot')).toBe('box');
        expect(wrapper.attributes('data-slot')).not.toBe('form-section');
    });

    it('renders no head, no divider and nothing but the slot', () => {
        const wrapper = mount(Box, { slots: { default: '<span>only</span>' } });
        expect(wrapper.element.children).toHaveLength(1);
        expect(wrapper.element.children[0]?.tagName).toBe('SPAN');
        expect(wrapper.find('[data-slot$="head"], [data-slot$="header"], hr').exists()).toBe(false);
    });
});

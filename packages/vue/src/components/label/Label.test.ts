import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import Label from './Label.vue';

describe('Label', () => {
    it('renders a label element with slot text and for-attribute', () => {
        const wrapper = mount(Label, {
            attrs: { for: 'tag-number' },
            slots: { default: 'Tag number' },
        });
        expect(wrapper.element.tagName).toBe('LABEL');
        expect(wrapper.text()).toBe('Tag number');
        expect(wrapper.attributes('for')).toBe('tag-number');
    });

    it('marks itself so the page-density rules can find it', () => {
        expect(mount(Label).attributes('data-slot')).toBe('label');
    });

    it('lets a caller class win over the default size', () => {
        const classes = mount(Label, { props: { class: 'text-xs' } }).classes();
        expect(classes).toContain('text-xs');
        expect(classes).not.toContain('text-sm');
    });
});

import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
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

    it('keeps a second press of a double click from selecting the text', () => {
        const label = mount(Label, { slots: { default: 'Tag number' } });
        const second = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 });
        const first = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 1 });
        label.element.dispatchEvent(first);
        label.element.dispatchEvent(second);
        expect(first.defaultPrevented).toBe(false);
        expect(second.defaultPrevented).toBe(true);
    });

    it('runs a consumer mousedown handler before the guard', () => {
        const seen: boolean[] = [];
        const label = mount(Label, {
            attrs: { onMousedown: (event: Event) => seen.push(event.defaultPrevented) },
        });
        label.element.dispatchEvent(
            new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 }),
        );
        expect(seen).toEqual([false]);
    });

    it('stands down when the consumer prevented the default itself', () => {
        const label = mount(Label, {
            attrs: { onMousedown: (event: Event) => event.preventDefault() },
        });
        const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 });
        const prevent = vi.spyOn(press, 'preventDefault');
        label.element.dispatchEvent(press);
        expect(prevent).toHaveBeenCalledTimes(1);
    });

    it('draws the element `as` names', () => {
        expect(mount(Label, { props: { as: 'span' } }).element.tagName).toBe('SPAN');
    });

    it('passes the same event object to both and keeps the label element', () => {
        const calls: Event[] = [];
        const label = mount(Label, {
            attrs: { for: 'x', onMousedown: (event: Event) => calls.push(event) },
        });
        expect(label.element.tagName).toBe('LABEL');
        expect(label.attributes('for')).toBe('x');
        // A second press: the label's own handler prevents its default, so a spy on this one
        // event object sees the own handler act on the object the consumer's handler was given.
        const press = new MouseEvent('mousedown', { bubbles: true, cancelable: true, detail: 2 });
        const prevent = vi.spyOn(press, 'preventDefault');
        label.element.dispatchEvent(press);
        expect(calls).toHaveLength(1);
        expect(calls[0]).toBe(press);
        expect(prevent).toHaveBeenCalledTimes(1);
    });
});

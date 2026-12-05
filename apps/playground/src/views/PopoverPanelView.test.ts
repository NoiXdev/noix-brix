import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import PopoverPanelView from './PopoverPanelView.vue';

enableAutoUnmount(afterEach);

describe('the popover panel page', () => {
    it('renders its four sections and a trigger the contrast walk can find', async () => {
        const page = mount(PopoverPanelView, { attachTo: document.body });
        await flushPromises();

        const text = page.text();
        expect(text).toContain('Popover panel');
        expect(text).toContain('A list of actions');
        expect(text).toContain('Disabled, and driven from outside');
        expect(text).toContain('A panel with a field in a form');
        expect(text).toContain('Usage');
        expect(
            page
                .findAll('button[aria-label]')
                .filter((b) => b.attributes('aria-label')?.endsWith(', Actions')),
        ).toHaveLength(1);
    });
});

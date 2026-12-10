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

    it('draws one panel into the framed bench and one in place', async () => {
        const page = mount(PopoverPanelView, { attachTo: document.body });
        await flushPromises();
        const press = async (label: string) => {
            const trigger = page.findAll('button').find((b) => b.text() === label)!;
            await trigger.trigger('click');
            await flushPromises();
        };
        const frame = document.querySelector('[data-testid="repair-bench-frame"]')!;

        await press('Parts on the bench');
        expect(frame.textContent).toContain('Chain, cassette, two brake pads.');

        await press('Parts in place');
        const inPlace = [...document.querySelectorAll('[data-slot="popover-panel"]')].find((p) =>
            p.textContent?.includes('Drawn beside its trigger.'),
        )!;
        expect(page.element.contains(inPlace)).toBe(true);
        expect(frame.contains(inPlace)).toBe(false);
    });
});

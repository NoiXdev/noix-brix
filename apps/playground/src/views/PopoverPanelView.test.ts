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

    it("draws the first bench's dialog and menu into its target, the second's dialog in place", async () => {
        const page = mount(PopoverPanelView, { attachTo: document.body });
        await flushPromises();
        const target = document.getElementById('portal-bench-target')!;
        const inPlace = document.getElementById('portal-bench-in-place')!;
        const controls = document.querySelector('[data-testid="portal-bench-target-controls"]')!;
        const press = async (scope: Element, label: string) => {
            const trigger = [...scope.querySelectorAll('button')].find(
                (b) => b.textContent?.trim() === label,
            )!;
            trigger.click();
            await flushPromises();
            await new Promise((resolve) => setTimeout(resolve, 0));
            await flushPromises();
        };
        const dialogs = () =>
            [...document.querySelectorAll('[role="dialog"]')].filter((d) =>
                d.textContent?.includes('Repair job 1042'),
            );

        await press(controls, 'Show job 1042');
        expect(dialogs()).toHaveLength(1);
        expect(target.contains(dialogs()[0]!)).toBe(true);
        dialogs()[0]!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(dialogs()).toHaveLength(0);

        await press(controls, 'Job actions');
        const menu = document.querySelector('[data-slot="menu-content"]')!;
        expect(menu.textContent).toContain('Mark as ready');
        expect(target.contains(menu)).toBe(true);
        menu.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 0));

        await press(inPlace, 'Show job 1042');
        const inPlaceDialog = dialogs().find((d) => inPlace.contains(d));
        expect(inPlaceDialog).toBeDefined();
        expect(target.contains(inPlaceDialog!)).toBe(false);
        expect(page.element.contains(inPlaceDialog!)).toBe(true);
    });
});

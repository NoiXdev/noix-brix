import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FrameCentredView from './FrameCentredView.vue';
import FrameSidebarView from './FrameSidebarView.vue';

enableAutoUnmount(afterEach);

describe('the frame pages', () => {
    it('switches the sidebar frame to document scroll and boxes the content', async () => {
        const page = mount(FrameSidebarView, { attachTo: document.body });
        await flushPromises();
        const root = () => page.get('[data-slot="frame-sidebar"]');

        expect(root().attributes('data-scroll')).toBeUndefined();
        await page.get('#document-scroll').trigger('click');
        expect(root().attributes('data-scroll')).toBe('document');
        expect(page.get('[data-slot="frame-bar"]').classes()).toContain('sticky');
        await page.get('#document-scroll').trigger('click');
        expect(root().attributes('data-scroll')).toBeUndefined();

        expect(page.find('[data-slot="frame-content-box"]').exists()).toBe(false);
        const option = (label: string) =>
            page
                .get('[role="radiogroup"][aria-label="Content width"]')
                .findAll('[role="radio"]')
                .find((radio) => radio.text() === label)!;
        await option('page').trigger('click');
        expect(page.get('[data-slot="frame-content-box"]').classes()).toContain('max-w-[1024px]');
        await option('boxed').trigger('click');
        expect(page.get('[data-slot="frame-content-box"]').classes()).toContain('max-w-[1152px]');
        await option('full').trigger('click');
        expect(page.find('[data-slot="frame-content-box"]').exists()).toBe(false);
    });

    it('puts the bar over the content column and the brand at the head of the column', async () => {
        const page = mount(FrameSidebarView, { attachTo: document.body });
        await flushPromises();
        const root = () => page.get('[data-slot="frame-sidebar"]');
        expect(root().attributes('data-bar')).toBeUndefined();
        expect(page.find('[data-slot="nav-sidebar-head"]').exists()).toBe(false);
        await page.get('#bar-over-content').trigger('click');
        expect(root().attributes('data-bar')).toBe('content');
        const column = page.get('[data-slot="frame-column"]');
        expect(column.find('[data-slot="frame-bar"]').exists()).toBe(true);
        expect(column.find('[data-slot="frame-footer"]').exists()).toBe(true);
        expect(page.get('[data-slot="nav-sidebar-head"]').text()).toContain('Spoke & Chain');
        await page.get('#bar-over-content').trigger('click');
        expect(root().attributes('data-bar')).toBeUndefined();
    });

    it("follows the reader's width when the frame is given preference", async () => {
        const page = mount(FrameSidebarView, { attachTo: document.body });
        await flushPromises();
        const option = (group: string, label: string) =>
            page
                .get(`[role="radiogroup"][aria-label="${group}"]`)
                .findAll('[role="radio"]')
                .find((radio) => radio.text() === label)!;
        await option('Content width', 'preference').trigger('click');
        // One box that follows the root in CSS: a flip changes the root, not the frame.
        const box = page.get('[data-slot="frame-content-box"]');
        expect(box.classes()).toContain('in-data-[brix-content-width=boxed]:max-w-[1152px]');
        await option("Reader's width", 'boxed').trigger('click');
        expect(document.documentElement.dataset.brixContentWidth).toBe('boxed');
        await option("Reader's width", 'full').trigger('click');
        expect(document.documentElement.hasAttribute('data-brix-content-width')).toBe(false);
        expect(page.get('[data-slot="frame-content-box"]').element).toBe(box.element);
        localStorage.clear();
    });

    it('offers the centred frame its page width', async () => {
        const page = mount(FrameCentredView, { attachTo: document.body });
        await flushPromises();
        await page.get('[data-testid="column-width-page"]').trigger('click');
        expect(page.get('[data-slot="frame-content"]').classes()).toContain('max-w-[1024px]');
    });
});

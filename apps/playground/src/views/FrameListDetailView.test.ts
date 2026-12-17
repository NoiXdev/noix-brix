import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FrameListDetailView from './FrameListDetailView.vue';

enableAutoUnmount(afterEach);

describe('the list-detail frame page', () => {
    it('fills the sidebar frame and opens the job a row names', async () => {
        const page = mount(FrameListDetailView, { attachTo: document.body });
        await flushPromises();
        expect(page.get('[data-slot="frame-content"]').classes()).toContain('grid');
        expect(page.get('[data-slot="frame-detail"] h2').text()).toBe('No job chosen');

        const row = page.findAll('[data-testid="job-row"]')[1]!;
        await row.trigger('click');
        expect(row.attributes('aria-current')).toBe('true');
        const detail = page.get('[data-slot="frame-detail"]');
        expect(detail.attributes('aria-label')).toMatch(/^W-\d+, /);
        expect(detail.text()).toContain('Mark ready');

        await page.get('[data-slot="frame-list-detail-back"]').trigger('click');
        expect(page.get('[data-slot="frame-detail"] h2').text()).toBe('No job chosen');
    });

    it('stores the width a key gives the separator, and draws no empty detail for an empty list', async () => {
        const page = mount(FrameListDetailView, { attachTo: document.body });
        await flushPromises();
        expect(page.get('[data-testid="list-width"]').text()).toBe('no width stored');
        await page
            .get('[data-slot="frame-list-detail-separator"]')
            .trigger('keydown', { key: 'ArrowRight' });
        expect(page.get('[data-testid="list-width"]').text()).toBe('356px');

        await page.get('#empty-list').trigger('click');
        expect(page.find('[data-slot="frame-detail"] h2').exists()).toBe(false);
        expect(page.text()).toContain('No repair jobs yet.');
    });
});

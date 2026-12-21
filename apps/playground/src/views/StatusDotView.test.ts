import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jobCategories } from '../fixtures/jobCategories';
import StatusDotView from './StatusDotView.vue';

enableAutoUnmount(afterEach);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}
beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => vi.unstubAllGlobals());

describe('the status dot page', () => {
    it('renders its sections, the five tones and the footer beside a build stamp', async () => {
        const page = mount(StatusDotView, { attachTo: document.body });
        await flushPromises();
        const text = page.text();
        for (const title of ['Tones', 'With a title', 'In a page footer', "Beside a form's action"])
            expect(text).toContain(title);
        const tones = page
            .findAll('[data-slot="status-dot"]')
            .map((dot) => dot.attributes('data-tone'));
        for (const tone of ['success', 'warning', 'danger', 'neutral', 'info'])
            expect(tones).toContain(tone);
        expect(page.find('[data-slot="build-stamp"]').exists()).toBe(true);
        expect(page.findAll('[data-slot="status-dot"][tabindex="0"]')).toHaveLength(2);
    });

    it('draws the job categories as a legend of colour dots, each named by its label', async () => {
        const page = mount(StatusDotView, { attachTo: document.body });
        await flushPromises();
        const legend = page.get('ul[aria-label="Job categories"]');
        const items = legend.findAll('[data-slot="status-dot"]');
        expect(items).toHaveLength(jobCategories.length);
        for (const [index, item] of items.entries()) {
            expect(item.attributes('data-tone')).toBe('colour');
            expect(item.text()).toBe(jobCategories[index]!.name);
            expect(item.find('[data-slot="status-dot-state"]').exists()).toBe(false);
        }
    });
});

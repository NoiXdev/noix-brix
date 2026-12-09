import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
});

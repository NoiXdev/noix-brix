import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BuildStampView from './BuildStampView.vue';

enableAutoUnmount(afterEach);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => vi.unstubAllGlobals());

describe('the build stamp page', () => {
    it('hands two status dots to each stamp of the status section', async () => {
        const page = mount(BuildStampView, { attachTo: document.body });
        await flushPromises();
        expect(page.text()).toContain('With status items');
        expect(page.findAll('[data-slot="build-stamp"]')).toHaveLength(6);
        const groups = page.findAll('[data-slot="build-stamp-status"]');
        expect(groups).toHaveLength(2);
        for (const group of groups)
            expect(group.findAll('[data-slot="status-dot"]')).toHaveLength(2);
    });
});

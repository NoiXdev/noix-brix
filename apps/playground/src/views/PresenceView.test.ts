import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import PresenceView from './PresenceView.vue';

enableAutoUnmount(afterEach);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}
beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => vi.unstubAllGlobals());

describe('the presence page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(PresenceView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('presence');
        const text = page.text();
        for (const title of ['Badges', 'Sizes', 'Chips', 'Groups', 'On a navigation row'])
            expect(text).toContain(title);
    });

    it('draws every presence, every size and the three table densities', async () => {
        const page = mount(PresenceView, { attachTo: document.body });
        await flushPromises();
        const presences = page
            .findAll('[data-slot="presence-chip"]')
            .map((chip) => chip.attributes('data-presence'));
        for (const presence of [
            'available',
            'busy',
            'meeting',
            'away',
            'do-not-disturb',
            'unknown',
            'hidden',
        ])
            expect(presences).toContain(presence);
        const sizes = page.findAll('[data-slot="avatar"]').map((a) => a.attributes('data-size'));
        for (const size of ['xs', 'sm', 'md', 'lg']) expect(sizes).toContain(size);
        const densities = page
            .findAll('[data-brix-table-density]')
            .map((box) => box.attributes('data-brix-table-density'));
        expect(densities).toEqual(['compact', 'dense']);
    });
});

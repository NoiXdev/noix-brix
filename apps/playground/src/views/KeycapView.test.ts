import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import KeycapView from './KeycapView.vue';

enableAutoUnmount(afterEach);

describe('the keycap page', () => {
    it('renders its four sections and the family it takes its facts from', async () => {
        const page = mount(KeycapView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('keycap');
        const text = page.text();
        expect(text).toContain('One key, a pair, and a chord');
        expect(text).toContain('On the page, and on a muted surface');
        expect(text).toContain('Beside a field and a pair of buttons');
        expect(text).toContain('As a hint at the end of a row');
    });

    it('draws a cap per key and a separator only between keys', async () => {
        const page = mount(KeycapView, { attachTo: document.body });
        await flushPromises();

        const rows = page.findAll('[data-slot="keycap"]');
        // Four variants, two on the states block, one beside the field, one in the button and
        // four usage rows.
        expect(rows).toHaveLength(12);
        for (const row of rows) {
            const caps = row.findAll('kbd').length;
            const separators = row.findAll('[data-slot="keycap-separator"]').length;
            expect(separators).toBe(caps - 1);
        }
    });
});

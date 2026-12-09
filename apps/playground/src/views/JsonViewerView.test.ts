import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import JsonViewerView from './JsonViewerView.vue';

enableAutoUnmount(afterEach);

describe('the JSON viewer page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(JsonViewerView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('json-viewer');
        const text = page.text();
        for (const title of [
            'A job payload',
            'Folded by depth',
            'Masked by a predicate',
            'Odd keys',
            'A large document',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="json-viewer"]')).toHaveLength(6);
        // The first payload masks the phone and the PIN; the predicate one masks every PIN.
        const viewers = page.findAll('[data-slot="json-viewer"]');
        expect(viewers[0]!.html()).not.toContain('0170 555 0142');
        expect(viewers[0]!.html()).not.toContain('4417');
        expect(viewers[2]!.html()).not.toContain('4417');
        // The large document starts folded below the root.
        expect(page.findAll('[data-path^="parts.1999"]')).toHaveLength(0);
    });
});

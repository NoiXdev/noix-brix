import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import MultiSelectView from './MultiSelectView.vue';

enableAutoUnmount(afterEach);

describe('the multi select page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(MultiSelectView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('multi-select');
        const text = page.text();
        for (const title of [
            'Mechanics on the job',
            'At the limit',
            'A value the options do not hold, and +N more',
            'An order of its own',
            'Server search',
            'Disabled and read only',
            'Required and invalid',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="multi-select"]')).toHaveLength(8);
        expect(text).toContain('Up to 3. Remove one to choose another.');
        expect(text).toContain('Chain, 10-speed (no longer stocked)');
    });

    it('declares the open list as a state, and opens and shuts it', async () => {
        const page = mount(MultiSelectView, { attachTo: document.body });
        await flushPromises();

        const states = page.findComponent(FamilyPage).props('openStates') as {
            name: string;
            open: () => Promise<void>;
            close: () => Promise<void>;
        }[];
        expect(states.map((state) => state.name)).toEqual([
            'the list open, a described row highlighted',
        ]);
        await states[0]!.open();
        expect(
            document.querySelector('[data-slot="multi-select-option"][data-active]'),
        ).not.toBeNull();
        await states[0]!.close();
        expect(document.querySelector('[data-slot="multi-select-panel"]')).toBeNull();
    });
});

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import UserMenuView from './UserMenuView.vue';

enableAutoUnmount(afterEach);

describe('the user menu page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('user-menu');
        const text = page.text();
        expect(text).toContain('With a name, a quiet line and a way out');
        expect(text).toContain('A picture, no quiet line, and nothing to leave');
        expect(text).toContain('Beside a field in a header');
    });

    it('declares the three open states the contrast walk drives', async () => {
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();

        const states = page.findComponent(FamilyPage).props('openStates') ?? [];
        expect(states.map((state: { name: string }) => state.name)).toEqual([
            'the user menu open, with its identity and rows',
            'the user menu open, the first row highlighted',
            'the user menu open, the leaving row highlighted',
        ]);
    });

    it('draws a round avatar on every trigger', async () => {
        const page = mount(UserMenuView, { attachTo: document.body });
        await flushPromises();

        const triggers = page.findAll('[data-slot="user-menu-trigger"]');
        expect(triggers.length).toBeGreaterThanOrEqual(4);
        for (const trigger of triggers) {
            expect(trigger.get('[data-slot="record-avatar"]').classes()).toContain('rounded-full');
        }
    });
});

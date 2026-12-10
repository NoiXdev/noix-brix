import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SettingsView from './SettingsView.vue';

enableAutoUnmount(afterEach);

describe('the settings page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SettingsView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('settings');
        expect(page.text()).toContain('Workshop settings');
        expect(page.text()).toContain('Narrow');
    });

    it('names the switch by its row and draws the closing time invalid', async () => {
        const page = mount(SettingsView, { attachTo: document.body });
        await flushPromises();

        const toggle = page.get('[role="switch"]');
        const label = document.getElementById(toggle.attributes('aria-labelledby')!);
        expect(label?.textContent).toBe('Open on Saturdays');
        expect(page.findAll('[aria-invalid="true"]')).toHaveLength(1);
    });
});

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

    it('points every label at a control, and lets a button keep its own name', async () => {
        const page = mount(SettingsView, { attachTo: document.body });
        await flushPromises();

        for (const label of page.findAll('label[for]')) {
            expect(document.getElementById(label.attributes('for')!)).not.toBeNull();
        }
        for (const text of ['Recovery codes', 'Your passkeys', 'Codes', 'Front desk passkeys']) {
            const labels = page.findAll('label').filter((label) => label.text() === text);
            expect(labels.length).toBeGreaterThan(0);
            for (const label of labels) expect(label.attributes()).not.toHaveProperty('for');
        }
        const button = page.findAll('button').find((b) => b.text() === 'Make new codes')!;
        expect(button.attributes()).not.toHaveProperty('aria-labelledby');
        const hint = document.getElementById(button.attributes('aria-describedby')!);
        expect(hint?.textContent).toContain('Each code works once.');
    });
});

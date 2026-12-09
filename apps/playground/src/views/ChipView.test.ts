import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ChipView from './ChipView.vue';

enableAutoUnmount(afterEach);

describe('the chip page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ChipView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('chip');
        const text = page.text();
        for (const title of ['Five tones', 'Icon and count', 'Removable', 'Toggle'])
            expect(text).toContain(title);
        expect(text).toContain('Locked and disabled');
        expect(text).toContain('Tags under a field');
    });

    it('removes a tag from the live list and puts all three back on reset', async () => {
        const page = mount(ChipView, { attachTo: document.body });
        await flushPromises();
        const tags = () => page.findAll('[data-slot="chip-remove"]:not(:disabled)');
        const before = tags().length;

        await page.get('[aria-label="Remove tubeless"]').trigger('click');
        expect(tags()).toHaveLength(before - 1);
        const reset = page.findAll('button').find((b) => b.text() === 'Reset')!;
        await reset.trigger('click');
        expect(tags()).toHaveLength(before);
    });

    it('presses one filter at a time and leaves the empty one disabled', async () => {
        const page = mount(ChipView, { attachTo: document.body });
        await flushPromises();
        const filter = (name: string) =>
            page.findAll('[data-kind="toggle"]').find((el) => el.text().startsWith(name))!;

        expect(filter('All').attributes('aria-pressed')).toBe('true');
        await filter('Repairs').trigger('click');
        expect(filter('Repairs').attributes('aria-pressed')).toBe('true');
        expect(filter('All').attributes('aria-pressed')).toBe('false');
        expect((filter('Returns').element as HTMLButtonElement).disabled).toBe(true);
    });

    it('draws the filters in a chip group named for the job type', async () => {
        const page = mount(ChipView, { attachTo: document.body });
        await flushPromises();
        const group = page.get('[data-slot="chip-group"]');
        expect(group.attributes('role')).toBe('group');
        expect(group.attributes('aria-label')).toBe('Job type');
        expect(group.findAll('[data-kind="toggle"]').length).toBeGreaterThan(1);
    });
});

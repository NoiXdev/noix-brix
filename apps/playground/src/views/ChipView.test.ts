import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterAll, afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import { jobCategories } from '../fixtures/jobCategories';
import ChipView from './ChipView.vue';

enableAutoUnmount(afterEach);

// The package says a mapped colour once per process, so the whole file's warnings are kept.
const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
afterAll(() => warn.mockRestore());

describe('the chip page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ChipView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('chip');
        const text = page.text();
        for (const title of ['Five tones', 'Colour tones', 'Icon and count', 'Removable', 'Toggle'])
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

    it('draws static, removable and a disabled chip in colour tones, and says only the mapped one', async () => {
        const page = mount(ChipView, { attachTo: document.body });
        await flushPromises();
        const section = page.get('[data-testid="chip-colour-tones"]');
        const chips = section.findAll('[data-slot="chip"]');
        expect(chips.slice(0, 6).map((c) => c.text())).toEqual(jobCategories.map((c) => c.name));
        for (const chip of chips) expect(chip.attributes('data-tone')).toBe('colour');
        expect(section.findAll('[data-kind="removable"]').length).toBeGreaterThan(0);
        const disabled = section
            .findAll('[data-kind="removable"]')
            .filter((c) => c.classes().includes('opacity-50'));
        expect(disabled.map((c) => c.text())).toEqual(['Rental']);
        await section.get('[aria-label="Remove E-bike"]').trigger('click');
        expect(section.find('[aria-label="Remove E-bike"]').exists()).toBe(false);
        const said = warn.mock.calls
            .map((call) => String(call[0]))
            .filter((message) => message.startsWith('[brix]'));
        expect(said).toHaveLength(1);
        expect(said[0]).toContain('"oklch(0.72 0.3 145)" is outside sRGB');
    });
});

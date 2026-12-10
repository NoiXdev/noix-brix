import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ColourPickerView from './ColourPickerView.vue';

enableAutoUnmount(afterEach);

describe('the colour picker page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ColourPickerView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('colour-picker');
        expect(page.text()).toContain('Your own palette');
        expect(page.text()).toContain('Mix your own');
    });

    it("offers the job palette by name and keeps the palette's spelling", async () => {
        const page = mount(ColourPickerView, { attachTo: document.body });
        await flushPromises();
        const field = [...document.querySelectorAll<HTMLButtonElement>('button[aria-label]')].find(
            (b) => b.getAttribute('aria-label')?.endsWith(', Job category'),
        )!;
        field.click();
        await flushPromises();
        const panel = document.querySelector<HTMLElement>('[data-slot="popover-panel"]')!;
        const options = [...panel.querySelectorAll<HTMLElement>('[role="option"]')];
        expect(options).toHaveLength(8);
        options.find((o) => o.getAttribute('aria-label') === 'Repair red')!.click();
        await flushPromises();
        expect(page.get('[data-testid="stored-category"]').text()).toBe('#c0392b');
    });

    it('draws a picker inside a form field with one label, named by the field', async () => {
        const page = mount(ColourPickerView, { attachTo: document.body });
        await flushPromises();
        const label = [...document.querySelectorAll('label')].find((el) =>
            el.textContent?.startsWith('Frame colour'),
        )!;
        const control = document.getElementById(label.htmlFor)!;
        expect(control.getAttribute('aria-invalid')).toBe('true');
        expect(control.getAttribute('aria-label')).toBe('Choose a colour, Frame colour');
        expect(page.text().split('Frame colour').length - 1).toBe(1);
    });
});

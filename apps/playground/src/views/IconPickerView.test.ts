import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import IconPickerView from './IconPickerView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

describe('the icon picker page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(IconPickerView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('icon-picker');
        expect(page.text()).toContain('Your own group ids');
    });

    it('heads the remapped groups by their own words and folds digraphs in the search', async () => {
        const page = mount(IconPickerView, { attachTo: document.body });
        await flushPromises();
        const sign = [...document.querySelectorAll<HTMLButtonElement>('button[aria-label]')].find(
            (b) => b.getAttribute('aria-label')?.endsWith(', Workshop sign'),
        )!;
        sign.click();
        await flushPromises();
        const panel = document.querySelector<HTMLElement>('[data-slot="popover-panel"]')!;
        const headings = [...panel.querySelectorAll('[role="group"] > p')].map((p) =>
            p.textContent?.trim(),
        );
        expect(headings).toEqual(expect.arrayContaining(['Locations', 'Paperwork', 'Signs']));
        expect(headings).not.toContain('Places');
        await settle();
        const search = panel.querySelector('input')!;
        search.value = 'fahrraeder';
        search.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
        const found = [...panel.querySelectorAll('[role="option"]')].map((o) =>
            o.textContent?.trim(),
        );
        expect(found).toEqual(['🚴']);
        page.unmount();
    });

    it('draws a picker inside a form field with one label, named by the field', async () => {
        const page = mount(IconPickerView, { attachTo: document.body });
        await flushPromises();
        const label = [...document.querySelectorAll('label')].find((el) =>
            el.textContent?.startsWith('Mechanic symbol'),
        )!;
        const control = document.getElementById(label.htmlFor)!;
        expect(control.getAttribute('aria-invalid')).toBe('true');
        expect(control.getAttribute('aria-label')).toBe('Choose a symbol, Mechanic symbol');
        expect(page.text().split('Mechanic symbol').length - 1).toBe(1);
    });
});

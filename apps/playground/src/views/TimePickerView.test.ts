import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TimePickerView from './TimePickerView.vue';

enableAutoUnmount(afterEach);

describe('the time picker page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(TimePickerView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('time-picker');
        expect(page.text()).toContain('Inside a form field');
    });

    it('draws a picker inside a form field with one label, named by the field', async () => {
        const page = mount(TimePickerView, { attachTo: document.body });
        await flushPromises();
        const label = [...document.querySelectorAll('label')].find((el) =>
            el.textContent?.startsWith('Hand-over time'),
        )!;
        const input = document.getElementById(label.htmlFor) as HTMLInputElement;
        expect(input.getAttribute('aria-labelledby')).toBe(label.id);
        expect(input.getAttribute('aria-invalid')).toBe('true');
        expect(page.text().split('Hand-over time').length - 1).toBe(1);
        const named = [...document.querySelectorAll('button[aria-label]')].filter(
            (b) => b.getAttribute('aria-label') === 'Choose a time, Hand-over time',
        );
        expect(named).toHaveLength(1);
    });
});

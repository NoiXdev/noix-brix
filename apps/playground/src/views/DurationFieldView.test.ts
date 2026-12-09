import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import DurationFieldView from './DurationFieldView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

describe('the duration field page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(DurationFieldView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('duration-field');
        expect(page.text()).toContain('Refused and rounded');
        expect(page.text()).toContain('Labour time: 90 minutes');
    });

    it('writes a typed duration and hands a refusal to its form field', async () => {
        const page = mount(DurationFieldView, { attachTo: document.body });
        await flushPromises();
        await settle();
        const [labour] = page.findAll<HTMLInputElement>('input');
        expect(labour!.element.value).toBe('1:30');
        await labour!.trigger('focus');
        await labour!.setValue('2h 15m');
        await labour!.trigger('blur');
        await flushPromises();
        expect(labour!.element.value).toBe('2:15');
        expect(page.text()).toContain('Labour time: 135 minutes');
        await labour!.trigger('focus');
        await labour!.setValue('soon');
        await labour!.trigger('blur');
        await flushPromises();
        expect(page.text()).toContain('Type a duration such as 1:30, 1,5 or 90m.');
        expect(labour!.attributes('aria-invalid')).toBe('true');
    });
});

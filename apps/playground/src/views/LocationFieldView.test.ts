import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import LocationFieldView from './LocationFieldView.vue';

enableAutoUnmount(afterEach);

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

describe('the location field page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(LocationFieldView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('location-field');
        expect(page.text()).toContain('Refused and rounded');
        expect(page.text()).toContain('Pick-up point: 50.937531, 6.960279');
    });

    it('writes a typed point and hands a refusal to its form field', async () => {
        const page = mount(LocationFieldView, { attachTo: document.body });
        await flushPromises();
        await settle();
        const [lat, lng] = page.findAll<HTMLInputElement>('[data-slot="location-field-input"]');
        await lat!.setValue('50,95');
        await lng!.setValue('7');
        lng!.element.dispatchEvent(new FocusEvent('blur'));
        await flushPromises();
        expect(page.text()).toContain('Pick-up point: 50.95, 7');
        await lat!.setValue('95');
        lat!.element.dispatchEvent(new FocusEvent('blur'));
        await flushPromises();
        expect(page.text()).toContain('Latitude is between -90 and 90.');
        expect(lat!.attributes('aria-invalid')).toBe('true');
    });
});

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import RadioGroupView from './RadioGroupView.vue';

enableAutoUnmount(afterEach);

describe('the radio group page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(RadioGroupView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('radio-group');
        const text = page.text();
        for (const title of [
            'Vertical with descriptions',
            'Horizontal with a hint',
            'Required and invalid',
            'Choice cards',
            'Nothing chosen',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="radio-group"]')).toHaveLength(4);
        expect(page.findAll('[data-slot="choice-cards"]')).toHaveLength(2);
    });

    it('takes the error away once someone is chosen to pay', async () => {
        const page = mount(RadioGroupView, { attachTo: document.body });
        await flushPromises();

        expect(page.text()).toContain('Choose who pays for this job.');
        const group = page.get('[aria-label="Who pays?"]');
        expect(group.attributes('aria-invalid')).toBe('true');
        await group.findAll('[role="radio"]')[1]!.trigger('click');
        expect(page.text()).not.toContain('Choose who pays for this job.');
        expect(group.attributes('aria-invalid')).toBeUndefined();
    });
});

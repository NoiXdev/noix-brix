import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import MorphSelectView from './MorphSelectView.vue';

enableAutoUnmount(afterEach);

describe('the morph select page', () => {
    it('starts the edited field on its string-keyed record, labelled without a search', async () => {
        const page = mount(MorphSelectView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('morph-select');
        const inputs = page.findAll('[data-testid="combobox-input"]');
        expect((inputs[1]!.element as HTMLInputElement).value).toBe('Dev Patel');
        expect(page.text()).toContain('customer #cus_12');
    });

    it('adds a created customer and chooses it', async () => {
        const page = mount(MorphSelectView, { attachTo: document.body });
        await flushPromises();
        const field = page.findAllComponents({ name: 'MorphSelect' }).at(2)!;
        field.vm.$emit('create', { type: 'customer', term: 'Alex Nakamura' });
        await flushPromises();
        expect(page.text()).toContain('customer #100');
        const input = page.findAll('[data-testid="combobox-input"]')[2]!;
        expect((input.element as HTMLInputElement).value).toBe('Alex Nakamura');
    });
});

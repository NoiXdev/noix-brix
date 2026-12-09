import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import RepeatableRowsView from './RepeatableRowsView.vue';

enableAutoUnmount(afterEach);

describe('the repeatable rows page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(RepeatableRowsView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('repeatable-rows');
        const text = page.text();
        for (const title of [
            'Bike specs, with a text view',
            'Parts on a job',
            'A name used twice',
            'No rows yet',
            'In a form',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="repeatable-rows"]')).toHaveLength(5);
        expect(page.find('[data-slot="repeatable-rows-field-error"]').text()).toBe(
            'Each name is used once.',
        );
        expect(page.find('[data-slot="repeatable-rows-empty"]').text()).toContain(
            'No fittings yet.',
        );
    });

    it('adds a part from its button', async () => {
        const page = mount(RepeatableRowsView, { attachTo: document.body });
        await flushPromises();
        const parts = page.findAll('[data-slot="repeatable-rows"]')[1]!;
        await parts.get('[data-slot="repeatable-rows-add"] button').trigger('click');
        expect(parts.findAll('[data-slot="repeatable-rows-row"]')).toHaveLength(3);
    });
});

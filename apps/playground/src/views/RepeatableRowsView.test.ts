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
            "Parts with a note and the stockroom's answer",
            'A name used twice',
            'No rows yet',
            'A row that must stay',
            'Rows stacked in a narrow field',
            'A visible label',
            'Values that must not show',
            'Add a fitting',
            'A stored text that cannot be read',
            'In a form',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="repeatable-rows"]')).toHaveLength(11);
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

    it('moves a part with its buttons', async () => {
        const page = mount(RepeatableRowsView, { attachTo: document.body });
        await flushPromises();
        const parts = page.findAll('[data-slot="repeatable-rows"]')[1]!;
        await parts
            .findAll('[data-slot="repeatable-rows-move"]')[0]!
            .findAll('button')[1]!
            .trigger('click');
        await flushPromises();
        const first = parts.findAll('[data-slot="repeatable-rows-row"]')[0]!;
        expect((first.find('input').element as HTMLInputElement).value).toBe('Chain');
    });

    it('draws the details and stock answer section', async () => {
        const page = mount(RepeatableRowsView, { attachTo: document.body });
        await flushPromises();
        const ordered = page.findAll('[data-slot="repeatable-rows"]')[2]!;
        expect(ordered.findAll('[data-slot="repeatable-rows-details"]')).toHaveLength(3);
        expect(ordered.find('[aria-label="Fitter’s note, row 3"]').exists()).toBe(true);
    });

    it("shows the stockroom's answer after Check stock and hides a row's message once that row is edited", async () => {
        const page = mount(RepeatableRowsView, { attachTo: document.body });
        await flushPromises();
        const ordered = page.findAll('[data-slot="repeatable-rows"]')[2]!;
        expect(ordered.find('[data-slot="repeatable-rows-field-error"]').exists()).toBe(false);
        const check = page.findAll('button').find((button) => button.text() === 'Check stock')!;
        await check.trigger('click');
        await flushPromises();
        expect(ordered.get('[data-slot="repeatable-rows-field-error"]').text()).toBe(
            'Only 2 in stock.',
        );
        expect(ordered.get('[data-slot="repeatable-rows-detail-error"]').text()).toBe(
            'Keep the note under 40 characters.',
        );
        await ordered.get('[aria-label="Quantity, row 2"]').setValue('2');
        await flushPromises();
        expect(ordered.find('[data-slot="repeatable-rows-field-error"]').exists()).toBe(false);
        expect(ordered.find('[data-slot="repeatable-rows-detail-error"]').exists()).toBe(true);
    });

    it('names each row’s supplier switch apart', async () => {
        const page = mount(RepeatableRowsView, { attachTo: document.body });
        await flushPromises();
        const ordered = page.findAll('[data-slot="repeatable-rows"]')[2]!;
        const names = ordered
            .findAll('[role="switch"]')
            .map((control) =>
                document
                    .querySelector(`label[for="${control.attributes('id')}"]`)!
                    .textContent!.trim(),
            );
        expect(names).toEqual([
            'Order from the supplier, row 1',
            'Order from the supplier, row 2',
            'Order from the supplier, row 3',
        ]);
    });
});

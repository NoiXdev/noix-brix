import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SortableListView from './SortableListView.vue';

enableAutoUnmount(afterEach);

const wait = (ms = 5) => new Promise<void>((resolve) => setTimeout(resolve, ms));

describe('the sortable list page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SortableListView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('sortable-list');
        const text = page.text();
        for (const title of [
            'Repair checklist',
            'By the handle only',
            'In a popover panel: the column menu',
            'In a form',
            'Connected lists',
            'Sections',
        ])
            expect(text).toContain(title);
        // Three on their own, two benches, and the sections' outer list with its four.
        expect(page.findAll('[data-slot="sortable-list"]')).toHaveLength(10);
    });

    it('takes the new order from a move button', async () => {
        const page = mount(SortableListView, { attachTo: document.body });
        await flushPromises();
        await wait();

        await page.get('[aria-label="Move Lube chain up"]').trigger('click');
        const rows = page
            .get('[aria-label="Repair checklist"]')
            .findAll('[data-slot="sortable-list-item"]')
            .map((row) => row.attributes('data-item'));
        expect(rows).toEqual(['frame', 'lube', 'wheels', 'brakes', 'ride']);
    });

    it('the connected demo draws two lists in one group', async () => {
        const page = mount(SortableListView, { attachTo: document.body });
        await flushPromises();
        const group = page
            .findAll('[data-slot="sortable-group"]')
            .find((each) => each.attributes('aria-label') === 'Workshop benches')!;
        expect(group.findAll('ul').map((list) => list.attributes('aria-label'))).toEqual([
            'Bench 1 · Mara',
            'Bench 2 · Tomás',
        ]);
    });

    it('the sections demo draws four nested lists, one empty with its line', async () => {
        const page = mount(SortableListView, { attachTo: document.body });
        await flushPromises();
        const group = page
            .findAll('[data-slot="sortable-group"]')
            .find((each) => each.attributes('aria-label') === 'Service steps')!;
        expect(group.findAll('[data-slot="sortable-list-nested"]')).toHaveLength(4);
        const empty = group.findAll('[data-slot="sortable-list-empty"]');
        expect(empty).toHaveLength(1);
        expect(empty[0]!.text()).toBe('No steps yet.');
    });
});

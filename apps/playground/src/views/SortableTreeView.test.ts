import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SortableTreeView from './SortableTreeView.vue';

enableAutoUnmount(afterEach);

const wait = (ms = 10) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const press = (el: Element, key: string) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const rowOf = (tree: Element, name: string) =>
    [...tree.querySelectorAll<HTMLElement>('[data-slot="sortable-tree-row"]')].find(
        (row) => row.querySelector('[data-slot="sortable-tree-label"]')?.textContent === name,
    )!;

describe('the sortable tree page', () => {
    it('renders its scenes and the family it takes its facts from', async () => {
        const page = mount(SortableTreeView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('sortable-tree');
        const text = page.text();
        for (const title of [
            'On the page',
            'In a card',
            'Right to left',
            'A refused move',
            'An answer that waits',
            'An empty tree',
            'At 360px and the touch size',
            'In a form',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="sortable-tree"]')).toHaveLength(8);
        const first = page.get('[aria-label="Part categories"]').element;
        // Pads is selected, Tools carries the lock, and the empty tree draws its line.
        expect(rowOf(first, 'Pads').getAttribute('aria-selected')).toBe('true');
        expect(
            rowOf(first, 'Tools').querySelector('[data-slot="sortable-tree-fixed"]'),
        ).not.toBeNull();
        const empty = page.get('[aria-label="Storage areas, none yet"]').element.parentElement!;
        expect(empty.querySelector('[data-slot="sortable-tree-empty"]')!.textContent!.trim()).toBe(
            'Nothing here yet.',
        );
        expect(
            page.get('[aria-label="Storage areas"]').element.closest('[data-brix-control-size]'),
        ).not.toBeNull();
    });

    it('acts on a row from its button', async () => {
        const page = mount(SortableTreeView, { attachTo: document.body });
        await flushPromises();
        const first = page.get('[aria-label="Part categories"]').element;
        rowOf(first, 'Rotors').querySelector<HTMLElement>('[data-action="remove"]')!.click();
        await flushPromises();
        expect(page.get('[data-testid="sortable-tree-last-action"]').text()).toBe('Remove Rotors');
    });

    it('refuses a move into Brakes and draws the reason', async () => {
        const page = mount(SortableTreeView, { attachTo: document.body });
        await flushPromises();
        const tree = page.get('[aria-label="Part categories, Brakes refuses"]').element;
        const chains = rowOf(tree, 'Chains');
        chains.focus();
        press(chains, ' ');
        await wait();
        // Down past Cassettes and Chainrings, then out to the top and down into Brakes' place.
        for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown']) {
            press(rowOf(tree, 'Chains'), key);
            await wait();
        }
        press(rowOf(tree, 'Chains'), ' ');
        await wait();
        const refusal = document.querySelector('[data-slot="sortable-tree-refusal"]');
        expect(refusal?.textContent?.trim()).toBe(
            'Chains was not moved: Brakes holds brake parts only.',
        );
        expect(rowOf(tree, 'Chains').getAttribute('aria-level')).toBe('2');
    });
});

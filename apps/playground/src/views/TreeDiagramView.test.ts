import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TreeDiagramView from './TreeDiagramView.vue';

enableAutoUnmount(afterEach);

const press = (el: Element, key: string) =>
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
const nodeOf = (tree: Element, key: string) =>
    tree.querySelector<HTMLElement>(`[data-tree-key="${key}"]`)!;

describe('the tree diagram page', () => {
    it('renders its scenes and the family it takes its facts from', async () => {
        const page = mount(TreeDiagramView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('tree-diagram');
        const text = page.text();
        for (const title of [
            'Down, as cards',
            'Across, as pills',
            'Compact, several selected',
            'Right to left',
            'Filtered',
            'A branch that loads',
            'A refused move',
            'In a card, empty',
            'In a form',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="tree-diagram"]')).toHaveLength(9);
        const first = page.get('[role="tree"][aria-label="Workshop people"]').element;
        expect(nodeOf(first, 'bench').getAttribute('aria-selected')).toBe('true');
        expect(nodeOf(first, 'tom').getAttribute('aria-label')).toBe(
            'Tom Albers, Fleet lead, 2 more',
        );
        const filtered = page.get('[role="tree"][aria-label="Workshop people, filtered"]').element;
        expect(filtered.querySelectorAll('[role="treeitem"]')).toHaveLength(5);
        expect(text).toContain('Nothing to show');
    });

    it('opens a node with Enter', async () => {
        const page = mount(TreeDiagramView, { attachTo: document.body });
        await flushPromises();
        const first = page.get('[role="tree"][aria-label="Workshop people"]').element;
        const shop = nodeOf(first, 'shop');
        shop.focus();
        press(shop, 'Enter');
        await flushPromises();
        expect(page.get('[data-testid="tree-diagram-last-open"]').text()).toBe('Open Shop floor');
    });
});

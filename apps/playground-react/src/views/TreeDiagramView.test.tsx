import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { TreeDiagramView } from './TreeDiagramView';

afterEach(cleanup);

const nodeOf = (tree: Element, key: string) =>
    tree.querySelector<HTMLElement>(`[data-tree-key="${key}"]`)!;

describe('the tree diagram page', () => {
    it('renders its scenes and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<TreeDiagramView />);
        const text = container.textContent ?? '';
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
        expect(container.querySelectorAll('[data-slot="tree-diagram"]')).toHaveLength(9);
        const first = container.querySelector('[role="tree"][aria-label="Workshop people"]')!;
        expect(nodeOf(first, 'bench').getAttribute('aria-selected')).toBe('true');
        expect(nodeOf(first, 'tom').getAttribute('aria-label')).toBe(
            'Tom Albers, Fleet lead, 2 more',
        );
        const filtered = container.querySelector(
            '[role="tree"][aria-label="Workshop people, filtered"]',
        )!;
        expect(filtered.querySelectorAll('[role="treeitem"]')).toHaveLength(5);
        expect(text).toContain('Nothing to show');
    });

    it('opens a node with Enter', () => {
        const { container } = render(<TreeDiagramView />);
        const first = container.querySelector('[role="tree"][aria-label="Workshop people"]')!;
        const shop = nodeOf(first, 'shop');
        act(() => shop.focus());
        fireEvent.keyDown(shop, { key: 'Enter' });
        expect(container.querySelector('[data-testid="tree-diagram-last-open"]')!.textContent).toBe(
            'Open Shop floor',
        );
    });
});

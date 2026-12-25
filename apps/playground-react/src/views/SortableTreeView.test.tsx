import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SortableTreeView } from './SortableTreeView';

afterEach(cleanup);

const wait = () =>
    act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
    });
const rowOf = (tree: Element, name: string) =>
    [...tree.querySelectorAll<HTMLElement>('[data-slot="sortable-tree-row"]')].find(
        (row) => row.querySelector('[data-slot="sortable-tree-label"]')?.textContent === name,
    )!;

describe('the sortable tree page', () => {
    it('renders its scenes and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<SortableTreeView />);
        const text = container.textContent ?? '';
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
        expect(container.querySelectorAll('[data-slot="sortable-tree"]')).toHaveLength(8);
        const first = container.querySelector('[aria-label="Part categories"]')!;
        expect(rowOf(first, 'Pads').getAttribute('aria-selected')).toBe('true');
        expect(
            rowOf(first, 'Tools').querySelector('[data-slot="sortable-tree-fixed"]'),
        ).not.toBeNull();
        const empty = container.querySelector(
            '[aria-label="Storage areas, none yet"]',
        )!.parentElement!;
        expect(empty.querySelector('[data-slot="sortable-tree-empty"]')!.textContent).toBe(
            'Nothing here yet.',
        );
        expect(
            container
                .querySelector('[aria-label="Storage areas"]')!
                .closest('[data-brix-control-size]'),
        ).not.toBeNull();
    });

    it('acts on a row from its button', () => {
        const { container, getByTestId } = render(<SortableTreeView />);
        const first = container.querySelector('[aria-label="Part categories"]')!;
        fireEvent.click(rowOf(first, 'Rotors').querySelector('[data-action="remove"]')!);
        expect(getByTestId('sortable-tree-last-action').textContent).toBe('Remove Rotors');
    });

    it('refuses a move into Brakes and draws the reason', async () => {
        const { container } = render(<SortableTreeView />);
        const tree = container.querySelector('[aria-label="Part categories, Brakes refuses"]')!;
        act(() => rowOf(tree, 'Chains').focus());
        fireEvent.keyDown(rowOf(tree, 'Chains'), { key: ' ' });
        await wait();
        for (const key of ['ArrowDown', 'ArrowDown', 'ArrowDown']) {
            fireEvent.keyDown(rowOf(tree, 'Chains'), { key });
            await wait();
        }
        fireEvent.keyDown(rowOf(tree, 'Chains'), { key: ' ' });
        await wait();
        expect(
            container.querySelector('[data-slot="sortable-tree-refusal"]')?.textContent?.trim(),
        ).toBe('Chains was not moved: Brakes holds brake parts only.');
        expect(rowOf(tree, 'Chains').getAttribute('aria-level')).toBe('2');
    });
});

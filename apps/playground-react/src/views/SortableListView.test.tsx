import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { SortableListView } from './SortableListView';

afterEach(cleanup);

describe('the sortable list page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<SortableListView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Repair checklist',
            'By the handle only',
            'In a popover panel: the column menu',
            'In a form',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="sortable-list"]')).toHaveLength(3);
    });

    it('takes the new order from a move button', () => {
        const { container } = render(<SortableListView />);

        fireEvent.click(container.querySelector('[aria-label="Move Lube chain up"]')!);
        const rows = [
            ...container
                .querySelector('[aria-label="Repair checklist"]')!
                .querySelectorAll<HTMLElement>('[data-slot="sortable-list-item"]'),
        ].map((row) => row.dataset.item);
        expect(rows).toEqual(['frame', 'lube', 'wheels', 'brakes', 'ride']);
    });
});

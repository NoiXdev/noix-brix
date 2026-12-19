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
            'Connected lists',
            'Sections',
        ])
            expect(text).toContain(title);
        // Three on their own, two benches, and the sections' outer list with its four.
        expect(container.querySelectorAll('[data-slot="sortable-list"]')).toHaveLength(10);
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

    it('the connected demo draws two lists in one group', () => {
        const { container } = render(<SortableListView />);
        const group = container.querySelector(
            '[data-slot="sortable-group"][aria-label="Workshop benches"]',
        )!;
        expect(
            [...group.querySelectorAll('ul')].map((list) => list.getAttribute('aria-label')),
        ).toEqual(['Bench 1 · Mara', 'Bench 2 · Tomás']);
    });

    it('the sections demo draws four nested lists, one empty with its line', () => {
        const { container } = render(<SortableListView />);
        const group = container.querySelector(
            '[data-slot="sortable-group"][aria-label="Service steps"]',
        )!;
        expect(group.querySelectorAll('[data-slot="sortable-list-nested"]')).toHaveLength(4);
        const empty = group.querySelectorAll('[data-slot="sortable-list-empty"]');
        expect(empty).toHaveLength(1);
        expect(empty[0]!.textContent).toBe('No steps yet.');
    });
});

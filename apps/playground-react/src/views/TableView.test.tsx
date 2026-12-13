import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import facts from '../facts.generated.json';
import { repairJobs } from '../../../playground/src/fixtures/workshop';
import { TableView } from './TableView';

afterEach(cleanup);

describe('the table page', () => {
    // `FamilyPage` throws for a family with no generated facts, so rendering at all proves the
    // page names a family the facts file knows; the key is asserted as well.
    it('takes its facts from the table family', () => {
        const { container } = render(<TableView />);
        expect(Object.keys(facts)).toContain('table');
        expect(container.querySelector('h1')?.textContent).toContain('Table');
    });

    it('renders its blocks in the Vue page order', () => {
        const { container } = render(<TableView />);
        const text = container.textContent ?? '';
        const titles = [
            'A table with every part',
            'At the four table densities',
            'Loading is not empty',
            'Selected and expanded rows',
            'More columns than fit',
            'Inside a form section',
            'Usage',
        ];
        const at = titles.map((title) => text.indexOf(title));
        expect(at.every((i) => i >= 0)).toBe(true);
        expect([...at].sort((a, b) => a - b)).toEqual(at);
    });

    it('draws a row for every job, selects the first pick and marks the rest unselected', () => {
        const { container } = render(<TableView />);
        const first = container.querySelectorAll('[data-slot="table"]')[0]!;

        expect(first.querySelectorAll('tbody tr')).toHaveLength(repairJobs.length);
        expect(first.querySelectorAll('tbody tr[data-state="selected"]')).toHaveLength(1);
        expect(first.querySelector('tfoot')!.textContent).toContain(`${repairJobs.length} jobs`);
    });

    it('selects every row from the header checkbox and shows the mixed state before', () => {
        const { container } = render(<TableView />);
        const head = container.querySelector<HTMLElement>('[aria-label="Select every job"]')!;

        expect(head.getAttribute('aria-checked')).toBe('mixed');
        fireEvent.click(head);
        expect(head.getAttribute('aria-checked')).toBe('true');
        const first = container.querySelectorAll('[data-slot="table"]')[0]!;
        expect(first.querySelectorAll('tbody tr[data-state="selected"]').length).toBe(
            repairJobs.length,
        );
    });

    it('flips the loading table between the loading sentence and the caller message', () => {
        const { container, getByText } = render(<TableView />);
        const busy = container.querySelectorAll('table[aria-busy="true"]');
        expect(busy).toHaveLength(1);
        expect(busy[0]!.textContent).toContain('Loading data…');

        fireEvent.click(getByText('Finish loading'));
        expect(container.querySelectorAll('table[aria-busy="true"]')).toHaveLength(0);
        expect(container.textContent).not.toContain('Loading data…');
        expect(container.textContent).toContain('No jobs match this filter.');
    });

    it('carries the container 4px the focus ring needs on every table it draws', () => {
        const { container } = render(<TableView />);
        const boxes = container.querySelectorAll('[data-slot="table-container"]');

        expect(boxes.length).toBeGreaterThan(5);
        for (const box of boxes) {
            expect(box.classList.contains('py-1')).toBe(true);
            expect(box.classList.contains('-my-1')).toBe(true);
        }
    });

    it('puts each density under its own attribute and leaves normal without one', () => {
        const { container } = render(<TableView />);

        expect(container.querySelectorAll('[data-brix-table-density="compact"]')).toHaveLength(1);
        expect(container.querySelectorAll('[data-brix-table-density="dense"]')).toHaveLength(1);
        expect(container.querySelectorAll('[data-brix-table-density="normal"]')).toHaveLength(0);
    });

    it('draws the four steps roomiest first, comfortable under its own attribute', () => {
        const { container } = render(<TableView />);

        expect(container.querySelectorAll('[data-brix-table-density="comfortable"]')).toHaveLength(
            1,
        );
        const block = container.querySelector(
            '[data-brix-table-density="comfortable"]',
        )!.parentElement!;
        expect([...block.children].map((step) => step.querySelector('p')?.textContent)).toEqual([
            'Comfortable',
            'Normal',
            'Compact',
            'Dense',
        ]);
    });

    it('toggles the expanded disclosure the row washes for', () => {
        const { container } = render(<TableView />);
        const button = container.querySelector<HTMLElement>('button[aria-expanded]')!;

        expect(button.getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(button);
        expect(button.getAttribute('aria-expanded')).toBe('false');
    });
});

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { ActiveFilters } from './ActiveFilters';
import type { ActiveFilter } from './types';

afterEach(cleanup);

const FILTERS: ActiveFilter[] = [
    { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
    { id: 'booked', label: 'Booked: this week' },
];
const slot = (root: ParentNode, name: string): HTMLElement | null =>
    root.querySelector(`[data-slot="${name}"]`);
const slots = (root: ParentNode, name: string): HTMLElement[] =>
    Array.from(root.querySelectorAll(`[data-slot="${name}"]`));

/** The pills under a parent that drops a filter when its pill asks. */
function Page({ start = FILTERS }: { start?: ActiveFilter[] }) {
    const [filters, setFilters] = useState(start);
    return (
        <ActiveFilters
            filters={filters}
            onRemove={(id) => setFilters(filters.filter((f) => f.id !== id))}
        />
    );
}

describe('ActiveFilters', () => {
    it('draws a neutral removable chip per filter with a border edge, then Reset', () => {
        const { container } = render(<ActiveFilters filters={FILTERS} />);
        expect(slot(container, 'active-filters')!.className).toBe('contents');
        const chips = slots(container, 'chip');
        expect(chips.map((c) => slot(c, 'chip-label')!.textContent)).toEqual([
            'Mechanic: Pavel Idris',
            'Booked: this week',
        ]);
        for (const chip of chips) {
            expect(chip.getAttribute('data-kind')).toBe('removable');
            expect(chip.getAttribute('data-tone')).toBe('neutral');
            expect(chip.classList.contains('border-border')).toBe(true);
            expect(chip.classList.contains('border-transparent')).toBe(false);
            expect(chip.classList.contains('max-w-[24ch]')).toBe(true);
            expect(chip.classList.contains('max-w-full')).toBe(false);
        }
        const reset = slot(container, 'active-filters-reset')!;
        expect(reset.tagName).toBe('BUTTON');
        expect(reset.getAttribute('type')).toBe('button');
        expect(reset.textContent).toBe('Reset filters');
        for (const cls of [
            'text-primary-on-wash',
            'text-[12.5px]',
            'font-medium',
            'hover:underline',
            'focus-visible:ring-2',
            'focus-visible:ring-offset-2',
        ])
            expect(reset.classList.contains(cls)).toBe(true);
        expect(reset.previousElementSibling).toBe(chips[1]);
    });

    it('names each remove button', () => {
        const { container } = render(<ActiveFilters filters={FILTERS} />);
        expect(slots(container, 'chip-remove').map((b) => b.getAttribute('aria-label'))).toEqual([
            'Remove filter Mechanic: Pavel Idris',
            'Remove filter Booked: this week',
        ]);
    });

    it('takes its wording from the label contract', () => {
        const { container } = render(
            <UiLabelsProvider
                labels={{
                    filterRemove: 'Filter {label} entfernen',
                    filterReset: 'Filter zurücksetzen',
                }}
            >
                <ActiveFilters filters={FILTERS.slice(0, 1)} />
            </UiLabelsProvider>,
        );
        expect(slot(container, 'chip-remove')!.getAttribute('aria-label')).toBe(
            'Filter Mechanic: Pavel Idris entfernen',
        );
        expect(slot(container, 'active-filters-reset')!.textContent).toBe('Filter zurücksetzen');
    });

    it('calls onRemove with the id, and onReset', () => {
        const onRemove = vi.fn();
        const onReset = vi.fn();
        const { container } = render(
            <ActiveFilters filters={FILTERS} onRemove={onRemove} onReset={onReset} />,
        );
        fireEvent.click(slots(container, 'chip-remove')[1]!);
        expect(onRemove).toHaveBeenCalledWith('booked');
        fireEvent.click(slot(container, 'active-filters-reset')!);
        expect(onReset).toHaveBeenCalledTimes(1);
    });

    it('moves focus to the next pill when one goes', () => {
        const { container } = render(<Page />);
        const first = slots(container, 'chip-remove')[0]!;
        act(() => first.focus());
        fireEvent.click(first);
        expect(document.activeElement).toBe(slot(container, 'chip-remove'));
    });

    it('hands focus to reset when the last pill goes', () => {
        const { container } = render(<Page start={FILTERS.slice(0, 1)} />);
        const only = slot(container, 'chip-remove')!;
        act(() => only.focus());
        fireEvent.click(only);
        expect(slot(container, 'chip')).toBeNull();
        expect(document.activeElement).toBe(slot(container, 'active-filters-reset'));
    });

    it('leaves focus alone when a pill goes while it is elsewhere', () => {
        const outside = document.createElement('button');
        document.body.append(outside);
        try {
            const { rerender } = render(<ActiveFilters filters={FILTERS} />);
            act(() => outside.focus());
            rerender(<ActiveFilters filters={[]} />);
            expect(document.activeElement).toBe(outside);
        } finally {
            outside.remove();
        }
    });
});

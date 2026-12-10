import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { ActiveFilters } from './ActiveFilters';
import { FilterBar } from './FilterBar';
import type { ActiveFilter } from './types';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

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
    it('draws a neutral removable chip per filter with a border edge, and nothing else', () => {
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
        // Reset is the filter bar's, so it can stay outside a folded bar's region.
        expect(slot(container, 'active-filters')!.children).toHaveLength(2);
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
            <UiLabelsProvider labels={{ filterRemove: 'Filter {label} entfernen' }}>
                <ActiveFilters filters={FILTERS.slice(0, 1)} />
            </UiLabelsProvider>,
        );
        expect(slot(container, 'chip-remove')!.getAttribute('aria-label')).toBe(
            'Filter Mechanic: Pavel Idris entfernen',
        );
    });

    it('calls onRemove with the id', () => {
        const onRemove = vi.fn();
        const { container } = render(<ActiveFilters filters={FILTERS} onRemove={onRemove} />);
        fireEvent.click(slots(container, 'chip-remove')[1]!);
        expect(onRemove).toHaveBeenCalledWith('booked');
    });

    it('moves focus to the next pill when one goes', () => {
        const { container } = render(<Page />);
        const first = slots(container, 'chip-remove')[0]!;
        act(() => first.focus());
        fireEvent.click(first);
        expect(document.activeElement).toBe(slot(container, 'chip-remove'));
    });

    it('hands focus to the next pill, else the previous, else the bar', () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: true,
                media,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
            })),
        );
        const three = [...FILTERS, { id: 'tyre', label: 'Tyre: 28 inch' }];
        const page = (filters: ActiveFilter[]) => (
            <FilterBar label="Filter jobs" active={<ActiveFilters filters={filters} />} />
        );
        const { container, rerender } = render(page(three));
        const label = () => document.activeElement?.getAttribute('aria-label');

        // The page drops the middle pill while its button holds focus: the next one takes it.
        act(() => slots(container, 'chip-remove')[1]!.focus());
        rerender(page([three[0]!, three[2]!]));
        expect(label()).toBe('Remove filter Tyre: 28 inch');

        // The last pill goes: the previous one takes it.
        rerender(page([three[0]!]));
        expect(label()).toBe('Remove filter Mechanic: Pavel Idris');

        // No pill is left: the bar draws no Reset for an empty list and holds no other control,
        // so its own region takes it.
        rerender(page([]));
        expect(slot(container, 'filter-bar-reset')).toBeNull();
        expect(document.activeElement).toBe(slot(container, 'filter-bar'));
    });

    it("hands the last pill's focus to its own root outside a bar", () => {
        const { container } = render(<Page start={[FILTERS[0]!]} />);
        const root = slot(container, 'active-filters')!;
        expect(root.getAttribute('tabindex')).toBe('-1');
        const remove = slot(container, 'chip-remove')!;
        act(() => remove.focus());
        fireEvent.click(remove);
        expect(document.activeElement).toBe(root);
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

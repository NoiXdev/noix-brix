import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchField } from '../search-field';
import { ActiveFilters } from './ActiveFilters';
import { FilterBar } from './FilterBar';

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

/** A stand-in for window.matchMedia that answers every query with `matches`. */
function stubMatchMedia(matches: boolean, seen: string[] = []): void {
    vi.stubGlobal(
        'matchMedia',
        vi.fn((media: string) => {
            seen.push(media);
            return {
                matches,
                media,
                onchange: null,
                addEventListener: vi.fn(),
                removeEventListener: vi.fn(),
                addListener: vi.fn(),
                removeListener: vi.fn(),
                dispatchEvent: vi.fn(),
            };
        }),
    );
}

const slot = (root: ParentNode, name: string): HTMLElement | null =>
    root.querySelector(`[data-slot="${name}"]`);
const all = (root: ParentNode, selector: string) => root.querySelectorAll(selector);

function Bar(props: { activeCount?: number; active?: boolean; foldBelow?: 'lg' }) {
    return (
        <FilterBar
            label="Filter jobs"
            activeCount={props.activeCount}
            foldBelow={props.foldBelow}
            search={<SearchField label="Search jobs" />}
            actions={
                <button type="button" data-testid="export">
                    Export
                </button>
            }
            active={props.active === false ? null : <span data-testid="pills">pills</span>}
        >
            <button type="button" data-testid="quick">
                Ready
            </button>
        </FilterBar>
    );
}

describe('FilterBar', () => {
    it('is a search landmark named by its label', () => {
        stubMatchMedia(true);
        const { container } = render(<Bar />);
        const root = slot(container, 'filter-bar')!;
        expect(root).toBe(container.firstElementChild);
        expect(root.getAttribute('role')).toBe('search');
        expect(root.getAttribute('aria-label')).toBe('Filter jobs');
        expect(slot(container, 'filter-bar-row')!.className).toBe(
            'flex flex-wrap items-center gap-2 px-3 py-2.5',
        );
        const actions = slot(container, 'filter-bar-actions')!;
        for (const cls of ['ms-auto', 'flex', 'items-center', 'gap-2'])
            expect(actions.classList.contains(cls)).toBe(true);
    });

    it('draws the second row only while filtered', () => {
        stubMatchMedia(true);
        const { container, rerender } = render(<Bar />);
        const row = slot(container, 'filter-bar-active')!;
        expect(row.querySelector('[data-testid="pills"]')).not.toBeNull();
        for (const cls of ['flex', 'flex-wrap', 'gap-x-2', 'gap-y-1.5', 'px-3', 'pb-2.5'])
            expect(row.classList.contains(cls)).toBe(true);
        rerender(<Bar active={false} />);
        expect(slot(container, 'filter-bar-active')).toBeNull();
        for (const nothing of [undefined, false, '']) {
            rerender(<FilterBar label="Filter jobs" active={nothing} />);
            expect(slot(container, 'filter-bar-active')).toBeNull();
        }
    });

    it('renders one branch', () => {
        stubMatchMedia(true);
        const wide = render(<Bar activeCount={2} />);
        expect(slot(wide.container, 'filter-bar-fold')).toBeNull();
        expect(all(wide.container, '[data-testid="quick"]')).toHaveLength(1);
        expect(all(wide.container, '[data-testid="export"]')).toHaveLength(1);
        expect(all(wide.container, '[data-testid="pills"]')).toHaveLength(1);
        wide.unmount();

        stubMatchMedia(false);
        const { container } = render(<Bar activeCount={2} />);
        const fold = slot(container, 'filter-bar-fold')!;
        expect(fold.getAttribute('type')).toBe('button');
        expect(fold.getAttribute('aria-expanded')).toBe('false');
        expect(fold.getAttribute('aria-controls')).toBeNull();
        expect(all(container, 'input')).toHaveLength(1);
        expect(all(container, '[data-testid="quick"]')).toHaveLength(0);
        expect(all(container, '[data-testid="export"]')).toHaveLength(0);
        expect(all(container, '[data-testid="pills"]')).toHaveLength(0);

        fireEvent.click(fold);
        expect(fold.getAttribute('aria-expanded')).toBe('true');
        const region = slot(container, 'filter-bar-region')!;
        expect(fold.getAttribute('aria-controls')).toBe(region.id);
        expect(all(region, '[data-testid="quick"]')).toHaveLength(1);
        expect(all(region, '[data-testid="export"]')).toHaveLength(1);
        expect(all(region, '[data-testid="pills"]')).toHaveLength(1);
        expect(all(container, '[data-testid="quick"]')).toHaveLength(1);

        fireEvent.click(fold);
        expect(slot(container, 'filter-bar-region')).toBeNull();
    });

    it('folds below the breakpoint it is given', () => {
        const seen: string[] = [];
        stubMatchMedia(false, seen);
        render(<Bar foldBelow="lg" />);
        expect(seen).toContain('(min-width: 1024px)');
    });

    it('names the fold with its count', () => {
        stubMatchMedia(false);
        const counted = render(<Bar activeCount={2} />);
        const fold = slot(counted.container, 'filter-bar-fold')!;
        expect(fold.getAttribute('aria-label')).toBe('Filter, 2 active');
        const pill = slot(fold, 'filter-bar-fold-count')!;
        expect(pill.textContent).toBe('2');
        expect(pill.getAttribute('aria-hidden')).toBe('true');
        for (const cls of ['bg-primary', 'text-primary-foreground', 'rounded-full'])
            expect(pill.classList.contains(cls)).toBe(true);
        counted.unmount();

        for (const none of [undefined, 0, Number.NaN]) {
            const plain = render(<Bar activeCount={none} />);
            const button = slot(plain.container, 'filter-bar-fold')!;
            expect(button.getAttribute('aria-label')).toBeNull();
            expect(slot(button, 'filter-bar-fold-count')).toBeNull();
            expect(button.textContent).toBe('Filter');
            plain.unmount();
        }
    });

    it('hands focus to the field when the row goes', () => {
        stubMatchMedia(true);
        function Page() {
            const [filters, setFilters] = useState([
                { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
            ]);
            return (
                <FilterBar
                    label="Filter jobs"
                    search={<SearchField label="Search jobs" />}
                    active={
                        filters.length > 0 ? (
                            <ActiveFilters
                                filters={filters}
                                onRemove={(id) => setFilters(filters.filter((f) => f.id !== id))}
                            />
                        ) : null
                    }
                />
            );
        }
        const { container } = render(<Page />);
        const remove = slot(container, 'chip-remove')!;
        act(() => remove.focus());
        fireEvent.click(remove);
        expect(slot(container, 'filter-bar-active')).toBeNull();
        expect(document.activeElement).toBe(container.querySelector('input'));
    });

    it('leaves focus alone when the row goes while it is elsewhere', () => {
        stubMatchMedia(true);
        const page = (show: boolean) => (
            <FilterBar
                label="Filter jobs"
                search={<SearchField label="Search jobs" />}
                active={show ? <span>pills</span> : null}
            >
                <button type="button" id="ready">
                    Ready
                </button>
            </FilterBar>
        );
        const { container, rerender } = render(page(true));
        const ready = container.querySelector('#ready') as HTMLElement;
        act(() => ready.focus());
        rerender(page(false));
        expect(document.activeElement).toBe(ready);
    });

    it('puts className and every other prop on the root', () => {
        stubMatchMedia(true);
        const { container } = render(
            <FilterBar label="Filter jobs" className="border-b" data-testid="bar" />,
        );
        const root = slot(container, 'filter-bar')!;
        expect(root.classList.contains('border-b')).toBe(true);
        expect(root.getAttribute('data-testid')).toBe('bar');
    });
});

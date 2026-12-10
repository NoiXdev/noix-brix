import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SearchField } from '../search-field';
import { ActiveFilters } from './ActiveFilters';
import { FilterBar } from './FilterBar';
import { ResultCount } from './ResultCount';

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

function Bar(props: {
    activeCount?: number;
    active?: boolean;
    foldBelow?: 'lg';
    searchWidth?: string;
    onReset?: () => void;
}) {
    return (
        <FilterBar
            label="Filter jobs"
            activeCount={props.activeCount}
            foldBelow={props.foldBelow}
            searchWidth={props.searchWidth}
            onReset={props.onReset}
            count={
                props.active === false ? null : <ResultCount shown={12} total={137} noun="jobs" />
            }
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

    it('draws the second row only while filtered: the pills, Reset, then the count', () => {
        stubMatchMedia(true);
        const { container, rerender } = render(<Bar />);
        const row = slot(container, 'filter-bar-active')!;
        for (const cls of ['flex', 'flex-wrap', 'gap-x-2', 'gap-y-1.5', 'px-3', 'pb-2.5'])
            expect(row.classList.contains(cls)).toBe(true);
        const order = [...row.children].map(
            (el) => el.getAttribute('data-testid') ?? el.getAttribute('data-slot'),
        );
        expect(order).toEqual(['pills', 'filter-bar-reset', 'filter-bar-status']);
        expect(slot(container, 'filter-bar-status')!.classList.contains('ms-auto')).toBe(true);

        // Nothing filtered: the row holds only its empty status and takes no room.
        rerender(<Bar active={false} />);
        const idle = slot(container, 'filter-bar-active')!;
        expect(idle.className).toBe('flex');
        expect(slot(idle, 'filter-bar-reset')).toBeNull();
        expect(idle.textContent).toBe('');
        for (const nothing of [undefined, false, '']) {
            rerender(<FilterBar label="Filter jobs" active={nothing} actions={nothing} />);
            expect(slot(container, 'filter-bar-active')!.className).toBe('flex');
            expect(slot(container, 'filter-bar-actions')).toBeNull();
        }
    });

    it('draws Reset as the page draws its links, and calls onReset', () => {
        stubMatchMedia(true);
        const onReset = vi.fn();
        const { container } = render(<Bar onReset={onReset} />);
        const reset = slot(container, 'filter-bar-reset')!;
        expect(reset.tagName).toBe('BUTTON');
        expect(reset.getAttribute('type')).toBe('button');
        expect(reset.textContent).toBe('Reset filters');
        for (const cls of [
            'text-primary-on-wash',
            'text-[12.5px]',
            'font-semibold',
            'underline',
            'underline-offset-3',
            'focus-visible:ring-2',
            'focus-visible:ring-offset-2',
        ])
            expect(reset.classList.contains(cls)).toBe(true);
        expect(reset.classList.contains('hover:underline')).toBe(false);
        fireEvent.click(reset);
        expect(onReset).toHaveBeenCalledTimes(1);
    });

    it('keeps the count and Reset under the first row of a folded bar, open or shut', () => {
        stubMatchMedia(false);
        const { container } = render(<Bar activeCount={2} />);
        const line = slot(container, 'filter-bar-summary')!;
        expect(line.previousElementSibling).toBe(slot(container, 'filter-bar-row'));
        expect(line.textContent).toBe('12 of 137 jobsReset filters');
        const [first, second] = [...line.children];
        expect(first!.getAttribute('data-slot')).toBe('filter-bar-status');
        expect(second!.getAttribute('data-slot')).toBe('filter-bar-reset');
        expect(second!.classList.contains('ms-auto')).toBe(true);
        expect(container.querySelector('[data-testid="pills"]')).toBeNull();

        fireEvent.click(slot(container, 'filter-bar-fold')!);
        const region = slot(container, 'filter-bar-region')!;
        expect(region.querySelector('[data-testid="pills"]')).not.toBeNull();
        expect(slot(region, 'filter-bar-reset')).toBeNull();
        expect(slot(region, 'filter-bar-status')).toBeNull();
        expect(slot(container, 'filter-bar-summary')!.previousElementSibling).toBe(region);
    });

    it('mounts its status with the bar, empty, outside the fold', () => {
        for (const wide of [true, false]) {
            stubMatchMedia(wide);
            const { container, unmount } = render(<Bar active={false} />);
            const region = slot(container, 'filter-bar-status')!;
            expect(region.getAttribute('role')).toBe('status');
            expect(region.textContent).toBe('');
            expect(slot(container, 'filter-bar-region')).toBeNull();
            unmount();
        }
    });

    it('sets the count into the status already there, in one change', async () => {
        stubMatchMedia(true);
        const page = (shown: number | null, query: string) => (
            <FilterBar
                label="Filter jobs"
                search={<SearchField label="Search jobs" value={query} onValueChange={() => {}} />}
                count={
                    shown === null ? null : <ResultCount shown={shown} total={137} noun="jobs" />
                }
            />
        );
        const { container, rerender } = render(page(null, ''));
        const region = slot(container, 'filter-bar-status')!;
        let batches = 0;
        const observer = new MutationObserver(() => (batches += 1));
        observer.observe(region, { childList: true, characterData: true, subtree: true });
        try {
            rerender(page(12, ''));
            await act(async () => {});
            expect(batches).toBe(1);
            expect(slot(container, 'filter-bar-status')).toBe(region);
            expect(region.textContent).toBe('12 of 137 jobs');
            // The count is the bar's status's text, not a second live region inside it.
            expect(region.querySelector('[role]')).toBeNull();

            // Typing re-renders the bar; the count has not moved, so nothing is said.
            rerender(page(12, 'brake'));
            await act(async () => {});
            expect(batches).toBe(1);
        } finally {
            observer.disconnect();
        }
    });

    it('takes the width of its search slot, 260px unless told', () => {
        stubMatchMedia(true);
        const { container, rerender } = render(<Bar />);
        expect(slot(container, 'filter-bar-search')!.style.width).toBe('260px');
        rerender(<Bar searchWidth="180px" />);
        expect(slot(container, 'filter-bar-search')!.style.width).toBe('180px');
        cleanup();
        stubMatchMedia(false);
        const folded = render(<Bar searchWidth="180px" />);
        const search = slot(folded.container, 'filter-bar-search')!;
        expect(search.getAttribute('style')).toBeNull();
        expect(search.className).toBe('min-w-0 flex-1');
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
        expect(slot(container, 'chip')).toBeNull();
        expect(document.activeElement).toBe(container.querySelector('input'));
    });

    it('hands focus to the field when Reset clears the row', () => {
        stubMatchMedia(true);
        function Page() {
            const [filters, setFilters] = useState([
                { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
            ]);
            return (
                <FilterBar
                    label="Filter jobs"
                    search={<SearchField label="Search jobs" />}
                    onReset={() => setFilters([])}
                    active={filters.length > 0 ? <ActiveFilters filters={filters} /> : null}
                />
            );
        }
        const { container } = render(<Page />);
        const reset = slot(container, 'filter-bar-reset')!;
        act(() => reset.focus());
        fireEvent.click(reset);
        expect(slot(container, 'filter-bar-reset')).toBeNull();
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

    /** A wide bar with no search field, its pills under a page that owns the filters. */
    function NoSearch({ quick, keepMounted = false }: { quick: boolean; keepMounted?: boolean }) {
        const [filters, setFilters] = useState([
            { id: 'mechanic', label: 'Mechanic: Pavel Idris' },
        ]);
        return (
            <FilterBar
                label="Filter jobs"
                onReset={() => setFilters([])}
                active={
                    keepMounted || filters.length > 0 ? (
                        <ActiveFilters
                            filters={filters}
                            onRemove={(id) => setFilters(filters.filter((f) => f.id !== id))}
                        />
                    ) : null
                }
            >
                {quick ? (
                    <button type="button" id="ready">
                        Ready
                    </button>
                ) : null}
            </FilterBar>
        );
    }

    it('hands focus to the first control left when the row goes in a bar with no field', () => {
        stubMatchMedia(true);
        const { container } = render(<NoSearch quick />);
        const remove = slot(container, 'chip-remove')!;
        act(() => remove.focus());
        fireEvent.click(remove);
        expect(document.activeElement).toBe(container.querySelector('#ready'));
    });

    it('hands focus to the first control left when Reset clears a bar with no field', () => {
        stubMatchMedia(true);
        const { container } = render(<NoSearch quick />);
        const reset = slot(container, 'filter-bar-reset')!;
        act(() => reset.focus());
        fireEvent.click(reset);
        expect(document.activeElement).toBe(container.querySelector('#ready'));
    });

    it('hands focus to its own region when no control is left in it', () => {
        stubMatchMedia(true);
        const { container } = render(<NoSearch quick={false} />);
        const root = slot(container, 'filter-bar')!;
        expect(root.getAttribute('tabindex')).toBe('-1');
        const reset = slot(container, 'filter-bar-reset')!;
        act(() => reset.focus());
        fireEvent.click(reset);
        expect(document.activeElement).toBe(root);
    });

    it('draws no Reset and no line for pills kept mounted with an empty list', () => {
        stubMatchMedia(true);
        const { container } = render(<NoSearch quick keepMounted />);
        expect(slot(container, 'filter-bar-reset')).not.toBeNull();
        fireEvent.click(slot(container, 'chip-remove')!);
        expect(slot(container, 'active-filters')).not.toBeNull();
        expect(slot(container, 'filter-bar-reset')).toBeNull();
        expect(slot(container, 'filter-bar-active')!.className).toBe('flex');
    });

    it('draws no Reset for pills mounted with an empty list from the start', () => {
        stubMatchMedia(true);
        const { container } = render(
            <FilterBar label="Filter jobs" active={<ActiveFilters filters={[]} />} />,
        );
        expect(slot(container, 'active-filters')).not.toBeNull();
        expect(slot(container, 'filter-bar-reset')).toBeNull();
    });

    it("hands the last pill's focus on when the pills stay mounted with an empty list", () => {
        stubMatchMedia(true);
        const { container } = render(<NoSearch quick keepMounted />);
        const remove = slot(container, 'chip-remove')!;
        act(() => remove.focus());
        fireEvent.click(remove);
        expect(slot(container, 'filter-bar-reset')).toBeNull();
        expect(document.activeElement).toBe(container.querySelector('#ready'));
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

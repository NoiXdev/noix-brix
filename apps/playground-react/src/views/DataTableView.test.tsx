import { DEFAULT_UI_LABELS } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../../../packages/react/src/test/dom';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import type { FamilyPageProps } from '../components/FamilyPage';

// The page declares its open states beside the component, so the only way to reach them is
// through what it hands `FamilyPage`; the real page is rendered around them.
const declared: { current: OpenState[] | undefined } = { current: undefined };
vi.mock('../components/FamilyPage', async (importOriginal) => {
    const real = await importOriginal<typeof import('../components/FamilyPage')>();
    return {
        ...real,
        FamilyPage: (props: FamilyPageProps) => {
            declared.current = props.openStates;
            return real.FamilyPage(props);
        },
    };
});

// A windowed table's latest props, by its name, read from what the page hands it, as the Vue
// suite reads the component's props.
interface WindowedProps {
    virtual?: boolean;
    rows: unknown[];
    loadingMore?: boolean;
    onEndReached?: () => void;
    [prop: string]: unknown;
}
const windowedByName = new Map<string, WindowedProps>();
const windowed = {
    get current(): WindowedProps | undefined {
        return windowedByName.get('Parts on the shelf');
    },
};
vi.mock('@noix-dev/brix-react', async (importOriginal) => {
    const real = await importOriginal<typeof import('@noix-dev/brix-react')>();
    return {
        ...real,
        DataTable: (props: Parameters<typeof real.DataTable>[0]) => {
            if (props.virtual === true) {
                windowedByName.set(String(props['aria-label']), props as WindowedProps);
            }
            return real.DataTable(props);
        },
    };
});

import { DataTableView } from './DataTableView';

/**
 * The page declares the open states the contrast walk is to drive, and a declaration is worth
 * only as much as the state's own refusals. jsdom paints nothing and measures nothing, so what
 * is pinned here is what it can know: that the page declares each surface by name, that the ones
 * with a DOM presence open and close for real, and that the one that needs layout refuses where
 * there is none rather than reporting a pin it never saw. Restated from the Vue page's suite
 * (`apps/playground/src/views/dataPages.test.ts`).
 */
installDomShims();
afterEach(() => {
    cleanup();
    document.body.replaceChildren();
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 30)));
const present = (id: string): boolean => document.querySelector(`[data-testid="${id}"]`) !== null;

function named(name: string): OpenState {
    const found = declared.current?.find((state) => state.name === name);
    if (found === undefined) throw new Error(`no declared state "${name}"`);

    return found;
}

describe('the data table page', () => {
    // Fails if: the table does not draw the caller's empty state in its empty row, or the
    // state's reset does not reach the page.
    it('draws an empty state in the filtered table, whose reset brings the jobs back', () => {
        const { container } = render(<DataTableView />);
        const card = container.querySelector('[data-testid="table-empty-slot"]')!;
        const empty = card.querySelector(
            '[data-testid="data-table-empty"] [data-slot="empty-state"]',
        )!;
        expect(empty.getAttribute('data-variant')).toBe('no-results');
        expect(empty.getAttribute('data-size')).toBe('block');
        fireEvent.click(empty.querySelector('button')!);
        expect(card.querySelector('[data-testid="data-table-empty"]')).toBeNull();
        expect(card.querySelectorAll('[data-testid="data-table-row"]')).toHaveLength(2);
    });

    // Fails if: the card section draws a table where a viewport answers, or loses its status.
    it('draws the card section as cards where the viewport answers its query', () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: media === '(min-width: 0px)',
                media,
                addEventListener: () => undefined,
                removeEventListener: () => undefined,
            })),
        );
        try {
            const { container } = render(<DataTableView />);
            const section = container.querySelector('[data-testid="datatable-cards"]')!;
            expect(section.querySelector('table')).toBeNull();
            const cards = section.querySelectorAll('[data-slot="data-table-card"]');
            expect(cards).toHaveLength(4);
            expect(
                cards[0]!.querySelector('[data-slot="data-table-card-status"] [data-slot="badge"]'),
            ).not.toBeNull();
            expect(
                section.querySelector('[data-testid="data-table-sort-control"]')?.textContent,
            ).toContain('Due · earliest first');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    // Fails if: the table stops handing a right-click to the page, or the page's own menu does not
    // open there with the row focused and give focus back to the row when it closes.
    it("opens the page's own row menu on a right-click and gives focus back to the row", async () => {
        render(<DataTableView />);
        const section = document.querySelector('[data-testid="datatable-own-menu"]')!;
        expect(section.querySelector('[data-slot="row-actions"]')).toBeNull();
        const row = section.querySelector<HTMLElement>('tbody tr[data-row-key]')!;
        const menu = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        act(() => void row.querySelector('td')!.dispatchEvent(menu));
        expect(menu.defaultPrevented).toBe(true);
        await settle();
        const items = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
        expect(items.map((item) => item.textContent?.trim())).toEqual(['Open', 'Mark as ready']);
        expect(document.querySelector('[data-slot="menu-content"]')?.textContent).toContain(
            row.getAttribute('data-row-key')!,
        );
        fireEvent.click(items[1]!);
        await settle();
        expect(section.textContent).toContain(`marked ${row.getAttribute('data-row-key')} ready`);
        expect(document.activeElement).toBe(row);
    });

    it('renders its sections and its data tables', () => {
        const { container } = render(<DataTableView />);
        const text = container.textContent ?? '';

        expect(text).toContain('A listing with every part');
        expect(text).toContain('Rows from the keyboard');
        expect(text).toContain('Rows that open per row');
        expect(text).toContain('Rows that are links');
        expect(text).toContain('Parts on the shelf, as a tree');
        expect(text).toContain('Documents');
        expect(text).toContain('Your own columns');
        expect(text).toContain('Small table');
        expect(text).toContain('Totals under the columns');
        expect(text).toContain('Names that stay');
        expect(text).toContain('A hint on a column head');
        expect(text).toContain('Notes that wrap');
        expect(text).toContain('The open job');
        expect(text).toContain('Right-click a row');
        expect(text).toContain('Your own row menu');
        expect(text).toContain('Built by hand from the parts');
        expect(text).toContain('As cards on a narrow screen');
        expect(text).toContain('Loading, reloading and empty');
        expect(text).toContain('Many rows');
        expect(text).toContain('Long lists');
        expect(text).toContain('Rows on their way');
        expect(text).toContain('Cards, more on the way');
        expect(text).toContain('As the lines of a form');
        expect(text).toContain('Usage, by hand');
        expect(container.querySelectorAll('[data-testid="data-table"]')).toHaveLength(27);
        expect(
            container.querySelectorAll('[data-demo="current-row"] tr[aria-current="true"]'),
        ).toHaveLength(1);
        expect(container.querySelectorAll('[data-testid="data-table-totals"]')).toHaveLength(2);
        expect(
            container.querySelectorAll('[data-demo="column-hint"] [data-slot="data-table-hint"]'),
        ).toHaveLength(3);
        expect(
            container.querySelectorAll('[data-demo="column-wrap"] td.wrap-anywhere'),
        ).toHaveLength(10);
        // The listing's toolbar: the stage filter, the count, the clear button and the menu.
        const toolbar = container.querySelector(
            '[data-testid="datatable-main"] [data-testid="data-table-toolbar"]',
        )!;
        expect(toolbar.querySelector('[data-testid="filter-check-trigger"]')).not.toBeNull();
        expect(toolbar.querySelector('[data-testid="column-menu-trigger"]')).not.toBeNull();
        expect(toolbar.textContent).toContain('2 selected');
    });

    // Fails if: the own-columns table's menu cannot put its columns in order any more.
    it('puts the own columns in order from the column menu, and the button puts them back', async () => {
        render(<DataTableView />);
        const table = [
            ...document.querySelectorAll<HTMLElement>('[data-testid="data-table"]'),
        ].find((each) => each.querySelector('thead')?.textContent?.includes('Work notes'))!;
        const heads = () =>
            [...table.querySelectorAll('thead th')].map((th) => th.textContent!.trim());
        expect(heads()).toEqual(['Tag', 'Due', 'Customer', 'Bike', 'Work notes']);
        fireEvent.click(table.querySelector<HTMLElement>('[data-testid="column-menu-trigger"]')!);
        await settle();
        const grip = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="column-menu-handle"]'),
        ].find((el) => el.getAttribute('aria-label')?.startsWith('Reorder Customer,'))!;
        expect(document.querySelector('[data-slot="column-menu-fixed"]')).not.toBeNull();
        act(() => grip.focus());
        for (const key of [' ', 'ArrowUp', ' ']) {
            act(() => {
                grip.dispatchEvent(
                    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
                );
            });
            await settle();
        }
        expect(heads()).toEqual(['Tag', 'Customer', 'Due', 'Bike', 'Work notes']);
        const reset = [...document.querySelectorAll('button')].find(
            (button) => button.textContent?.trim() === 'Reset' && !button.dataset.testid,
        )!;
        fireEvent.click(reset);
        await settle();
        expect(heads()).toEqual(['Tag', 'Due', 'Customer', 'Bike', 'Work notes']);
    });

    it('declares the menus, the pinned cell and the scrolled long tables', () => {
        render(<DataTableView />);

        expect(declared.current?.map((state) => state.name)).toEqual([
            'the column menu open',
            'the sort menu open, an entry active, the first row highlighted',
            'the table scrolled sideways, the actions cell pinned',
            'the long tables scrolled, the heads stuck and Back to top drawn',
            'the reserved table scrolled past its rows, placeholder rows drawn',
        ]);
    });

    it('opens the column menu to its show-all button and closes it again', async () => {
        render(<DataTableView />);
        const state = named('the column menu open');

        await act(async () => {
            await state.open();
        });
        expect(present('column-menu-show-all')).toBe(true);
        await act(async () => {
            await state.close();
        });
        expect(present('column-menu-panel')).toBe(false);
    });

    // jsdom has a focused document, so the first row is lit by the pointer here as it would be
    // in a browser with focus; what the state promises is that it says so when it is not.
    it('opens the sort menu with an entry active and the first row highlighted', async () => {
        render(<DataTableView />);
        const state = named('the sort menu open, an entry active, the first row highlighted');

        await act(async () => {
            await state.open();
        });
        const active = document.querySelector('[data-testid="sortable-head-menu"] [data-active]');
        expect(active).not.toBeNull();
        const first = document.querySelector(
            '[data-testid="sortable-head-menu"] [role="menuitem"]',
        );
        expect(first?.hasAttribute('data-highlighted')).toBe(true);
        expect(first).not.toBe(active);
        await act(async () => {
            await state.close();
        });
        expect(present('sortable-head-menu')).toBe(false);
    });

    it('refuses to call a table that cannot scroll pinned', async () => {
        render(<DataTableView />);
        const state = named('the table scrolled sideways, the actions cell pinned');

        // jsdom has no layout: the scroller has no overflow, so there is nothing pinned.
        await expect(state.open()).rejects.toThrow(/does not scroll sideways/);
        expect(state.addsNoElement).toBe(true);
    });

    it('refuses to call a box that cannot scroll stuck or reserved', async () => {
        render(<DataTableView />);

        // jsdom has no layout: no box overflows, so nothing sticks and no placeholder is in view.
        for (const name of [
            'the long tables scrolled, the heads stuck and Back to top drawn',
            'the reserved table scrolled past its rows, placeholder rows drawn',
        ]) {
            const state = named(name);
            await expect(state.open()).rejects.toThrow(/does not scroll/);
            expect(state.addsNoElement).toBeUndefined();
        }
    });

    it('refuses to open the column menu over a panel that was left open', async () => {
        render(<DataTableView />);
        const state = named('the column menu open');
        await act(async () => {
            await state.open();
        });

        await expect(state.open()).rejects.toThrow(/already open/);
        await act(async () => {
            await state.close();
        });
    });

    it('starts as the Vue page does: one row open, the cancelled stage folded, two keys chosen', () => {
        const { container } = render(<DataTableView />);
        const main = container.querySelector('[data-testid="datatable-main"]')!;

        expect(
            [...main.querySelectorAll('[data-testid="data-table-expanded"]')].map((row) =>
                row.getAttribute('data-row-key'),
            ),
        ).toEqual(['W-1043']);
        expect(
            main
                .querySelector('[data-group-key="cancelled"] button')
                ?.getAttribute('aria-expanded'),
        ).toBe('false');
        expect(main.querySelector('[data-row-key="W-1042"]')?.getAttribute('data-state')).toBe(
            'selected',
        );
        // The sort is the caller's, and the page sorts by the date due, which a menu column offers.
        expect(
            main.querySelector('th[aria-sort="ascending"]')?.textContent?.startsWith('Dates'),
        ).toBe(true);
    });

    it('keeps the off-page key through a select-all, and the count follows the list', async () => {
        const { container } = render(<DataTableView />);
        const main = container.querySelector('[data-testid="datatable-main"]')!;
        const head = main.querySelector<HTMLElement>('[data-testid="data-table-select-all"]')!;

        fireEvent.click(head);
        await settle();
        const count = (): string =>
            main.querySelector('[data-testid="data-table-toolbar"]')?.textContent ?? '';
        expect(head.getAttribute('aria-checked')).toBe('true');
        expect(Number(count().match(/(\d+) selected/)?.[1])).toBeGreaterThan(2);
        fireEvent.click(head);
        await settle();
        expect(count()).toContain('1 selected');
    });
});

describe('the table of rows from the keyboard', () => {
    it('opens a row with Enter, walks with the arrows, and says what was opened', () => {
        render(<DataTableView />);
        const scope = document.querySelector('[data-testid="datatable-keys"]')!;
        const rows = [...scope.querySelectorAll<HTMLElement>('[data-testid="data-table-row"]')];
        expect(rows.map((row) => row.getAttribute('tabindex'))).toEqual(
            rows.map((_, index) => (index === 0 ? '0' : '-1')),
        );
        expect(scope.textContent).toContain('nothing yet');

        act(() => rows[0]!.focus());
        fireEvent.keyDown(rows[0]!, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(rows[1]);
        fireEvent.keyDown(rows[1]!, { key: 'Enter' });
        expect(scope.textContent).toContain(`row ${rows[1]!.getAttribute('data-row-key')}`);

        // A key inside the row's own button belongs to the button: the row does not act.
        const before = scope.textContent;
        fireEvent.keyDown(rows[2]!.querySelector('button')!, { key: 'Enter' });
        expect(scope.textContent).toBe(before);
        fireEvent.keyDown(rows[2]!, { key: 'Enter' });
        expect(scope.textContent).toContain(`row ${rows[2]!.getAttribute('data-row-key')}`);
    });
});

describe('the table of rows that open per row', () => {
    // Fails if: the collected job still opens, or is still a stop.
    it('leaves the collected job unopenable and opens the others', () => {
        render(<DataTableView />);
        const scope = document.querySelector('[data-testid="datatable-per-row"]')!;
        const row = (id: string) =>
            scope.querySelector<HTMLElement>(
                `[data-testid="data-table-row"][data-row-key="${id}"]`,
            )!;
        expect(row('W-1045').hasAttribute('tabindex')).toBe(false);
        expect(row('W-1045').className).not.toContain('cursor-pointer');
        fireEvent.click(row('W-1045').querySelector('td')!);
        expect(scope.textContent).toContain('nothing yet');
        const first = scope.querySelector<HTMLElement>('[data-testid="data-table-row"]')!;
        expect(first.getAttribute('tabindex')).toBe('0');
        fireEvent.click(first.querySelector('td')!);
        expect(scope.textContent).toContain(`row ${first.getAttribute('data-row-key')}`);
    });
});

describe('the table built by hand', () => {
    const built = (id: string): HTMLElement | null =>
        document.querySelector(`[data-testid="datatable-built"] [data-testid="${id}"]`);

    it('draws two grouping levels and a bay with no job, which still says so', () => {
        render(<DataTableView />);

        const bays = [...document.querySelectorAll('[data-testid="built-bay"]')];
        expect(bays.map((bay) => bay.getAttribute('data-group-key'))).toEqual([
            'bay-1',
            'bay-2',
            'bay-3',
        ]);
        expect(document.querySelectorAll('[data-testid="built-stage"]').length).toBeGreaterThan(2);
        expect(built('built-bay-empty')?.textContent).toContain('No job is on this bay');
    });

    it('loads with exactly one stage folded, its rows absent, and names the carets from the contract', () => {
        render(<DataTableView />);

        const folded = [
            ...document.querySelectorAll<HTMLElement>(
                '[data-testid="datatable-built"] button[aria-expanded="false"]',
            ),
        ];
        expect(folded).toHaveLength(1);
        const header = folded[0]!.closest('tr');
        expect(header?.getAttribute('data-group-key')).toBe('bay-1/collected');
        expect(folded[0]!.getAttribute('aria-label')).toBe(DEFAULT_UI_LABELS.tableExpandGroup);
        const rowKeys = [...document.querySelectorAll('[data-testid="built-row"]')].map((row) =>
            row.getAttribute('data-row-key'),
        );
        expect(rowKeys).not.toContain('W-1045');
        expect(rowKeys).not.toContain('W-1051');
        expect(rowKeys).toContain('W-1042');
        const open = document.querySelector(
            '[data-testid="datatable-built"] [data-group-key="bay-1"] button',
        );
        expect(open?.getAttribute('aria-label')).toBe(DEFAULT_UI_LABELS.tableCollapseGroup);
    });

    it('folds a bay from its header and opens a row only from a plain cell', () => {
        const { container } = render(<DataTableView />);
        const rows = (): number => document.querySelectorAll('[data-testid="built-row"]').length;

        const before = rows();
        const caret = document.querySelector<HTMLElement>(
            '[data-group-key="bay-1"] button[aria-expanded]',
        );
        fireEvent.click(caret!);
        expect(rows()).toBeLessThan(before);

        const row = document.querySelector<HTMLElement>('[data-testid="built-row"]');
        fireEvent.click(row!.querySelector<HTMLElement>('button')!);
        expect(container.textContent).toContain('button W-');
        fireEvent.click(row!.querySelector<HTMLElement>('td')!);
        expect(container.textContent).toContain('row W-');
    });

    it('sorts through SortableHead and nextSort', () => {
        render(<DataTableView />);
        const heads = document.querySelectorAll<HTMLElement>(
            '[data-testid="datatable-built"] th[aria-sort]',
        );
        expect(heads[0]?.getAttribute('aria-sort')).toBe('ascending');
        fireEvent.click(heads[0]!.querySelector('button')!);
        expect(
            document
                .querySelector('[data-testid="datatable-built"] th[aria-sort]')
                ?.getAttribute('aria-sort'),
        ).toBe('descending');
    });

    // Fails if: the page's Hours column stops saying `sortFirst`, or the table stops reading it.
    it('sorts the hours from the highest down on the first press', () => {
        render(<DataTableView />);
        const head = () =>
            [...document.querySelectorAll('[data-testid="datatable-main"] th[aria-sort]')].find(
                (th) => th.textContent?.trim().startsWith('Hours'),
            )!;
        fireEvent.click(head().querySelector('button')!);
        expect(head().getAttribute('aria-sort')).toBe('descending');
    });

    // Fails if: a row link stops handing its in-app route to the page.
    it('shows the route a row link handed over', () => {
        const { container } = render(<DataTableView />);
        const link = container.querySelector<HTMLAnchorElement>(
            'a[data-slot="data-table-row-link"]',
        )!;
        fireEvent.click(link);
        expect(container.textContent).toContain(`Last route: ${link.getAttribute('href')}`);
    });

    it('draws the shelf as a tree, seven levels deep, and flat on demand', () => {
        render(<DataTableView />);
        const shelf = () => document.querySelector('[data-testid="datatable-tree"]')!;
        expect(shelf().querySelector('table')!.getAttribute('role')).toBe('treegrid');
        const deepest = Array.from(shelf().querySelectorAll('tbody tr')).find((tr) =>
            tr.textContent?.includes('Pads, finned, 2 pairs'),
        )!;
        expect(deepest.getAttribute('aria-level')).toBe('7');
        expect(deepest.querySelector('[data-slot="data-table-tree-deep"]')).not.toBeNull();
        act(() => shelf().querySelector<HTMLElement>('label [role="checkbox"]')!.click());
        expect(shelf().querySelector('table')!.hasAttribute('role')).toBe(false);
        expect(shelf().querySelectorAll('tbody tr[data-row-key]')).toHaveLength(16);
    });
});

describe('the many-rows table', () => {
    // Fails if: the windowed table draws every part it holds.
    it('the many-rows table draws fewer rows than it holds', async () => {
        render(<DataTableView />);
        await settle();
        expect(windowed.current?.rows).toHaveLength(1000);
        const scope = document.querySelector('[data-testid="datatable-many"]')!;
        const drawn = scope.querySelectorAll('[data-testid="data-table-row"]').length;
        expect(drawn).toBeGreaterThan(0);
        expect(drawn).toBeLessThan(100);
    });

    // Fails if: the end of the rows does not bring the next page, or brings it without a wait.
    it('loading more appends a page', async () => {
        render(<DataTableView />);
        await settle();
        vi.useFakeTimers();
        try {
            act(() => windowed.current!.onEndReached!());
            expect(windowed.current?.loadingMore).toBe(true);
            await act(async () => {
                await vi.advanceTimersByTimeAsync(600);
            });
            expect(windowed.current?.rows).toHaveLength(2000);
            expect(windowed.current?.loadingMore).toBe(false);
        } finally {
            vi.useRealTimers();
        }
    });
});

describe('the long lists', () => {
    const named = (label: string): WindowedProps => {
        const found = windowedByName.get(label);
        if (found === undefined) throw new Error(`no windowed table "${label}" on the page`);
        return found;
    };

    // Fails if: a long table loses its window, its count, its pill or the ground its head takes.
    it('draws 2,000 parts windowed, on the page and in a card, with the count and the pill', async () => {
        render(<DataTableView />);
        await settle();
        for (const [label, surface, wrapper] of [
            ['Parts in the store', 'page', 'datatable-long'],
            ['Parts in the back room', 'card', 'datatable-long-card'],
        ] as const) {
            const shown = named(label);
            expect(shown.rows).toHaveLength(2000);
            expect(shown).toMatchObject({
                virtual: true,
                selectionCount: true,
                backToTop: true,
                stickySurface: surface,
            });
            const scope = document.querySelector(`[data-testid="${wrapper}"]`)!;
            expect(scope.querySelectorAll('[data-testid="data-table-row"]').length).toBeLessThan(
                100,
            );
            expect(
                scope.querySelector('[data-slot="data-table-selection-count"]')?.textContent,
            ).toBe('Selected: 2 of 2,000');
        }
        expect(
            document.querySelector('[data-testid="datatable-long-card"] [data-slot="card"]'),
        ).not.toBeNull();
    });

    // Fails if: the reserved table stops reserving, or its pages arrive without a wait.
    it('reserves 5,000 rows and loads the next page after a moment', async () => {
        render(<DataTableView />);
        await settle();
        expect(named('Parts on order')).toMatchObject({
            virtual: true,
            reserveRows: true,
            rowCount: 5000,
        });
        expect(named('Parts on order').rows).toHaveLength(250);
        vi.useFakeTimers();
        try {
            act(() => named('Parts on order').onEndReached!());
            expect(named('Parts on order').loadingMore).toBe(true);
            await act(async () => {
                await vi.advanceTimersByTimeAsync(600);
            });
            expect(named('Parts on order').rows).toHaveLength(500);
            expect(named('Parts on order').loadingMore).toBe(false);
        } finally {
            vi.useRealTimers();
        }
    });

    // Fails if: the card list's "loading more" line is not on the page.
    it('draws the card list with its loading more line', () => {
        vi.stubGlobal(
            'matchMedia',
            vi.fn((media: string) => ({
                matches: media === '(min-width: 0px)',
                media,
                addEventListener: () => undefined,
                removeEventListener: () => undefined,
            })),
        );
        try {
            const { container } = render(<DataTableView />);
            const scope = container.querySelector('[data-testid="datatable-more-cards"]')!;
            expect(scope.querySelectorAll('[data-slot="data-table-card"]')).toHaveLength(3);
            expect(
                scope.querySelector('[data-slot="data-table-cards-more"]')?.textContent,
            ).toContain('Loading data…');
        } finally {
            vi.unstubAllGlobals();
        }
    });
});

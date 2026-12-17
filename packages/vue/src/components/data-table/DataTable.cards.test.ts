import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { DataTableColumn, TableSort } from '@noix-dev/brix-core';
import { provideUiLabels } from '../../labels';
import DataTable from './DataTable.vue';

// The card list a data table draws below `cardsBelow` (stage 10's approved page). The React
// package's `DataTable.cards.test.tsx` holds the same cases by name.

interface Job {
    id: number;
    job: string;
    customer: string;
    bike: string;
    stage: string;
    due: string;
    mechanic: string;
    parent?: number | null;
}

const columns: DataTableColumn[] = [
    { key: 'job', label: 'Job', sortable: true },
    { key: 'customer', label: 'Customer', sortable: true },
    { key: 'bike', label: 'Bike', card: false },
    { key: 'stage', label: 'Stage' },
    { key: 'due', label: 'Due', sortable: true },
    { key: 'mechanic', label: 'Mechanic', defaultVisible: false },
];

const jobs: Job[] = [
    {
        id: 1042,
        job: 'W-1042',
        customer: 'Lena Hartwig',
        bike: 'Tandem',
        stage: 'On the bench',
        due: '27 Nov',
        mechanic: 'Ines',
    },
    {
        id: 1043,
        job: 'W-1043',
        customer: 'Tomás Oyelaran',
        bike: 'Cargo',
        stage: 'Waiting for a part',
        due: '',
        mechanic: 'Pavel',
    },
    {
        id: 1048,
        job: 'W-1048',
        customer: 'Hannah Voss',
        bike: 'Gravel',
        stage: 'Waiting for a part',
        due: '4 Dec',
        mechanic: 'Ines',
    },
];

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

/**
 * A `matchMedia` that answers as a viewport `width` pixels wide would, for `min-width` and
 * `max-width` in px, and fires `change` when the width is set again.
 */
function stubViewport(initial: number) {
    let width = initial;
    const lists: { media: string; listeners: Set<() => void> }[] = [];
    const holds = (media: string) => {
        const size = /^\((min|max)-width:\s*(\d+)px\)$/.exec(media);
        if (size === null) throw new Error(`cannot answer ${media}`);
        return size[1] === 'min' ? width >= Number(size[2]) : width <= Number(size[2]);
    };
    const match = vi.fn((media: string) => {
        const listeners = new Set<() => void>();
        lists.push({ media, listeners });
        return {
            get matches() {
                return holds(media);
            },
            media,
            onchange: null,
            addEventListener: (_: string, fn: () => void) => listeners.add(fn),
            removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        };
    });
    vi.stubGlobal('matchMedia', match);
    return {
        match,
        resize: async (next: number) => {
            width = next;
            lists.forEach((list) => list.listeners.forEach((fn) => fn()));
            await nextTick();
            await flushPromises();
        },
    };
}

const PHONE = 375;
const DESKTOP = 1280;

const cells = {
    'cell:job': ({ row }: { row: Job }) => h('span', row.job),
    'cell:customer': ({ row }: { row: Job }) => h('span', row.customer),
    'cell:bike': ({ row }: { row: Job }) => h('span', row.bike),
    'cell:stage': ({ row }: { row: Job }) => h('span', { 'data-testid': 'badge' }, row.stage),
    'cell:due': ({ row }: { row: Job }) => (row.due === '' ? [] : h('span', row.due)),
    'cell:mechanic': ({ row }: { row: Job }) => h('span', row.mechanic),
};

function mountJobs(
    props: Record<string, unknown> = {},
    slots: Record<string, unknown> = {},
    width = PHONE,
) {
    const viewport = stubViewport(width);
    const wrapper = mount(DataTable, {
        attachTo: document.body,
        props: {
            'aria-label': 'Jobs on the bench',
            columns,
            rows: jobs,
            rowKey: (row: unknown) => (row as Job).id,
            sort: null,
            cardsBelow: 'md',
            cardStatusColumn: 'stage',
            ...props,
        } as never,
        slots: { ...cells, ...slots } as never,
    });
    mounted.push(wrapper);
    return { wrapper, viewport };
}

const list = () => document.querySelector<HTMLElement>('[data-slot="data-table-cards"]');
const cards = () =>
    Array.from(document.querySelectorAll<HTMLElement>('[data-slot="data-table-card"]'));
const card = (id: number) =>
    document.querySelector<HTMLElement>(`[data-slot="data-table-card"][data-row-key="${id}"]`)!;
const settle = async (): Promise<void> => {
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 20));
    await flushPromises();
};

describe('DataTable cards, the swap', () => {
    it('draws the table above the breakpoint and the cards below it', () => {
        mountJobs({}, {}, DESKTOP);
        expect(document.querySelector('table')).not.toBeNull();
        expect(list()).toBeNull();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountJobs();
        expect(document.querySelector('table')).toBeNull();
        expect(list()?.tagName).toBe('UL');
        expect(list()?.getAttribute('role')).toBe('list');
        expect(cards().map((el) => el.tagName)).toEqual(['LI', 'LI', 'LI']);
    });

    it('asks the viewport "narrower than" the breakpoint, or the media query given', () => {
        const { viewport } = mountJobs({ cardsBelow: 'lg' }, {}, 900);
        expect(viewport.match).toHaveBeenCalledWith('(max-width: 1023px)');
        expect(cards()).toHaveLength(3);
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountJobs({ cardsBelow: '(min-width: 0px)' }, {}, DESKTOP);
        expect(cards()).toHaveLength(3);
    });

    it('swaps when the viewport crosses the breakpoint', async () => {
        const { viewport } = mountJobs({}, {}, DESKTOP);
        expect(list()).toBeNull();
        await viewport.resize(PHONE);
        expect(cards()).toHaveLength(3);
        await viewport.resize(DESKTOP);
        expect(list()).toBeNull();
        expect(document.querySelectorAll('tbody tr')).toHaveLength(3);
    });

    // Fails if: a misspelt name draws the table forever instead of saying so.
    it('throws on a misspelt breakpoint', () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        expect(() => mountJobs({ cardsBelow: 'phone' })).toThrow(TypeError);
    });

    it('keeps the table without cardsBelow, and never asks the viewport a card query', () => {
        const { viewport } = mountJobs({ cardsBelow: undefined });
        expect(document.querySelector('table')).not.toBeNull();
        expect(viewport.match).not.toHaveBeenCalledWith('(max-width: 767px)');
    });
});

describe('DataTable cards, what a card shows', () => {
    it('draws the title, the status and the fields in drawn order, leaving out card: false and hidden columns', () => {
        mountJobs();
        const first = card(1042);
        expect(first.querySelector('[data-slot="data-table-card-title"]')?.textContent).toBe(
            'W-1042',
        );
        expect(first.querySelector('[data-slot="data-table-card-status"]')?.textContent).toBe(
            'On the bench',
        );
        const terms = Array.from(first.querySelectorAll('dt')).map((dt) => dt.textContent);
        expect(terms).toEqual(['Customer', 'Due']);
        expect(first.textContent).not.toContain('Tandem');
        expect(first.textContent).not.toContain('Ines');
    });

    it('names the title column, and keeps the title and status whatever card says', () => {
        mountJobs({ cardTitleColumn: 'bike', cardStatusColumn: undefined });
        const first = card(1042);
        expect(first.querySelector('[data-slot="data-table-card-title"]')?.textContent).toBe(
            'Tandem',
        );
        expect(first.querySelector('[data-slot="data-table-card-status"]')).toBeNull();
        const terms = Array.from(first.querySelectorAll('dt')).map((dt) => dt.textContent);
        expect(terms).toEqual(['Job', 'Customer', 'Stage', 'Due']);
    });

    it('prints the dash, named Not set, for an empty value', () => {
        mountJobs();
        const empty = card(1043).querySelector('[data-slot="description-empty"]');
        expect(empty?.textContent).toBe('—Not set');
        expect(empty?.querySelector('[aria-hidden="true"]')?.textContent).toBe('—');
    });

    it('draws a column with no label under the fields, with no term', () => {
        mountJobs(
            {
                columns: [...columns, { key: 'flag', label: '' }],
                visibleKeys: ['job', 'customer', 'stage', 'flag'],
            },
            { 'cell:flag': () => h('span', { 'data-testid': 'flag' }, 'Rush') },
        );
        const extra = card(1042).querySelector('[data-slot="data-table-card-extra"]');
        expect(extra?.textContent).toBe('Rush');
        expect(card(1042).querySelectorAll('dt')).toHaveLength(1);
    });

    // Fails if: a caller cannot draw a shorter value in a card without a second slot.
    it('tells the cell slot which layout it draws', async () => {
        const seen: string[] = [];
        const { viewport } = mountJobs(
            { visibleKeys: ['job'] },
            {
                'cell:job': ({ row, layout }: { row: Job; layout: string }) => {
                    seen.push(layout);
                    return h('span', `${row.job} ${layout}`);
                },
            },
        );
        expect(card(1042).textContent).toContain('W-1042 card');
        await viewport.resize(DESKTOP);
        expect(document.querySelector('tbody td')?.textContent).toContain('W-1042 table');
        expect(new Set(seen)).toEqual(new Set(['card', 'table']));
    });

    it('names the list as the table is named, and marks it busy while loading', async () => {
        const { wrapper } = mountJobs();
        expect(list()?.getAttribute('aria-label')).toBe('Jobs on the bench');
        expect(
            document.querySelector('[data-testid="data-table"]')?.hasAttribute('aria-label'),
        ).toBe(false);
        expect(list()?.hasAttribute('aria-busy')).toBe(false);
        await wrapper.setProps({ loading: true } as never);
        expect(list()?.getAttribute('aria-busy')).toBe('true');
    });
});

describe('DataTable cards, the row states', () => {
    it('carries the row link on the title, and follows it on a press on the plain area', async () => {
        const followed = vi.fn((event: Event) => event.preventDefault());
        mountJobs({
            rowActivatable: true,
            rowHref: (row: unknown) => `/jobs/${(row as Job).id}`,
            rowLinkColumn: 'customer',
        });
        const link = card(1042).querySelector<HTMLAnchorElement>(
            '[data-slot="data-table-row-link"]',
        )!;
        expect(link.closest('[data-slot="data-table-card-title"]')).not.toBeNull();
        expect(link.getAttribute('href')).toBe('/jobs/1042');
        expect(link.textContent).toBe('Lena Hartwig');
        link.addEventListener('click', followed);
        card(1042)
            .querySelector('dd')!
            .dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(followed).toHaveBeenCalledTimes(1);
    });

    it("emits rowActivate on a press on a card's plain area, not on its box, kebab or panel", async () => {
        const { wrapper } = mountJobs(
            {
                rowActivatable: true,
                selectedKeys: [],
                rowActions: () => [{ label: 'Open', handler: () => {} }],
                expandedKeys: [1042],
            },
            { expanded: () => h('p', { 'data-testid': 'panel' }, 'Parts on order') },
        );
        card(1042)
            .querySelector('dd')!
            .dispatchEvent(new MouseEvent('click', { bubbles: true }));
        card(1042)
            .querySelector('[data-slot="data-table-card-select"]')!
            .dispatchEvent(new MouseEvent('click', { bubbles: true }));
        card(1042)
            .querySelector('[data-testid="panel"]')!
            .dispatchEvent(new MouseEvent('click', { bubbles: true }));
        card(1042).querySelector<HTMLElement>('[data-testid="data-table-row-menu-1042"]')!.click();
        await settle();
        expect(wrapper.emitted('rowActivate')).toEqual([[jobs[0]]]);
    });

    it('keeps one tab stop and walks the cards with the arrow keys, Home and End, across groups', async () => {
        const { wrapper } = mountJobs(
            { rowActivatable: true, groupKey: (row: unknown) => (row as Job).stage },
            { group: ({ groupKey }: { groupKey: string }) => h('span', groupKey) },
        );
        expect(cards().map((el) => el.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
        card(1042).focus();
        card(1042).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        expect(document.activeElement).toBe(card(1043));
        card(1043).dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
        expect(document.activeElement).toBe(card(1048));
        card(1048).dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
        expect(document.activeElement).toBe(card(1048));
        card(1048).dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
        expect(document.activeElement).toBe(card(1042));
        card(1042).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
        expect(wrapper.emitted('rowActivate')).toEqual([[jobs[0]]]);
        await nextTick();
        expect(card(1042).getAttribute('tabindex')).toBe('0');
    });

    it('picks a card with its box and the page with Select all', async () => {
        const { wrapper } = mountJobs({ selectedKeys: [1043] });
        const all = document.querySelector<HTMLElement>('[data-slot="data-table-select-all"]')!;
        expect(all.tagName).toBe('LABEL');
        expect(all.textContent?.trim()).toBe('Select all rows on this page');
        const box = card(1042).querySelector<HTMLElement>(
            '[data-testid="data-table-select-1042"]',
        )!;
        expect(box.getAttribute('aria-label')).toBe('Select row');
        box.click();
        await nextTick();
        expect(wrapper.emitted('update:selectedKeys')?.[0]).toEqual([[1043, 1042]]);
        document.querySelector<HTMLElement>('[data-testid="data-table-select-all"]')!.click();
        await nextTick();
        expect(wrapper.emitted('update:selectedKeys')?.[1]).toEqual([[1043, 1042, 1048]]);
        expect(card(1043).getAttribute('data-state')).toBe('selected');
    });

    it("draws a refused card's box disabled", () => {
        mountJobs({ selectedKeys: [], selectable: (row: unknown) => (row as Job).id !== 1043 });
        const box = card(1043).querySelector('[data-testid="data-table-select-1043"]')!;
        expect(box.hasAttribute('disabled')).toBe(true);
    });

    it('holds the wash on a chosen card and on a card whose menu is open', async () => {
        mountJobs({
            selectedKeys: [1042],
            rowActions: () => [{ label: 'Open', handler: () => {} }],
        });
        expect(card(1042).className).toContain(
            'data-[state=selected]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]',
        );
        card(1043).querySelector<HTMLElement>('[data-testid="data-table-row-menu-1043"]')!.click();
        await settle();
        expect(card(1043).hasAttribute('data-menu-open')).toBe(true);
        expect(card(1043).className).toContain('data-[menu-open]:bg-');
        expect(card(1043).getAttribute('aria-haspopup')).toBeNull();
    });

    it("opens the row menu at the pointer from a mouse, and leaves a touch's long press to the browser", async () => {
        mountJobs({ rowActions: () => [{ label: 'Open', handler: () => {} }] });
        vi.spyOn(card(1048), 'getBoundingClientRect').mockReturnValue({
            x: 0,
            y: 0,
            left: 0,
            top: 0,
            right: 375,
            bottom: 120,
            width: 375,
            height: 120,
            toJSON: () => ({}),
        } as DOMRect);
        const touch = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: 40,
            clientY: 40,
        });
        Object.defineProperty(touch, 'pointerType', { value: 'touch' });
        card(1048).querySelector('dd')!.dispatchEvent(touch);
        expect(touch.defaultPrevented).toBe(false);
        const mouse = new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: 40,
            clientY: 40,
        });
        Object.defineProperty(mouse, 'pointerType', { value: 'mouse' });
        card(1048).querySelector('dd')!.dispatchEvent(mouse);
        expect(mouse.defaultPrevented).toBe(true);
        await settle();
        expect(card(1048).hasAttribute('data-menu-open')).toBe(true);
    });

    it('draws a flush list: no edge, the inset ring', () => {
        mountJobs({ flush: true, rowActivatable: true });
        expect(list()?.className).toContain('border-t');
        expect(card(1042).className).toContain('border-b');
        expect(card(1042).className).not.toContain('ring-1');
        expect(card(1042).className).toContain('focus-visible:ring-inset');
    });

    it('draws the outset ring on a card that is a stop, and none on one that is not', () => {
        mountJobs({ rowActivatable: (row: unknown) => (row as Job).id !== 1043 });
        expect(card(1042).className).toContain('focus-visible:ring-offset-2');
        expect(card(1043).className).not.toContain('focus-visible:ring-2');
        expect(card(1043).hasAttribute('tabindex')).toBe(false);
        expect(card(1043).className).not.toContain('cursor-pointer');
    });
});

describe('DataTable cards, the toolbar', () => {
    const sortButton = () =>
        document.querySelector<HTMLElement>('[data-testid="data-table-sort-control"]')!;

    it('draws the sort control at rest and sorted, named while sorted, and sorts from its menu', async () => {
        const { wrapper } = mountJobs();
        expect(sortButton().textContent?.trim()).toBe('Sort by');
        expect(sortButton().hasAttribute('aria-label')).toBe(false);
        expect(sortButton().getAttribute('data-slot')).toBe('button');
        await wrapper.setProps({ sort: { column: 'due', direction: 'asc' } } as never);
        expect(sortButton().textContent?.trim()).toBe('Due · A–Z');
        expect(sortButton().getAttribute('aria-label')).toBe('Sort by: Due, A–Z');
        sortButton().click();
        await settle();
        const rows = Array.from(
            document.querySelectorAll('[data-testid^="data-table-sort-"][role="menuitem"]'),
        ).map((el) => el.textContent?.replace(/\s+/g, ' ').trim());
        expect(rows).toEqual([
            'Job A–Z↑',
            'Job Z–A↓',
            'Customer A–Z↑',
            'Customer Z–A↓',
            'Due A–Z↑',
            'Due Z–A↓',
            'Clear sort',
        ]);
        expect(
            document.querySelector('[data-testid="data-table-sort-due-asc"]')?.className,
        ).toContain('text-primary-on-wash');
        document
            .querySelector<HTMLElement>('[data-testid="data-table-sort-customer-desc"]')!
            .click();
        await settle();
        expect(wrapper.emitted('update:sort')?.at(-1)).toEqual([
            { column: 'customer', direction: 'desc' } satisfies TableSort,
        ]);
    });

    it("lists a column's sortChoices in the sort menu, and no Clear sort under asc-desc", async () => {
        mountJobs({
            sortCycle: 'asc-desc',
            columns: [
                {
                    key: 'job',
                    label: 'Job',
                    sortChoices: [
                        { column: 'number', label: 'Number' },
                        { column: 'opened', label: 'Opened' },
                    ],
                },
                { key: 'stage', label: 'Stage' },
            ],
            visibleKeys: ['job', 'stage'],
        });
        sortButton().click();
        await settle();
        const testids = Array.from(document.querySelectorAll('[role="menuitem"]')).map((el) =>
            el.getAttribute('data-testid'),
        );
        expect(testids).toEqual([
            'data-table-sort-number-asc',
            'data-table-sort-number-desc',
            'data-table-sort-opened-asc',
            'data-table-sort-opened-desc',
        ]);
    });

    it('draws no sort control with no sortable column', () => {
        mountJobs({
            columns: [{ key: 'job', label: 'Job' }],
            visibleKeys: ['job'],
            columnMenu: false,
        });
        expect(document.querySelector('[data-testid="data-table-sort-control"]')).toBeNull();
        expect(document.querySelector('[data-testid="data-table-toolbar"]')).toBeNull();
    });

    it('draws the column menu trigger as its glyph alone, named Columns', async () => {
        const { viewport } = mountJobs();
        const trigger = document.querySelector('[data-testid="column-menu-trigger"]')!;
        expect(trigger.getAttribute('data-slot')).toBe('column-menu-trigger');
        expect(trigger.getAttribute('aria-label')).toBe('Columns');
        expect(trigger.textContent?.trim()).toBe('');
        await viewport.resize(DESKTOP);
        const wide = document.querySelector('[data-testid="column-menu-trigger"]')!;
        expect(wide.hasAttribute('data-slot')).toBe(false);
        expect(wide.textContent?.trim()).toBe('Columns');
    });

    it('takes the sort words and the printed select-all words from the label contract', () => {
        const Host = {
            setup() {
                provideUiLabels({
                    tableSortBy: 'Sortieren',
                    tableSelectAllRows: 'Alle wählen',
                });
                return () =>
                    h(
                        DataTable as never,
                        {
                            columns,
                            rows: jobs,
                            rowKey: (row: Job) => row.id,
                            sort: null,
                            selectedKeys: [],
                            cardsBelow: '(min-width: 0px)',
                        } as never,
                        cells as never,
                    );
            },
        };
        stubViewport(PHONE);
        mounted.push(mount(Host, { attachTo: document.body }));
        expect(sortButton().textContent?.trim()).toBe('Sortieren');
        expect(
            document.querySelector('[data-slot="data-table-select-all"]')?.textContent?.trim(),
        ).toBe('Alle wählen');
    });
});

describe('DataTable cards, groups, panels and trees', () => {
    it('draws groups as bands over nested lists, and folds them', async () => {
        const { wrapper } = mountJobs(
            {
                groupKey: (row: unknown) => (row as Job).stage,
                collapsedGroups: ['On the bench'],
                groupLabel: (key: string) => key,
            },
            { group: ({ groupKey }: { groupKey: string }) => h('span', groupKey) },
        );
        const bands = document.querySelectorAll<HTMLElement>('[data-testid="data-table-group"]');
        expect(Array.from(bands).map((el) => el.textContent)).toEqual([
            'On the bench',
            'Waiting for a part',
        ]);
        expect(bands[0]!.closest('li')?.parentElement).toBe(list());
        expect(document.querySelectorAll('[data-slot="data-table-card-group"]')).toHaveLength(1);
        expect(cards().map((el) => el.getAttribute('data-row-key'))).toEqual(['1043', '1048']);
        expect(bands[0]!.querySelector('button')?.getAttribute('aria-label')).toBe(
            'Expand group On the bench',
        );
        bands[1]!.click();
        expect(wrapper.emitted('update:collapsedGroups')?.[0]).toEqual([
            ['On the bench', 'Waiting for a part'],
        ]);
    });

    it('opens a panel inside its card, from a caret that leads the head line', async () => {
        const { wrapper } = mountJobs(
            { expandedKeys: [1043] },
            { expanded: ({ row }: { row: Job }) => h('p', `Parts for ${row.job}`) },
        );
        const panel = card(1043).querySelector<HTMLElement>('[data-slot="data-table-panel"]')!;
        expect(panel.textContent).toBe('Parts for W-1043');
        const caret = card(1043).querySelector<HTMLElement>(
            '[data-testid="data-table-expand-1043"]',
        )!;
        expect(caret.closest('[data-slot="data-table-card-head"]')?.firstElementChild).toBe(
            caret.parentElement,
        );
        expect(caret.getAttribute('aria-controls')).toBe(panel.id);
        caret.click();
        expect(wrapper.emitted('update:expandedKeys')?.[0]).toEqual([[]]);
    });

    it('keeps a tree a table and warns once; draws treeFlat as cards with the path', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const rows = [
            { ...jobs[0]!, parent: null },
            { ...jobs[1]!, parent: 1042 },
        ];
        const { wrapper } = mountJobs({
            rows,
            parentKey: (row: unknown) => (row as Job).parent ?? null,
            rowPath: (row: unknown) => ((row as Job).parent ? ['W-1042'] : []),
        });
        expect(document.querySelector('table')).not.toBeNull();
        expect(list()).toBeNull();
        expect(warn.mock.calls.filter(([m]) => String(m).includes('cardsBelow'))).toHaveLength(1);
        await wrapper.setProps({ treeFlat: true } as never);
        expect(cards()).toHaveLength(2);
        expect(card(1043).querySelector('[data-slot="data-table-card-title"]')?.textContent).toBe(
            'W-1042 / W-1043',
        );
        expect(warn.mock.calls.filter(([m]) => String(m).includes('cardsBelow'))).toHaveLength(1);
    });
});

describe('DataTable cards, loading, empty and the footer', () => {
    it('draws the first load, the reload bar and the empty state', async () => {
        const { wrapper } = mountJobs({ loading: true, rows: [] });
        const loading = document.querySelector('[data-testid="data-table-loading"]')!;
        expect(loading.querySelector('[role="status"]')?.textContent?.trim()).toBe('Loading data…');
        expect(loading.getAttribute('aria-busy')).toBe('true');
        await wrapper.setProps({ rows: jobs } as never);
        const bar = document.querySelector('[data-testid="data-table-progress"]')!;
        expect(bar.getAttribute('role')).toBe('progressbar');
        expect(bar.nextElementSibling).toBe(list());
        expect(list()?.className).toContain('opacity-60');
        await wrapper.setProps({ loading: false, rows: [] } as never);
        const empty = document.querySelector('[data-testid="data-table-empty"]')!;
        expect(empty.textContent?.trim()).toBe('No entries');
        expect(document.querySelector('[data-testid="data-table-toolbar"]')).not.toBeNull();
    });

    it('draws the empty slot in place of the empty text', () => {
        mountJobs({ rows: [] }, { empty: () => h('p', { 'data-testid': 'nothing' }, 'No jobs') });
        expect(
            document.querySelector('[data-testid="data-table-empty"] [data-testid="nothing"]'),
        ).not.toBeNull();
    });

    it('draws the footer under the list', () => {
        mountJobs({}, { footer: () => h('nav', { 'data-testid': 'pages' }, '1–3 of 3') });
        const footer = document.querySelector('[data-slot="data-table-footer"]')!;
        expect(footer.previousElementSibling).toBe(list());
        expect(footer.textContent).toBe('1–3 of 3');
    });
});

describe('DataTable cards, focus across the swap', () => {
    it('moves focus to the same row across the swap, both ways', async () => {
        const { viewport } = mountJobs({ rowActivatable: true }, {}, DESKTOP);
        const row = document.querySelector<HTMLElement>('tbody tr[data-row-key="1043"]')!;
        row.focus();
        await viewport.resize(PHONE);
        await settle();
        expect(document.activeElement).toBe(card(1043));
        await viewport.resize(DESKTOP);
        await settle();
        expect(document.activeElement).toBe(
            document.querySelector('tbody tr[data-row-key="1043"]'),
        );
    });
});

describe('DataTable cards, a server render', () => {
    const app = () =>
        createSSRApp({
            render: () =>
                h(
                    DataTable as never,
                    {
                        'aria-label': 'Jobs on the bench',
                        columns,
                        rows: jobs,
                        rowKey: (row: Job) => row.id,
                        sort: null,
                        cardsBelow: 'md',
                        cardStatusColumn: 'stage',
                    } as never,
                    cells as never,
                ),
        });

    // Fails if: the server draws cards, or the first client render of a hydrated page disagrees.
    it('draws the table on the server and hydrates without a warning, then swaps to cards', async () => {
        vi.stubGlobal('matchMedia', undefined);
        const html = await renderToString(app());
        vi.unstubAllGlobals();
        expect(html).toContain('<table');
        expect(html).not.toContain('data-table-cards');
        const messages: string[] = [];
        vi.spyOn(console, 'warn').mockImplementation(
            (...args) => void messages.push(args.join(' ')),
        );
        vi.spyOn(console, 'error').mockImplementation(
            (...args) => void messages.push(args.join(' ')),
        );
        stubViewport(PHONE);
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const client = app();
        client.mount(host);
        await nextTick();
        await flushPromises();
        expect(messages).toEqual([]);
        expect(host.querySelector('table')).toBeNull();
        expect(host.querySelectorAll('[data-slot="data-table-card"]')).toHaveLength(3);
        client.unmount();
    });
});

describe('DataTable cards, the default sort and the slot of a hand-made toolbar', () => {
    it("places the sort control before the caller's toolbar, which places the column menu", () => {
        const term = ref('');
        mountJobs(
            {},
            {
                toolbar: ({ columnMenu }: { columnMenu: object }) => [
                    h('input', {
                        'data-testid': 'filter',
                        'aria-label': 'Filter',
                        value: term.value,
                    }),
                    h(columnMenu as never),
                ],
            },
        );
        const toolbar = document.querySelector('[data-testid="data-table-toolbar"]')!;
        const order = Array.from(toolbar.querySelectorAll('[data-testid]')).map((el) =>
            el.getAttribute('data-testid'),
        );
        expect(order).toEqual(['data-table-sort-control', 'filter', 'column-menu-trigger']);
    });
});

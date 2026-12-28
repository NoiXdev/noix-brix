import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick, ref } from 'vue';
import { renderToString } from 'vue/server-renderer';
import type { DataTableColumn, TableSort } from '@noix-dev/brix-core';
import de from '@noix-dev/brix-core/catalogues/de.json';
import fr from '@noix-dev/brix-core/catalogues/fr.json';
import nl from '@noix-dev/brix-core/catalogues/nl.json';
import pl from '@noix-dev/brix-core/catalogues/pl.json';
import ro from '@noix-dev/brix-core/catalogues/ro.json';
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

    it('keeps the table without cardsBelow and asks the viewport nothing, until it is given', async () => {
        const { wrapper, viewport } = mountJobs({ cardsBelow: undefined });
        expect(document.querySelector('table')).not.toBeNull();
        expect(viewport.match).not.toHaveBeenCalled();
        await wrapper.setProps({ cardsBelow: 'md' } as never);
        expect(viewport.match).toHaveBeenCalledWith('(max-width: 767px)');
        expect(cards()).toHaveLength(3);
        await wrapper.setProps({ cardsBelow: undefined } as never);
        expect(document.querySelector('table')).not.toBeNull();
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

    // Fails if: a card with no row menu says nothing to the caller, or takes a touch's long press.
    it("hands a mouse's right-click on a flush card to rowContextmenu, focusing it first", async () => {
        const heard: { id: number; type: string; focused: Element | null }[] = [];
        mountJobs({
            flush: true,
            rowActivatable: true,
            onRowContextmenu: (row: Job, event: Event) =>
                heard.push({ id: row.id, type: event.type, focused: document.activeElement }),
        });
        const touch = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        Object.defineProperty(touch, 'pointerType', { value: 'touch' });
        card(1048).querySelector('dd')!.dispatchEvent(touch);
        expect(heard).toHaveLength(0);
        const mouse = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
        Object.defineProperty(mouse, 'pointerType', { value: 'mouse' });
        card(1048).querySelector('dd')!.dispatchEvent(mouse);
        expect(mouse.defaultPrevented).toBe(false);
        expect(heard).toEqual([{ id: 1048, type: 'contextmenu', focused: card(1048) }]);
        card(1048).dispatchEvent(
            new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key: 'ContextMenu' }),
        );
        expect(heard.map((each) => each.type)).toEqual(['contextmenu', 'keydown']);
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

    // Fails if: the cards draw the totals row, or a total anywhere in the list.
    it('draws no totals row, where the table above the breakpoint draws one', () => {
        const footerCells = { 'footer-cell:job': () => 'Total', 'footer-cell:due': () => '3 jobs' };
        mountJobs({}, footerCells, DESKTOP);
        expect(document.querySelector('[data-testid="data-table-totals"]')).not.toBeNull();
        mounted.splice(0).forEach((wrapper) => wrapper.unmount());
        mountJobs(
            {},
            { ...footerCells, footer: () => h('nav', { 'data-testid': 'pages' }, '1–3 of 3') },
        );
        expect(document.querySelector('[data-testid="data-table-totals"]')).toBeNull();
        expect(document.body.textContent).not.toContain('3 jobs');
        expect(document.querySelector('[data-slot="data-table-footer"]')?.textContent).toBe(
            '1–3 of 3',
        );
    });
});

describe('DataTable cards, focus across the swap', () => {
    const tableRow = (id: number) =>
        document.querySelector<HTMLElement>(
            `tbody tr[data-testid="data-table-row"][data-row-key="${id}"]`,
        )!;
    const held = (id: number, layout: 'cards' | 'table', selector: string) =>
        (layout === 'cards' ? card(id) : tableRow(id)).querySelector<HTMLElement>(selector)!;

    // Fails if: the row is found by its position rather than its key (the rows move in the same
    // tick as the swap, so the stop at the old position is another row).
    it('moves focus to the same row across the swap, both ways, when the rows move with it', async () => {
        const { wrapper, viewport } = mountJobs({ rowActivatable: true }, {}, DESKTOP);
        tableRow(1042).focus();
        void wrapper.setProps({ rows: [...jobs].reverse() } as never);
        await viewport.resize(PHONE);
        await settle();
        expect(document.activeElement).toBe(card(1042));
        void wrapper.setProps({ rows: jobs } as never);
        await viewport.resize(DESKTOP);
        await settle();
        expect(document.activeElement).toBe(tableRow(1042));
    });

    const controls: [string, Record<string, unknown>, string][] = [
        ['checkbox', { selectedKeys: [] }, '[data-testid="data-table-select-1043"]'],
        [
            'title link',
            { rowHref: (row: unknown) => `/jobs/${(row as Job).id}` },
            '[data-slot="data-table-row-link"]',
        ],
        [
            'kebab',
            { rowActions: () => [{ label: 'Open', handler: () => {} }] },
            '[data-testid="data-table-row-menu-1043"]',
        ],
    ];

    for (const [name, props, selector] of controls) {
        for (const activatable of [false, true]) {
            it(`moves focus on a ${name} to the same row's ${name}, both ways${activatable ? ', in rows that are stops' : ', with no stops'}`, async () => {
                const { viewport } = mountJobs(
                    { ...props, rowActivatable: activatable },
                    {},
                    DESKTOP,
                );
                held(1043, 'table', selector).focus();
                await viewport.resize(PHONE);
                await settle();
                expect(document.activeElement).toBe(held(1043, 'cards', selector));
                await viewport.resize(DESKTOP);
                await settle();
                expect(document.activeElement).toBe(held(1043, 'table', selector));
            });
        }
    }

    it('moves focus on a control in an expanded panel to the same control, both ways', async () => {
        const { viewport } = mountJobs(
            { expandedKeys: [1043] },
            {
                expanded: ({ row }: { row: Job }) => [
                    h('button', { type: 'button' }, `Order parts for ${row.job}`),
                    h('button', { type: 'button', 'data-testid': 'note' }, 'Add a note'),
                ],
            },
            DESKTOP,
        );
        const note = () =>
            document.querySelector<HTMLElement>(
                '[data-row-key="1043"] [data-slot="data-table-panel"] [data-testid="note"]',
            )!;
        note().focus();
        await viewport.resize(PHONE);
        await settle();
        expect(document.activeElement).toBe(note());
        expect(card(1043).contains(document.activeElement)).toBe(true);
        await viewport.resize(DESKTOP);
        await settle();
        expect(document.activeElement).toBe(note());
        expect(list()).toBeNull();
    });

    it("keeps a selected row selected across the swap, and its box's state", async () => {
        const { viewport } = mountJobs({ selectedKeys: [1043] }, {}, DESKTOP);
        expect(tableRow(1043).getAttribute('data-state')).toBe('selected');
        await viewport.resize(PHONE);
        expect(card(1043).getAttribute('data-state')).toBe('selected');
        expect(
            card(1043)
                .querySelector('[data-testid="data-table-select-1043"]')
                ?.getAttribute('aria-checked'),
        ).toBe('true');
        expect(card(1042).hasAttribute('data-state')).toBe(false);
        await viewport.resize(DESKTOP);
        expect(tableRow(1043).getAttribute('data-state')).toBe('selected');
    });

    it('keeps an open row menu open across the swap, with focus in it', async () => {
        const { viewport } = mountJobs(
            { rowActions: () => [{ label: 'Open', handler: () => {} }] },
            {},
            DESKTOP,
        );
        held(1043, 'table', '[data-testid="data-table-row-menu-1043"]').click();
        await settle();
        expect(document.querySelectorAll('[role="menu"]')).toHaveLength(1);
        await viewport.resize(PHONE);
        await settle();
        const menus = document.querySelectorAll('[role="menu"]');
        expect(menus).toHaveLength(1);
        expect(menus[0]!.contains(document.activeElement)).toBe(true);
        expect(card(1043).getAttribute('data-menu-open')).toBe('');
    });
});

describe('DataTable cards, what a reader hears', () => {
    // The approved page adds no role and no name to a card, as none is added to a row: a focused
    // card is read by its contents, the title first, then each field with its label.
    it('names a focused card by its contents: no role, no name of its own, the title first', () => {
        mountJobs({
            rowActivatable: true,
            selectedKeys: [],
            rowActions: () => [{ label: 'Open', handler: () => {} }],
            rowLabel: (row: unknown) => (row as Job).job,
        });
        const focused = card(1042);
        focused.focus();
        expect(document.activeElement).toBe(focused);
        expect(focused.hasAttribute('role')).toBe(false);
        expect(focused.hasAttribute('aria-label')).toBe(false);
        expect(focused.hasAttribute('aria-labelledby')).toBe(false);
        expect(focused.getAttribute('aria-haspopup')).toBe('menu');
        expect(focused.textContent?.replace(/\s+/g, ' ').trim()).toBe(
            // The kebab's glyph is in the text; the button is named by its label.
            'W-1042On the bench⋮CustomerLena HartwigDue27 Nov',
        );
        expect(
            Array.from(focused.querySelectorAll('dt')).map((dt) => [
                dt.textContent,
                dt.nextElementSibling?.textContent,
            ]),
        ).toEqual([
            ['Customer', 'Lena Hartwig'],
            ['Due', '27 Nov'],
        ]);
        expect(
            focused
                .querySelector('[data-testid="data-table-select-1042"]')
                ?.getAttribute('aria-label'),
        ).toBe('Select W-1042');
        expect(
            focused
                .querySelector('[data-testid="data-table-row-menu-1042"]')
                ?.getAttribute('aria-label'),
        ).toBe('Actions for W-1042');
    });

    it('walks the cards with the same keys under a right-to-left page, and ends values at the end', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            mountJobs({ rowActivatable: true });
            card(1042).focus();
            const press = (key: string) =>
                (document.activeElement as HTMLElement).dispatchEvent(
                    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
                );
            press('ArrowDown');
            await settle();
            expect(document.activeElement).toBe(card(1043));
            press('ArrowLeft');
            press('ArrowRight');
            await settle();
            expect(document.activeElement).toBe(card(1043));
            press('ArrowUp');
            await settle();
            expect(document.activeElement).toBe(card(1042));
            const value = card(1042).querySelector('dd')!;
            expect(value.className).toContain('text-end');
            expect(value.className).not.toMatch(/\btext-right\b/);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
    });

    for (const [language, catalogue, named] of [
        ['de', de, 'Sortiert nach: Due, A–Z'],
        ['pl', pl, 'Sortowanie według: Due, A–Z'],
        ['fr', fr, 'Trié par\u202f: Due, A–Z'],
        ['nl', nl, 'Gesorteerd op: Due, A–Z'],
        ['ro', ro, 'Sortare după: Due, A–Z'],
    ] as const) {
        it(`names the sort control in ${language} from the catalogue`, () => {
            const Host = {
                setup() {
                    provideUiLabels(catalogue as never);
                    return () =>
                        h(
                            DataTable as never,
                            {
                                columns,
                                rows: jobs,
                                rowKey: (row: Job) => row.id,
                                sort: { column: 'due', direction: 'asc' },
                                cardsBelow: '(min-width: 0px)',
                            } as never,
                            cells as never,
                        );
                },
            };
            stubViewport(PHONE);
            mounted.push(mount(Host, { attachTo: document.body }));
            const control = document.querySelector('[data-testid="data-table-sort-control"]')!;
            expect(control.getAttribute('aria-label')).toBe(named);
            expect(control.textContent?.trim()).toBe('Due · A–Z');
        });
    }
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

    // Fails if: a table without cardsBelow writes an anchor for the card parts it does not draw (a
    // lone v-if leaves an empty comment behind); its markup is the markup from before the cards.
    it('writes no card anchor into the server markup of a table without cardsBelow', async () => {
        const html = await renderToString(
            createSSRApp({
                render: () =>
                    h(
                        DataTable as never,
                        {
                            'aria-label': 'Jobs on the bench',
                            columns,
                            rows: jobs,
                            rowKey: (row: Job) => row.id,
                            sort: { column: 'due', direction: 'asc' },
                            selectedKeys: [],
                        } as never,
                        cells as never,
                    ),
            }),
        );
        const bare = html.replace(/ class="[^"]*"/g, '');
        expect(bare).toContain(
            '<div data-testid="data-table-toolbar"><!--[--><!--[--><!--[--><button id=',
        );
        expect(bare).toContain('<!--]--><!--]--><!--]--></div><div data-slot="table-container">');
        expect(bare).not.toContain('data-table-select-all"><');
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

    // Fails if: the toolbar slot or the column menu sits in a branch the swap replaces, so it
    // remounts: an open column menu closes, the slot's own state resets and focus falls to body.
    it('keeps the toolbar slot and the column menu mounted across the swap, both ways', async () => {
        const Filter = {
            setup() {
                const typed = ref('');
                return () =>
                    h('input', {
                        'data-testid': 'filter',
                        'aria-label': 'Filter',
                        value: typed.value,
                        onInput: (event: Event) => {
                            typed.value = (event.target as HTMLInputElement).value;
                        },
                    });
            },
        };
        const { viewport } = mountJobs(
            {},
            {
                toolbar: ({ columnMenu }: { columnMenu: object }) => [
                    h(Filter),
                    h(columnMenu as never),
                ],
            },
            DESKTOP,
        );
        const filter = () => document.querySelector<HTMLInputElement>('[data-testid="filter"]')!;
        const first = filter();
        first.value = 'Tandem';
        first.dispatchEvent(new Event('input'));
        first.focus();
        await viewport.resize(PHONE);
        await settle();
        expect(filter()).toBe(first);
        expect(filter().value).toBe('Tandem');
        expect(document.activeElement).toBe(first);
        await viewport.resize(DESKTOP);
        await settle();
        expect(filter()).toBe(first);
        expect(document.activeElement).toBe(first);

        const trigger = document.querySelector<HTMLElement>('[data-testid="column-menu-trigger"]')!;
        trigger.click();
        await settle();
        expect(document.querySelector('[data-testid="column-menu-panel"]')).not.toBeNull();
        await viewport.resize(PHONE);
        await settle();
        expect(document.querySelector('[data-testid="column-menu-trigger"]')).toBe(trigger);
        expect(document.querySelector('[data-testid="column-menu-panel"]')).not.toBeNull();
        await viewport.resize(DESKTOP);
        await settle();
        expect(document.querySelector('[data-testid="column-menu-trigger"]')).toBe(trigger);
        expect(document.querySelector('[data-testid="column-menu-panel"]')).not.toBeNull();
    });
});

describe('DataTable cards, the list keeps every card inside its width', () => {
    // A one-track grid's `auto` track takes the min-content width of its widest item, so one
    // long title that does not wrap would widen every card past the list's edge. Every one-track
    // grid of the list (the list, a group, a group's list, a card and its fields) names a track
    // that can shrink, `minmax(0, 1fr)`. jsdom does no layout, so this pins the strings; the
    // overflow itself was not measured in a browser here.
    it('names a shrinkable track on the list, the groups, the cards and their fields', () => {
        const SHRINKS = 'grid-cols-[minmax(0,1fr)]';
        mountJobs(
            {
                groupKey: (row: unknown) => (row as Job).stage,
                groupLabel: (key: string) => key,
            },
            {
                'cell:job': ({ row }: { row: Job }) =>
                    h(
                        'span',
                        { class: 'truncate' },
                        `${row.job} rear wheel rebuild and full service`,
                    ),
                group: ({ groupKey }: { groupKey: string }) => h('span', groupKey),
            },
        );
        expect(list()!.classList).toContain(SHRINKS);
        const groups = document.querySelectorAll<HTMLElement>(
            '[data-slot="data-table-card-group"]',
        );
        expect(groups).toHaveLength(2);
        groups.forEach((group) => {
            expect(group.classList).toContain(SHRINKS);
            expect(group.parentElement!.classList).toContain(SHRINKS);
        });
        expect(cards()).toHaveLength(3);
        cards().forEach((el) => {
            expect(el.classList).toContain(SHRINKS);
            expect(el.querySelector('[data-slot="data-table-card-fields"]')!.classList).toContain(
                SHRINKS,
            );
        });
    });

    it('keeps the shrinkable track on a flush list and its cards', () => {
        mountJobs({ flush: true });
        expect(list()!.classList).toContain('grid-cols-[minmax(0,1fr)]');
        cards().forEach((el) => expect(el.classList).toContain('grid-cols-[minmax(0,1fr)]'));
    });
});

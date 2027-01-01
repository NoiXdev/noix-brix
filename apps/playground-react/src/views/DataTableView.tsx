import { Fragment, useEffect, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import {
    Badge,
    Button,
    Card,
    Checkbox,
    ConfirmDialog,
    DataTable,
    EmptyState,
    ExpandCaret,
    FilterCheckMenu,
    MenuContent,
    MenuItem,
    MenuLabel,
    MenuRoot,
    MenuTrigger,
    Pagination,
    PINNED_CELL,
    PINNED_CELL_HOVER_WASH,
    PINNED_CELL_WASH,
    RowActions,
    SortableHead,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
    defaultVisibleKeys,
    isRowActivationTarget,
    nextSort,
    useUiLabels,
} from '@noix-dev/brix-react';
import type { DataTableColumn, RowAction, RowMenuAction, TableSort } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { DocumentsTable } from '../components/DocumentsTable';
import { FamilyPage } from '../components/FamilyPage';
import { DuplicateGlyph, EditGlyph, OpenGlyph, RemoveGlyph } from '../lib/menuGlyphs';
import { STAGE_FOLD, stageOptions } from '../fixtures/stageFilter';
import { pointerHighlight } from '../lib/pointerHighlight';
import { bays, jobsInBay } from '../../../playground/src/fixtures/bays';
import {
    LONG_COUNT,
    PART_COUNT,
    PART_DELAY,
    PART_PAGE,
    RESERVED_COUNT,
    RESERVED_PAGE,
    makeParts,
    type CataloguePart,
} from '../../../playground/src/fixtures/parts';
import {
    type JobStage,
    type RepairJob,
    customerOf,
    repairJobs,
    stageLabels,
} from '../../../playground/src/fixtures/workshop';
import { formatDate, formatHours, formatMoney } from '../../../playground/src/lib/format';
import {
    mechanicMonths,
    monthTotal,
    type MechanicMonth,
} from '../../../playground/src/fixtures/mechanicMonths';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, byTestId, goes, need, until } from '../../../playground/src/lib/mediaDrive';

// The direction words of a date column, in place of the table-wide "A–Z" and "Z–A".
const DATE_WORDS = { asc: 'earliest first', desc: 'latest first' };

/**
 * Ten columns and twelve rows, in a container narrower than the columns, so the table really
 * scrolls sideways and the actions cell is really pinned. Six stages, so there are groups to
 * collapse. One column (`Dates`) offers a sort menu instead of a click, over two columns that
 * are off by default, which is also what puts a tag in the column menu.
 */
const columns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', sortable: true, alwaysVisible: true },
    { key: 'customer', label: 'Customer', sortable: true },
    { key: 'bike', label: 'Bike' },
    { key: 'service', label: 'Service', sortable: true },
    {
        key: 'dates',
        label: 'Dates',
        sortChoices: [
            { column: 'receivedOn', label: 'Received' },
            { column: 'dueOn', label: 'Due' },
        ],
    },
    { key: 'mechanic', label: 'Mechanic', sortable: true },
    { key: 'hours', label: 'Hours', sortable: true, sortFirst: 'desc', align: 'right' },
    { key: 'total', label: 'Total', sortable: true, sortFirst: 'desc', align: 'right' },
    {
        key: 'receivedOn',
        label: 'Received',
        sortable: true,
        sortLabels: DATE_WORDS,
        defaultVisible: false,
    },
    { key: 'dueOn', label: 'Due', sortable: true, sortLabels: DATE_WORDS, defaultVisible: false },
];

// A job that has left the bench cannot be picked.
const canPick = (job: RepairJob): boolean => job.stage !== 'collected';

const stageOrder = Object.keys(stageLabels) as JobStage[];

function sortValue(job: RepairJob, column: string): string | number {
    switch (column) {
        case 'id':
            return job.id;
        case 'customer':
            return customerOf(job)?.name ?? '';
        case 'service':
            return job.service;
        case 'mechanic':
            return job.mechanic;
        case 'hours':
            return job.hours;
        case 'total':
            return job.totalCents;
        case 'receivedOn':
            return job.receivedOn;
        default:
            return job.dueOn;
    }
}

/** Sorting is the caller's. Rows stay in stage order so each group is one run. */
function listed(picked: string[], by: TableSort): RepairJob[] {
    const shown = repairJobs.filter((job) => picked.length === 0 || picked.includes(job.stage));
    const sign = by?.direction === 'desc' ? -1 : 1;

    return [...shown].sort((a, b) => {
        const stage = stageOrder.indexOf(a.stage) - stageOrder.indexOf(b.stage);
        if (stage !== 0 || by === null) return stage;
        const x = sortValue(a, by.column);
        const y = sortValue(b, by.column);

        return (x < y ? -1 : x > y ? 1 : 0) * sign;
    });
}

const MAIN = 'datatable-main';

// The keyboard section: one activatable table over the first jobs on the bench, in the order
// the fixtures give. Rows only report what was activated; the text beneath says so.
const KEYS = 'datatable-keys';
const ROW_MENU = 'datatable-row-menu';
const OWN_MENU = 'datatable-own-menu';
const keyColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'service', label: 'Service' },
];
const keyRows = repairJobs.slice(0, 6);

// The per-row section: the same jobs, where a job already collected does not open.
const PER_ROW = 'datatable-per-row';
const perRowColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'stage', label: 'Stage' },
];
const opensJob = (job: RepairJob): boolean => job.stage !== 'collected';

/** Two short timers: React commits a handler's state after the event returns. */
const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 30));

/** Throws, naming `selector` and the state, unless something in `scope` matches it. */
function within(scope: ParentNode, selector: string, what: string): HTMLElement {
    const el = scope.querySelector<HTMLElement>(selector);
    if (el === null) throw new Error(`no ${what} (${selector}) in the open surface`);

    return el;
}

/** Opens a popover-shell panel by its trigger and waits for the panel's own test id. */
async function openPanel(trigger: string, panel: string): Promise<HTMLElement> {
    if (byTestId(panel) !== null) {
        throw new Error(`the panel "${panel}" was already open: a state was left open`);
    }
    need(trigger).click();

    return appears(panel, `a click on "${trigger}"`);
}

async function closePanel(trigger: string, panel: string): Promise<void> {
    if (byTestId(panel) === null) return;
    need(trigger).click();
    await goes(panel, `a second click on "${trigger}"`);
}

/**
 * The column menu, open. Its show-all button draws `text-primary-on-wash` over the panel, and
 * the tag on a column that is off by default draws `text-muted-foreground` over `bg-muted`:
 * neither had been read. Restated from the Vue page's drive
 * (`apps/playground/src/lib/dataDrive.ts`), which waits in Vue's terms.
 */
const columnMenuState: OpenState = {
    name: 'the column menu open',
    open: async () => {
        const panel = await openPanel('column-menu-trigger', 'column-menu-panel');
        within(panel, '[data-testid="column-menu-show-all"]', 'show-all button');
        within(panel, '[data-testid^="column-menu-tag-off-"]', 'tag on a column that is off');
    },
    close: () => closePanel('column-menu-trigger', 'column-menu-panel'),
};

/**
 * Why a row can stay dark with the pointer on it: the library takes a menu row's highlight from
 * a real focus event, which a document without focus does not fire.
 */
const FOCUS_NOTE =
    'the library takes a menu row’s highlight from a real focus event, so a document without focus cannot show it';

/**
 * The sort menu of the column that offers choices, open, with an entry active and the first row
 * highlighted. The active entry draws `text-primary-on-wash` over the menu's own panel, a
 * separate surface from the column menu's popover shell, so the pairing needs its own reading.
 * The menu opens by the keyboard, as the Vue page's does; the highlight is put on the first row
 * by pointer, because a keyboard open highlights by focus, which a browser pane never fires, and
 * the reading is refused when the row does not light. The first row is not the active one (the
 * page sorts by `Due`), so the active entry is read at rest and the wash is read under another.
 * The name is the Vue page's (`the sort menu open, an entry active`) plus that highlight, because
 * the state reads one surface the Vue state does not: there the keyboard open is left as it lands,
 * and in a pane that is with no row highlighted. Nothing keys on the name across the two pages.
 */
function sortMenuState(columnLabel: string): OpenState {
    const menu = 'sortable-head-menu';
    const trigger = (): HTMLElement => {
        const hits = [
            ...document.querySelectorAll<HTMLElement>('[data-testid="sortable-head-button"]'),
        ].filter((el) => el.textContent?.trim().startsWith(columnLabel));
        if (hits.length !== 1) {
            throw new Error(
                `${hits.length} sort buttons start with "${columnLabel}" on the page, expected one`,
            );
        }

        return hits[0]!;
    };

    return {
        name: 'the sort menu open, an entry active, the first row highlighted',
        open: async () => {
            if (byTestId(menu) !== null) {
                throw new Error(`the panel "${menu}" was already open: a state was left open`);
            }
            const button = trigger();
            button.focus({ preventScroll: true });
            button.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
            );
            const panel = await appears(menu, `ArrowDown on the "${columnLabel}" sort button`);
            const active = within(panel, '[data-active]', 'active sort entry');
            const first = within(panel, '[role="menuitem"]', 'first sort entry');
            if (first === active) {
                throw new Error('the first sort entry is the active one: nothing reads it at rest');
            }
            await pointerHighlight(first, 'data-highlighted', 'the first sort entry', FOCUS_NOTE);
        },
        close: async () => {
            const panel = byTestId(menu);
            if (panel === null) return;
            panel.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await goes(menu, 'Escape on the sort menu');
        },
    };
}

/**
 * The pinned actions cell, over cells that have scrolled under it. Its ground is computed
 * (`color-mix` of `--muted` into `--card`), so no stylesheet states the colour that is painted
 * and the walk has to read it where it stands. It adds no element, so it earns
 * `addsNoElement`: its `open` asserts what it changes and throws when the change is absent. It
 * needs the scroller to really overflow (a table that fits has nothing to pin against) and the
 * cell's right edge to sit on the scroller's.
 *
 * The cell's hover wash is the same `color-mix` and is not driven here: `:hover` is only set by
 * a real pointer. The waits are timers and never frames, which a hidden pane does not run.
 */
function pinnedCellState(wrapper: string): OpenState {
    const scroller = (): HTMLElement =>
        within(need(wrapper), '[data-slot="table-container"]', 'table scroller');

    return {
        name: 'the table scrolled sideways, the actions cell pinned',
        addsNoElement: true,
        open: async () => {
            const box = scroller();
            const overflow = box.scrollWidth - box.clientWidth;
            if (overflow <= 0) {
                throw new Error(
                    `the table does not scroll sideways: ${box.scrollWidth}px of columns in a ${box.clientWidth}px container`,
                );
            }
            box.scrollLeft = Math.floor(overflow / 2);
            await settle();
            const cell = within(box, '[data-actions-cell]', 'actions cell');
            const gap = Math.abs(
                cell.getBoundingClientRect().right - box.getBoundingClientRect().right,
            );
            // The container has a 1px border of its own to the right.
            if (box.scrollLeft === 0 || gap > 2) {
                throw new Error(
                    `the actions cell is not pinned: scrolled ${box.scrollLeft}px, its right edge is ${gap}px from the container's`,
                );
            }
        },
        close: async () => {
            scroller().scrollLeft = 0;
            await until(() => scroller().scrollLeft === 0);
        },
    };
}

/**
 * What the page hands the contrast instrument on top of the resting page. Each surface here
 * exists only after an interaction, and each carries a pairing nothing else measures.
 */
/**
 * The card list: four jobs drawn as cards at every width (`cardsBelow` with a query that always
 * matches), so the page shows them on a desktop too. With `cardsBelow="md"` the same table swaps
 * to these cards on a phone. Bike leaves the card (`card: false`) and stays in the column menu.
 */
const CARDS = 'datatable-cards';
const cardColumns: DataTableColumn[] = [
    { key: 'id', label: 'Job', sortable: true },
    { key: 'customer', label: 'Customer', sortable: true },
    { key: 'bike', label: 'Bike', card: false },
    { key: 'stage', label: 'Stage' },
    { key: 'service', label: 'Service' },
    { key: 'mechanic', label: 'Mechanic' },
    { key: 'dueOn', label: 'Due', sortable: true, sortLabels: DATE_WORDS },
    { key: 'total', label: 'Total', sortable: true, align: 'right' },
];
function cardRowsFor(by: TableSort): RepairJob[] {
    const jobs = repairJobs.slice(0, 4);
    if (by === null) return jobs;
    const sign = by.direction === 'desc' ? -1 : 1;
    return [...jobs].sort((a, b) => {
        const x = sortValue(a, by.column);
        const y = sortValue(b, by.column);
        return (x < y ? -1 : x > y ? 1 : 0) * sign;
    });
}
const stageTone: Record<JobStage, 'neutral' | 'info' | 'success' | 'warning' | 'danger'> = {
    intake: 'neutral',
    'in-workshop': 'info',
    'waiting-for-part': 'warning',
    ready: 'success',
    collected: 'neutral',
    cancelled: 'danger',
};
const cardCells: Record<string, (state: { row: RepairJob }) => ReactNode> = {
    id: ({ row }) => row.id,
    customer: ({ row }) => customerOf(row)?.name,
    bike: ({ row }) => row.bike,
    stage: ({ row }) => <Badge tone={stageTone[row.stage]}>{stageLabels[row.stage]}</Badge>,
    service: ({ row }) => row.service,
    mechanic: ({ row }) => row.mechanic,
    dueOn: ({ row }) => formatDate(row.dueOn),
    total: ({ row }) => formatMoney(row.totalCents),
};

const BACK_TO_TOP = '[data-slot="data-table-back-to-top"]';
const PLACEHOLDER_ROW = '[data-slot="data-table-placeholder-row"]';

/** A windowed table's box inside `wrapper`; throws when it cannot scroll on its block axis. */
function windowedBox(wrapper: string): HTMLElement {
    const box = within(need(wrapper), '[data-slot="table-container"]', 'table box');
    if (box.scrollHeight <= box.clientHeight) {
        throw new Error(
            `the table box in "${wrapper}" does not scroll: ${box.scrollHeight}px of rows in a ${box.clientHeight}px box`,
        );
    }

    return box;
}

/**
 * The long tables scrolled three box heights down: each head is stuck to the top of its box, on
 * the ground `stickySurface` names, and each box draws its Back to top pill. Restated from the Vue
 * page's drive (`apps/playground/src/lib/dataDrive.ts`); the waits are timers, never frames.
 */
function longScrolledState(wrappers: readonly string[]): OpenState {
    return {
        name: 'the long tables scrolled, the heads stuck and Back to top drawn',
        open: async () => {
            const boxes = wrappers.map(windowedBox);
            for (const box of boxes) box.scrollTop = box.clientHeight * 3;
            for (const wrapper of wrappers) {
                if (!(await until(() => need(wrapper).querySelector(BACK_TO_TOP) !== null))) {
                    throw new Error(`no Back to top pill (${BACK_TO_TOP}) in "${wrapper}"`);
                }
            }
        },
        close: async () => {
            for (const wrapper of wrappers) {
                within(need(wrapper), '[data-slot="table-container"]', 'table box').scrollTop = 0;
            }
            await until(() =>
                wrappers.every((wrapper) => need(wrapper).querySelector(BACK_TO_TOP) === null),
            );
        },
    };
}

/**
 * The reserved table scrolled to its end, past the rows it holds: the rows in view are placeholder
 * rows until their pages land. A page that has loaded every row draws none, and then the state
 * says so rather than measuring loaded rows as placeholders.
 */
function reservedScrolledState(wrapper: string): OpenState {
    return {
        name: 'the reserved table scrolled past its rows, placeholder rows drawn',
        open: async () => {
            const box = windowedBox(wrapper);
            box.scrollTop = box.scrollHeight - box.clientHeight;
            if (!(await until(() => need(wrapper).querySelector(PLACEHOLDER_ROW) !== null))) {
                throw new Error(`no placeholder row (${PLACEHOLDER_ROW}) in "${wrapper}"`);
            }
        },
        close: async () => {
            within(need(wrapper), '[data-slot="table-container"]', 'table box').scrollTop = 0;
            await until(() => need(wrapper).querySelector(PLACEHOLDER_ROW) === null);
        },
    };
}

// Long lists: 2,000 brake pads at once in a box of a fixed height, with the count of the chosen
// rows and the Back to top pill, once on the page and once inside a card, whose stuck head takes
// the card's ground. Two parts start chosen, so the count is on the page at rest.
const LONG = 'datatable-long';
const LONG_CARD = 'datatable-long-card';
const LONG_HEIGHT = '20rem';
const longRows = makeParts(1, LONG_COUNT);
const longChosenAtFirst: (string | number)[] = ['part-00002', 'part-00003'];
const longCells = {
    name: ({ row }: { row: CataloguePart }) => row.name,
    shelf: ({ row }: { row: CataloguePart }) => row.shelf,
    stock: ({ row }: { row: CataloguePart }) => row.stock,
};

// Reserved rows: 5,000 parts known, the first page loaded, the rest placeholder rows until their
// page lands, a page's delay after the window reaches the end of the loaded rows.
const RESERVED = 'datatable-reserved';

// The card list with its next page on the way: the "loading more" line under the last card.
const MORE_CARDS = 'datatable-more-cards';
const moreColumns: DataTableColumn[] = [
    { key: 'id', label: 'Job', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'service', label: 'Service' },
    { key: 'total', label: 'Total', align: 'right' },
];
const moreRows = repairJobs.slice(0, 3);

const openStates: OpenState[] = [
    columnMenuState,
    sortMenuState('Dates'),
    pinnedCellState(MAIN),
    longScrolledState([LONG, LONG_CARD]),
    reservedScrolledState(RESERVED),
];

// The form section: the parts on one job, as lines of a form.
const partColumns: DataTableColumn[] = [
    { key: 'sku', label: 'Shelf no.', alwaysVisible: true },
    { key: 'quantity', label: 'Quantity', align: 'right' },
];
const partLines = repairJobs[0]?.parts ?? [];
const noSort: TableSort = null;

// "Parts on the shelf, as a tree": seven levels deep in one branch, so the indent limit shows.
interface ShelfPart {
    id: string;
    parent: string | null;
    name: string;
    stock: number;
    shelf: string;
}
const SHELF = 'datatable-tree';
const shelfParts: ShelfPart[] = [
    { id: 'brakes', parent: null, name: 'Brakes', stock: 30, shelf: 'B' },
    { id: 'disc', parent: 'brakes', name: 'Disc brakes', stock: 30, shelf: 'B2' },
    { id: 'pads', parent: 'disc', name: 'Brake pads', stock: 20, shelf: 'B2' },
    { id: 'resin', parent: 'pads', name: 'Brake pads, resin', stock: 12, shelf: 'B2' },
    { id: 'sintered', parent: 'pads', name: 'Sintered', stock: 8, shelf: 'B2' },
    { id: 'four', parent: 'sintered', name: 'Four-piston fit', stock: 8, shelf: 'B2' },
    { id: 'finned', parent: 'four', name: 'Finned', stock: 4, shelf: 'B2' },
    { id: 'pairs', parent: 'finned', name: 'Pads, finned, 2 pairs', stock: 4, shelf: 'B2' },
    { id: 'rotor', parent: 'disc', name: 'Disc rotor, 160 mm', stock: 6, shelf: 'B2' },
    { id: 'rim', parent: 'brakes', name: 'Rim brakes', stock: 0, shelf: 'B3' },
    { id: 'blocks', parent: 'rim', name: 'Rim brake blocks', stock: 0, shelf: 'B3' },
    { id: 'drive', parent: null, name: 'Drivetrain', stock: 41, shelf: 'D' },
    { id: 'chains', parent: 'drive', name: 'Chains', stock: 18, shelf: 'D1' },
    { id: 'chain11', parent: 'chains', name: 'Chain, 11-speed', stock: 11, shelf: 'D1' },
    { id: 'chain12', parent: 'chains', name: 'Chain, 12-speed', stock: 7, shelf: 'D1' },
    { id: 'cassette', parent: 'drive', name: 'Cassette, 11-34', stock: 23, shelf: 'D2' },
];
const shelfById = new Map(shelfParts.map((part) => [part.id, part]));
const shelfColumns: DataTableColumn[] = [
    { key: 'name', label: 'Part' },
    { key: 'stock', label: 'Stock', align: 'right' },
    { key: 'shelf', label: 'Shelf' },
];
function shelfPath(part: ShelfPart): string[] {
    const out: string[] = [];
    for (let at = shelfById.get(part.parent ?? ''); at; at = shelfById.get(at.parent ?? '')) {
        out.unshift(at.name);
    }
    return out;
}

// "Rows that are links": four jobs, each row a link to its job card.
const linkRows = repairJobs.slice(0, 4);
const linkColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag' },
    { key: 'customer', label: 'Customer' },
    { key: 'service', label: 'Service' },
];
// Lower-case, as the playground's one job record route is written (`/jobs/w-1042`).
const jobHref = (job: RepairJob): string => `/jobs/${job.id.toLowerCase()}`;
const jobLinkLabel = (job: RepairJob): string => `${job.id}, ${job.service}`;
const linkCells: Record<string, (state: { row: RepairJob }) => ReactNode> = {
    id: ({ row }) => <span className="font-medium">{row.id}</span>,
    customer: ({ row }) => customerOf(row)?.name,
    service: ({ row }) => row.service,
};

// "Your own columns": the drawn order is the order of the keys, which the column menu's handles
// rewrite; a button puts the keys back.
const ownColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', width: '6rem', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'bike', label: 'Bike' },
    { key: 'dueOn', label: 'Due' },
    { key: 'note', label: 'Work notes', truncate: true },
];
const OWN_KEYS = ['dueOn', 'customer', 'bike', 'note'];

// "Small table": three fixed columns, no column menu, a pager in the footer.
const smallColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', sortable: true },
    { key: 'service', label: 'Service' },
    { key: 'total', label: 'Total', sortable: true, cellClass: 'text-right tabular-nums' },
];
const SMALL_PAGE = 4;
const smallLastPage = Math.ceil(repairJobs.length / SMALL_PAGE);

// "Totals under the columns": November per mechanic, every number column added up in the footer.
const monthColumns: DataTableColumn[] = [
    { key: 'mechanic', label: 'Mechanic', alwaysVisible: true },
    { key: 'jobs', label: 'Jobs', align: 'right', class: 'tabular-nums' },
    { key: 'hours', label: 'Hours', align: 'right', class: 'tabular-nums' },
    { key: 'charged', label: 'Charged', align: 'right', class: 'tabular-nums' },
    { key: 'amount', label: 'Amount', align: 'right', class: 'tabular-nums' },
];
const monthCells: Partial<Record<string, (state: { row: MechanicMonth }) => ReactNode>> = {
    mechanic: ({ row }) => row.mechanic,
    jobs: ({ row }) => row.jobs,
    hours: ({ row }) => formatHours(row.hours),
    charged: ({ row }) => formatHours(row.charged),
    amount: ({ row }) => formatMoney(row.amountCents),
};
const monthFooterCells: Partial<Record<string, () => ReactNode>> = {
    mechanic: () => 'Total',
    jobs: () => monthTotal('jobs'),
    hours: () => formatHours(monthTotal('hours')),
    charged: () => formatHours(monthTotal('charged')),
    amount: () => formatMoney(monthTotal('amountCents')),
};
// "Names that stay": the hours each mechanic booked on fourteen days, too wide for its box.
const dayKeys = Array.from({ length: 14 }, (_, day) => `day${day + 1}`);
const dayColumns: DataTableColumn[] = [
    { key: 'mechanic', label: 'Mechanic', pinned: 'start', alwaysVisible: true },
    ...dayKeys.map((key, day): DataTableColumn => ({
        key,
        label: `Nov ${day + 1}`,
        align: 'right',
        class: 'tabular-nums whitespace-nowrap',
    })),
];
/** Hours booked on a day: made up, and the same on every load. */
const dayHours = (row: MechanicMonth, key: string): number =>
    (row.hours + dayKeys.indexOf(key) * 3) % 9;
const dayTotal = (key: string): number =>
    mechanicMonths.reduce((sum, row) => sum + dayHours(row, key), 0);
const dayCells: typeof monthCells = {
    mechanic: ({ row }) => row.mechanic,
    ...Object.fromEntries(
        dayKeys.map((key) => [
            key,
            ({ row }: { row: MechanicMonth }) => formatHours(dayHours(row, key)),
        ]),
    ),
};
const dayFooterCells: typeof monthFooterCells = {
    mechanic: () => 'Total',
    ...Object.fromEntries(dayKeys.map((key) => [key, () => formatHours(dayTotal(key))])),
};
// "A hint on a column head": the same month, with a sentence on what three columns hold.
const hintColumns: DataTableColumn[] = [
    { key: 'mechanic', label: 'Mechanic', sortable: true },
    {
        key: 'hours',
        label: 'Hours',
        align: 'right',
        class: 'tabular-nums',
        sortable: true,
        hint: 'Hours on the bench, booked in quarter hours',
    },
    {
        key: 'charged',
        label: 'Charged',
        align: 'right',
        class: 'tabular-nums',
        hint: 'The hours a customer paid for',
    },
    {
        key: 'amount',
        label: 'Amount',
        align: 'right',
        class: 'tabular-nums',
        sortable: true,
        hint: 'Net charges transferred this month, before VAT',
    },
];
function hintRowsFor(by: TableSort): MechanicMonth[] {
    if (by === null) return mechanicMonths;
    const sign = by.direction === 'asc' ? 1 : -1;
    const value = (row: MechanicMonth) =>
        by.column === 'mechanic'
            ? row.mechanic
            : by.column === 'hours'
              ? row.hours
              : row.amountCents;
    return [...mechanicMonths].sort((a, b) => {
        const x = value(a);
        const y = value(b);
        return (x < y ? -1 : x > y ? 1 : 0) * sign;
    });
}
// "Notes that wrap": the jobs' notes in a column that breaks its lines instead of scrolling.
const noteColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag' },
    { key: 'bike', label: 'Bike' },
    { key: 'note', label: 'Note', wrap: true },
    { key: 'hours', label: 'Hours', align: 'right', class: 'tabular-nums' },
];
// The last note is one long word, a part number with its catalogue path, which only a
// break anywhere (`wrap-anywhere`) keeps inside the column.
const noteRows = repairJobs.slice(0, 5).map((job, at) =>
    at === 4
        ? {
              ...job,
              note: 'Ordered: parts/cassettes/CS-9471-X/11-51T-twelve-speed-freehub-spline',
          }
        : job,
);
const noteCells: Partial<Record<string, (state: { row: RepairJob }) => ReactNode>> = {
    id: ({ row }) => row.id,
    bike: ({ row }) => row.bike,
    note: ({ row }) => row.note,
    hours: ({ row }) => formatHours(row.hours),
};
// "The open job": a job list beside the job open in it, the list marking it with `currentKey`.
const openColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag' },
    { key: 'bike', label: 'Bike' },
    { key: 'hours', label: 'Hours', align: 'right', class: 'tabular-nums' },
];
const openRows = repairJobs.slice(0, 8);
const openCells: Partial<Record<string, (state: { row: RepairJob }) => ReactNode>> = {
    id: ({ row }) => row.id,
    bike: ({ row }) => row.bike,
    hours: ({ row }) => formatHours(row.hours),
};
function smallRowsFor(by: TableSort, page: number): RepairJob[] {
    const sign = by?.direction === 'desc' ? -1 : 1;
    const sorted = [...repairJobs].sort((a, b) => {
        const x = by?.column === 'total' ? a.totalCents : a.id;
        const y = by?.column === 'total' ? b.totalCents : b.id;
        return (x < y ? -1 : x > y ? 1 : 0) * sign;
    });
    return sorted.slice((page - 1) * SMALL_PAGE, page * SMALL_PAGE);
}
const emptyRows: RepairJob[] = [];
const stageGroup = (job: RepairJob): string => job.stage;

/**
 * The hand-built table: bays, then the stages inside each bay, from the table primitives and the
 * published parts alone. It is the shape `DataTable` cannot draw: two grouping levels, and a bay
 * (the frame jig) that holds no job and still draws its header and says so. Everything the
 * family keeps for the caller is the caller's here too: the sort, the folded groups and the
 * rows' order.
 */
const BUILT = 'datatable-built';
const builtColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', sortable: true },
    { key: 'customer', label: 'Customer', sortable: true },
    { key: 'service', label: 'Service' },
    { key: 'hours', label: 'Hours', sortable: true, align: 'right' },
    { key: 'total', label: 'Total', sortable: true, align: 'right' },
];
// The columns, and the pinned cell after them.
const builtSpan = builtColumns.length + 1;

function builtTreeFor(by: TableSort) {
    const sign = by?.direction === 'desc' ? -1 : 1;
    const ordered = (jobs: RepairJob[]): RepairJob[] =>
        [...jobs].sort((a, b) => {
            if (by === null) return 0;
            const x = sortValue(a, by.column);
            const y = sortValue(b, by.column);

            return (x < y ? -1 : x > y ? 1 : 0) * sign;
        });

    return bays.map((bay) => {
        const jobs = jobsInBay(bay.id);

        return {
            bay,
            count: jobs.length,
            stages: stageOrder
                .map((stage) => ({
                    key: `${bay.id}/${stage}`,
                    stage,
                    jobs: ordered(jobs.filter((job) => job.stage === stage)),
                }))
                .filter((group) => group.jobs.length > 0),
        };
    });
}

// Many rows: the parts catalogue, windowed, a page at a time until the whole catalogue is in.
const manyColumns: DataTableColumn[] = [
    { key: 'name', label: 'Part', alwaysVisible: true },
    { key: 'shelf', label: 'Shelf' },
    { key: 'stock', label: 'In stock', align: 'right' },
];
const manyActions = (): RowMenuAction[] => [
    { label: 'Open', handler: () => undefined },
    { label: 'Move to shelf', handler: () => undefined },
];

export function DataTableView() {
    const [manyKeys, setManyKeys] = useState(() => defaultVisibleKeys(manyColumns));
    const [manyRows, setManyRows] = useState<CataloguePart[]>(() => makeParts(1, PART_PAGE));
    const [manyLoading, setManyLoading] = useState(false);
    const [manyChosen, setManyChosen] = useState<(string | number)[]>([]);
    const manyTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(manyTimer.current), []);
    const [longKeys, setLongKeys] = useState(() => defaultVisibleKeys(manyColumns));
    const [longChosen, setLongChosen] = useState(longChosenAtFirst);
    const [longCardKeys, setLongCardKeys] = useState(() => defaultVisibleKeys(manyColumns));
    const [longCardChosen, setLongCardChosen] = useState(longChosenAtFirst);
    const [reservedKeys, setReservedKeys] = useState(() => defaultVisibleKeys(manyColumns));
    const [reservedRows, setReservedRows] = useState<CataloguePart[]>(() =>
        makeParts(1, RESERVED_PAGE),
    );
    const [reservedLoading, setReservedLoading] = useState(false);
    const reservedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(reservedTimer.current), []);
    function loadMoreReserved(): void {
        const held = reservedRows.length;
        if (reservedLoading || held >= RESERVED_COUNT) return;
        setReservedLoading(true);
        reservedTimer.current = setTimeout(() => {
            setReservedRows((rows) => [
                ...rows,
                ...makeParts(held + 1, Math.min(RESERVED_PAGE, RESERVED_COUNT - held)),
            ]);
            setReservedLoading(false);
        }, PART_DELAY);
    }
    const [moreKeys, setMoreKeys] = useState(() => defaultVisibleKeys(moreColumns));
    function loadMoreParts(): void {
        const held = manyRows.length;
        if (manyLoading || held >= PART_COUNT) return;
        setManyLoading(true);
        manyTimer.current = setTimeout(() => {
            setManyRows((rows) => [
                ...rows,
                ...makeParts(held + 1, Math.min(PART_PAGE, PART_COUNT - held)),
            ]);
            setManyLoading(false);
        }, PART_DELAY);
    }
    const [visibleKeys, setVisibleKeys] = useState(() => defaultVisibleKeys(columns));
    const [sort, setSort] = useState<TableSort>({ column: 'dueOn', direction: 'asc' });
    const [stages, setStages] = useState<string[]>([]);
    const [expandedKeys, setExpandedKeys] = useState<(string | number)[]>(['W-1043']);
    const [collapsedGroups, setCollapsedGroups] = useState<(string | number)[]>(['cancelled']);
    // W-1042 is on the page; W-1099 is a job on another page, which the table keeps through every
    // change and the count includes.
    const [selectedKeys, setSelectedKeys] = useState<(string | number)[]>(['W-1042', 'W-1099']);
    const [done, setDone] = useState('nothing yet');
    const [partKeys, setPartKeys] = useState(() => defaultVisibleKeys(partColumns));
    // The filtered-empty demo: a stage filter nothing matches, until the empty state resets it.
    const [stageFilter, setStageFilter] = useState<string | null>('Collected today');
    const filteredJobs = stageFilter === null ? repairJobs.slice(0, 2) : emptyRows;
    const [keyVisible, setKeyVisible] = useState(() => defaultVisibleKeys(keyColumns));
    const [keyOpened, setKeyOpened] = useState('nothing yet');
    const [perRowVisible, setPerRowVisible] = useState(() => defaultVisibleKeys(perRowColumns));
    const [perRowOpened, setPerRowOpened] = useState('nothing yet');
    const [shelfVisible, setShelfVisible] = useState(() => defaultVisibleKeys(shelfColumns));
    const [shelfOpen, setShelfOpen] = useState<(string | number)[]>([
        'brakes',
        'disc',
        'pads',
        'sintered',
        'four',
        'finned',
    ]);
    const [shelfChosen, setShelfChosen] = useState<(string | number)[]>(['rotor']);
    const [shelfFlat, setShelfFlat] = useState(false);
    const [shelfOpened, setShelfOpened] = useState('nothing yet');
    const [lastRoute, setLastRoute] = useState('none yet');
    const [cardVisible, setCardVisible] = useState(() => defaultVisibleKeys(cardColumns));
    const [cardSort, setCardSort] = useState<TableSort>({ column: 'dueOn', direction: 'asc' });
    const [cardChosen, setCardChosen] = useState<(string | number)[]>(['W-1042']);
    const [cardExpanded, setCardExpanded] = useState<(string | number)[]>([]);
    const [cardOpened, setCardOpened] = useState('nothing yet');
    const [cardFlush, setCardFlush] = useState(false);
    const [ownKeys, setOwnKeys] = useState<string[]>(OWN_KEYS);
    const [smallSort, setSmallSort] = useState<TableSort>({ column: 'id', direction: 'asc' });
    const [monthKeys, setMonthKeys] = useState(() => monthColumns.map((column) => column.key));
    const [hintSort, setHintSort] = useState<TableSort>({ column: 'amount', direction: 'desc' });
    const [noteChosen, setNoteChosen] = useState<(string | number)[]>([]);
    const [openId, setOpenId] = useState<string>(openRows[2]!.id);
    const openJob = openRows.find((job) => job.id === openId) ?? null;
    const [monthChosen, setMonthChosen] = useState<(string | number)[]>([]);
    const [dayChosen, setDayChosen] = useState<(string | number)[]>([]);
    const [smallPage, setSmallPage] = useState(1);
    const [menuDone, setMenuDone] = useState('nothing yet');
    const [cancelling, setCancelling] = useState<RepairJob | null>(null);
    // "Your own row menu": the table opens no menu of its own and hands the right-click, or the
    // menu key on a focused row, to the page, which draws a menu from the menu family's parts
    // there. The row holds focus by then, and the menu gives it back to the row when it closes.
    const [ownMenuOpen, setOwnMenuOpen] = useState(false);
    const [ownMenuJob, setOwnMenuJob] = useState<RepairJob | null>(null);
    const [ownMenuAt, setOwnMenuAt] = useState({ x: 0, y: 0 });
    const [ownMenuDone, setOwnMenuDone] = useState('nothing yet');
    const ownMenuRow = useRef<HTMLElement | null>(null);
    const openOwnMenu = (job: RepairJob, event: globalThis.MouseEvent | KeyboardEvent): void => {
        event.preventDefault();
        const row = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        ownMenuRow.current = row;
        const box = row?.getBoundingClientRect();
        setOwnMenuAt(
            event instanceof globalThis.MouseEvent
                ? { x: event.clientX, y: event.clientY }
                : { x: box?.left ?? 0, y: box?.bottom ?? 0 },
        );
        setOwnMenuJob(job);
        setOwnMenuOpen(true);
    };
    const jobMenu = (job: RepairJob): RowMenuAction[] => [
        { label: 'Open', href: jobHref(job), icon: OpenGlyph },
        { label: 'Edit', hint: 'E', icon: EditGlyph, handler: () => setMenuDone(`edit ${job.id}`) },
        {
            label: 'Duplicate',
            icon: DuplicateGlyph,
            handler: () => setMenuDone(`duplicate ${job.id}`),
        },
        { label: 'Archive', handler: () => setMenuDone(`archive ${job.id}`) },
        { label: 'Delete', danger: true, icon: RemoveGlyph, handler: () => setCancelling(job) },
    ];
    // The playground has no router of its own for these: it shows where a route would go.
    const route = (to: string, event: MouseEvent<HTMLAnchorElement>): void => {
        event.preventDefault();
        setLastRoute(to);
    };

    const [builtSort, setBuiltSort] = useState<TableSort>({ column: 'id', direction: 'asc' });
    // Group keys: a bay is its id, a stage inside a bay is `<bay id>/<stage>`.
    const [builtFolded, setBuiltFolded] = useState<string[]>(['bay-1/collected']);
    const [builtOpened, setBuiltOpened] = useState('nothing yet');
    // The caret's name is the contract's, as `DataTable` reads it.
    const labels = useUiLabels();
    const caretLabel = (folded: boolean): string =>
        folded ? labels.tableExpandGroup : labels.tableCollapseGroup;

    const rows = listed(stages, sort);
    const builtTree = builtTreeFor(builtSort);

    function actionsFor(job: RepairJob): RowAction[] {
        return [
            { label: 'Open job', handler: () => setDone(`open ${job.id}`) },
            { label: 'Reassign', handler: () => setDone(`reassign ${job.id}`) },
            { label: 'Cancel job', handler: () => setDone(`cancel ${job.id}`), danger: true },
        ];
    }

    function toggleBuilt(key: string): void {
        setBuiltFolded((folded) =>
            folded.includes(key) ? folded.filter((k) => k !== key) : [...folded, key],
        );
    }

    // As `DataTable` does it: the whole header folds its group, except a link or a field in it.
    function onBuiltGroupClick(event: MouseEvent, key: string): void {
        const target = event.target;
        if (target instanceof Element && target.closest('a, input, select, textarea, label'))
            return;
        toggleBuilt(key);
    }

    function onBuiltRowClick(event: MouseEvent, job: RepairJob): void {
        if (isRowActivationTarget(event.nativeEvent, event.currentTarget))
            setBuiltOpened(`row ${job.id}`);
    }

    return (
        <FamilyPage
            family="data-table"
            crumb="Data · Data table"
            title="Data table"
            openStates={openStates}
            lead="A listing built on the table parts: a toolbar with a column menu, sortable heads, rows
              that fold into groups and open a panel under themselves, and a trailing actions cell
              that stays pinned to the right edge while wide columns scroll sideways. The caller
              owns everything it shows: which columns are visible, the sort, which rows are
              expanded or folded, and the rows themselves."
            variants={
                <>
                    <DemoBlock
                        title="A listing with every part"
                        note="Ten columns in a container that is narrower than they are: scroll it sideways
                      and the actions cell stays on the right, over the cells that pass under it. The
                      `Dates` head opens a menu with a choice of two sorts, in the dates' own words (`sortLabels`); the other sortable heads
                      cycle, Hours and Total from the highest down first (`sortFirst`). `Received` and `Due` are off by default and show as tagged in the column
                      menu. Six stages, so six groups: the whole header row folds its group. The
                      contrast panel read the column menu's `off` tag at 4.34 in kingfisher light until
                      the owner's palette decision of 2026-12-25 darkened that ink: it reads 5.05
                      now, the badge's default tone's figure. A box leads each row: collected jobs
                      cannot be picked, and the header box takes every pickable job that is drawn, so jobs under a folded stage stay as they are. The
                      count in the toolbar is the length of the list, so it includes W-1099, a job
                      on another page that the table keeps chosen. The rows choose too (`selectOnPress`): Ctrl or
                      Cmd and a press on a row, Shift and a press for a range, and from the keyboard
                      Space, Shift with the arrows and Escape."
                    >
                        <div data-testid={MAIN} className="max-w-3xl">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    visibleKeys={visibleKeys}
                                    onVisibleKeysChange={setVisibleKeys}
                                    sort={sort}
                                    onSortChange={setSort}
                                    expandedKeys={expandedKeys}
                                    onExpandedKeysChange={setExpandedKeys}
                                    collapsedGroups={collapsedGroups}
                                    onCollapsedGroupsChange={setCollapsedGroups}
                                    selectedKeys={selectedKeys}
                                    onSelectedKeysChange={setSelectedKeys}
                                    selectOnPress
                                    flush
                                    selectable={canPick}
                                    columns={columns}
                                    rows={rows}
                                    rowKey={(job) => job.id}
                                    groupKey={stageGroup}
                                    className="[&_td]:whitespace-nowrap"
                                    toolbar={({ columnMenu }) => (
                                        <>
                                            <FilterCheckMenu
                                                value={stages}
                                                onValueChange={setStages}
                                                label="Job stage"
                                                options={stageOptions}
                                                collapseAfter={STAGE_FOLD}
                                                collapseLabel="Finished jobs from here"
                                                searchable
                                            />
                                            <span className="text-muted-foreground text-sm tabular-nums">
                                                {selectedKeys.length} selected
                                            </span>
                                            <Button
                                                variant="ghost"
                                                size="sm"
                                                disabled={selectedKeys.length === 0}
                                                onClick={() => setSelectedKeys([])}
                                            >
                                                Clear selection
                                            </Button>
                                            {columnMenu}
                                        </>
                                    )}
                                    group={({ groupKey, rows: inGroup }) => (
                                        <>
                                            <span className="font-medium">
                                                {stageLabels[groupKey as JobStage]}
                                            </span>
                                            <span className="text-xs tabular-nums">
                                                {inGroup.length}
                                            </span>
                                        </>
                                    )}
                                    cells={{
                                        id: ({ row }) => (
                                            <span className="font-medium">{row.id}</span>
                                        ),
                                        customer: ({ row }) => customerOf(row)?.name,
                                        bike: ({ row }) => row.bike,
                                        service: ({ row }) => row.service,
                                        dates: ({ row }) =>
                                            `${formatDate(row.receivedOn)} to ${formatDate(row.dueOn)}`,
                                        mechanic: ({ row }) => row.mechanic,
                                        hours: ({ row }) => (
                                            <span className="tabular-nums">
                                                {formatHours(row.hours)}
                                            </span>
                                        ),
                                        total: ({ row }) => (
                                            <span className="tabular-nums">
                                                {formatMoney(row.totalCents)}
                                            </span>
                                        ),
                                        receivedOn: ({ row }) => formatDate(row.receivedOn),
                                        dueOn: ({ row }) => formatDate(row.dueOn),
                                    }}
                                    actions={({ row }) => (
                                        <RowActions
                                            actions={actionsFor(row)}
                                            kebabTestid={`datatable-kebab-${row.id}`}
                                        />
                                    )}
                                    expanded={({ row }) => (
                                        <p className="text-muted-foreground px-4 pt-2 text-sm">
                                            {row.note}
                                        </p>
                                    )}
                                />
                            </Card>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Chosen: <b className="text-foreground">{done}</b>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Rows from the keyboard"
                        note="`rowActivatable` makes the body rows focusable, with one tab stop for
                      the table: press Tab once to land on a row, then ArrowDown and ArrowUp to
                      walk the rows (they stop at the ends), Home and End to jump, and Enter to open
                      the row. Space does nothing. The ring is the inset one of the focus recipe.
                      A press on a plain cell opens the row too; keys pressed in a control, such as
                      the button in the last column, belong to the control."
                    >
                        <div data-testid={KEYS} className="max-w-xl">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    visibleKeys={keyVisible}
                                    onVisibleKeysChange={setKeyVisible}
                                    sort={noSort}
                                    rowActivatable
                                    columns={keyColumns}
                                    rows={keyRows}
                                    rowKey={(job) => job.id}
                                    onRowActivate={(job) => setKeyOpened(`row ${job.id}`)}
                                    cells={{
                                        id: ({ row }) => (
                                            <span className="font-medium">{row.id}</span>
                                        ),
                                        customer: ({ row }) => customerOf(row)?.name,
                                        service: ({ row }) => row.service,
                                    }}
                                    actions={({ row }) => (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setKeyOpened(`button ${row.id}`)}
                                        >
                                            Note
                                        </Button>
                                    )}
                                />
                            </Card>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Opened: <b className="text-foreground">{keyOpened}</b>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Rows that open per row"
                        note="`rowActivatable` also takes a function, asked per row. Here a job that was
                      already collected does not open: it has no pointer, takes no press and no
                      Enter, and is no tab stop, so the arrows walk past it. Its button still
                      works."
                    >
                        <div data-testid={PER_ROW} className="max-w-xl">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    visibleKeys={perRowVisible}
                                    onVisibleKeysChange={setPerRowVisible}
                                    sort={noSort}
                                    rowActivatable={opensJob}
                                    columns={perRowColumns}
                                    rows={keyRows}
                                    rowKey={(job) => job.id}
                                    onRowActivate={(job) => setPerRowOpened(`row ${job.id}`)}
                                    cells={{
                                        id: ({ row }) => (
                                            <span className="font-medium">{row.id}</span>
                                        ),
                                        customer: ({ row }) => customerOf(row)?.name,
                                        stage: ({ row }) => stageLabels[row.stage],
                                    }}
                                    actions={({ row }) => (
                                        <Button
                                            variant="ghost"
                                            size="sm"
                                            onClick={() => setPerRowOpened(`button ${row.id}`)}
                                        >
                                            Note
                                        </Button>
                                    )}
                                />
                            </Card>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Opened: <b className="text-foreground">{perRowOpened}</b>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Parts on the shelf, as a tree"
                        note="`parentKey` draws each part under its parent: one 24px step per level, a caret that opens and closes a part's children, and a part with children in bold. The table is a treegrid with one tab stop: ArrowRight opens a part or moves into it, ArrowLeft closes it or moves to its parent, ArrowDown and ArrowUp walk the drawn rows, and Enter opens the row. The indent stops at four steps; the seven-deep pads start with a muted marker and name their path in a tooltip. Flat lists every part at level 1 with its path before the name."
                    >
                        <div data-testid={SHELF} className="max-w-xl">
                            <label className="mb-2 flex items-center gap-2 text-sm">
                                <Checkbox value={shelfFlat} onValueChange={setShelfFlat} />
                                Flat list
                            </label>
                            <Card className="gap-0 py-3">
                                <DataTable<ShelfPart>
                                    visibleKeys={shelfVisible}
                                    onVisibleKeysChange={setShelfVisible}
                                    openKeys={shelfOpen}
                                    onOpenKeysChange={setShelfOpen}
                                    aria-label="Parts on the shelf"
                                    selectedKeys={shelfChosen}
                                    onSelectedKeysChange={setShelfChosen}
                                    sort={noSort}
                                    columnMenu={false}
                                    rowActivatable
                                    columns={shelfColumns}
                                    rows={shelfParts}
                                    rowKey={(part) => part.id}
                                    parentKey={(part) => part.parent}
                                    rowPath={shelfPath}
                                    rowLabel={(part) => part.name}
                                    treeFlat={shelfFlat}
                                    onRowActivate={(part) => setShelfOpened(part.name)}
                                    cells={{
                                        name: ({ row }) => row.name,
                                        stock: ({ row }) => row.stock,
                                        shelf: ({ row }) => row.shelf,
                                    }}
                                />
                            </Card>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Opened: <b className="text-foreground">{shelfOpened}</b>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Documents"
                        note="A document row drags (`rowDraggable`): the whole selection when the row is chosen, its own key otherwise, and the rows it carries fade. A folder row takes documents (`canDrop`) and is marked while they are over it; a drop moves them. Move to…, a row action and a button over the table, is the keyboard way: it asks for the folder in a dialog."
                    >
                        <div className="max-w-2xl">
                            <DocumentsTable />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Rows that are links"
                        note="Each row is a link to its job card: the tag is a real anchor, so a modified press, a middle press and the browser's own menu on it open the card in a new tab. A plain press anywhere on the row, and Enter on a focused row, follow the link."
                    >
                        <div className="max-w-xl">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    sort={noSort}
                                    columnMenu={false}
                                    rowActivatable
                                    columns={linkColumns}
                                    rows={linkRows}
                                    rowKey={(job) => job.id}
                                    rowHref={jobHref}
                                    rowLinkLabel={jobLinkLabel}
                                    onNavigate={route}
                                    cells={linkCells}
                                />
                            </Card>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Last route: <b className="text-foreground">{lastRoute}</b>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Your own columns"
                        note="The columns are drawn in the order of the visible keys, and the column menu puts them in order: drag a row by its handle, or press Space on the handle, move it with the arrow keys and press Space again. The tag stays first, and a column turned on goes to the end. The tag column has a width of its own, and the work notes are cut to one line; a cut note is a tab stop and names its whole text in a tooltip."
                    >
                        <div className="grid max-w-2xl gap-2">
                            <div className="flex gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setOwnKeys(OWN_KEYS)}
                                >
                                    Reset
                                </Button>
                            </div>
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    visibleKeys={ownKeys}
                                    onVisibleKeysChange={setOwnKeys}
                                    sort={noSort}
                                    columnOrder="visibleKeys"
                                    columnReorder
                                    columns={ownColumns}
                                    rows={linkRows}
                                    rowKey={(job) => job.id}
                                    cells={{
                                        id: ({ row }) => row.id,
                                        customer: ({ row }) => customerOf(row)?.name,
                                        bike: ({ row }) => row.bike,
                                        dueOn: ({ row }) => formatDate(row.dueOn),
                                        note: ({ row }) => row.note,
                                    }}
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Small table"
                        note="No column menu and no visible keys: three fixed columns, a right-aligned total, and a pager in the footer, inside the table. The sort goes ascending, descending, ascending: a press never clears it."
                    >
                        <div className="max-w-xl">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    sort={smallSort}
                                    onSortChange={setSmallSort}
                                    columnMenu={false}
                                    sortCycle="asc-desc"
                                    columns={smallColumns}
                                    rows={smallRowsFor(smallSort, smallPage)}
                                    rowKey={(job) => job.id}
                                    cells={{
                                        id: ({ row }) => row.id,
                                        service: ({ row }) => row.service,
                                        total: ({ row }) => formatMoney(row.totalCents),
                                    }}
                                    footer={
                                        <Pagination
                                            currentPage={smallPage}
                                            lastPage={smallLastPage}
                                            total={repairJobs.length}
                                            perPage={SMALL_PAGE}
                                            onPageChange={setSmallPage}
                                        />
                                    }
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Totals under the columns"
                        note="November per mechanic. The totals row has one cell under each column, at the column's alignment, with empty cells under the box and the actions; a column hidden in the menu takes its total with it, and the pager comes after."
                    >
                        <div className="max-w-2xl">
                            <Card className="gap-0 py-3">
                                <DataTable<MechanicMonth>
                                    aria-label="Hours in November"
                                    flush
                                    columns={monthColumns}
                                    rows={mechanicMonths}
                                    rowKey={(row) => row.id}
                                    visibleKeys={monthKeys}
                                    onVisibleKeysChange={setMonthKeys}
                                    selectedKeys={monthChosen}
                                    onSelectedKeysChange={setMonthChosen}
                                    cells={monthCells}
                                    actions={() => (
                                        <Button variant="ghost" size="sm">
                                            Statement
                                        </Button>
                                    )}
                                    footerCells={monthFooterCells}
                                    footer={
                                        <Pagination
                                            currentPage={1}
                                            lastPage={1}
                                            total={mechanicMonths.length}
                                            perPage={10}
                                        />
                                    }
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Names that stay"
                        note="A column with `pinned: 'start'` stays at the start edge while the days scroll, with the box before it, as the actions stay at the other edge. The head and the totals stay with it. A box so narrow that the pins would take more than two thirds of it pins no column at the start."
                    >
                        <div className="max-w-2xl" data-demo="column-pinned">
                            <Card className="gap-0 py-3">
                                <DataTable<MechanicMonth>
                                    aria-label="Hours by day in November"
                                    flush
                                    columnMenu={false}
                                    columns={dayColumns}
                                    rows={mechanicMonths}
                                    rowKey={(row) => row.id}
                                    selectedKeys={dayChosen}
                                    onSelectedKeysChange={setDayChosen}
                                    cells={dayCells}
                                    footerCells={dayFooterCells}
                                    actions={() => (
                                        <Button variant="ghost" size="sm">
                                            Statement
                                        </Button>
                                    )}
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A hint on a column head"
                        note="A column's `hint` draws an info button beside its label, sortable or not, named `About {label}`. Its tooltip says the hint on hover, on keyboard focus and on a press or a tap; the rest of a sortable head still sorts. Below `cardsBelow` the hint is a second line under the field's label."
                    >
                        <div className="max-w-2xl" data-demo="column-hint">
                            <Card className="gap-0 py-3">
                                <DataTable<MechanicMonth>
                                    aria-label="Hours in November, with hints"
                                    flush
                                    columnMenu={false}
                                    sort={hintSort}
                                    onSortChange={setHintSort}
                                    columns={hintColumns}
                                    rows={hintRowsFor(hintSort)}
                                    rowKey={(row) => row.id}
                                    cardsBelow="sm"
                                    cardTitleColumn="mechanic"
                                    cells={monthCells}
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Notes that wrap"
                        note="A column's `wrap` breaks its cells' lines, and long words, instead of a sideways scroll. Its head keeps one line, the column keeps at least 12rem and takes the room the others leave, and every cell of a row sits at its top. `truncate` wins on the same column; a windowed table keeps one line. `actionsWrap` does the same for the actions cell, pinned here in a 12rem column: the reason a job stays open wraps, a button keeps its one line."
                    >
                        <div className="max-w-2xl" data-demo="column-wrap">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    aria-label="Jobs on the bench, with their notes"
                                    flush
                                    columnMenu={false}
                                    columns={noteColumns}
                                    rows={noteRows}
                                    rowKey={(job) => job.id}
                                    selectedKeys={noteChosen}
                                    onSelectedKeysChange={setNoteChosen}
                                    cells={noteCells}
                                    actionsWrap
                                    actions={({ row }) =>
                                        row === noteRows[1] ? (
                                            'Stays open: the brake pads for it are still on order'
                                        ) : (
                                            <Button size="sm" variant="outline">
                                                Close job
                                            </Button>
                                        )
                                    }
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="The open job"
                        note="`currentKey` marks the row whose job is open beside the list: an opaque fill and a bar at its start, with `aria-current` and no other words. It is the table's tab stop until a row has taken focus, and the list brings it into view when the key changes, without moving focus. Open another job from the list; the mark holds under the pointer and on a chosen row."
                    >
                        <div
                            className="grid max-w-3xl gap-4 sm:grid-cols-[1fr_16rem]"
                            data-demo="current-row"
                        >
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    aria-label="Jobs on the bench"
                                    flush
                                    rowActivatable
                                    columnMenu={false}
                                    columns={openColumns}
                                    rows={openRows}
                                    rowKey={(job) => job.id}
                                    currentKey={openId}
                                    onRowActivate={(job) => setOpenId(job.id)}
                                    cells={openCells}
                                />
                            </Card>
                            <Card className="gap-1 p-4 text-sm" data-testid="current-row-detail">
                                <h3 className="font-heading font-bold">
                                    {openJob?.id} · {openJob?.service}
                                </h3>
                                <p className="text-muted-foreground">{openJob?.bike}</p>
                                <p>{openJob?.note}</p>
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Right-click a row"
                        note="Each row has a menu: the kebab at its end, a right-click anywhere on the row, or, on a focused row, the menu key or Shift+F10. On the tag link and on selected text the browser's own menu stays. While a row's menu is open the row keeps its wash, and a right-click on another row switches to that row's menu at once. Closed, the menu gives focus back to the row it was opened from; deleting a job asks first, and the dialog gives focus back to the row too."
                    >
                        <div data-testid={ROW_MENU} className="max-w-xl">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    sort={noSort}
                                    columnMenu={false}
                                    rowActivatable
                                    columns={linkColumns}
                                    rows={linkRows}
                                    rowKey={(job) => job.id}
                                    rowLabel={(job) => job.id}
                                    rowActions={jobMenu}
                                    onNavigate={route}
                                    onRowActivate={(job) => setMenuDone(`opened ${job.id}`)}
                                    cells={linkCells}
                                />
                            </Card>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Done: <b className="text-foreground">{menuDone}</b>
                            </p>
                            <ConfirmDialog
                                open={cancelling !== null}
                                title="Delete this job?"
                                description={`${cancelling?.id ?? ''} goes off the bench.`}
                                confirmLabel="Delete job"
                                tone="danger"
                                onOpenChange={(open) => {
                                    if (!open) setCancelling(null);
                                }}
                                onConfirm={() => {
                                    setMenuDone(`deleted ${cancelling?.id ?? ''}`);
                                    setCancelling(null);
                                }}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Your own row menu"
                        note="No row menu of the table's own: a right-click on a row, or the menu key or Shift+F10 on a focused one, goes to the page, which draws its own menu from the menu parts at the pointer. The row takes focus first, and the menu gives it back to the row when it closes."
                    >
                        <div data-testid={OWN_MENU} className="max-w-xl">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    sort={noSort}
                                    columnMenu={false}
                                    rowActivatable
                                    columns={linkColumns}
                                    rows={linkRows}
                                    rowKey={(job) => job.id}
                                    rowLabel={(job) => job.id}
                                    onRowActivate={(job) => setOwnMenuDone(`opened ${job.id}`)}
                                    onRowContextmenu={openOwnMenu}
                                    cells={linkCells}
                                />
                            </Card>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Done: <b className="text-foreground">{ownMenuDone}</b>
                            </p>
                            <MenuRoot open={ownMenuOpen} onOpenChange={setOwnMenuOpen}>
                                <MenuTrigger asChild>
                                    <span
                                        className="fixed size-0"
                                        style={{ left: ownMenuAt.x, top: ownMenuAt.y }}
                                    />
                                </MenuTrigger>
                                <MenuContent
                                    align="start"
                                    className="min-w-36"
                                    onCloseAutoFocus={(event) => {
                                        event.preventDefault();
                                        ownMenuRow.current?.focus({ preventScroll: true });
                                    }}
                                >
                                    <MenuLabel>{ownMenuJob?.id}</MenuLabel>
                                    <MenuItem
                                        onSelect={() => setOwnMenuDone(`opened ${ownMenuJob?.id}`)}
                                    >
                                        Open
                                    </MenuItem>
                                    <MenuItem
                                        onSelect={() =>
                                            setOwnMenuDone(`marked ${ownMenuJob?.id} ready`)
                                        }
                                    >
                                        Mark as ready
                                    </MenuItem>
                                </MenuContent>
                            </MenuRoot>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Built by hand from the parts"
                        note="Two grouping levels, bay then stage, and a bay with no job on it: a shape the
                      listing above cannot draw. It is `Table` and its rows and cells with
                      `SortableHead`, `nextSort`, `ExpandCaret`, `isRowActivationTarget` and the
                      pinned-cell strings, and nothing else. Heads sort, a click on a header row
                      folds its group, and a click on a plain cell opens the row while the button in
                      the pinned cell keeps its own click. Scroll it sideways: the last cell stays."
                    >
                        <div data-testid={BUILT} className="max-w-xl">
                            <Card className="gap-0 py-3">
                                <Table
                                    containerClass="border-t border-border"
                                    className="[&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td]:whitespace-nowrap"
                                >
                                    <TableHeader>
                                        <TableRow className="bg-muted/50 hover:bg-muted/50">
                                            {builtColumns.map((column) => (
                                                <SortableHead
                                                    key={column.key}
                                                    column={column}
                                                    sort={builtSort}
                                                    onCycle={(key) =>
                                                        setBuiltSort(nextSort(builtSort, key))
                                                    }
                                                />
                                            ))}
                                            <TableHead
                                                className={`${PINNED_CELL} ${PINNED_CELL_WASH}`}
                                            >
                                                <span className="sr-only">Actions</span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {builtTree.map((group) => (
                                            <Fragment key={group.bay.id}>
                                                <TableRow
                                                    data-testid="built-bay"
                                                    data-group-key={group.bay.id}
                                                    className="bg-primary/5 hover:bg-primary/10 cursor-pointer"
                                                    onClick={(event) =>
                                                        onBuiltGroupClick(event, group.bay.id)
                                                    }
                                                >
                                                    <TableCell colSpan={builtSpan} className="py-2">
                                                        <div className="flex items-center gap-2">
                                                            <ExpandCaret
                                                                expanded={
                                                                    !builtFolded.includes(
                                                                        group.bay.id,
                                                                    )
                                                                }
                                                                aria-label={caretLabel(
                                                                    builtFolded.includes(
                                                                        group.bay.id,
                                                                    ),
                                                                )}
                                                            />
                                                            <span className="font-medium">
                                                                {group.bay.name}
                                                            </span>
                                                            <span className="text-xs tabular-nums">
                                                                {group.count}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                                {builtFolded.includes(group.bay.id) ? null : (
                                                    <>
                                                        {group.stages.length === 0 ? (
                                                            <TableRow>
                                                                <TableCell
                                                                    data-testid="built-bay-empty"
                                                                    colSpan={builtSpan}
                                                                    className="text-muted-foreground py-3 pl-9 text-xs"
                                                                >
                                                                    No job is on this bay.
                                                                </TableCell>
                                                            </TableRow>
                                                        ) : null}
                                                        {group.stages.map((run) => (
                                                            <Fragment key={run.key}>
                                                                <TableRow
                                                                    data-testid="built-stage"
                                                                    data-group-key={run.key}
                                                                    className="bg-primary/5 hover:bg-primary/10 cursor-pointer"
                                                                    onClick={(event) =>
                                                                        onBuiltGroupClick(
                                                                            event,
                                                                            run.key,
                                                                        )
                                                                    }
                                                                >
                                                                    <TableCell
                                                                        colSpan={builtSpan}
                                                                        className="py-2"
                                                                    >
                                                                        <div className="flex items-center gap-2 pl-6">
                                                                            <ExpandCaret
                                                                                expanded={
                                                                                    !builtFolded.includes(
                                                                                        run.key,
                                                                                    )
                                                                                }
                                                                                aria-label={caretLabel(
                                                                                    builtFolded.includes(
                                                                                        run.key,
                                                                                    ),
                                                                                )}
                                                                            />
                                                                            <span className="font-medium">
                                                                                {
                                                                                    stageLabels[
                                                                                        run.stage
                                                                                    ]
                                                                                }
                                                                            </span>
                                                                            <span className="text-xs tabular-nums">
                                                                                {run.jobs.length}
                                                                            </span>
                                                                        </div>
                                                                    </TableCell>
                                                                </TableRow>
                                                                {builtFolded.includes(run.key)
                                                                    ? null
                                                                    : run.jobs.map((job) => (
                                                                          <TableRow
                                                                              key={job.id}
                                                                              data-testid="built-row"
                                                                              data-row-key={job.id}
                                                                              className="cursor-pointer"
                                                                              onClick={(event) =>
                                                                                  onBuiltRowClick(
                                                                                      event,
                                                                                      job,
                                                                                  )
                                                                              }
                                                                          >
                                                                              <TableCell>
                                                                                  <span className="font-medium">
                                                                                      {job.id}
                                                                                  </span>
                                                                              </TableCell>
                                                                              <TableCell>
                                                                                  {
                                                                                      customerOf(
                                                                                          job,
                                                                                      )?.name
                                                                                  }
                                                                              </TableCell>
                                                                              <TableCell>
                                                                                  {job.service}
                                                                              </TableCell>
                                                                              <TableCell className="text-right tabular-nums">
                                                                                  {formatHours(
                                                                                      job.hours,
                                                                                  )}
                                                                              </TableCell>
                                                                              <TableCell className="text-right tabular-nums">
                                                                                  {formatMoney(
                                                                                      job.totalCents,
                                                                                  )}
                                                                              </TableCell>
                                                                              <TableCell
                                                                                  data-actions-cell=""
                                                                                  className={`text-right ${PINNED_CELL} ${PINNED_CELL_HOVER_WASH}`}
                                                                              >
                                                                                  <Button
                                                                                      variant="ghost"
                                                                                      size="sm"
                                                                                      onClick={() =>
                                                                                          setBuiltOpened(
                                                                                              `button ${job.id}`,
                                                                                          )
                                                                                      }
                                                                                  >
                                                                                      Open
                                                                                  </Button>
                                                                              </TableCell>
                                                                          </TableRow>
                                                                      ))}
                                                            </Fragment>
                                                        ))}
                                                    </>
                                                )}
                                            </Fragment>
                                        ))}
                                    </TableBody>
                                </Table>
                            </Card>
                            <p className="text-muted-foreground mt-2 text-sm">
                                Opened: <b className="text-foreground">{builtOpened}</b>
                            </p>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="A tree as cards"
                        note="`parentKey` with `cardsBelow` draws every shown part as a card, in the tree's order: each level stands 16px further in, three steps at the most, and a deeper card prints its path above its name. The caret folds the cards under it, and the keys are the tree's: ArrowRight opens or enters, ArrowLeft closes or climbs. This one is given a query that always matches."
                    >
                        <div className="max-w-sm" data-demo="tree-cards">
                            <DataTable<ShelfPart>
                                aria-label="Parts on the shelf, as cards"
                                cardsBelow="(min-width: 0px)"
                                columnMenu={false}
                                rowActivatable
                                openKeys={shelfOpen}
                                onOpenKeysChange={setShelfOpen}
                                selectedKeys={shelfChosen}
                                onSelectedKeysChange={setShelfChosen}
                                columns={shelfColumns}
                                rows={shelfParts}
                                rowKey={(part) => part.id}
                                parentKey={(part) => part.parent}
                                rowPath={shelfPath}
                                rowLabel={(part) => part.name}
                                onRowActivate={(part) => setShelfOpened(part.name)}
                                cells={{
                                    name: ({ row }) => row.name,
                                    stock: ({ row }) => row.stock,
                                    shelf: ({ row }) => row.shelf,
                                }}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="As cards on a narrow screen"
                        note="`cardsBelow` draws the rows as a list of cards while the viewport is narrower
                  than a breakpoint; this one is given a query that always matches, so the page
                  shows the cards at every width. The Job column is the title and the row link,
                  Stage is the status at the top end, and every other drawn column is a labelled
                  field; Bike says `card: false`. The heads' sort is the Sort by button, the
                  head's box is Select all with its words printed, and the column menu keeps its
                  glyph. A press on a card opens it, the arrows walk the cards, and a right-click
                  opens its menu. Flush draws one divided list with the inset ring, for a list
                  inside a Card or a sheet. With the touch size set the box, the kebab, the sort
                  control and the column menu are 48px targets."
                    >
                        <div data-testid={CARDS} className="grid max-w-sm gap-3">
                            <label className="flex items-center gap-2 text-sm">
                                <Checkbox value={cardFlush} onValueChange={setCardFlush} /> Flush,
                                inside a card
                            </label>
                            {cardFlush ? (
                                <Card className="gap-0 py-3">
                                    <DataTable<RepairJob>
                                        aria-label="Jobs on the bench"
                                        cardsBelow="(min-width: 0px)"
                                        cardStatusColumn="stage"
                                        rowActivatable
                                        flush={cardFlush}
                                        columns={cardColumns}
                                        rows={cardRowsFor(cardSort)}
                                        rowKey={(job) => job.id}
                                        rowLabel={(job) => job.id}
                                        rowActions={jobMenu}
                                        visibleKeys={cardVisible}
                                        onVisibleKeysChange={setCardVisible}
                                        sort={cardSort}
                                        onSortChange={setCardSort}
                                        selectedKeys={cardChosen}
                                        onSelectedKeysChange={setCardChosen}
                                        selectOnPress
                                        expandedKeys={cardExpanded}
                                        onExpandedKeysChange={setCardExpanded}
                                        onNavigate={route}
                                        onRowActivate={(job) => setCardOpened(`card ${job.id}`)}
                                        cells={cardCells}
                                        expanded={({ row }) => row.note}
                                    />
                                </Card>
                            ) : (
                                <div>
                                    <DataTable<RepairJob>
                                        aria-label="Jobs on the bench"
                                        cardsBelow="(min-width: 0px)"
                                        cardStatusColumn="stage"
                                        rowActivatable
                                        flush={cardFlush}
                                        columns={cardColumns}
                                        rows={cardRowsFor(cardSort)}
                                        rowKey={(job) => job.id}
                                        rowLabel={(job) => job.id}
                                        rowActions={jobMenu}
                                        visibleKeys={cardVisible}
                                        onVisibleKeysChange={setCardVisible}
                                        sort={cardSort}
                                        onSortChange={setCardSort}
                                        selectedKeys={cardChosen}
                                        onSelectedKeysChange={setCardChosen}
                                        selectOnPress
                                        expandedKeys={cardExpanded}
                                        onExpandedKeysChange={setCardExpanded}
                                        onNavigate={route}
                                        onRowActivate={(job) => setCardOpened(`card ${job.id}`)}
                                        cells={cardCells}
                                        expanded={({ row }) => row.note}
                                    />
                                </div>
                            )}
                            <p className="text-muted-foreground text-sm">
                                Opened: <b className="text-foreground">{cardOpened}</b>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Loading, reloading and empty"
                        note="First load has no rows to keep, so it draws the loading row. A reload keeps the
                  rows it has, dimmed, under a bar. With nothing to show the table says so in
                  the caller's words or the contract's, or draws the caller's empty state: the
                  last table's filter hides every job, and its reset brings them back."
                    >
                        <div className="grid gap-4">
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    visibleKeys={partKeys}
                                    onVisibleKeysChange={setPartKeys}
                                    sort={noSort}
                                    loading
                                    columns={partColumns}
                                    rows={emptyRows}
                                    rowKey={(line) => line.id}
                                />
                            </Card>
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    visibleKeys={partKeys}
                                    onVisibleKeysChange={setPartKeys}
                                    sort={noSort}
                                    loading
                                    columns={partColumns}
                                    rows={repairJobs.slice(0, 2)}
                                    rowKey={(job) => job.id}
                                    cells={{
                                        sku: ({ row }) => row.id,
                                        quantity: ({ row }) => row.hours,
                                    }}
                                />
                            </Card>
                            <Card className="gap-0 py-3">
                                <DataTable<RepairJob>
                                    visibleKeys={partKeys}
                                    onVisibleKeysChange={setPartKeys}
                                    sort={noSort}
                                    columns={partColumns}
                                    rows={emptyRows}
                                    rowKey={(line) => line.id}
                                    emptyText="No jobs on the bench."
                                />
                            </Card>
                            <Card className="gap-0 py-3" data-testid="table-empty-slot">
                                <DataTable<RepairJob>
                                    visibleKeys={partKeys}
                                    onVisibleKeysChange={setPartKeys}
                                    sort={noSort}
                                    columns={partColumns}
                                    rows={filteredJobs}
                                    rowKey={(job) => job.id}
                                    cells={{
                                        sku: ({ row }) => row.id,
                                        quantity: ({ row }) => row.hours,
                                    }}
                                    empty={
                                        <EmptyState
                                            variant="no-results"
                                            size="block"
                                            title="No jobs match"
                                            description={`Nothing on the bench is in the stage ${stageFilter}.`}
                                            onReset={() => setStageFilter(null)}
                                        />
                                    }
                                />
                            </Card>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Many rows"
                        note="A catalogue of 20,000 parts, of which only the rows in view are in the page.
                  It starts with a thousand, and asks for the next thousand as the scroll nears
                  the end, which take a moment to arrive. The header stays at the top of the
                  box. Shift and a box pick a range, Ctrl+A or Cmd+A on a row picks every part,
                  and Page Up and Page Down move a page of rows."
                    >
                        <div className="grid gap-3" data-testid="datatable-many">
                            <Card className="gap-0 py-3">
                                <DataTable<CataloguePart>
                                    aria-label="Parts on the shelf"
                                    visibleKeys={manyKeys}
                                    onVisibleKeysChange={setManyKeys}
                                    selectedKeys={manyChosen}
                                    onSelectedKeysChange={setManyChosen}
                                    sort={noSort}
                                    columns={manyColumns}
                                    rows={manyRows}
                                    rowKey={(part) => part.id}
                                    rowActions={manyActions}
                                    rowCount={PART_COUNT}
                                    loadingMore={manyLoading}
                                    virtual
                                    flush
                                    rowActivatable
                                    onEndReached={loadMoreParts}
                                    cells={{
                                        name: ({ row }) => row.name,
                                        shelf: ({ row }) => row.shelf,
                                        stock: ({ row }) => row.stock,
                                    }}
                                />
                            </Card>
                            <p className="text-muted-foreground text-sm">
                                Chosen: <b className="text-foreground">{manyChosen.length}</b>
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Long lists"
                        note="2,000 parts at once, in a box of a fixed height. The head stays at the top of
                  the box on the ground the table sits on: the page here, a card below. While
                  rows are chosen the toolbar says how many of the whole list, with a button
                  that clears them, and once the box has scrolled more than its own height a
                  Back to top pill takes the scroll and the focus back to the first row."
                    >
                        <div className="grid gap-6">
                            <div data-testid={LONG} className="grid gap-3">
                                <DataTable<CataloguePart>
                                    aria-label="Parts in the store"
                                    visibleKeys={longKeys}
                                    onVisibleKeysChange={setLongKeys}
                                    selectedKeys={longChosen}
                                    onSelectedKeysChange={setLongChosen}
                                    selectOnPress
                                    stickySurface="page"
                                    sort={noSort}
                                    columns={manyColumns}
                                    rows={longRows}
                                    rowKey={(part) => part.id}
                                    virtualHeight={LONG_HEIGHT}
                                    virtual
                                    selectionCount
                                    backToTop
                                    cells={longCells}
                                />
                            </div>
                            <div data-testid={LONG_CARD}>
                                <Card className="gap-0 p-4">
                                    <DataTable<CataloguePart>
                                        aria-label="Parts in the back room"
                                        visibleKeys={longCardKeys}
                                        onVisibleKeysChange={setLongCardKeys}
                                        selectedKeys={longCardChosen}
                                        onSelectedKeysChange={setLongCardChosen}
                                        stickySurface="card"
                                        sort={noSort}
                                        columns={manyColumns}
                                        rows={longRows}
                                        rowKey={(part) => part.id}
                                        virtualHeight={LONG_HEIGHT}
                                        virtual
                                        selectionCount
                                        backToTop
                                        cells={longCells}
                                    />
                                </Card>
                            </div>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Rows on their way"
                        note="5,000 parts are known and the first 250 are in. The box is as tall as all
                  5,000, and the rows not yet in are placeholder rows; once the window reaches
                  the end of the rows that are in, the next 250 arrive after a moment. Until
                  every row in view is in, a screen reader hears that the data is loading."
                    >
                        <div data-testid={RESERVED}>
                            <DataTable<CataloguePart>
                                aria-label="Parts on order"
                                visibleKeys={reservedKeys}
                                onVisibleKeysChange={setReservedKeys}
                                stickySurface="page"
                                sort={noSort}
                                columns={manyColumns}
                                rows={reservedRows}
                                rowKey={(part) => part.id}
                                rowCount={RESERVED_COUNT}
                                loadingMore={reservedLoading}
                                virtualHeight={LONG_HEIGHT}
                                virtual
                                reserveRows
                                onEndReached={loadMoreReserved}
                                cells={longCells}
                            />
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="Cards, more on the way"
                        note="A card list whose next page is on its way: a line under the last card says
                  so, and is announced."
                    >
                        <div data-testid={MORE_CARDS} className="max-w-sm">
                            <DataTable<RepairJob>
                                aria-label="Jobs waiting for parts"
                                visibleKeys={moreKeys}
                                onVisibleKeysChange={setMoreKeys}
                                cardsBelow="(min-width: 0px)"
                                sort={noSort}
                                columns={moreColumns}
                                rows={moreRows}
                                rowKey={(job) => job.id}
                                loadingMore
                                cells={{
                                    id: ({ row }) => row.id,
                                    customer: ({ row }) => customerOf(row)?.name,
                                    service: ({ row }) => row.service,
                                    total: ({ row }) => formatMoney(row.totalCents),
                                }}
                            />
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="As the lines of a form"
                    note="The parts on a job, as a small table in a form section: no actions, so nothing
                  is pinned."
                >
                    <div className="max-w-xl">
                        <DataTable
                            visibleKeys={partKeys}
                            onVisibleKeysChange={setPartKeys}
                            sort={noSort}
                            columns={partColumns}
                            rows={partLines}
                            rowKey={(line) => line.sku}
                            cells={{
                                sku: ({ row }) => row.sku,
                                quantity: ({ row }) => row.quantity,
                            }}
                        />
                    </div>
                </DemoBlock>
            }
            usage={
                <>
                    <DemoBlock title="Usage">
                        <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                            <code>{`<DataTable
  visibleKeys={visibleKeys}
  onVisibleKeysChange={setVisibleKeys}
  sort={sort}
  onSortChange={setSort}
  flush
  columns={columns}
  rows={rows}
  rowKey={(job) => job.id}
  cells={{ id: ({ row }) => row.id }}
  actions={({ row }) => <RowActions actions={actionsFor(row)} />}
/>`}</code>
                        </pre>
                    </DemoBlock>
                    <DemoBlock
                        title="Usage, by hand"
                        note="The parts `DataTable` is built from are exported, so a table of another shape
                      is assembled from `Table` and these. The pinned-cell strings go on the
                      trailing head and cells, and `data-actions-cell` marks the cell whose clicks
                      `isRowActivationTarget` leaves alone. A caret's `aria-label` is the contract's
                      `tableExpandGroup` or `tableCollapseGroup`, read through `useUiLabels`."
                    >
                        <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                            <code>{`<TableRow onClick={(e) => isRowActivationTarget(e.nativeEvent, e.currentTarget) && open(job)}>
  <TableCell>{job.id}</TableCell>
  <TableCell data-actions-cell="" className={\`\${PINNED_CELL} \${PINNED_CELL_HOVER_WASH}\`}>…</TableCell>
</TableRow>

<SortableHead column={column} sort={sort} onCycle={(key) => setSort(nextSort(sort, key))} />`}</code>
                        </pre>
                    </DemoBlock>
                </>
            }
        />
    );
}

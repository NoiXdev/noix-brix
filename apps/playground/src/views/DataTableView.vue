<script setup lang="ts">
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
    type DataTableColumn,
    type RowAction,
    type RowMenuAction,
    type TableSort,
} from '@noix-dev/brix-vue';
import { computed, onBeforeUnmount, ref, shallowRef } from 'vue';
import DemoBlock from '../components/DemoBlock.vue';
import DocumentsTable from '../components/DocumentsTable.vue';
import FamilyPage from '../components/FamilyPage.vue';
import { DuplicateGlyph, EditGlyph, OpenGlyph, RemoveGlyph } from '../lib/menuGlyphs';
import { bays, jobsInBay } from '../fixtures/bays';
import { stageOptions, STAGE_FOLD } from '../fixtures/stageFilter';
import {
    type JobStage,
    type RepairJob,
    customerOf,
    repairJobs,
    stageLabels,
} from '../fixtures/workshop';
import {
    LONG_COUNT,
    PART_COUNT,
    PART_DELAY,
    PART_PAGE,
    RESERVED_COUNT,
    RESERVED_PAGE,
    makeParts,
    type CataloguePart,
} from '../fixtures/parts';
import {
    columnMenuState,
    longScrolledState,
    pinnedCellState,
    reservedScrolledState,
    sortMenuState,
} from '../lib/dataDrive';
import { formatDate, formatHours, formatMoney } from '../lib/format';
import { mechanicMonths, monthTotal, type MechanicMonth } from '../fixtures/mechanicMonths';
import type { OpenState } from '../lib/measureContrast';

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

const visibleKeys = ref(defaultVisibleKeys(columns));
const sort = ref<TableSort>({ column: 'dueOn', direction: 'asc' });
const stages = ref<string[]>([]);
const expandedKeys = ref<(string | number)[]>(['W-1043']);
const collapsedGroups = ref<(string | number)[]>(['cancelled']);
// W-1042 is on the page; W-1099 is a job on another page, which the table keeps through every
// change and the count includes.
const selectedKeys = ref<(string | number)[]>(['W-1042', 'W-1099']);
// A job that has left the bench cannot be picked.
const canPick = (job: RepairJob): boolean => job.stage !== 'collected';
const done = ref('nothing yet');

const stageOrder = Object.keys(stageLabels) as JobStage[];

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
const ownKeys = ref<string[]>([...OWN_KEYS]);

// "Small table": three fixed columns, no column menu, a pager in the footer.
const smallColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', sortable: true },
    { key: 'service', label: 'Service' },
    { key: 'total', label: 'Total', sortable: true, cellClass: 'text-right tabular-nums' },
];
const smallSort = ref<TableSort>({ column: 'id', direction: 'asc' });
const smallPage = ref(1);
const SMALL_PAGE = 4;
const smallRows = computed(() => {
    const by = smallSort.value;
    const sign = by?.direction === 'desc' ? -1 : 1;
    const sorted = [...repairJobs].sort((a, b) => {
        const x = by?.column === 'total' ? a.totalCents : a.id;
        const y = by?.column === 'total' ? b.totalCents : b.id;
        return (x < y ? -1 : x > y ? 1 : 0) * sign;
    });
    return sorted.slice((smallPage.value - 1) * SMALL_PAGE, smallPage.value * SMALL_PAGE);
});
const smallLastPage = Math.ceil(repairJobs.length / SMALL_PAGE);

// "Totals under the columns": November per mechanic, every number column added up in the footer.
const monthColumns: DataTableColumn[] = [
    { key: 'mechanic', label: 'Mechanic', alwaysVisible: true },
    { key: 'jobs', label: 'Jobs', align: 'right', class: 'tabular-nums' },
    { key: 'hours', label: 'Hours', align: 'right', class: 'tabular-nums' },
    { key: 'charged', label: 'Charged', align: 'right', class: 'tabular-nums' },
    { key: 'amount', label: 'Amount', align: 'right', class: 'tabular-nums' },
];
const monthKeys = ref(monthColumns.map((column) => column.key));
const monthChosen = ref<(string | number)[]>([]);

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
const dayChosen = ref<(string | number)[]>([]);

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
const hintSort = ref<TableSort>({ column: 'amount', direction: 'desc' });
const hintRows = computed(() => {
    const by = hintSort.value;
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
});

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
const noteChosen = ref<(string | number)[]>([]);

// "The open job": a job list beside the job open in it, the list marking it with `currentKey`.
const openColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag' },
    { key: 'bike', label: 'Bike' },
    { key: 'hours', label: 'Hours', align: 'right', class: 'tabular-nums' },
];
const openRows = repairJobs.slice(0, 8);
const openId = ref<string>(openRows[2]!.id);
const openJob = computed(() => openRows.find((job) => job.id === openId.value) ?? null);

// "Right-click a row": a row menu with a command, a link and a danger action behind a dialog.
const menuRows = repairJobs.slice(0, 4);
const menuDone = ref('nothing yet');
const cancelling = ref<RepairJob | null>(null);
const jobMenu = (job: RepairJob): RowMenuAction[] => [
    { label: 'Open', href: jobHref(job), icon: OpenGlyph },
    {
        label: 'Edit',
        hint: 'E',
        icon: EditGlyph,
        handler: () => (menuDone.value = `edit ${job.id}`),
    },
    {
        label: 'Duplicate',
        icon: DuplicateGlyph,
        handler: () => (menuDone.value = `duplicate ${job.id}`),
    },
    { label: 'Archive', handler: () => (menuDone.value = `archive ${job.id}`) },
    { label: 'Delete', danger: true, icon: RemoveGlyph, handler: () => (cancelling.value = job) },
];
// "Your own row menu": the table opens no menu of its own and hands the right-click, or the menu
// key on a focused row, to the page, which draws a menu from the menu family's parts there. The
// row holds focus by then, and the menu gives it back to the row when it closes.
const ownMenuOpen = ref(false);
const ownMenuJob = ref<RepairJob | null>(null);
const ownMenuAt = ref({ x: 0, y: 0 });
const ownMenuDone = ref('nothing yet');
let ownMenuRow: HTMLElement | null = null;
function openOwnMenu(job: RepairJob, event: MouseEvent | KeyboardEvent): void {
    event.preventDefault();
    ownMenuRow = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const box = ownMenuRow?.getBoundingClientRect();
    ownMenuAt.value =
        event instanceof MouseEvent
            ? { x: event.clientX, y: event.clientY }
            : { x: box?.left ?? 0, y: box?.bottom ?? 0 };
    ownMenuJob.value = job;
    ownMenuOpen.value = true;
}
function ownMenuBack(event: Event): void {
    event.preventDefault();
    ownMenuRow?.focus({ preventScroll: true });
}

function confirmCancel(): void {
    menuDone.value = `deleted ${cancelling.value?.id ?? ''}`;
    cancelling.value = null;
}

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
const rows = computed(() => {
    const picked = stages.value;
    const shown = repairJobs.filter((job) => picked.length === 0 || picked.includes(job.stage));
    const by = sort.value;
    const sign = by?.direction === 'desc' ? -1 : 1;

    return [...shown].sort((a, b) => {
        const stage = stageOrder.indexOf(a.stage) - stageOrder.indexOf(b.stage);
        if (stage !== 0 || by === null) return stage;
        const x = sortValue(a, by.column);
        const y = sortValue(b, by.column);

        return (x < y ? -1 : x > y ? 1 : 0) * sign;
    });
});

function actionsFor(job: RepairJob): RowAction[] {
    return [
        { label: 'Open job', handler: () => (done.value = `open ${job.id}`) },
        { label: 'Reassign', handler: () => (done.value = `reassign ${job.id}`) },
        { label: 'Cancel job', handler: () => (done.value = `cancel ${job.id}`), danger: true },
    ];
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
const keyVisible = ref(defaultVisibleKeys(keyColumns));
const keyRows = repairJobs.slice(0, 6);
const keyOpened = ref('nothing yet');

// The per-row section: the same jobs, where a job already collected does not open.
const PER_ROW = 'datatable-per-row';
const perRowColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'stage', label: 'Stage' },
];
const perRowVisible = ref(defaultVisibleKeys(perRowColumns));
const opensJob = (job: RepairJob): boolean => job.stage !== 'collected';
const perRowOpened = ref('nothing yet');

/**
 * What the page hands the contrast instrument on top of the resting page. Each surface here
 * exists only after an interaction, and each carries a pairing nothing else measures; see
 * `dataDrive.ts` for what each one asserts about itself.
 */
// PARTS ON THE SHELF, AS A TREE. Seven levels deep in one branch, so the indent limit shows.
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
const shelfVisible = ref(defaultVisibleKeys(shelfColumns));
const shelfOpen = ref<(string | number)[]>([
    'brakes',
    'disc',
    'pads',
    'sintered',
    'four',
    'finned',
]);
const shelfChosen = ref<(string | number)[]>(['rotor']);
const shelfFlat = ref(false);
const shelfOpened = ref('nothing yet');
function shelfPath(part: ShelfPart): string[] {
    const out: string[] = [];
    for (let at = shelfById.get(part.parent ?? ''); at; at = shelfById.get(at.parent ?? '')) {
        out.unshift(at.name);
    }
    return out;
}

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
const cardVisible = ref(defaultVisibleKeys(cardColumns));
const cardSort = ref<TableSort>({ column: 'dueOn', direction: 'asc' });
const cardChosen = ref<(string | number)[]>(['W-1042']);
const cardExpanded = ref<(string | number)[]>([]);
const cardOpened = ref('nothing yet');
const cardFlush = ref(false);
const cardRows = computed(() => {
    const by = cardSort.value;
    const jobs = repairJobs.slice(0, 4);
    if (by === null) return jobs;
    const sign = by.direction === 'desc' ? -1 : 1;
    return [...jobs].sort((a, b) => {
        const x = sortValue(a, by.column);
        const y = sortValue(b, by.column);
        return (x < y ? -1 : x > y ? 1 : 0) * sign;
    });
});
const stageTone: Record<JobStage, 'neutral' | 'info' | 'success' | 'warning' | 'danger'> = {
    intake: 'neutral',
    'in-workshop': 'info',
    'waiting-for-part': 'warning',
    ready: 'success',
    collected: 'neutral',
    cancelled: 'danger',
};

// The form section: the parts on one job, as lines of a form.
const partColumns: DataTableColumn[] = [
    { key: 'sku', label: 'Shelf no.', alwaysVisible: true },
    { key: 'quantity', label: 'Quantity', align: 'right' },
];
const partLines = repairJobs[0]?.parts ?? [];
const partKeys = ref(defaultVisibleKeys(partColumns));
const noSort = ref<TableSort>(null);
const emptyRows = ref<RepairJob[]>([]);
// The filtered-empty demo: a stage filter nothing matches, until the empty state resets it.
const stageFilter = ref<string | null>('Collected today');
const filteredJobs = computed(() => (stageFilter.value === null ? repairJobs.slice(0, 2) : []));
const stageGroup = (job: RepairJob): string => job.stage;

// Many rows: the parts catalogue, windowed, a page at a time until the whole catalogue is in.
const manyColumns: DataTableColumn[] = [
    { key: 'name', label: 'Part', alwaysVisible: true },
    { key: 'shelf', label: 'Shelf' },
    { key: 'stock', label: 'In stock', align: 'right' },
];
const manyKeys = ref(defaultVisibleKeys(manyColumns));
const manyRows = shallowRef<CataloguePart[]>(makeParts(1, PART_PAGE));
const manyLoading = ref(false);
const manyChosen = ref<(string | number)[]>([]);
const manyActions = (): RowMenuAction[] => [
    { label: 'Open', handler: () => undefined },
    { label: 'Move to shelf', handler: () => undefined },
];
let manyTimer: ReturnType<typeof setTimeout> | undefined;
function loadMoreParts(): void {
    const held = manyRows.value.length;
    if (manyLoading.value || held >= PART_COUNT) return;
    manyLoading.value = true;
    manyTimer = setTimeout(() => {
        manyRows.value = [
            ...manyRows.value,
            ...makeParts(held + 1, Math.min(PART_PAGE, PART_COUNT - held)),
        ];
        manyLoading.value = false;
    }, PART_DELAY);
}
onBeforeUnmount(() => clearTimeout(manyTimer));

/**
 * Long lists: 2,000 brake pads at once in a box of a fixed height, with the count of the chosen
 * rows and the Back to top pill, once on the page and once inside a card, whose stuck head takes
 * the card's ground. Two parts start chosen, so the count is on the page at rest.
 */
const LONG = 'datatable-long';
const LONG_CARD = 'datatable-long-card';
const LONG_HEIGHT = '20rem';
const longRows = makeParts(1, LONG_COUNT);
const longKeys = ref(defaultVisibleKeys(manyColumns));
const longChosen = ref<(string | number)[]>(['part-00002', 'part-00003']);
const longCardKeys = ref(defaultVisibleKeys(manyColumns));
const longCardChosen = ref<(string | number)[]>(['part-00002', 'part-00003']);

// Reserved rows: 5,000 parts known, the first page loaded, the rest placeholder rows until their
// page lands, a page's delay after the window reaches the end of the loaded rows.
const RESERVED = 'datatable-reserved';
const reservedKeys = ref(defaultVisibleKeys(manyColumns));
const reservedRows = shallowRef<CataloguePart[]>(makeParts(1, RESERVED_PAGE));
const reservedLoading = ref(false);
let reservedTimer: ReturnType<typeof setTimeout> | undefined;
function loadMoreReserved(): void {
    const held = reservedRows.value.length;
    if (reservedLoading.value || held >= RESERVED_COUNT) return;
    reservedLoading.value = true;
    reservedTimer = setTimeout(() => {
        reservedRows.value = [
            ...reservedRows.value,
            ...makeParts(held + 1, Math.min(RESERVED_PAGE, RESERVED_COUNT - held)),
        ];
        reservedLoading.value = false;
    }, PART_DELAY);
}
onBeforeUnmount(() => clearTimeout(reservedTimer));

// The card list with its next page on the way: the "loading more" line under the last card.
const MORE_CARDS = 'datatable-more-cards';
const moreColumns: DataTableColumn[] = [
    { key: 'id', label: 'Job', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'service', label: 'Service' },
    { key: 'total', label: 'Total', align: 'right' },
];
const moreKeys = ref(defaultVisibleKeys(moreColumns));
const moreRows = repairJobs.slice(0, 3);

const openStates: OpenState[] = [
    columnMenuState(),
    sortMenuState('Dates'),
    pinnedCellState(MAIN),
    longScrolledState([LONG, LONG_CARD]),
    reservedScrolledState(RESERVED),
];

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
const builtSort = ref<TableSort>({ column: 'id', direction: 'asc' });
// Group keys: a bay is its id, a stage inside a bay is `<bay id>/<stage>`.
const builtFolded = ref<string[]>(['bay-1/collected']);
const builtOpened = ref('nothing yet');
// The caret's name is the contract's, as `DataTable` reads it.
const labels = useUiLabels();
const caretLabel = (folded: boolean): string =>
    folded ? labels.value.tableExpandGroup : labels.value.tableCollapseGroup;

const builtTree = computed(() => {
    const by = builtSort.value;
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
});

function toggleBuilt(key: string): void {
    builtFolded.value = builtFolded.value.includes(key)
        ? builtFolded.value.filter((k) => k !== key)
        : [...builtFolded.value, key];
}

// As `DataTable` does it: the whole header folds its group, except a link or a field in it.
function onBuiltGroupClick(event: MouseEvent, key: string): void {
    const target = event.target;
    if (target instanceof Element && target.closest('a, input, select, textarea, label')) return;
    toggleBuilt(key);
}

function onBuiltRowClick(event: MouseEvent, job: RepairJob): void {
    if (isRowActivationTarget(event)) builtOpened.value = `row ${job.id}`;
}
</script>

<template>
    <FamilyPage
        family="data-table"
        crumb="Data · Data table"
        title="Data table"
        :open-states="openStates"
        lead="A listing built on the table parts: a toolbar with a column menu, sortable heads, rows
              that fold into groups and open a panel under themselves, and a trailing actions cell
              that stays pinned to the right edge while wide columns scroll sideways. The caller
              owns everything it shows: which columns are visible, the sort, which rows are
              expanded or folded, and the rows themselves."
    >
        <template #variants>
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
                <div :data-testid="MAIN" class="max-w-3xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="visibleKeys"
                            v-model:sort="sort"
                            v-model:expanded-keys="expandedKeys"
                            v-model:collapsed-groups="collapsedGroups"
                            v-model:selected-keys="selectedKeys"
                            select-on-press
                            flush
                            :selectable="canPick"
                            :columns="columns"
                            :rows="rows"
                            :row-key="(job: RepairJob) => job.id"
                            :group-key="stageGroup"
                            class="[&_td]:whitespace-nowrap"
                        >
                            <template #toolbar="{ columnMenu }">
                                <FilterCheckMenu
                                    v-model="stages"
                                    label="Job stage"
                                    :options="stageOptions"
                                    :collapse-after="STAGE_FOLD"
                                    collapse-label="Finished jobs from here"
                                    searchable
                                />
                                <span class="text-muted-foreground text-sm tabular-nums"
                                    >{{ selectedKeys.length }} selected</span
                                >
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    :disabled="selectedKeys.length === 0"
                                    @click="selectedKeys = []"
                                    >Clear selection</Button
                                >
                                <component :is="columnMenu" />
                            </template>
                            <template #group="{ groupKey, rows: inGroup }">
                                <span class="font-medium">{{
                                    stageLabels[groupKey as JobStage]
                                }}</span>
                                <span class="text-xs tabular-nums">{{ inGroup.length }}</span>
                            </template>
                            <template #cell:id="{ row }">
                                <span class="font-medium">{{ row.id }}</span>
                            </template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:bike="{ row }">{{ row.bike }}</template>
                            <template #cell:service="{ row }">{{ row.service }}</template>
                            <template #cell:dates="{ row }"
                                >{{ formatDate(row.receivedOn) }} to
                                {{ formatDate(row.dueOn) }}</template
                            >
                            <template #cell:mechanic="{ row }">{{ row.mechanic }}</template>
                            <template #cell:hours="{ row }"
                                ><span class="tabular-nums">{{
                                    formatHours(row.hours)
                                }}</span></template
                            >
                            <template #cell:total="{ row }"
                                ><span class="tabular-nums">{{
                                    formatMoney(row.totalCents)
                                }}</span></template
                            >
                            <template #cell:receivedOn="{ row }">{{
                                formatDate(row.receivedOn)
                            }}</template>
                            <template #cell:dueOn="{ row }">{{ formatDate(row.dueOn) }}</template>
                            <template #actions="{ row }">
                                <RowActions
                                    :actions="actionsFor(row)"
                                    :kebab-testid="`datatable-kebab-${row.id}`"
                                />
                            </template>
                            <template #expanded="{ row }">
                                <p class="text-muted-foreground px-4 pt-2 text-sm">
                                    {{ row.note }}
                                </p>
                            </template>
                        </DataTable>
                    </Card>
                    <p class="text-muted-foreground mt-2 text-sm">
                        Chosen: <b class="text-foreground">{{ done }}</b>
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
                <div :data-testid="KEYS" class="max-w-xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="keyVisible"
                            :sort="noSort"
                            row-activatable
                            :columns="keyColumns"
                            :rows="keyRows"
                            :row-key="(job: RepairJob) => job.id"
                            @row-activate="(job: RepairJob) => (keyOpened = `row ${job.id}`)"
                        >
                            <template #cell:id="{ row }">
                                <span class="font-medium">{{ row.id }}</span>
                            </template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:service="{ row }">{{ row.service }}</template>
                            <template #actions="{ row }">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    @click="keyOpened = `button ${row.id}`"
                                    >Note</Button
                                >
                            </template>
                        </DataTable>
                    </Card>
                    <p class="text-muted-foreground mt-2 text-sm">
                        Opened: <b class="text-foreground">{{ keyOpened }}</b>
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
                <div :data-testid="PER_ROW" class="max-w-xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="perRowVisible"
                            :sort="noSort"
                            :row-activatable="opensJob"
                            :columns="perRowColumns"
                            :rows="keyRows"
                            :row-key="(job: RepairJob) => job.id"
                            @row-activate="(job: RepairJob) => (perRowOpened = `row ${job.id}`)"
                        >
                            <template #cell:id="{ row }">
                                <span class="font-medium">{{ row.id }}</span>
                            </template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:stage="{ row }">{{ stageLabels[row.stage] }}</template>
                            <template #actions="{ row }">
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    @click="perRowOpened = `button ${row.id}`"
                                    >Note</Button
                                >
                            </template>
                        </DataTable>
                    </Card>
                    <p class="text-muted-foreground mt-2 text-sm">
                        Opened: <b class="text-foreground">{{ perRowOpened }}</b>
                    </p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Parts on the shelf, as a tree"
                note="`parentKey` draws each part under its parent: one 24px step per level, a caret
                      that opens and closes a part's children, and a part with children in bold. The
                      table is a treegrid with one tab stop: ArrowRight opens a part or moves into
                      it, ArrowLeft closes it or moves to its parent, ArrowDown and ArrowUp walk the
                      drawn rows, and Enter opens the row. The indent stops at four steps; the
                      seven-deep pads start with a muted marker and name their path in a tooltip.
                      Flat lists every part at level 1 with its path before the name."
            >
                <div :data-testid="SHELF" class="max-w-xl">
                    <label class="mb-2 flex items-center gap-2 text-sm">
                        <Checkbox v-model="shelfFlat" />
                        Flat list
                    </label>
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="shelfVisible"
                            v-model:open-keys="shelfOpen"
                            v-model:selected-keys="shelfChosen"
                            aria-label="Parts on the shelf"
                            :sort="noSort"
                            :column-menu="false"
                            row-activatable
                            :columns="shelfColumns"
                            :rows="shelfParts"
                            :row-key="(part: ShelfPart) => part.id"
                            :parent-key="(part: ShelfPart) => part.parent"
                            :row-path="shelfPath"
                            :row-label="(part: ShelfPart) => part.name"
                            :tree-flat="shelfFlat"
                            @row-activate="(part: ShelfPart) => (shelfOpened = part.name)"
                        >
                            <template #cell:name="{ row }">{{ row.name }}</template>
                            <template #cell:stock="{ row }">{{ row.stock }}</template>
                            <template #cell:shelf="{ row }">{{ row.shelf }}</template>
                        </DataTable>
                    </Card>
                    <p class="text-muted-foreground mt-2 text-sm">
                        Opened: <b class="text-foreground">{{ shelfOpened }}</b>
                    </p>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Documents"
                note="A document row drags (`rowDraggable`): the whole selection when the row is
                      chosen, its own key otherwise, and the rows it carries fade. A folder row
                      takes documents (`canDrop`) and is marked while they are over it; a drop moves
                      them. Move to…, a row action and a button over the table, is the keyboard way:
                      it asks for the folder in a dialog."
            >
                <div class="max-w-2xl">
                    <DocumentsTable />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Rows that are links"
                note="Each row is a link to its job card: the tag is a real anchor, so a modified
                      press, a middle press and the browser's own menu on it open the card in a new
                      tab. A plain press anywhere on the row, and Enter on a focused row, follow the
                      link."
            >
                <div class="max-w-xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            :sort="noSort"
                            :column-menu="false"
                            row-activatable
                            :columns="linkColumns"
                            :rows="linkRows"
                            :row-key="(job: RepairJob) => job.id"
                            :row-href="jobHref"
                            :row-link-label="jobLinkLabel"
                        >
                            <template #cell:id="{ row }">
                                <span class="font-medium">{{ row.id }}</span>
                            </template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:service="{ row }">{{ row.service }}</template>
                        </DataTable>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Your own columns"
                note="The columns are drawn in the order of the visible keys, and the column menu
                      puts them in order: drag a row by its handle, or press Space on the handle,
                      move it with the arrow keys and press Space again. The tag stays first, and a
                      column turned on goes to the end. The tag column has a width of its own, and
                      the work notes are cut to one line; a cut note is a tab stop and names its
                      whole text in a tooltip."
            >
                <div class="grid max-w-2xl gap-2">
                    <div class="flex gap-2">
                        <Button variant="outline" size="sm" @click="ownKeys = [...OWN_KEYS]"
                            >Reset</Button
                        >
                    </div>
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="ownKeys"
                            :sort="noSort"
                            column-order="visibleKeys"
                            column-reorder
                            :columns="ownColumns"
                            :rows="linkRows"
                            :row-key="(job: RepairJob) => job.id"
                        >
                            <template #cell:id="{ row }">{{ row.id }}</template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:bike="{ row }">{{ row.bike }}</template>
                            <template #cell:dueOn="{ row }">{{ formatDate(row.dueOn) }}</template>
                            <template #cell:note="{ row }">{{ row.note }}</template>
                        </DataTable>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Small table"
                note="No column menu and no visible keys: three fixed columns, a right-aligned
                      total, and a pager in the footer, inside the table. The sort goes ascending,
                      descending, ascending: a press never clears it."
            >
                <div class="max-w-xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:sort="smallSort"
                            :column-menu="false"
                            sort-cycle="asc-desc"
                            :columns="smallColumns"
                            :rows="smallRows"
                            :row-key="(job: RepairJob) => job.id"
                        >
                            <template #cell:id="{ row }">{{ row.id }}</template>
                            <template #cell:service="{ row }">{{ row.service }}</template>
                            <template #cell:total="{ row }">{{
                                formatMoney(row.totalCents)
                            }}</template>
                            <template #footer>
                                <Pagination
                                    :current-page="smallPage"
                                    :last-page="smallLastPage"
                                    :total="repairJobs.length"
                                    :per-page="SMALL_PAGE"
                                    @update:page="smallPage = $event"
                                />
                            </template>
                        </DataTable>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Totals under the columns"
                note="November per mechanic. The totals row has one cell under each column, at the
                      column's alignment, with empty cells under the box and the actions; a column
                      hidden in the menu takes its total with it, and the pager comes after."
            >
                <div class="max-w-2xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="monthKeys"
                            v-model:selected-keys="monthChosen"
                            flush
                            aria-label="Hours in November"
                            :columns="monthColumns"
                            :rows="mechanicMonths"
                            :row-key="(row: MechanicMonth) => row.id"
                        >
                            <template #cell:mechanic="{ row }">{{ row.mechanic }}</template>
                            <template #cell:jobs="{ row }">{{ row.jobs }}</template>
                            <template #cell:hours="{ row }">{{ formatHours(row.hours) }}</template>
                            <template #cell:charged="{ row }">{{
                                formatHours(row.charged)
                            }}</template>
                            <template #cell:amount="{ row }">{{
                                formatMoney(row.amountCents)
                            }}</template>
                            <template #actions>
                                <Button variant="ghost" size="sm">Statement</Button>
                            </template>
                            <template #footer-cell:mechanic>Total</template>
                            <template #footer-cell:jobs>{{ monthTotal('jobs') }}</template>
                            <template #footer-cell:hours>{{
                                formatHours(monthTotal('hours'))
                            }}</template>
                            <template #footer-cell:charged>{{
                                formatHours(monthTotal('charged'))
                            }}</template>
                            <template #footer-cell:amount>{{
                                formatMoney(monthTotal('amountCents'))
                            }}</template>
                            <template #footer>
                                <Pagination
                                    :current-page="1"
                                    :last-page="1"
                                    :total="mechanicMonths.length"
                                    :per-page="10"
                                />
                            </template>
                        </DataTable>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Names that stay"
                note="A column with `pinned: 'start'` stays at the start edge while the days scroll, with the box before it, as the actions stay at the other edge. The head and the totals stay with it. A box so narrow that the pins would take more than two thirds of it pins no column at the start."
            >
                <div class="max-w-2xl" data-demo="column-pinned">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:selected-keys="dayChosen"
                            flush
                            aria-label="Hours by day in November"
                            :column-menu="false"
                            :columns="dayColumns"
                            :rows="mechanicMonths"
                            :row-key="(row: MechanicMonth) => row.id"
                        >
                            <template #cell:mechanic="{ row }">{{ row.mechanic }}</template>
                            <template
                                v-for="key in dayKeys"
                                :key="key"
                                #[`cell:${key}`]="{ row }"
                                >{{ formatHours(dayHours(row, key)) }}</template
                            >
                            <template #actions>
                                <Button variant="ghost" size="sm">Statement</Button>
                            </template>
                            <template #footer-cell:mechanic>Total</template>
                            <template v-for="key in dayKeys" :key="key" #[`footer-cell:${key}`]>{{
                                formatHours(dayTotal(key))
                            }}</template>
                        </DataTable>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="A hint on a column head"
                note="A column's `hint` draws an info button beside its label, sortable or not, named
                      `About {label}`. Its tooltip says the hint on hover, on keyboard focus
                      and on a press or a tap; the rest of a sortable head still sorts. Below
                      `cards-below` the hint is a second line under the field's label."
            >
                <div class="max-w-2xl" data-demo="column-hint">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:sort="hintSort"
                            flush
                            aria-label="Hours in November, with hints"
                            :column-menu="false"
                            :columns="hintColumns"
                            :rows="hintRows"
                            :row-key="(row: MechanicMonth) => row.id"
                            cards-below="sm"
                            card-title-column="mechanic"
                        >
                            <template #cell:mechanic="{ row }">{{ row.mechanic }}</template>
                            <template #cell:hours="{ row }">{{ formatHours(row.hours) }}</template>
                            <template #cell:charged="{ row }">{{
                                formatHours(row.charged)
                            }}</template>
                            <template #cell:amount="{ row }">{{
                                formatMoney(row.amountCents)
                            }}</template>
                        </DataTable>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Notes that wrap"
                note="A column's `wrap` breaks its cells' lines, and long words, instead of a
                      sideways scroll. Its head keeps one line, the column keeps at least 12rem
                      and takes the room the others leave, and every cell of a row sits at its
                      top. `truncate` wins on the same column; a windowed table keeps one line.
                      `actionsWrap` does the same for the actions cell, pinned here in a 12rem
                      column: the reason a job stays open wraps, a button keeps its one line."
            >
                <div class="max-w-2xl" data-demo="column-wrap">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:selected-keys="noteChosen"
                            flush
                            actions-wrap
                            aria-label="Jobs on the bench, with their notes"
                            :column-menu="false"
                            :columns="noteColumns"
                            :rows="noteRows"
                            :row-key="(job: RepairJob) => job.id"
                        >
                            <template #cell:id="{ row }">{{ row.id }}</template>
                            <template #cell:bike="{ row }">{{ row.bike }}</template>
                            <template #cell:note="{ row }">{{ row.note }}</template>
                            <template #cell:hours="{ row }">{{ formatHours(row.hours) }}</template>
                            <template #actions="{ row }">
                                <template v-if="row === noteRows[1]"
                                    >Stays open: the brake pads for it are still on order</template
                                >
                                <Button v-else size="sm" variant="outline">Close job</Button>
                            </template>
                        </DataTable>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="The open job"
                note="`currentKey` marks the row whose job is open beside the list: an opaque
                      fill and a bar at its start, with `aria-current` and no other words. It is
                      the table's tab stop until a row has taken focus, and the list brings it into
                      view when the key changes, without moving focus. Open another job from the
                      list; the mark holds under the pointer and on a chosen row."
            >
                <div class="grid max-w-3xl gap-4 sm:grid-cols-[1fr_16rem]" data-demo="current-row">
                    <Card class="gap-0 py-3">
                        <DataTable
                            flush
                            row-activatable
                            aria-label="Jobs on the bench"
                            :column-menu="false"
                            :columns="openColumns"
                            :rows="openRows"
                            :row-key="(job: RepairJob) => job.id"
                            :current-key="openId"
                            @row-activate="(job: RepairJob) => (openId = job.id)"
                        >
                            <template #cell:id="{ row }">{{ row.id }}</template>
                            <template #cell:bike="{ row }">{{ row.bike }}</template>
                            <template #cell:hours="{ row }">{{ formatHours(row.hours) }}</template>
                        </DataTable>
                    </Card>
                    <Card class="gap-1 p-4 text-sm" data-testid="current-row-detail">
                        <h3 class="font-heading font-bold">
                            {{ openJob?.id }} · {{ openJob?.service }}
                        </h3>
                        <p class="text-muted-foreground">{{ openJob?.bike }}</p>
                        <p>{{ openJob?.note }}</p>
                    </Card>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Right-click a row"
                note="Each row has a menu: the kebab at its end, a right-click anywhere on the row,
                      or, on a focused row, the menu key or Shift+F10. On the tag link and on
                      selected text the browser's own menu stays. While a row's menu is open the
                      row keeps its wash, and a right-click on another row switches to that row's
                      menu at once. Closed, the menu gives focus back to the row it was opened from;
                      deleting a job asks first, and the dialog gives focus back to the row too."
            >
                <div :data-testid="ROW_MENU" class="max-w-xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            :sort="noSort"
                            :column-menu="false"
                            row-activatable
                            :columns="linkColumns"
                            :rows="menuRows"
                            :row-key="(job: RepairJob) => job.id"
                            :row-label="(job: RepairJob) => job.id"
                            :row-actions="jobMenu"
                            @row-activate="(job: RepairJob) => (menuDone = `opened ${job.id}`)"
                        >
                            <template #cell:id="{ row }">
                                <span class="font-medium">{{ row.id }}</span>
                            </template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:service="{ row }">{{ row.service }}</template>
                        </DataTable>
                    </Card>
                    <p class="text-muted-foreground mt-2 text-sm">
                        Done: <b class="text-foreground">{{ menuDone }}</b>
                    </p>
                    <ConfirmDialog
                        :open="cancelling !== null"
                        title="Delete this job?"
                        :description="`${cancelling?.id ?? ''} goes off the bench.`"
                        confirm-label="Delete job"
                        tone="danger"
                        @update:open="(open: boolean) => !open && (cancelling = null)"
                        @confirm="confirmCancel"
                    />
                </div>
            </DemoBlock>
            <DemoBlock
                title="Your own row menu"
                note="No row menu of the table's own: a right-click on a row, or the menu key or
                      Shift+F10 on a focused one, goes to the page, which draws its own menu from the
                      menu parts at the pointer. The row takes focus first, and the menu gives it back
                      to the row when it closes."
            >
                <div :data-testid="OWN_MENU" class="max-w-xl">
                    <Card class="gap-0 py-3">
                        <DataTable
                            :sort="noSort"
                            :column-menu="false"
                            row-activatable
                            :columns="linkColumns"
                            :rows="menuRows"
                            :row-key="(job: RepairJob) => job.id"
                            :row-label="(job: RepairJob) => job.id"
                            @row-activate="(job: RepairJob) => (ownMenuDone = `opened ${job.id}`)"
                            @row-contextmenu="openOwnMenu"
                        >
                            <template #cell:id="{ row }">
                                <span class="font-medium">{{ row.id }}</span>
                            </template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:service="{ row }">{{ row.service }}</template>
                        </DataTable>
                    </Card>
                    <p class="text-muted-foreground mt-2 text-sm">
                        Done: <b class="text-foreground">{{ ownMenuDone }}</b>
                    </p>
                    <MenuRoot v-model:open="ownMenuOpen">
                        <MenuTrigger as-child>
                            <span
                                class="fixed size-0"
                                :style="{ left: `${ownMenuAt.x}px`, top: `${ownMenuAt.y}px` }"
                            />
                        </MenuTrigger>
                        <MenuContent align="start" class="min-w-36" @close-auto-focus="ownMenuBack">
                            <MenuLabel>{{ ownMenuJob?.id }}</MenuLabel>
                            <MenuItem @select="ownMenuDone = `opened ${ownMenuJob?.id}`">
                                Open
                            </MenuItem>
                            <MenuItem @select="ownMenuDone = `marked ${ownMenuJob?.id} ready`">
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
                <div :data-testid="BUILT" class="max-w-xl">
                    <Card class="gap-0 py-3">
                        <Table
                            container-class="border-t border-border"
                            class="[&_td:first-child]:pl-4 [&_td:last-child]:pr-4 [&_th:first-child]:pl-4 [&_th:last-child]:pr-4 [&_td]:whitespace-nowrap"
                        >
                            <TableHeader>
                                <TableRow class="bg-muted/50 hover:bg-muted/50">
                                    <SortableHead
                                        v-for="column in builtColumns"
                                        :key="column.key"
                                        :column="column"
                                        :sort="builtSort"
                                        @cycle="(key) => (builtSort = nextSort(builtSort, key))"
                                    />
                                    <TableHead :class="[PINNED_CELL, PINNED_CELL_WASH]">
                                        <span class="sr-only">Actions</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                <template v-for="group in builtTree" :key="group.bay.id">
                                    <TableRow
                                        data-testid="built-bay"
                                        :data-group-key="group.bay.id"
                                        class="bg-primary/5 hover:bg-primary/10 cursor-pointer"
                                        @click="onBuiltGroupClick($event, group.bay.id)"
                                    >
                                        <TableCell :colspan="builtSpan" class="py-2">
                                            <div class="flex items-center gap-2">
                                                <ExpandCaret
                                                    :expanded="!builtFolded.includes(group.bay.id)"
                                                    :aria-label="
                                                        caretLabel(
                                                            builtFolded.includes(group.bay.id),
                                                        )
                                                    "
                                                />
                                                <span class="font-medium">{{
                                                    group.bay.name
                                                }}</span>
                                                <span class="text-xs tabular-nums">{{
                                                    group.count
                                                }}</span>
                                            </div>
                                        </TableCell>
                                    </TableRow>
                                    <template v-if="!builtFolded.includes(group.bay.id)">
                                        <TableRow v-if="group.stages.length === 0">
                                            <TableCell
                                                data-testid="built-bay-empty"
                                                :colspan="builtSpan"
                                                class="text-muted-foreground py-3 pl-9 text-xs"
                                                >No job is on this bay.</TableCell
                                            >
                                        </TableRow>
                                        <template v-for="run in group.stages" :key="run.key">
                                            <TableRow
                                                data-testid="built-stage"
                                                :data-group-key="run.key"
                                                class="bg-primary/5 hover:bg-primary/10 cursor-pointer"
                                                @click="onBuiltGroupClick($event, run.key)"
                                            >
                                                <TableCell :colspan="builtSpan" class="py-2">
                                                    <div class="flex items-center gap-2 pl-6">
                                                        <ExpandCaret
                                                            :expanded="
                                                                !builtFolded.includes(run.key)
                                                            "
                                                            :aria-label="
                                                                caretLabel(
                                                                    builtFolded.includes(run.key),
                                                                )
                                                            "
                                                        />
                                                        <span class="font-medium">{{
                                                            stageLabels[run.stage]
                                                        }}</span>
                                                        <span class="text-xs tabular-nums">{{
                                                            run.jobs.length
                                                        }}</span>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                            <template v-if="!builtFolded.includes(run.key)">
                                                <TableRow
                                                    v-for="job in run.jobs"
                                                    :key="job.id"
                                                    data-testid="built-row"
                                                    :data-row-key="job.id"
                                                    class="cursor-pointer"
                                                    @click="onBuiltRowClick($event, job)"
                                                >
                                                    <TableCell>
                                                        <span class="font-medium">{{
                                                            job.id
                                                        }}</span>
                                                    </TableCell>
                                                    <TableCell>{{
                                                        customerOf(job)?.name
                                                    }}</TableCell>
                                                    <TableCell>{{ job.service }}</TableCell>
                                                    <TableCell class="text-right tabular-nums">{{
                                                        formatHours(job.hours)
                                                    }}</TableCell>
                                                    <TableCell class="text-right tabular-nums">{{
                                                        formatMoney(job.totalCents)
                                                    }}</TableCell>
                                                    <TableCell
                                                        data-actions-cell
                                                        :class="[
                                                            'text-right',
                                                            PINNED_CELL,
                                                            PINNED_CELL_HOVER_WASH,
                                                        ]"
                                                    >
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            @click="
                                                                builtOpened = `button ${job.id}`
                                                            "
                                                            >Open</Button
                                                        >
                                                    </TableCell>
                                                </TableRow>
                                            </template>
                                        </template>
                                    </template>
                                </template>
                            </TableBody>
                        </Table>
                    </Card>
                    <p class="text-muted-foreground mt-2 text-sm">
                        Opened: <b class="text-foreground">{{ builtOpened }}</b>
                    </p>
                </div>
            </DemoBlock>
        </template>

        <template #states>
            <DemoBlock
                title="A tree as cards"
                note="`parentKey` with `cardsBelow` draws every shown part as a card, in the tree's order: each level stands 16px further in, three steps at the most, and a deeper card prints its path above its name. The caret folds the cards under it, and the keys are the tree's: ArrowRight opens or enters, ArrowLeft closes or climbs. This one is given a query that always matches."
            >
                <div class="max-w-sm" data-demo="tree-cards">
                    <DataTable
                        v-model:open-keys="shelfOpen"
                        v-model:selected-keys="shelfChosen"
                        aria-label="Parts on the shelf, as cards"
                        cards-below="(min-width: 0px)"
                        :column-menu="false"
                        row-activatable
                        :columns="shelfColumns"
                        :rows="shelfParts"
                        :row-key="(part: ShelfPart) => part.id"
                        :parent-key="(part: ShelfPart) => part.parent"
                        :row-path="shelfPath"
                        :row-label="(part: ShelfPart) => part.name"
                        @row-activate="(part: ShelfPart) => (shelfOpened = part.name)"
                    >
                        <template #cell:name="{ row }">{{ row.name }}</template>
                        <template #cell:stock="{ row }">{{ row.stock }}</template>
                        <template #cell:shelf="{ row }">{{ row.shelf }}</template>
                    </DataTable>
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
                <div :data-testid="CARDS" class="grid max-w-sm gap-3">
                    <label class="flex items-center gap-2 text-sm">
                        <Checkbox v-model="cardFlush" /> Flush, inside a card
                    </label>
                    <component :is="cardFlush ? Card : 'div'" :class="cardFlush && 'gap-0 py-3'">
                        <DataTable
                            v-model:visible-keys="cardVisible"
                            v-model:sort="cardSort"
                            v-model:selected-keys="cardChosen"
                            v-model:expanded-keys="cardExpanded"
                            select-on-press
                            aria-label="Jobs on the bench"
                            cards-below="(min-width: 0px)"
                            card-status-column="stage"
                            row-activatable
                            :flush="cardFlush"
                            :columns="cardColumns"
                            :rows="cardRows"
                            :row-key="(job: RepairJob) => job.id"
                            :row-label="(job: RepairJob) => job.id"
                            :row-actions="jobMenu"
                            @row-activate="(job: RepairJob) => (cardOpened = `card ${job.id}`)"
                        >
                            <template #cell:id="{ row }">{{ row.id }}</template>
                            <template #cell:customer="{ row }">{{
                                customerOf(row)?.name
                            }}</template>
                            <template #cell:bike="{ row }">{{ row.bike }}</template>
                            <template #cell:stage="{ row }"
                                ><Badge :tone="stageTone[row.stage]">{{
                                    stageLabels[row.stage]
                                }}</Badge></template
                            >
                            <template #cell:service="{ row }">{{ row.service }}</template>
                            <template #cell:mechanic="{ row }">{{ row.mechanic }}</template>
                            <template #cell:dueOn="{ row }">{{ formatDate(row.dueOn) }}</template>
                            <template #cell:total="{ row }">{{
                                formatMoney(row.totalCents)
                            }}</template>
                            <template #expanded="{ row }">{{ row.note }}</template>
                        </DataTable>
                    </component>
                    <p class="text-muted-foreground text-sm">
                        Opened: <b class="text-foreground">{{ cardOpened }}</b>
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
                <div class="grid gap-4">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="partKeys"
                            :sort="noSort"
                            loading
                            :columns="partColumns"
                            :rows="emptyRows"
                            :row-key="(line: RepairJob) => line.id"
                        />
                    </Card>
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="partKeys"
                            :sort="noSort"
                            loading
                            :columns="partColumns"
                            :rows="repairJobs.slice(0, 2)"
                            :row-key="(job: RepairJob) => job.id"
                        >
                            <template #cell:sku="{ row }">{{ row.id }}</template>
                            <template #cell:quantity="{ row }">{{ row.hours }}</template>
                        </DataTable>
                    </Card>
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="partKeys"
                            :sort="noSort"
                            :columns="partColumns"
                            :rows="emptyRows"
                            :row-key="(line: RepairJob) => line.id"
                            empty-text="No jobs on the bench."
                        />
                    </Card>
                    <Card class="gap-0 py-3" data-testid="table-empty-slot">
                        <DataTable
                            v-model:visible-keys="partKeys"
                            :sort="noSort"
                            :columns="partColumns"
                            :rows="filteredJobs"
                            :row-key="(job: RepairJob) => job.id"
                        >
                            <template #cell:sku="{ row }">{{ row.id }}</template>
                            <template #cell:quantity="{ row }">{{ row.hours }}</template>
                            <template #empty>
                                <EmptyState
                                    variant="no-results"
                                    size="block"
                                    title="No jobs match"
                                    :description="`Nothing on the bench is in the stage ${stageFilter}.`"
                                    @reset="stageFilter = null"
                                />
                            </template>
                        </DataTable>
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
                <div class="grid gap-3" data-testid="datatable-many">
                    <Card class="gap-0 py-3">
                        <DataTable
                            v-model:visible-keys="manyKeys"
                            v-model:selected-keys="manyChosen"
                            aria-label="Parts on the shelf"
                            :sort="noSort"
                            :columns="manyColumns"
                            :rows="manyRows"
                            :row-key="(part: CataloguePart) => part.id"
                            :row-actions="manyActions"
                            :row-count="PART_COUNT"
                            :loading-more="manyLoading"
                            virtual
                            flush
                            row-activatable
                            @end-reached="loadMoreParts"
                        >
                            <template #cell:name="{ row }">{{ row.name }}</template>
                            <template #cell:shelf="{ row }">{{ row.shelf }}</template>
                            <template #cell:stock="{ row }">{{ row.stock }}</template>
                        </DataTable>
                    </Card>
                    <p class="text-muted-foreground text-sm">
                        Chosen: <b class="text-foreground">{{ manyChosen.length }}</b>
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
                <div class="grid gap-6">
                    <div :data-testid="LONG" class="grid gap-3">
                        <DataTable
                            v-model:visible-keys="longKeys"
                            v-model:selected-keys="longChosen"
                            select-on-press
                            aria-label="Parts in the store"
                            sticky-surface="page"
                            :sort="noSort"
                            :columns="manyColumns"
                            :rows="longRows"
                            :row-key="(part: CataloguePart) => part.id"
                            :virtual-height="LONG_HEIGHT"
                            virtual
                            selection-count
                            back-to-top
                        >
                            <template #cell:name="{ row }">{{ row.name }}</template>
                            <template #cell:shelf="{ row }">{{ row.shelf }}</template>
                            <template #cell:stock="{ row }">{{ row.stock }}</template>
                        </DataTable>
                    </div>
                    <div :data-testid="LONG_CARD">
                        <Card class="gap-0 p-4">
                            <DataTable
                                v-model:visible-keys="longCardKeys"
                                v-model:selected-keys="longCardChosen"
                                aria-label="Parts in the back room"
                                sticky-surface="card"
                                :sort="noSort"
                                :columns="manyColumns"
                                :rows="longRows"
                                :row-key="(part: CataloguePart) => part.id"
                                :virtual-height="LONG_HEIGHT"
                                virtual
                                selection-count
                                back-to-top
                            >
                                <template #cell:name="{ row }">{{ row.name }}</template>
                                <template #cell:shelf="{ row }">{{ row.shelf }}</template>
                                <template #cell:stock="{ row }">{{ row.stock }}</template>
                            </DataTable>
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
                <div :data-testid="RESERVED">
                    <DataTable
                        v-model:visible-keys="reservedKeys"
                        aria-label="Parts on order"
                        sticky-surface="page"
                        :sort="noSort"
                        :columns="manyColumns"
                        :rows="reservedRows"
                        :row-key="(part: CataloguePart) => part.id"
                        :row-count="RESERVED_COUNT"
                        :loading-more="reservedLoading"
                        :virtual-height="LONG_HEIGHT"
                        virtual
                        reserve-rows
                        @end-reached="loadMoreReserved"
                    >
                        <template #cell:name="{ row }">{{ row.name }}</template>
                        <template #cell:shelf="{ row }">{{ row.shelf }}</template>
                        <template #cell:stock="{ row }">{{ row.stock }}</template>
                    </DataTable>
                </div>
            </DemoBlock>
            <DemoBlock
                title="Cards, more on the way"
                note="A card list whose next page is on its way: a line under the last card says
                      so, and is announced."
            >
                <div :data-testid="MORE_CARDS" class="max-w-sm">
                    <DataTable
                        v-model:visible-keys="moreKeys"
                        aria-label="Jobs waiting for parts"
                        cards-below="(min-width: 0px)"
                        :sort="noSort"
                        :columns="moreColumns"
                        :rows="moreRows"
                        :row-key="(job: RepairJob) => job.id"
                        loading-more
                    >
                        <template #cell:id="{ row }">{{ row.id }}</template>
                        <template #cell:customer="{ row }">{{ customerOf(row)?.name }}</template>
                        <template #cell:service="{ row }">{{ row.service }}</template>
                        <template #cell:total="{ row }">{{ formatMoney(row.totalCents) }}</template>
                    </DataTable>
                </div>
            </DemoBlock>
        </template>

        <template #form>
            <DemoBlock
                title="As the lines of a form"
                note="The parts on a job, as a small table in a form section: no actions, so nothing
                      is pinned."
            >
                <div class="max-w-xl">
                    <DataTable
                        v-model:visible-keys="partKeys"
                        :sort="noSort"
                        :columns="partColumns"
                        :rows="partLines"
                        :row-key="(line) => line.sku"
                    >
                        <template #cell:sku="{ row }">{{ row.sku }}</template>
                        <template #cell:quantity="{ row }">{{ row.quantity }}</template>
                    </DataTable>
                </div>
            </DemoBlock>
        </template>

        <template #usage>
            <DemoBlock title="Usage">
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;DataTable
  v-model:visible-keys="visibleKeys"
  v-model:sort="sort"
  flush
  :columns="columns"
  :rows="rows"
  :row-key="(job) =&gt; job.id"
&gt;
  &lt;template #cell:id="{ row }"&gt;&#123;&#123; row.id &#125;&#125;&lt;/template&gt;
  &lt;template #actions="{ row }"&gt;&lt;RowActions :actions="actionsFor(row)" /&gt;&lt;/template&gt;
&lt;/DataTable&gt;</code></pre>
            </DemoBlock>
            <DemoBlock
                title="Usage, by hand"
                note="The parts `DataTable` is built from are exported, so a table of another shape
                      is assembled from `Table` and these. The pinned-cell strings go on the
                      trailing head and cells, and `data-actions-cell` marks the cell whose clicks
                      `isRowActivationTarget` leaves alone. A caret's `aria-label` is the contract's
                      `tableExpandGroup` or `tableCollapseGroup`, read through `useUiLabels`."
            >
                <pre
                    class="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed"
                ><code>&lt;TableRow @click="(e) =&gt; isRowActivationTarget(e) &amp;&amp; open(job)"&gt;
  &lt;TableCell&gt;&#123;&#123; job.id &#125;&#125;&lt;/TableCell&gt;
  &lt;TableCell data-actions-cell :class="[PINNED_CELL, PINNED_CELL_HOVER_WASH]"&gt;…&lt;/TableCell&gt;
&lt;/TableRow&gt;

&lt;SortableHead :column="column" :sort="sort" @cycle="(key) =&gt; (sort = nextSort(sort, key))" /&gt;</code></pre>
            </DemoBlock>
        </template>
    </FamilyPage>
</template>

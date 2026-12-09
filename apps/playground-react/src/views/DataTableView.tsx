import { Fragment, useState, type MouseEvent } from 'react';
import {
    Button,
    Card,
    DataTable,
    ExpandCaret,
    FilterCheckMenu,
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
import type { DataTableColumn, RowAction, TableSort } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { STAGE_FOLD, stageOptions } from '../fixtures/stageFilter';
import { pointerHighlight } from '../lib/pointerHighlight';
import { bays, jobsInBay } from '../../../playground/src/fixtures/bays';
import {
    type JobStage,
    type RepairJob,
    customerOf,
    repairJobs,
    stageLabels,
} from '../../../playground/src/fixtures/workshop';
import { formatDate, formatHours, formatMoney } from '../../../playground/src/lib/format';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, byTestId, goes, need, until } from '../../../playground/src/lib/mediaDrive';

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
    { key: 'hours', label: 'Hours', sortable: true, align: 'right' },
    { key: 'total', label: 'Total', sortable: true, align: 'right' },
    { key: 'receivedOn', label: 'Received', sortable: true, defaultVisible: false },
    { key: 'dueOn', label: 'Due', sortable: true, defaultVisible: false },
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
const keyColumns: DataTableColumn[] = [
    { key: 'id', label: 'Tag', alwaysVisible: true },
    { key: 'customer', label: 'Customer' },
    { key: 'service', label: 'Service' },
];
const keyRows = repairJobs.slice(0, 6);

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
const openStates: OpenState[] = [columnMenuState, sortMenuState('Dates'), pinnedCellState(MAIN)];

// The form section: the parts on one job, as lines of a form.
const partColumns: DataTableColumn[] = [
    { key: 'sku', label: 'Shelf no.', alwaysVisible: true },
    { key: 'quantity', label: 'Quantity', align: 'right' },
];
const partLines = repairJobs[0]?.parts ?? [];
const noSort: TableSort = null;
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

export function DataTableView() {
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
    const [keyVisible, setKeyVisible] = useState(() => defaultVisibleKeys(keyColumns));
    const [keyOpened, setKeyOpened] = useState('nothing yet');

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
                      `Dates` head opens a menu with a choice of two sorts; the other sortable heads
                      cycle. `Received` and `Due` are off by default and show as tagged in the column
                      menu. Six stages, so six groups: the whole header row folds its group. The
                      contrast panel reads the column menu's `off` tag at 4.34 in kingfisher light,
                      below 4.5: that pairing is parked in CLAUDE.md, not unknown, and this tag is
                      its second site beside the badge's default tone. A box leads each row: collected jobs
                      cannot be picked, and the header box takes every pickable job that is drawn, so jobs under a folded stage stay as they are. The
                      count in the toolbar is the length of the list, so it includes W-1099, a job
                      on another page that the table keeps chosen."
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
                        note="`rowActivatable` makes each body row a stop of its own, with one tab stop for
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
                <DemoBlock
                    title="Loading, reloading and empty"
                    note="First load has no rows to keep, so it draws the loading row. A reload keeps the
                  rows it has, dimmed, under a bar. With nothing to show the table says so in
                  the caller's words or the contract's."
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
                    </div>
                </DemoBlock>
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

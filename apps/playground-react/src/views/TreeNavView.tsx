import { moveTreeNavRow } from '@noix-dev/brix-core';
import { useRef, useState } from 'react';
import {
    Badge,
    FormField,
    Input,
    NavItem,
    NavSidebar,
    TreeNav,
    TreeNavSection,
    type TreeNavMoveRequest,
    type TreeNavRow,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { followRow, hrefFor } from '../lib/navigation';
import { treeNavOpenStates } from '../../../playground/src/lib/treeNavDrive';

/**
 * The tree navigation's page: the Vue page's blocks, in its order. Every column is a real
 * `NavSidebar`, because the rows read the column's rail, drawer and count cap from it, and every
 * row's `to` carries the base path the playground is served under (`hrefFor`), which `followRow`
 * takes off again.
 *
 * Two surfaces are on the page only while something opens them, and the page declares the Vue
 * page's states for both (`treeNavDrive.ts`): a row's drop mark under a drag, and a row's menu.
 * The chip beside the states' tree is something to drag: it carries its name as `text/plain`.
 *
 * The shelf's tree is `movable`: its rows are dragged by pointer, or lifted by the keyboard with
 * the row menu's "Move". A stand-in for the stock list answers every `onMove` after a moment: it
 * writes the move back with core's `moveTreeNavRow`, or refuses one into or out of the locked
 * cabinet with a reason, and the row goes back. Each row shows its stock at its end (`rowEnd`).
 *
 * The parts store's tree holds folders that load their children (`unloaded`): opening one asks
 * for them, and a stand-in for the stock list answers after a moment. Wheels fails on its first
 * ask, to show the failed row and Try again; Tyres and tubes turns out to hold nothing.
 */

const glyph = (d: string) => (
    <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={2}
        strokeLinecap="round"
    >
        <path d={d} />
    </svg>
);
const inboxIcon = glyph('M4 13h4l2 3h4l2-3h4M4 13l2-8h12l2 8v6H4v-6Z');
const draftIcon = glyph('M14 6l4 4-8 8H6v-4l8-8Z');
const sentIcon = glyph('M4 12l16-8-6 16-3-7-7-1Z');
const trashIcon = glyph('M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13');

const folder = (key: string) => hrefFor(`/tree-nav?folder=${key}`);

const desk: TreeNavRow[] = [
    { key: 'inbox', label: 'Inbox', to: folder('inbox'), icon: inboxIcon, count: 12, strong: true },
    { key: 'drafts', label: 'Drafts', to: folder('drafts'), icon: draftIcon, count: 2 },
    { key: 'sent', label: 'Sent', to: folder('sent'), icon: sentIcon },
    { key: 'suppliers', label: 'Suppliers', to: folder('suppliers') },
    {
        key: 'tyres',
        parentKey: 'suppliers',
        label: 'Tyres and inner tubes',
        to: folder('tyres'),
        count: 3,
        countTone: 'danger',
    },
    { key: 'chains', parentKey: 'suppliers', label: 'Chains', to: folder('chains'), count: 1 },
    { key: 'gears', parentKey: 'chains', label: 'Gear cables', to: folder('gears') },
    { key: 'customers', label: 'Customers', to: folder('customers') },
    { key: 'pickups', parentKey: 'customers', label: 'Pick-ups', to: folder('pickups'), count: 5 },
    { key: 'trash', label: 'Trash', icon: trashIcon },
];

const bench: TreeNavRow[] = [
    { key: 'bench-inbox', label: 'Inbox', to: folder('bench-inbox'), icon: inboxIcon, count: 4 },
    { key: 'bench-notes', label: 'Bench notes', to: folder('bench-notes') },
    {
        key: 'bench-parts',
        parentKey: 'bench-notes',
        label: 'Parts to order',
        to: folder('bench-parts'),
    },
];

const states: TreeNavRow[] = [
    { key: 'archive', label: 'Archive', to: folder('archive'), count: 240 },
    { key: 'old', parentKey: 'archive', label: 'Last season', to: folder('old'), count: 180 },
    { key: 'locked', label: 'Shared with the front desk', to: folder('locked'), disabled: true },
    { key: 'returns', label: 'Returns', to: folder('returns') },
    { key: 'trash-2', label: 'Trash', icon: trashIcon },
];

/** How long the stand-in stock list takes to answer a move. */
const SHELF_ANSWER_MS = 400;
/** What each shelf holds, shown at its row's end. */
const stock: Record<string, string> = {
    'shelf-brakes': '14',
    'shelf-chains': '6',
    'shelf-spokes': 'Inactive',
    'shelf-solvents': '3',
};

const shelfStart: TreeNavRow[] = [
    { key: 'shelf-parts', label: 'Parts', to: folder('shelf-parts') },
    {
        key: 'shelf-brakes',
        parentKey: 'shelf-parts',
        label: 'Brake pads',
        to: folder('shelf-brakes'),
    },
    { key: 'shelf-chains', parentKey: 'shelf-parts', label: 'Chains', to: folder('shelf-chains') },
    { key: 'shelf-tools', label: 'Tools', to: folder('shelf-tools') },
    {
        key: 'shelf-spokes',
        parentKey: 'shelf-tools',
        label: 'Spoke keys',
        to: folder('shelf-spokes'),
    },
    { key: 'shelf-tyres', label: 'Tyres', to: folder('shelf-tyres') },
    { key: 'shelf-cabinet', label: 'Locked cabinet', to: folder('shelf-cabinet') },
    {
        key: 'shelf-solvents',
        parentKey: 'shelf-cabinet',
        label: 'Solvents',
        to: folder('shelf-solvents'),
    },
    { key: 'shelf-returns', label: 'Returns, locked', to: folder('shelf-returns'), disabled: true },
];

/** The stock list's answers, by folder: what a folder holds once it is asked. */
const STOCK: Record<string, TreeNavRow[]> = {
    'store-brakes': [
        { key: 'store-pads', parentKey: 'store-brakes', label: 'Brake pads' },
        { key: 'store-discs', parentKey: 'store-brakes', label: 'Discs' },
        { key: 'store-cables', parentKey: 'store-brakes', label: 'Brake cables' },
    ],
    'store-wheels': [
        { key: 'store-rims', parentKey: 'store-wheels', label: 'Rims' },
        { key: 'store-hubs', parentKey: 'store-wheels', label: 'Hubs', unloaded: true },
    ],
    'store-hubs': [{ key: 'store-bearings', parentKey: 'store-hubs', label: 'Hub bearings' }],
    'store-tyres': [],
};
const storeStart: TreeNavRow[] = [
    { key: 'store-brakes', label: 'Brakes', unloaded: true },
    { key: 'store-drivetrain', label: 'Drivetrain' },
    { key: 'store-chains', parentKey: 'store-drivetrain', label: 'Chains' },
    { key: 'store-wheels', label: 'Wheels', unloaded: true, count: 3 },
    { key: 'store-tyres', label: 'Tyres and tubes', unloaded: true },
];

export function TreeNavView() {
    const [deskOpen, setDeskOpen] = useState<string[]>(['suppliers']);
    const [railOpen, setRailOpen] = useState<string[]>([]);
    const [selected, setSelected] = useState('none yet');
    const [menuNote, setMenuNote] = useState('none yet');
    const [benchShut, setBenchShut] = useState(false);
    const [subject, setSubject] = useState('Your bicycle is ready');
    const [statesOpen, setStatesOpen] = useState<string[]>([]);
    const [dropped, setDropped] = useState('nothing yet');
    const [shelf, setShelf] = useState(shelfStart);
    const [shelfOpen, setShelfOpen] = useState<string[]>(['shelf-parts']);
    const [moved, setMoved] = useState('nothing yet');
    const [store, setStore] = useState(storeStart);
    const [storeOpen, setStoreOpen] = useState<string[]>([]);
    const [asked, setAsked] = useState('nothing yet');
    /** Wheels fails once, so the failed row and its Try again can be seen. */
    const wheelsFailed = useRef(false);
    const patchStore = (key: string, change: Partial<TreeNavRow>) =>
        setStore((rows) => rows.map((row) => (row.key === key ? { ...row, ...change } : row)));
    const loadFolder = (key: string) => {
        setAsked(store.find((row) => row.key === key)?.label ?? key);
        patchStore(key, { loadError: undefined });
        setTimeout(() => {
            if (key === 'store-wheels' && !wheelsFailed.current) {
                wheelsFailed.current = true;
                patchStore(key, { loadError: 'The stock list did not answer' });
                return;
            }
            setStore((rows) => {
                const held = new Set(rows.map((row) => row.key));
                const children = (STOCK[key] ?? []).filter((row) => !held.has(row.key));
                return [...rows, ...children].map((row) =>
                    row.key === key ? { ...row, unloaded: false } : row,
                );
            });
        }, 1500);
    };
    /** The stock list's answer: the locked cabinet takes nothing and gives nothing up. */
    const move = (event: TreeNavMoveRequest) =>
        new Promise<true | string>((resolve) => {
            setTimeout(() => {
                if (
                    event.parentKey === 'shelf-cabinet' ||
                    event.from.parentKey === 'shelf-cabinet'
                ) {
                    setMoved(`${event.row.label} refused`);
                    resolve('The locked cabinet stays shut until the stocktake.');
                    return;
                }
                setShelf((rows) => {
                    const next = moveTreeNavRow(rows, event);
                    const parent =
                        next.find((row) => row.key === event.parentKey)?.label ?? 'the top';
                    setMoved(`${event.row.label} into ${parent}, at ${event.index + 1}`);
                    return next;
                });
                resolve(true);
            }, SHELF_ANSWER_MS);
        });

    const actions = (row: TreeNavRow) => [
        { label: 'Mark all read', handler: () => setMenuNote(`mark ${row.label} read`) },
        { label: 'Rename', handler: () => setMenuNote(`rename ${row.label}`) },
        { label: 'Empty', danger: true, handler: () => setMenuNote(`empty ${row.label}`) },
    ];

    return (
        <FamilyPage
            family="tree-nav"
            crumb="Structure & overlays · Tree navigation"
            title="Tree navigation"
            openStates={treeNavOpenStates}
            lead="Folders of any depth for the navigation column: a count on each row, one tab stop for
              the tree, a row menu and rows that take something dragged onto them."
            variants={
                <>
                    <DemoBlock
                        title="In a column"
                        note="A shut folder sums its own count and its children's. The tree has one tab stop;
                      the arrows walk it and open folders, and a typed letter moves to a name."
                    >
                        <div className="flex items-start gap-6">
                            <NavSidebar
                                aria-label="Mail"
                                data-testid="tree-nav-column"
                                onNavigate={followRow}
                            >
                                <TreeNavSection title="Front desk">
                                    <TreeNav
                                        rows={desk}
                                        open={deskOpen}
                                        onOpenChange={setDeskOpen}
                                        current="tyres"
                                        actions={actions}
                                        onSelect={setSelected}
                                    />
                                </TreeNavSection>
                            </NavSidebar>
                            <p className="text-muted-foreground text-sm">
                                Last row selected: {selected}. Last menu choice: {menuNote}.
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Moving folders"
                        note="Drag a folder over the upper or lower quarter of a row to place it beside that
                      row, over its middle to put it inside. From the keyboard, open the row's menu
                      (Shift+F10) and choose Move: the arrows place it, Enter drops and Escape puts
                      it back. The locked row does not move. The stock list answers each move after
                      a moment, and refuses one into or out of the locked cabinet: the folder goes
                      back and the reason is said. Each row shows its stock at its end."
                    >
                        <div className="flex items-start gap-6">
                            <NavSidebar
                                aria-label="Shelf"
                                data-testid="tree-nav-shelf"
                                onNavigate={followRow}
                            >
                                <TreeNav
                                    rows={shelf}
                                    open={shelfOpen}
                                    onOpenChange={setShelfOpen}
                                    aria-label="Shelf"
                                    movable
                                    onMove={move}
                                    rowEnd={({ row }) =>
                                        stock[row.key] ? (
                                            <Badge tone="neutral">{stock[row.key]}</Badge>
                                        ) : null
                                    }
                                />
                            </NavSidebar>
                            <p className="text-muted-foreground text-sm">Last move: {moved}.</p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Folders that load their children"
                        note="Brakes, Wheels and Tyres and tubes are not loaded yet. Opening one asks the stock
                      list, and the spinner turns until it answers. Wheels fails the first time: press
                      Try again. Tyres and tubes holds nothing and becomes a row with no children."
                    >
                        <div className="flex items-start gap-6">
                            <NavSidebar aria-label="Parts store" data-testid="tree-nav-store">
                                <TreeNav
                                    rows={store}
                                    open={storeOpen}
                                    onOpenChange={setStoreOpen}
                                    aria-label="Parts store"
                                    onLoadChildren={loadFolder}
                                />
                            </NavSidebar>
                            <p className="text-muted-foreground text-sm">
                                Last asked for: {asked}.
                            </p>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="In the rail"
                        note="The rail draws the top rows that have a glyph, with the count as a mark."
                    >
                        <NavSidebar
                            aria-label="Mail, narrow"
                            collapsed
                            data-testid="tree-nav-rail"
                            onNavigate={followRow}
                        >
                            <TreeNavSection title="Front desk">
                                <TreeNav
                                    rows={desk}
                                    open={railOpen}
                                    onOpenChange={setRailOpen}
                                    current="inbox"
                                />
                            </TreeNavSection>
                        </NavSidebar>
                    </DemoBlock>
                </>
            }
            states={
                <DemoBlock
                    title="Disabled, capped and taking a drop"
                    note="Counts past 99 read 99+. A disabled row cannot be followed or dropped on.
                      Drag the part over a row: it is marked, a shut folder opens after a moment,
                      and a drop on Trash is refused. Scrap bin below the tree is a single
                      navigation row that takes a drop too."
                >
                    <div className="flex items-start gap-6">
                        <NavSidebar
                            aria-label="Archive"
                            data-testid="tree-nav-states"
                            onNavigate={followRow}
                        >
                            <TreeNav
                                rows={states}
                                open={statesOpen}
                                onOpenChange={setStatesOpen}
                                aria-label="Archive"
                                canDrop={(row) => row.key !== 'trash-2'}
                                onDrop={({ key }) => setDropped(key)}
                            />
                            <NavItem
                                to="/tree-nav?folder=scrap"
                                canDrop={() => true}
                                onDrop={() => setDropped('scrap')}
                            >
                                Scrap bin
                            </NavItem>
                        </NavSidebar>
                        <div className="grid gap-2">
                            <span
                                draggable="true"
                                data-testid="tree-nav-chip"
                                className="border-border bg-card text-foreground w-fit cursor-grab rounded-full border px-3 py-1 text-sm"
                                onDragStart={(event) =>
                                    event.dataTransfer.setData('text/plain', 'Rim tape')
                                }
                            >
                                Rim tape
                            </span>
                            <p className="text-muted-foreground text-sm">Last drop: {dropped}</p>
                        </div>
                    </div>
                </DemoBlock>
            }
            form={
                <DemoBlock
                    title="Two mailboxes, beside the message being written"
                    note="A column is not a form control, so it sits beside the form. Each tree has its own heading; a collapsible heading shuts its tree and
                      prints the tree's sum beside its title."
                >
                    <div className="border-border flex max-w-[640px] rounded-xl border">
                        <NavSidebar
                            aria-label="Mailboxes"
                            data-testid="tree-nav-sections"
                            onNavigate={followRow}
                        >
                            <TreeNavSection title="Front desk" collapsible>
                                <TreeNav rows={desk.slice(0, 3)} current="inbox" />
                            </TreeNavSection>
                            <TreeNavSection
                                title="Bench"
                                collapsible
                                shut={benchShut}
                                onShutChange={setBenchShut}
                            >
                                <TreeNav rows={bench} />
                            </TreeNavSection>
                        </NavSidebar>
                        <form
                            className="grid flex-1 content-start gap-2 p-4"
                            onSubmit={(event) => event.preventDefault()}
                        >
                            <FormField label="Subject">
                                {({ id, describedBy }) => (
                                    <Input
                                        id={id}
                                        aria-describedby={describedBy}
                                        value={subject}
                                        onValueChange={setSubject}
                                    />
                                )}
                            </FormField>
                        </form>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`import { NavSidebar, TreeNav, TreeNavSection } from '@noix-dev/brix-react';

<NavSidebar aria-label="Mail" onNavigate={route}>
    <TreeNavSection title="Front desk" collapsible>
        <TreeNav rows={rows} open={open} onOpenChange={setOpen} current={folder}
            actions={menuFor} canDrop={accepts} onDrop={move} />
    </TreeNavSection>
</NavSidebar>

\`rows\` are flat, \`{ key, parentKey?, label, to?, count?, countTone?, strong?,
disabled?, icon?, unloaded?, loadError? }\`; a row with no \`to\` calls \`onSelect\`,
and an \`unloaded\` folder that opens calls \`onLoadChildren\` with its key.`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}

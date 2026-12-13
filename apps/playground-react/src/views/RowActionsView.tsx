import { useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    RowActions,
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
    type RowAction,
    type RowMenuAction,
} from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { repairJobs, stageLabels } from '../../../playground/src/fixtures/workshop';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { DuplicateGlyph, EditGlyph, OpenGlyph, RemoveGlyph } from '../lib/menuGlyphs';
import { pointerHighlight } from '../lib/pointerHighlight';

const jobs = repairJobs.slice(0, 4);

const densities = [
    { label: 'Comfortable', value: 'comfortable', id: 'comfortable' },
    { label: 'Normal', value: undefined, id: 'normal' },
    { label: 'Compact', value: 'compact', id: 'compact' },
    { label: 'Dense', value: 'dense', id: 'dense' },
] as const;

/** The long-list row and the first row of its panel, for the height-cap state further down. */
const LONG_ROW = 'rowact-long-row';
const LONG_FIRST = 'rowact-long-first';

/**
 * What the page hands the contrast instrument on top of the resting page. The menu draws
 * nothing until it is open, and it is portalled to `document.body`, so without these states
 * the panel (`--popover`, a different ground from the page, and in dark a lighter one) would
 * be measured as a page with no menu on it. There are five, because there are three ways the
 * menu opens and they place it differently:
 *
 * - from the kebab, which is the keyboard's way: ArrowDown on the focused kebab, with the
 *   pointer then put on the first row so the highlighted surface (wash, inset ring, switched
 *   ink) is read;
 * - from a right-click, which is the pointer's: a `contextmenu` event on the row, so the
 *   panel is anchored to a point and not to the kebab;
 * - at the window's corner: the same right-click at a point six pixels from the right and
 *   bottom edges, where the panel has to flip and shift to stay in the window. This one also
 *   **checks** where the panel landed and throws if any of it is outside the window, so a
 *   panel that overflows reads as "Not measured" with the numbers, never as a clean page;
 * - twenty-four actions at the bottom edge, where only the height cap keeps the panel in;
 * - with the **destructive** row highlighted, which is a different pairing from the first
 *   row's: at rest that row is `--destructive`, and highlighted it takes the shared
 *   `--accent-foreground` on the `--accent` wash.
 *
 * The kebab's own ArrowDown focuses the first row, which was meant to carry the highlighted
 * surface into the reading. In a pane `document.hasFocus()` is false, the `focus()` raises no
 * event, `data-highlighted` never appears, and a page would report clean with that surface
 * missing. The pointer sets the engine's highlight directly instead, and `pointerHighlight`
 * throws if the attribute is still absent.
 *
 * Every lookup happens when the state is **driven**, not when it is declared: the first walk
 * runs on mount, before anything here is captured. Each throws, naming the identifier it
 * looked for, when it is absent.
 */
const MEASURED = 'rowact-measured';
const rowId = `${MEASURED}-row`;
const kebabId = `${MEASURED}-kebab`;
const surfaceId = `${MEASURED}-open`;

const byTestid = (id: string): HTMLElement | null =>
    document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

/** The engine mounts its content a tick or two after the open; wait for it, briefly. */
async function until(present: boolean, id: string = surfaceId): Promise<void> {
    for (let tries = 0; tries < 30 && (byTestid(id) !== null) !== present; tries += 1) {
        await new Promise((resolve) => setTimeout(resolve, 10));
    }
}

function need(id: string): HTMLElement {
    const found = byTestid(id);
    if (found === null) {
        throw new Error(`no element with data-testid "${id}" on the page`);
    }
    return found;
}

function rightClickAt(x: number, y: number, row: string = rowId): void {
    need(row).dispatchEvent(
        new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y,
        }),
    );
}

async function closeMenu(id: string = surfaceId): Promise<void> {
    const row = byTestid(id);
    if (row === null) {
        return;
    }
    row.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
    );
    await until(false, id);
}

async function expectOpen(how: string, id: string = surfaceId): Promise<void> {
    await until(true, id);
    if (byTestid(id) === null) {
        throw new Error(`no menu row with data-testid "${id}" on the page after ${how}`);
    }
}

/**
 * The open panel, refused rather than guessed at when there is none. The caller waits first:
 * the engine positions the panel a frame after it mounts.
 */
function openPanel(where: string): HTMLElement {
    const panel = document.querySelector<HTMLElement>('[role="menu"]');
    if (panel === null) {
        throw new Error(`no [role="menu"] panel on the page ${where}`);
    }
    return panel;
}

function refuseIfOutside(panel: HTMLElement, what: string): void {
    const box = panel.getBoundingClientRect();
    const inside =
        box.left >= 0 &&
        box.top >= 0 &&
        box.right <= window.innerWidth &&
        box.bottom <= window.innerHeight;
    if (!inside) {
        throw new Error(
            `${what}: left ${box.left}, top ${box.top}, right ${box.right} of ${window.innerWidth}, bottom ${box.bottom} of ${window.innerHeight}`,
        );
    }
}

const EDGE = 6;

async function openFromKebab(): Promise<void> {
    const kebab = need(kebabId);
    kebab.focus({ preventScroll: true });
    kebab.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }),
    );
    await expectOpen('ArrowDown on the kebab');
}

const openStates: OpenState[] = [
    {
        name: 'the menu open from the kebab, the first row highlighted',
        open: async () => {
            await openFromKebab();
            await pointerHighlight(need(surfaceId), 'data-highlighted', 'the first menu row');
        },
        close: closeMenu,
    },
    {
        name: 'the menu open from a right-click',
        open: async () => {
            const box = need(rowId).getBoundingClientRect();
            rightClickAt(box.left + 24, box.top + box.height / 2);
            await expectOpen('a right-click on the row');
        },
        close: closeMenu,
    },
    {
        name: 'the menu open at the window corner',
        open: async () => {
            rightClickAt(window.innerWidth - EDGE, window.innerHeight - EDGE);
            await expectOpen('a right-click at the window corner');
            // The engine positions on a frame after it mounts.
            await new Promise((resolve) => setTimeout(resolve, 100));
            refuseIfOutside(
                openPanel('at the window corner'),
                'the menu overflows the window at the corner',
            );
        },
        close: closeMenu,
    },
    {
        // The height cap's own state, and the only one where a missing cap is visible: the cap
        // is `max-h-(--reka-dropdown-menu-content-available-height)` in `menu/menuClasses.ts`,
        // and twenty-four rows is taller than any window this page is read in, so without it
        // the panel runs past the bottom edge with body scroll locked behind it. The corner
        // state above cannot catch that: three rows fit anywhere.
        name: 'a menu of twenty-four actions, opened at the bottom edge',
        open: async () => {
            rightClickAt(240, window.innerHeight - EDGE, LONG_ROW);
            await expectOpen('a right-click at the bottom edge', LONG_FIRST);
            await new Promise((resolve) => setTimeout(resolve, 100));
            const panel = openPanel('at the bottom edge with twenty-four actions');
            refuseIfOutside(panel, 'the capped menu still overflows the window');
            // The cap is only doing anything if the content is taller than the panel. A panel
            // that holds all twenty-four rows is one that was never capped, and then the figures
            // below it describe a surface half of which is off the screen.
            if (panel.scrollHeight <= panel.clientHeight) {
                throw new Error(
                    `the menu of twenty-four actions is not scrolling: ${panel.scrollHeight}px of rows in a ${panel.clientHeight}px panel, window ${window.innerHeight}px`,
                );
            }
        },
        close: () => closeMenu(LONG_FIRST),
    },
    {
        name: 'the menu open, the destructive row highlighted',
        open: async () => {
            await openFromKebab();
            await pointerHighlight(
                need(`${surfaceId}-danger`),
                'data-highlighted',
                'the destructive menu row "Cancel job"',
            );
        },
        close: closeMenu,
    },
];

/** The stress case on screen: the same right-click, sent to the window's corner on demand. */
function openAtCorner(): void {
    const row = document.querySelector<HTMLElement>('[data-testid="rowact-corner-row"]');
    row?.dispatchEvent(
        new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: window.innerWidth - EDGE,
            clientY: window.innerHeight - EDGE,
        }),
    );
}

/** The height cap on screen: twenty-four actions, opened six pixels above the bottom edge. */
function openLongAtBottom(): void {
    const row = document.querySelector<HTMLElement>(`[data-testid="${LONG_ROW}"]`);
    row?.dispatchEvent(
        new MouseEvent('contextmenu', {
            bubbles: true,
            cancelable: true,
            clientX: 240,
            clientY: window.innerHeight - EDGE,
        }),
    );
}

export function RowActionsView() {
    const [done, setDone] = useState('nothing yet');
    // Actions with a glyph before the label, and a row whose link keeps the browser's own menu.
    const withIcons: RowAction[] = [
        { label: 'Open job', handler: () => setDone('open W-1044'), icon: OpenGlyph },
        { label: 'Edit', handler: () => setDone('edit W-1044'), icon: EditGlyph },
        { label: 'Duplicate', handler: () => setDone('duplicate W-1044'), icon: DuplicateGlyph },
        {
            label: 'Delete job',
            handler: () => setDone('delete W-1044'),
            danger: true,
            icon: RemoveGlyph,
        },
    ];

    function actionsFor(id: string, testid?: string): RowAction[] {
        return [
            { label: 'Open job', handler: () => setDone(`open ${id}`), testid },
            { label: 'Reassign', handler: () => setDone(`reassign ${id}`) },
            {
                label: 'Cancel job',
                handler: () => setDone(`cancel ${id}`),
                danger: true,
                // Named only in the menu the open states drive, so one of them can put the
                // pointer on the destructive row: its highlighted ink is the one colour decision
                // on this family that was taken on a computed figure rather than a reading.
                testid: testid === undefined ? undefined : `${testid}-danger`,
            },
        ];
    }

    // A disabled row keeps its place so the hint can say why; the danger one is the last row.
    const guarded: RowAction[] = [
        { label: 'Open job', handler: () => setDone('open W-1042') },
        {
            label: 'Reassign',
            handler: () => setDone('reassign W-1042'),
            disabled: true,
            hint: 'Only the workshop lead reassigns a job',
        },
        {
            label: 'Delete job',
            handler: () => setDone('delete W-1042'),
            danger: true,
            disabled: true,
            hint: 'A job with parts on it cannot be deleted',
        },
        { label: 'Cancel job', handler: () => setDone('cancel W-1042'), danger: true },
    ];

    /**
     * More actions than a short window has room for. Twenty-four rows at 12.5px with the row
     * padding is roughly 900px of content, taller than any window this demo is looked at in, so
     * the panel has to cap itself and scroll rather than run off the screen. Opened from a
     * right-click six pixels above the bottom edge, where the whole list is below the cursor
     * and flipping cannot help.
     */
    /** The route a link row handed over: this page shows it rather than leaving. */
    const [lastRoute, setLastRoute] = useState('none yet');

    // Three kinds of link next to a command: a page of this application, which `onNavigate`
    // routes, a file to save and another site in a new tab, which are the browser's.
    const linked: RowMenuAction[] = [
        { label: 'Mark as ready', handler: () => setDone('ready W-1042') },
        { label: 'Open job card', href: '/jobs/w-1042' },
        { label: 'Download invoice', href: '/invoices/w-1042.pdf', download: true },
        { label: 'Parts supplier', href: 'https://parts.example.test/w-1042', target: '_blank' },
    ];

    const longActions: RowAction[] = Array.from({ length: 24 }, (_, index) => ({
        label: `Spoke ${index + 1}, true and tension`,
        handler: () => setDone(`spoke ${index + 1}`),
        testid: index === 0 ? LONG_FIRST : undefined,
    }));

    return (
        <FamilyPage
            family="row-actions"
            crumb="Structure & overlays · Row actions"
            title="Row actions"
            openStates={openStates}
            lead="One row of a listing with its actions in two places that open the same menu: a
              right-click anywhere on the row opens it at the cursor, and a visible kebab at the
              row's end opens it under itself. The arrow keys move between actions and stop at the
              ends, Enter chooses, Escape closes and returns to the kebab. It only calls the handler
              of the action chosen."
            variants={
                <>
                    <DemoBlock
                        title="A listing, with both ways in"
                        note="Right-click a row, or press its kebab. The panel is `--popover`; the row under
                      focus takes a wash and an inset ring; the destructive action is red at rest and takes
                      the ordinary ink while highlighted. The last action chosen is shown below."
                    >
                        <Card>
                            <CardContent>
                                {jobs.map((job, index) => (
                                    <RowActions
                                        key={job.id}
                                        actions={actionsFor(
                                            job.id,
                                            index === 0 ? surfaceId : undefined,
                                        )}
                                        data-testid={index === 0 ? rowId : undefined}
                                        kebabTestid={index === 0 ? kebabId : `kebab-${job.id}`}
                                    >
                                        <span className="w-20 text-sm font-medium">{job.id}</span>
                                        <span className="text-sm">{job.bike}</span>
                                        <span className="text-muted-foreground text-xs">
                                            {stageLabels[job.stage]}
                                        </span>
                                    </RowActions>
                                ))}
                            </CardContent>
                        </Card>
                        <p className="text-muted-foreground mt-2 text-sm">
                            Chosen: <b className="text-foreground">{done}</b>
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="Link actions"
                        note="An action with an `href` is a link row: the same menu row over a real
                          anchor. Open job card is a page of this application and is handed to
                          `onNavigate`, which this page shows below instead of routing; Download
                          invoice saves a file and Parts supplier opens another site in a new tab,
                          and both are the browser's. A modified or middle press on any of them is
                          the browser's too: open in a new tab, copy the link."
                    >
                        <Card>
                            <CardContent>
                                <RowActions
                                    actions={linked}
                                    kebabTestid="kebab-linked"
                                    onNavigate={(to, event) => {
                                        event.preventDefault();
                                        setLastRoute(to);
                                    }}
                                >
                                    <span className="w-20 text-sm font-medium">W-1042</span>
                                    <span className="text-sm">Gravel 700c, frame 54</span>
                                </RowActions>
                            </CardContent>
                        </Card>
                        <p className="text-muted-foreground mt-2 text-sm">
                            Last route: <b className="text-foreground">{lastRoute}</b>
                        </p>
                    </DemoBlock>
                    <DemoBlock
                        title="A kebab with its tooltip"
                        note="`kebabTooltip` shows the kebab's name on hover and on keyboard focus, and
                          the tooltip names the kebab in place of its `aria-label`, so it is read once."
                    >
                        <Card>
                            <CardContent>
                                <RowActions
                                    actions={actionsFor('W-1045')}
                                    kebabTestid="kebab-tooltip"
                                    menuLabel="Actions for W-1045"
                                    kebabTooltip
                                >
                                    <span className="w-20 text-sm font-medium">W-1045</span>
                                    <span className="text-sm">Folding bike, hinge check</span>
                                </RowActions>
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Icons, the browser's own menu and the second right-click"
                        note="An action's `icon` is drawn before its label. A right-click on the quote
                          link, or on selected text, keeps the browser's own menu; anywhere else on
                          the row opens the row's. With a menu open, a right-click on the other row
                          switches to its menu in one gesture."
                    >
                        <Card>
                            <CardContent>
                                <RowActions actions={withIcons} kebabTestid="kebab-icons">
                                    <span className="w-20 text-sm font-medium">W-1044</span>
                                    <span className="text-sm">
                                        Hannah Voss,{' '}
                                        <a className="underline" href="#quote-0388">
                                            quote 0388
                                        </a>
                                    </span>
                                </RowActions>
                                <RowActions actions={withIcons} kebabTestid="kebab-icons-2">
                                    <span className="w-20 text-sm font-medium">W-1045</span>
                                    <span className="text-sm">Pavel Idris, wheel true, rear</span>
                                </RowActions>
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Disabled actions, with their hint"
                        note="A disabled action stays on the page and says why on the row itself, referenced
                      by `aria-describedby` — it was a `title`, and a tooltip on a row that is never
                      focusable reaches a pointer and nobody else. Focus and the arrow keys step
                      over it, and choosing it does nothing and leaves the menu open. A disabled
                      action takes the recipe's `opacity-50` and no ink of its own, danger
                      included: an ink on top of that opacity halved the label against the panel."
                    >
                        <Card>
                            <CardContent>
                                <RowActions actions={guarded} kebabTestid="kebab-guarded">
                                    <span className="w-20 text-sm font-medium">W-1042</span>
                                    <span className="text-sm">Gravel 700c, frame 54</span>
                                </RowActions>
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="At the edge of the window, and inside a card that clips"
                        note="The menu flips above the cursor and shifts left when it would leave the window.
                      The button sends a right-click to a point six pixels from the right and bottom
                      edges, which is a real edge of this window. The card clips what overflows
                      it, and the menu is not clipped, because it is drawn on the page and not inside
                      the card. The second row replaces the glyph through the `kebabIcon` prop."
                    >
                        <div className="grid gap-4">
                            <div>
                                <Button variant="outline" size="sm" onClick={openAtCorner}>
                                    Right-click at the window&apos;s corner
                                </Button>
                            </div>
                            <Card className="w-96 overflow-hidden">
                                <CardContent>
                                    <RowActions
                                        actions={actionsFor('W-1042')}
                                        data-testid="rowact-corner-row"
                                        kebabTestid="kebab-corner"
                                    >
                                        <span className="text-sm font-medium">W-1042</span>
                                    </RowActions>
                                    <RowActions
                                        actions={actionsFor('W-1043')}
                                        kebabTestid="kebab-own"
                                        kebabIcon={<span aria-hidden="true">…</span>}
                                    >
                                        <span className="text-sm font-medium">W-1043</span>
                                    </RowActions>
                                </CardContent>
                            </Card>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="More actions than the window has room for"
                        note="Twenty-four actions, opened six pixels above the bottom edge, where flipping the
                      panel cannot help. The panel caps itself at the height the engine leaves it and
                      scrolls inside that cap: `overflow-y-auto` alone would let it grow to its
                      content and run off the screen, with the modal menu holding body scroll behind
                      it, so the rows past the edge would be unreachable by pointer and by keyboard
                      alike. Make the window short to see the cap bite harder."
                    >
                        <div className="grid gap-4">
                            <div>
                                <Button variant="outline" size="sm" onClick={openLongAtBottom}>
                                    Right-click at the window&apos;s bottom edge
                                </Button>
                            </div>
                            <Card className="max-w-xl">
                                <CardContent>
                                    <RowActions
                                        actions={longActions}
                                        data-testid={LONG_ROW}
                                        kebabTestid="kebab-long"
                                    >
                                        <span className="w-20 text-sm font-medium">W-1051</span>
                                        <span className="text-sm">Wheel rebuild, 24 spokes</span>
                                    </RowActions>
                                </CardContent>
                            </Card>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Row height at the four table densities"
                        note="A row of text alone beside a row holding a menu, at each density. The menu's row
                      brings the padding of a list row with it (10px above and below), and the two
                      denser settings take it out inside a table cell; comfortable and normal keep
                      it, so a row with a menu is 63, 55, 30 and 22px high, roomiest first. Each
                      table sits under its own `data-brix-table-density`; the page owner's setting
                      is on the document and reaches the normal one too."
                    >
                        <div className="grid gap-4">
                            {densities.map((density) => (
                                <div key={density.id} data-brix-table-density={density.value}>
                                    <p className="text-muted-foreground mb-1 text-xs">
                                        {density.label}
                                    </p>
                                    <Table containerClass="border-border rounded-lg border">
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Tag</TableHead>
                                                <TableHead>Service</TableHead>
                                                <TableHead className="w-12" />
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            <TableRow
                                                data-testid={`rowact-height-${density.id}-text`}
                                            >
                                                <TableCell className="font-medium">
                                                    W-1042
                                                </TableCell>
                                                <TableCell>Drivetrain overhaul</TableCell>
                                                <TableCell />
                                            </TableRow>
                                            <TableRow
                                                data-testid={`rowact-height-${density.id}-menu`}
                                            >
                                                <TableCell className="font-medium">
                                                    W-1043
                                                </TableCell>
                                                <TableCell>Rear derailleur, new</TableCell>
                                                <TableCell>
                                                    <RowActions
                                                        actions={actionsFor('W-1043')}
                                                        kebabTestid={`kebab-height-${density.id}`}
                                                    />
                                                </TableCell>
                                            </TableRow>
                                        </TableBody>
                                    </Table>
                                </div>
                            ))}
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="As the lines of a form"
                    note="The parts on a job, each with its own actions, as part of a form section. The
                      rows share the section's card."
                >
                    <div className="max-w-xl">
                        {jobs[0]?.parts.map((line) => (
                            <RowActions
                                key={line.sku}
                                actions={[
                                    {
                                        label: 'Change quantity',
                                        handler: () => setDone(`edit ${line.sku}`),
                                    },
                                    {
                                        label: 'Remove part',
                                        handler: () => setDone(`remove ${line.sku}`),
                                        danger: true,
                                    },
                                ]}
                                kebabTestid={`kebab-${line.sku}`}
                            >
                                <span className="text-sm font-medium">{line.sku}</span>
                                <span className="text-muted-foreground text-sm">
                                    × {line.quantity}
                                </span>
                            </RowActions>
                        ))}
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`<RowActions
  actions={[
    { label: 'Open job', handler: open },
    { label: 'Cancel job', handler: cancel, danger: true },
  ]}
>
  W-1042 Gravel 700c
</RowActions>`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}

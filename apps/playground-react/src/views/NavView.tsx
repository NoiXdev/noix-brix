import { useState } from 'react';
import {
    Button,
    FormField,
    IdleTimer,
    Input,
    NavGroup,
    NavItem,
    NavMenuButton,
    NavSection,
    NavSidebar,
    NavTabBar,
    FrameSidebar,
    UserMenu,
} from '@noix-dev/brix-react';
import type { NavNode } from '@noix-dev/brix-react';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import { basedNodes, followRow, hrefFor } from '../lib/navigation';
import type { OpenState } from '../../../playground/src/lib/measureContrast';
import { appears, goes, need, until } from '../../../playground/src/lib/mediaDrive';

/**
 * The navigation family's page: the three widths, both doors, the depths, the accent inside a
 * band, and the two surfaces that are not on the page until something opens them. The Vue page's
 * blocks, in its order, with its menu, its glyphs and its declared states.
 *
 * WHY SO MUCH OF IT IS A FLEX ROW. The record pins `.side { flex: 0 0 216px }`, and a column
 * beside content wider than the remainder is the case `w-54` alone gets wrong — `navClasses.ts`
 * carries the figure it was measured at before `shrink-0` was added, 17px in a 420px row. That
 * reading is the package's; what this page owes is the layout it can be taken in, because a page
 * that drew the column on its own would keep the defect out of sight. So the columns whose width
 * is worth reading sit in a flex row beside a pane whose content does not shrink.
 *
 * WHAT THE CONTRAST PANEL WILL SAY ABOUT A SHUT GROUP, so a reader does not take it for a
 * defect: a shut group keeps its rows MOUNTED and hidden, because that is how it knows which page
 * it holds and how the rail's row keeps naming it. The walk reads a hidden element, gets no
 * reading for it, and prints it under "No reading … That is not a pass". Every such line on this
 * page is a row inside a shut group, and there is nothing behind it to paint: the ink that carries
 * the cue is on the group's own row, which IS read.
 *
 * THE LINKS. The package imports no router, so every column here hands its rows to this
 * application's own navigation through `onNavigate`, as the Vue page's rows reach its router.
 * Where a row names a page this playground does not have, the shell sends the reader to its start
 * page. A row's `to` is its `href` verbatim, so every `to` and `current` here carries the base
 * path the application is served under (`hrefFor`, `basedNodes`), and `followRow` takes it off
 * again: without it, a middle press on a row under `/react/` would leave this playground.
 */

/**
 * A row in the rail is its icon alone, so every row that can reach depth 0 has one. One
 * component per glyph, built from the record's own paths.
 */
const glyph = (d: string) =>
    function Glyph() {
        return (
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
    };
const OverviewIcon = glyph('M4 13h6V4H4v9Zm10 7h6V9h-6v11ZM4 20h6v-4H4v4Zm10-13h6V4h-6v3Z');
const CatalogIcon = glyph('M4 6h16M4 12h16M4 18h10');
const UsersIcon = glyph('M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20c0-4 3-6 7-6s7 2 7 6');
const SettingsIcon = glyph('M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8');
/** The footer column's glyphs: a rail prints no labels, so its rows and its footer row need one. */
const JobIcon = glyph('M14 6l4 4-8 8H6v-4l8-8Z');
const SignOutIcon = glyph('M10 4H5v16h5M14 8l4 4-4 4M18 12H9');
/** The counted column's glyphs. */
const TodayIcon = glyph('M4 6h16v14H4zM4 10h16M9 3v4M15 3v4');
const CustomerIcon = glyph('M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M5 20c0-4 3-6 7-6s7 2 7 6');
const MessageIcon = glyph('M4 5h16v11H8l-4 4V5Z');
const PartIcon = glyph('M4 8l8-4 8 4-8 4-8-4ZM4 8v8l8 4 8-4V8');
const PriceIcon = glyph('M4 4h8l8 8-8 8-8-8V4ZM8 8h.01');
const HoursIcon = glyph('M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 8v4l3 2');

/**
 * The menu the page draws, FOUR levels deep: a band, rows, a group, a group inside it, and one
 * inside that. The same array feeds the object door and the rail, so the two cannot drift apart.
 *
 * The fourth level is here for one reading nothing had taken. The indent steps 22px, 15px and
 * then CLAMPS at 13px for the third level and every one after (`navKidsClass`), and the spec's
 * anti-goal for it — "a fourth level as an unreadable sliver, about 90px into a 216px column" —
 * is a claim about what is DRAWN, so the clamp has to be in a browser to be measured.
 */
const items: NavNode[] = basedNodes([
    {
        section: 'Workshop',
        accent: 'teal',
        children: [
            { label: 'Overview', to: '/overview', icon: <OverviewIcon /> },
            {
                label: 'Catalog',
                icon: <CatalogIcon />,
                children: [
                    { label: 'Manufacturers', to: '/manufacturers' },
                    {
                        label: 'Assemblies',
                        children: [
                            {
                                label: 'Wheels',
                                children: [
                                    { label: 'Rims', to: '/rims' },
                                    { label: 'Spokes', to: '/spokes' },
                                ],
                            },
                            { label: 'Drivetrain', to: '/drivetrain' },
                        ],
                    },
                    { label: 'Price lists', to: '/price-lists' },
                ],
            },
        ],
    },
    {
        section: 'Administration',
        children: [
            { label: 'Users', to: '/users', icon: <UsersIcon /> },
            { label: 'Settings', to: '/settings', icon: <SettingsIcon /> },
        ],
    },
]);

const accents = ['teal', 'amber', 'indigo'];

const RAIL = 'nav-rail';
const DRAWER = 'nav-drawer';
const PHONE_DRAWER = 'nav-phone-drawer';

/** Every flyout panel in the document, outermost first: the chain, as deep as it stands. */
function flyouts(): HTMLElement[] {
    return [...document.querySelectorAll<HTMLElement>('[data-slot="nav-flyout"]')];
}

/**
 * Presses a group's row and waits for the chain to stand `depth` panels deep, returning the
 * innermost. A press is intent already stated, so it waits for none of the pointer delays.
 */
async function pressFor(row: HTMLElement, depth: number, what: string): Promise<HTMLElement> {
    row.click();
    if (!(await until(() => flyouts().length >= depth))) {
        throw new Error(`${what} left the chain ${flyouts().length} panels deep, not ${depth}`);
    }

    return flyouts()[depth - 1]!;
}

/**
 * The phone tab bar (stage 19's approved page, T2): four destinations and More, whose sheet holds
 * the rest. Each scene is a 375px phone drawn by `FrameSidebar`, whose `tabBar` keeps the bar in
 * the frame's flow, and `hideFrom` is `null` so the bar is drawn at the playground's width.
 */
const BoxIcon = glyph('M4 8l8-4 8 4v8l-8 4-8-4V8ZM4 8l8 4 8-4M12 12v8');
const BookingIcon = glyph('M4 6h16v14H4zM4 10h16M9 3v4M15 3v4');
const tabBar = (customers = 'Customers'): NavNode[] =>
    basedNodes([
        { label: 'Bench', to: '/bench', icon: <JobIcon />, count: 12 },
        { label: 'Parts', to: '/parts', icon: <BoxIcon /> },
        {
            label: 'Bookings',
            to: '/bookings',
            icon: <BookingIcon />,
            count: 3,
            countTone: 'danger',
        },
        { label: customers, to: '/customers', icon: <CustomerIcon /> },
    ]);
const tabMore: NavNode[] = basedNodes([
    {
        section: 'Workshop',
        children: [
            { label: 'Vans', to: '/vans', icon: <OverviewIcon /> },
            { label: 'Invoices', to: '/invoices', icon: <PriceIcon />, count: 5 },
            { label: 'Reports', to: '/reports', icon: <CatalogIcon /> },
        ],
    },
    {
        section: 'Account',
        children: [
            { label: 'Profile', to: '/profile', icon: <UsersIcon /> },
            { label: 'Settings', to: '/settings', icon: <SettingsIcon /> },
            { label: 'Sign out', to: '/sign-out', icon: <SignOutIcon /> },
        ],
    },
]);
const TAB_BAR = 'nav-tab-bar-rest';
const TAB_SCENES = [
    { id: TAB_BAR, current: '/bench', touch: false, label: 'At rest' },
    {
        id: 'nav-tab-bar-sheet',
        current: '/invoices',
        touch: false,
        label: 'Current page in the sheet',
    },
    { id: 'nav-tab-bar-touch', current: '/parts', touch: true, label: 'Touch size, a long label' },
];
const tabSheet = () => document.querySelector<HTMLElement>('[data-slot="nav-tab-sheet"]');

/**
 * The two surfaces this family draws that are not on the page at rest, and both of them carry a
 * ground no resting element on this page has: the flyout's rows sit on `--popover` (a *lighter*
 * ground than the page in dark mode), and the drawer's column sits on `--sidebar` over a scrim.
 *
 * Each looks its surface up when it is DRIVEN and throws, naming what it pressed, when the
 * surface is absent: a state that quietly opened nothing would have the walk read the resting
 * page, label it with this state's name and publish it clean.
 *
 * The drawer's state is the view's, out of reach of a module-level list, so the drawer opens by
 * the page's own button and closes by Escape, the dismissal it documents.
 */
const openStates: OpenState[] = [
    {
        name: "the rail's cascade, two links deep",
        open: async () => {
            if (flyouts().length > 0) {
                throw new Error('a flyout was already open: a state was left open');
            }
            const rail = need(RAIL);
            const row = rail.querySelector<HTMLElement>('[data-slot="nav-group-trigger"]');
            if (!row) throw new Error('no group row in the rail to open the cascade from');
            const first = await pressFor(row, 1, "the rail's group row");
            const inner = first.querySelector<HTMLElement>('[data-slot="nav-group-trigger"]');
            if (!inner) throw new Error('no group row in the first panel to open the second from');
            const second = await pressFor(inner, 2, "the first panel's group row");
            // The ground this state exists for: the second panel is portalled to the end of the
            // body, so it is a sibling of the panel whose row opened it and is drawn OVER it.
            if (first.contains(second)) {
                throw new Error('the second panel is inside the first, not beside it');
            }
        },
        close: async () => {
            const open = flyouts();
            if (open.length === 0) return;
            // Escape on the innermost panel: dismissal is the chain's, from its root.
            open[open.length - 1]!.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            if (!(await until(() => flyouts().length === 0))) {
                throw new Error(`${flyouts().length} panels are still open after Escape`);
            }
        },
    },
    {
        name: 'the complete drawer, from the menu button',
        open: async () => {
            if (document.querySelector(`[data-testid="${PHONE_DRAWER}"]`)) {
                throw new Error('the complete drawer was already open');
            }
            need('menu-button').click();
            await appears(PHONE_DRAWER, 'opening the complete drawer');
        },
        close: async () => {
            need(PHONE_DRAWER).dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await goes(PHONE_DRAWER, 'closing the complete drawer');
        },
    },
    {
        name: 'the drawer over the page',
        open: async () => {
            if (document.querySelector(`[data-testid="${DRAWER}"]`)) {
                throw new Error('the drawer was already open');
            }
            need('drawer-open').click();
            await appears(DRAWER, 'opening the drawer');
        },
        close: async () => {
            // The drawer has no close button of its own: Escape is one of its two dismissals.
            need(DRAWER).dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            await goes(DRAWER, 'closing the drawer');
        },
    },
    {
        name: "the tab bar's More sheet",
        open: async () => {
            if (tabSheet()) throw new Error('the More sheet was already open');
            const more = need(TAB_BAR).querySelector<HTMLElement>('[data-slot="nav-tab-more"]');
            if (!more) throw new Error('no More entry in the tab bar');
            more.click();
            if (!(await until(() => tabSheet() !== null))) {
                throw new Error('no More sheet after pressing More');
            }
        },
        close: async () => {
            const sheet = tabSheet();
            if (!sheet) return;
            sheet.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            if (!(await until(() => tabSheet() === null))) {
                throw new Error('the More sheet is still open after Escape');
            }
        },
    },
];

/**
 * The workshop column with counts: a neutral count on the current row, a neutral one on a resting
 * row, a danger count up to nine (the rail draws it as a number), and a danger count capped at 99
 * whose hidden text is the real number (the rail draws it as a dot).
 */
const counted: NavNode[] = basedNodes([
    { label: 'Today', to: '/today', icon: <TodayIcon /> },
    { label: 'Jobs', to: '/jobs', icon: <JobIcon />, count: 12, countLabel: '12 open' },
    { label: 'Customers', to: '/customers', icon: <CustomerIcon />, count: 4 },
    {
        label: 'Messages',
        to: '/messages',
        icon: <MessageIcon />,
        count: 3,
        countTone: 'danger',
        countLabel: '3 unread',
    },
    {
        section: 'Shelf',
        children: [
            {
                label: 'Parts',
                to: '/parts',
                icon: <PartIcon />,
                count: 120,
                countTone: 'danger',
                countLabel: '120 to reorder',
            },
            { label: 'Price list', to: '/price-list', icon: <PriceIcon /> },
            { label: 'Opening hours', to: '/opening-hours', icon: <HoursIcon /> },
        ],
    },
]);

/** Thirty repair jobs, more than the footer column's height holds, so its rows scroll. */
const jobRows: NavNode[] = basedNodes([
    {
        section: 'Repair jobs',
        children: Array.from({ length: 30 }, (_, index) => ({
            label: `Job #${1042 + index}`,
            to: `/jobs/${1042 + index}`,
            icon: <JobIcon />,
        })),
    },
]);

export function NavView() {
    /**
     * The markup door's open state, set to what the object door works out for itself with
     * `current="/manufacturers"`: the group that holds the current page is open, the one that
     * does not is shut. The two doors are compared row by row in the suite, and that comparison
     * means nothing unless both are in the same state.
     */
    const [catalogOpen, setCatalogOpen] = useState(true);
    const [assembliesOpen, setAssembliesOpen] = useState(false);
    const [wheelsOpen, setWheelsOpen] = useState(false);
    /** The drawer is the consumer's state (ADR 0017), so it lives here. */
    const [drawerOpen, setDrawerOpen] = useState(false);
    /** The complete drawer, opened by the menu button, and what the counted column reports. */
    const [phoneDrawerOpen, setPhoneDrawerOpen] = useState(false);
    const [waiting, setWaiting] = useState(0);
    /** The footer column's rail, so the footer can be seen shrinking with it. */
    const [footerRail, setFooterRail] = useState(false);
    /** The two rails of the band-separator demonstration, one with `top` and one without. */
    const [topSlotRail, setTopSlotRail] = useState(true);
    const [plainRail, setPlainRail] = useState(true);
    /** The shut group of the states demonstration, which names the page it holds while shut. */
    const [shutGroupOpen, setShutGroupOpen] = useState(false);
    /**
     * The open state of the three groups in the accent strip, keyed by accent. They are shut at
     * rest, which is the state the reading is of — a trigger is a button, so pressing one has to
     * do something, and a group with no owner for its `open` would be a row that does not answer.
     */
    const [accentOpen, setAccentOpen] = useState<Record<string, boolean>>({});

    return (
        <FamilyPage
            family="nav"
            crumb="Structure & overlays · Navigation"
            title="Navigation"
            lead="The navigation column in its three widths: 216px in the page, a 56px rail whose
              groups open as a flyout cascade, and a drawer over the page. It is written as
              markup or as an object, and the two draw the same menu."
            openStates={openStates}
            variants={
                <>
                    <DemoBlock
                        title="The column in the page, four levels deep"
                        note="216px, pinned with `shrink-0`: the pane beside it holds a line that does
                      not wrap, so the row is over-constrained and a column that could shrink
                      would. The indent steps 22px, 15px, 13px and then stops — the fourth level
                      is drawn here so the clamp can be read rather than argued from a class."
                    >
                        <div
                            data-testid="depths"
                            className="border-border flex max-w-[640px] overflow-hidden rounded-xl border"
                        >
                            <NavSidebar
                                aria-label="Workshop, in the page"
                                items={items}
                                current={hrefFor('/rims')}
                                onNavigate={followRow}
                            />
                            <div className="p-3">
                                <p className="text-[12.5px] font-semibold whitespace-nowrap">
                                    The content beside the column, on one line that does not wrap,
                                    so the row is over-constrained and the column has to refuse to
                                    shrink.
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    Which row is the current one is the application&apos;s call: the
                                    package imports no router and cannot know.
                                </p>
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The rail, and the cascade it opens"
                        note="56px. A group has no room to open in place, so it hands its children to a
                      panel beside the row — and a group inside that panel opens another, without
                      a limit. Rest the pointer on a row, or press it; `Escape` closes the chain
                      and `ArrowLeft` steps back one link."
                    >
                        <div className="border-border flex max-w-[640px] overflow-hidden rounded-xl border">
                            <NavSidebar
                                data-testid={RAIL}
                                aria-label="Workshop, as a rail"
                                collapsed
                                items={items}
                                current={hrefFor('/rims')}
                                onNavigate={followRow}
                            />
                            <div className="p-3">
                                <p className="text-[12.5px] font-semibold whitespace-nowrap">
                                    The content moves over; the rail keeps its 56px.
                                </p>
                                <p className="text-muted-foreground mt-1 text-xs">
                                    The rail&apos;s own row stays marked while the chain is open: it
                                    is the one standing this branch has in a column this narrow.
                                </p>
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="The drawer, over the page"
                        note="The shipped edge `Dialog` holds it, so the scrim, the focus trap and
                      dismissal are not written twice. The panel is the menu's own `w-54` capped
                      at `max-w-[85vw]`, and a drawer is always the expanded column. Narrow the
                      window to a phone width to see the cap do something. With
                      `closeOnNavigate`, following a row closes the drawer; with
                      `closeAbove` set to `md`, widening the window past 768px closes it too."
                    >
                        <div className="flex items-center gap-3">
                            <Button
                                data-testid="drawer-open"
                                size="sm"
                                onClick={() => setDrawerOpen(true)}
                            >
                                Open the drawer
                            </Button>
                            <span className="text-muted-foreground text-xs">
                                Escape, or a press on the scrim, closes it; it has no close button
                                of its own.
                            </span>
                        </div>
                        <NavSidebar
                            open={drawerOpen}
                            onOpenChange={setDrawerOpen}
                            data-testid={DRAWER}
                            aria-label="Workshop, in a drawer"
                            drawer
                            closeOnNavigate
                            closeAbove="md"
                            items={items}
                            current={hrefFor('/rims')}
                            onNavigate={followRow}
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="Counts on the rows, in the rail and on the menu button"
                        note="A count is an opaque pill at the row's end: neutral `--foreground` on
                      `--muted`, danger `--background` on `--destructive`, so it reads the same on
                      the column, a hovered row and the current row. `countCap` caps what is
                      drawn (Parts, 120, reads 99+) and a screen reader hears `countLabel`. In
                      the rail a danger count up to nine is a number on the icon and anything else
                      a dot, and the row's name carries the count. The column reports the sum
                      through `onWaitingChange`; the menu button draws it as a dot and says it."
                    >
                        <div className="flex flex-wrap items-start gap-3">
                            <div
                                data-testid="counted-column"
                                className="border-border flex h-[340px] overflow-hidden rounded-xl border"
                            >
                                <NavSidebar
                                    aria-label="Workshop, with counts"
                                    items={counted}
                                    current={hrefFor('/jobs')}
                                    countCap={99}
                                    onWaitingChange={setWaiting}
                                    onNavigate={followRow}
                                />
                            </div>
                            <div
                                data-testid="counted-rail"
                                className="border-border flex h-[340px] overflow-hidden rounded-xl border"
                            >
                                <NavSidebar
                                    aria-label="Workshop, with counts, as a rail"
                                    collapsed
                                    items={counted}
                                    current={hrefFor('/jobs')}
                                    countCap={99}
                                    onNavigate={followRow}
                                />
                            </div>
                            <div className="border-border flex items-center gap-2 rounded-xl border p-2">
                                <NavMenuButton
                                    data-testid="menu-button"
                                    waiting={waiting}
                                    aria-expanded={phoneDrawerOpen}
                                    onClick={() => setPhoneDrawerOpen(true)}
                                />
                                <span className="text-sm font-bold">Spoke &amp; Chain</span>
                            </div>
                        </div>
                        <NavSidebar
                            open={phoneDrawerOpen}
                            onOpenChange={setPhoneDrawerOpen}
                            data-testid={PHONE_DRAWER}
                            aria-label="Main menu"
                            drawer
                            closeOnNavigate
                            closeAbove="md"
                            items={counted}
                            current={hrefFor('/jobs')}
                            countCap={99}
                            onNavigate={followRow}
                            brand={
                                <span className="text-[15px] font-extrabold">
                                    Spoke &amp; Chain
                                </span>
                            }
                            footer={
                                <>
                                    <p className="text-muted-foreground px-2 py-0.5 text-[11px]">
                                        Synced 2 min ago
                                    </p>
                                    <UserMenu
                                        name="Pavel Idris"
                                        secondary="pavel@example.org"
                                        trigger="row"
                                        items={[{ id: 'account', label: 'Account and security' }]}
                                    />
                                    <NavItem
                                        to={hrefFor('/sign-out')}
                                        icon={<SignOutIcon />}
                                        className="text-destructive hover:text-sidebar-accent-foreground"
                                    >
                                        Sign out
                                    </NavItem>
                                </>
                            }
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="A footer pinned below the rows"
                        note="`footer` sits below the rows and never scrolls: the rows and `top` move
                      into a scroller of their own. Given as a function it is handed `collapsed`,
                      so it can shrink with the rail. It draws no edge or ground of its own."
                    >
                        <div className="flex items-start gap-3">
                            <div
                                data-testid="footer-column"
                                className="border-border flex h-[360px] overflow-hidden rounded-xl border"
                            >
                                <NavSidebar
                                    collapsed={footerRail}
                                    onCollapsedChange={setFooterRail}
                                    aria-label="Workshop, with a footer"
                                    items={jobRows}
                                    current={hrefFor('/jobs/1042')}
                                    onNavigate={followRow}
                                    footer={({ collapsed }) => (
                                        <>
                                            <IdleTimer
                                                remainingMs={25 * 60_000}
                                                collapsed={collapsed}
                                            />
                                            <NavItem
                                                to={hrefFor('/sign-out')}
                                                label="Sign out"
                                                icon={<SignOutIcon />}
                                            >
                                                Sign out
                                            </NavItem>
                                        </>
                                    )}
                                />
                            </div>
                            <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setFooterRail(!footerRail)}
                            >
                                {footerRail ? 'Widen the column' : 'Collapse the column'}
                            </Button>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Both doors, with their source"
                        note="A composed form and an object form draw the same menu, because the object
                      form renders those same three components. Neither has an edge over the
                      other — and only the markup door's group state is the consumer's."
                    >
                        <div className="grid items-start gap-4 lg:grid-cols-2">
                            <div className="grid gap-2">
                                <NavSidebar
                                    data-testid="door-markup"
                                    aria-label="Markup door"
                                    className="rounded-xl border"
                                    onNavigate={followRow}
                                >
                                    <NavSection title="Workshop" accent="teal">
                                        <NavItem to={hrefFor('/overview')} icon={<OverviewIcon />}>
                                            Overview
                                        </NavItem>
                                        <NavGroup
                                            open={catalogOpen}
                                            onOpenChange={setCatalogOpen}
                                            label="Catalog"
                                            icon={<CatalogIcon />}
                                        >
                                            <NavItem to={hrefFor('/manufacturers')} current>
                                                Manufacturers
                                            </NavItem>
                                            <NavGroup
                                                open={assembliesOpen}
                                                onOpenChange={setAssembliesOpen}
                                                label="Assemblies"
                                            >
                                                <NavGroup
                                                    open={wheelsOpen}
                                                    onOpenChange={setWheelsOpen}
                                                    label="Wheels"
                                                >
                                                    <NavItem to={hrefFor('/rims')}>Rims</NavItem>
                                                    <NavItem to={hrefFor('/spokes')}>
                                                        Spokes
                                                    </NavItem>
                                                </NavGroup>
                                                <NavItem to={hrefFor('/drivetrain')}>
                                                    Drivetrain
                                                </NavItem>
                                            </NavGroup>
                                            <NavItem to={hrefFor('/price-lists')}>
                                                Price lists
                                            </NavItem>
                                        </NavGroup>
                                    </NavSection>
                                    <NavSection title="Administration">
                                        <NavItem to={hrefFor('/users')} icon={<UsersIcon />}>
                                            Users
                                        </NavItem>
                                        <NavItem to={hrefFor('/settings')} icon={<SettingsIcon />}>
                                            Settings
                                        </NavItem>
                                    </NavSection>
                                </NavSidebar>
                                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                                    <code>{`<NavSidebar aria-label="Markup door" onNavigate={route}>
    <NavSection title="Workshop" accent="teal">
        <NavItem to="/overview" icon={<OverviewIcon />}>
            Overview
        </NavItem>
        <NavGroup open={catalogOpen} onOpenChange={setCatalogOpen} label="Catalog"
            icon={<CatalogIcon />}>
            <NavItem to="/manufacturers" current>Manufacturers</NavItem>
        </NavGroup>
    </NavSection>
</NavSidebar>`}</code>
                                </pre>
                            </div>
                            <div className="grid gap-2">
                                <NavSidebar
                                    data-testid="door-object"
                                    aria-label="Object door"
                                    className="rounded-xl border"
                                    items={items}
                                    current={hrefFor('/manufacturers')}
                                    onNavigate={followRow}
                                />
                                <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                                    <code>{`const items: NavNode[] = [
    {
        section: 'Workshop',
        accent: 'teal',
        children: [
            { label: 'Overview', to: '/overview', icon: <OverviewIcon /> },
            {
                label: 'Catalog',
                icon: <CatalogIcon />,
                children: [{ label: 'Manufacturers', to: '/manufacturers' }],
            },
        ],
    },
];

<NavSidebar aria-label="Object door" items={items} current="/manufacturers" />`}</code>
                                </pre>
                            </div>
                        </div>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="The current row, and the shut group that names the page it holds"
                        note="A shut group is drawn as the current row and prints the page it holds after
                      its label. Its rows stay mounted and hidden while it is shut — that is how
                      it knows — so the contrast panel reports them as rows it could take no
                      reading of."
                    >
                        <div data-testid="states" className="grid items-start gap-4 sm:grid-cols-2">
                            <NavSidebar
                                aria-label="A row marked current"
                                className="rounded-xl border"
                                onNavigate={followRow}
                            >
                                <NavSection title="Workshop" accent="teal">
                                    <NavItem to={hrefFor('/overview')} icon={<OverviewIcon />}>
                                        Overview
                                    </NavItem>
                                    <NavItem to={hrefFor('/wheels')} current icon={<CatalogIcon />}>
                                        Wheels
                                    </NavItem>
                                </NavSection>
                            </NavSidebar>
                            <NavSidebar
                                aria-label="A shut group naming its page"
                                className="rounded-xl border"
                                onNavigate={followRow}
                            >
                                <NavSection title="Workshop" accent="teal">
                                    <NavItem to={hrefFor('/overview')} icon={<OverviewIcon />}>
                                        Overview
                                    </NavItem>
                                    <NavGroup
                                        open={shutGroupOpen}
                                        onOpenChange={setShutGroupOpen}
                                        data-testid="shut-group"
                                        label="Catalog"
                                        icon={<CatalogIcon />}
                                    >
                                        <NavItem to={hrefFor('/manufacturers')}>
                                            Manufacturers
                                        </NavItem>
                                        <NavItem to={hrefFor('/price-lists')} current>
                                            Price lists
                                        </NavItem>
                                    </NavGroup>
                                </NavSection>
                            </NavSidebar>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="An accented band, in the theme the page is in"
                        note="`accent` is an open string and the theme decides what it means: only
                      kingfisher ships accent sets, so only there does the name change a colour.
                      One strip, in the document's own theme — switch it with the appearance
                      picker to see the other two. This was three columns, each carrying its own
                      `data-brix-theme`, and two of the three were wrong: an accent set's
                      selector is a DESCENDANT one
                      (`[data-brix-theme='kingfisher'] [data-brix-accent='teal']`), so it
                      matches inside a subtree that names another theme, and a nested column drew
                      one theme's surfaces under another theme's accent values. A demonstration
                      that needs prose telling you to disregard two thirds of it is not one."
                    >
                        <div data-testid="themes" className="grid items-start gap-4">
                            <NavSidebar
                                aria-label="Accented bands"
                                className="max-w-[260px] rounded-xl border"
                                onNavigate={followRow}
                            >
                                {accents.map((accent) => (
                                    <NavSection key={accent} title={accent} accent={accent}>
                                        <NavItem to={hrefFor('/overview')}>Overview</NavItem>
                                        <NavGroup
                                            label={`${accent} catalog`}
                                            open={accentOpen[accent] ?? false}
                                            onOpenChange={(next) =>
                                                setAccentOpen((all) => ({ ...all, [accent]: next }))
                                            }
                                        >
                                            <NavItem to={hrefFor('/wheels')} current>
                                                Wheels
                                            </NavItem>
                                        </NavGroup>
                                    </NavSection>
                                ))}
                            </NavSidebar>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="A rail's band separator, with a `top` render function above it and without one"
                        note="A rail has no room for a band's header, so a band draws a separator in its
                      place — except the first band, which has nothing above it to be separated
                      from. That is the first BAND, not the column's first child: what `top` draws
                      does not bring the separator back."
                    >
                        <div data-testid="top-slot" className="flex items-start gap-4">
                            <NavSidebar
                                collapsed={topSlotRail}
                                onCollapsedChange={setTopSlotRail}
                                data-testid="rail-with-top"
                                aria-label="A rail with a top slot"
                                className="rounded-xl border"
                                onNavigate={followRow}
                                top={({ collapsed, toggle }) => (
                                    <Button
                                        data-testid="rail-toggle"
                                        variant="ghost"
                                        size="sm"
                                        aria-label={
                                            collapsed ? 'Widen the column' : 'Collapse the column'
                                        }
                                        onClick={toggle}
                                    >
                                        {collapsed ? '»' : '«'}
                                    </Button>
                                )}
                            >
                                <NavSection title="Workshop">
                                    <NavItem to={hrefFor('/overview')} icon={<OverviewIcon />}>
                                        Overview
                                    </NavItem>
                                </NavSection>
                                <NavSection title="Administration">
                                    <NavItem to={hrefFor('/users')} icon={<UsersIcon />}>
                                        Users
                                    </NavItem>
                                </NavSection>
                            </NavSidebar>
                            <NavSidebar
                                collapsed={plainRail}
                                onCollapsedChange={setPlainRail}
                                data-testid="rail-plain"
                                aria-label="A rail with no top slot"
                                className="rounded-xl border"
                                onNavigate={followRow}
                            >
                                <NavSection title="Workshop">
                                    <NavItem to={hrefFor('/overview')} icon={<OverviewIcon />}>
                                        Overview
                                    </NavItem>
                                </NavSection>
                                <NavSection title="Administration">
                                    <NavItem to={hrefFor('/users')} icon={<UsersIcon />}>
                                        Users
                                    </NavItem>
                                </NavSection>
                            </NavSidebar>
                            <p className="text-muted-foreground max-w-xs text-xs">
                                The `top` render function is handed the rail state and a toggle, so
                                the button that narrows the column lives in the application&apos;s
                                own chrome rather than in the package. Nothing inside the column
                                toggles the rail by itself.
                            </p>
                        </div>
                    </DemoBlock>
                    <DemoBlock
                        title="A phone's tab bar, and the sheet its More entry opens"
                        note="Four destinations and More, on the column's ground. The current entry
                  has the ink, the pill and the 3px bar; More takes the same look when the current
                  page is in its sheet, and its dot says a count waits there. At the touch size the
                  bar is 64px, its glyphs 24px and its labels 12px; a long label is cut. The bar is
                  hidden from md up by default; these pass `hideFrom` null."
                    >
                        <div className="flex flex-wrap gap-4">
                            {TAB_SCENES.map((scene) => (
                                <div
                                    key={scene.id}
                                    className="border-border h-[420px] w-[375px] overflow-hidden rounded-xl border"
                                    data-brix-control-size={scene.touch ? 'touch' : undefined}
                                >
                                    <FrameSidebar
                                        tabBar={
                                            <NavTabBar
                                                data-testid={scene.id}
                                                label="Workshop"
                                                items={tabBar(
                                                    scene.touch
                                                        ? 'Customers and suppliers'
                                                        : 'Customers',
                                                )}
                                                more={tabMore}
                                                current={hrefFor(scene.current)}
                                                hideFrom={null}
                                                onNavigate={followRow}
                                                sheetFooter={
                                                    <p className="px-3 py-2 text-sm">
                                                        Mara Linden · Front desk
                                                    </p>
                                                }
                                            />
                                        }
                                    >
                                        <p className="p-4 text-sm">{scene.label}</p>
                                    </FrameSidebar>
                                </div>
                            ))}
                        </div>
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="A column beside a form, not inside one"
                    note="A navigation column is not a form control, so it is shown next to the form
                  rather than in it. This is the shape the frames' pages reuse: the column, a
                  flex row, and the application's own screen beside it."
                >
                    <div
                        data-testid="beside-form"
                        className="border-border flex max-w-[640px] overflow-hidden rounded-xl border"
                    >
                        <NavSidebar
                            aria-label="Workshop, beside a form"
                            items={items}
                            current={hrefFor('/settings')}
                            onNavigate={followRow}
                        />
                        <form
                            className="grid flex-1 gap-3 p-3"
                            onSubmit={(event) => event.preventDefault()}
                        >
                            <FormField label="Workshop name">
                                {({ id, describedBy }) => (
                                    <Input id={id} defaultValue="" aria-describedby={describedBy} />
                                )}
                            </FormField>
                            <FormField label="Default price list">
                                {({ id, describedBy }) => (
                                    <Input id={id} defaultValue="" aria-describedby={describedBy} />
                                )}
                            </FormField>
                            <div className="flex justify-end">
                                <Button size="sm" type="submit">
                                    Save
                                </Button>
                            </div>
                        </form>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock
                    title="The three widths, from one column"
                    note="`collapsed` is the rail and `open` is the drawer; both are the consumer's
                  and the column only asks for a change. A drawer is always the expanded
                  column, so `collapsed` is ignored there. The package knows no router: hand
                  `onNavigate` the press, cancel it and route."
                >
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>{`// in the page, and the rail: one component, one prop
<NavSidebar
    collapsed={rail}
    onCollapsedChange={setRail}
    aria-label="Main"
    items={items}
    current={path}
    onNavigate={(to, event) => {
        event.preventDefault();
        router.push(to);
    }}
    top={({ collapsed, toggle }) => (
        <Button aria-label={collapsed ? 'Widen' : 'Collapse'} onClick={toggle}>…</Button>
    )}
/>

// over the page, below the phone breakpoint: the same menu in the edge dialog
<NavSidebar open={drawer} onOpenChange={setDrawer} drawer aria-label="Main"
    items={items} current={path} />`}</code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}

import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { use, useState } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { NavGroup } from './NavGroup';
import { NavItem } from './NavItem';
import { NavNodes } from './NavNodes';
import { NavSection } from './NavSection';
import { NavSidebar } from './NavSidebar';
import type { NavNode } from './navNode';
import { NAV_DRAWER } from './navRegistry';

installDomShims();

const COLUMN = '[data-slot="nav-sidebar"]';
const ITEM = '[data-slot="nav-item"]';
// The column around the `<nav>` when a footer (or a drawer's header) sits beside it.
const FRAME = '[data-slot="nav-sidebar-column"]';

function Icon() {
    return <svg data-testid="icon" />;
}

// One menu, twice: as an object and as the markup that object stands for.
const MENU: NavNode[] = [
    {
        section: 'Master data',
        accent: 'teal',
        children: [
            { label: 'Repair jobs', to: '/jobs', icon: <Icon /> },
            { label: 'Customers', to: '/customers', icon: <Icon /> },
            {
                label: 'Workshop',
                icon: <Icon />,
                children: [
                    { label: 'Benches', to: '/benches' },
                    { label: 'Parts', to: '/parts' },
                ],
            },
        ],
    },
    {
        section: 'Settings',
        children: [{ label: 'Profile', to: '/profile' }],
    },
];

// `open` is the markup door's own state: the object door opens a group that holds the current
// page, and this group holds none, so it is shut here too.
function MarkupMenu() {
    return (
        <NavSidebar>
            <NavSection title="Master data" accent="teal">
                <NavItem to="/jobs" current={false} icon={<Icon />}>
                    Repair jobs
                </NavItem>
                <NavItem to="/customers" current icon={<Icon />}>
                    Customers
                </NavItem>
                <NavGroup label="Workshop" open={false} icon={<Icon />}>
                    <NavItem to="/benches">Benches</NavItem>
                    <NavItem to="/parts">Parts</NavItem>
                </NavGroup>
            </NavSection>
            <NavSection title="Settings">
                <NavItem to="/profile">Profile</NavItem>
            </NavSection>
        </NavSidebar>
    );
}

const get = (container: ParentNode, selector: string): HTMLElement =>
    container.querySelector(selector) as HTMLElement;
const all = (container: ParentNode, selector: string): HTMLElement[] => [
    ...container.querySelectorAll<HTMLElement>(selector),
];
const classesOf = (el: Element): string[] =>
    (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);

/** The rendered column with the generated ids (`useId`) removed, which differ per mount. */
const drawn = (container: HTMLElement): string =>
    get(container, COLUMN).outerHTML.replace(/ (id|aria-controls)="[^"]*"/g, '');

/** Whether nothing between the element and the document hides it (`display: none`). */
function visible(el: HTMLElement): boolean {
    for (let at: HTMLElement | null = el; at; at = at.parentElement) {
        if (at.style.display === 'none') return false;
    }
    return el.isConnected;
}

// jsdom has no navigation, and an anchor press it is left to follow prints an error. A listener
// on the window runs after every React handler, so it changes nothing the cases read.
const swallow = (event: Event) => event.preventDefault();
beforeEach(() => window.addEventListener('click', swallow));

afterEach(() => {
    cleanup();
    window.removeEventListener('click', swallow);
    vi.restoreAllMocks();
    document.body.innerHTML = '';
});

describe('NavSidebar', () => {
    // Fails if: either door's RENDERING drifts from the other's, in any row, band, group or class,
    // for this one menu. The markup fixture is written to match the object door's policies
    // (`current`, `open`), so this cannot catch a door whose policy is wrong; those are pinned by
    // the current-row and open-group cases below.
    it('renders the same menu from markup and from an object', () => {
        const fromMarkup = render(<MarkupMenu />).container;
        const fromObject = render(<NavSidebar items={MENU} current="/customers" />).container;
        const rows = (c: HTMLElement) =>
            all(c, ITEM).map((r) => [r.textContent, r.getAttribute('aria-current')]);
        expect(rows(fromObject)).toEqual(rows(fromMarkup));
        expect(rows(fromObject).length).toBe(5);
        expect(drawn(fromObject)).toBe(drawn(fromMarkup));
    });

    // Fails if: the object door stops matching `current` by key, so an app driving it has no
    // current row at all, or marks a prefix match.
    it('marks the object door’s current row by matching `to`', () => {
        const { container } = render(<NavSidebar items={MENU} current="/customers" />);
        const current = all(container, '[aria-current="page"]');
        expect(current).toHaveLength(1);
        expect(current[0]!.textContent).toBe('Customers');
        cleanup();
        const none = render(<NavSidebar items={MENU} current="/custom" />).container;
        expect(all(none, '[aria-current]')).toHaveLength(0);
    });

    // Fails if: a group in the rail draws its kids IN THE COLUMN, 22px of indent in a 56px one.
    // The rail hides that container whatever `open` says; the kids stay mounted so the row can
    // still name the page it holds.
    it('hides a group’s kids in the rail even when the group is open', () => {
        const kids = (collapsed: boolean) => {
            const { container } = render(
                <NavSidebar collapsed={collapsed}>
                    <NavGroup label="G" open>
                        <NavItem to="/a">A</NavItem>
                    </NavGroup>
                </NavSidebar>,
            );
            const shown = visible(get(container, '[data-slot="nav-group-kids"]'));
            cleanup();
            return shown;
        };
        expect(kids(false)).toBe(true);
        expect(kids(true)).toBe(false);
    });

    // Fails if: a group stops opening for the current page it holds, or opens for every group.
    it('opens the object door’s group that holds the current page, and presses toggle it', () => {
        const { container } = render(<NavSidebar items={MENU} current="/parts" />);
        const trigger = () => get(container, '[data-slot="nav-group-trigger"]');
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        fireEvent.click(trigger());
        expect(trigger().getAttribute('aria-expanded')).toBe('false');
        cleanup();

        const shut = render(<NavSidebar items={MENU} current="/jobs" />).container;
        const t = () => get(shut, '[data-slot="nav-group-trigger"]');
        expect(t().getAttribute('aria-expanded')).toBe('false');
        fireEvent.click(t());
        expect(t().getAttribute('aria-expanded')).toBe('true');
    });

    // Fails if: the object door's state is not keyed by the node's path, so two groups of the
    // same name in two bands share one state, or a group loses its state when its band is
    // redrawn.
    it('keys an object group’s state by its path, so two groups of one name are apart', () => {
        const twin: NavNode[] = [
            { section: 'Front', children: [{ label: 'Stock', children: [{ label: 'A' }] }] },
            { section: 'Back', children: [{ label: 'Stock', children: [{ label: 'B' }] }] },
        ];
        function Host() {
            const [state, setState] = useState<Record<string, boolean>>({});
            return (
                <nav>
                    <NavNodes
                        nodes={twin}
                        state={state}
                        onStateChange={(key, value) => setState((s) => ({ ...s, [key]: value }))}
                    />
                    <output>{JSON.stringify(state)}</output>
                </nav>
            );
        }
        const { container } = render(<Host />);
        const triggers = all(container, '[data-slot="nav-group-trigger"]');
        fireEvent.click(triggers[1]!);
        expect(triggers.map((t) => t.getAttribute('aria-expanded'))).toEqual(['false', 'true']);
        expect(JSON.parse(get(container, 'output').textContent!)).toEqual({
            '/1:Back/0:Stock': true,
        });
    });

    // Fails if: `items` stops replacing the children, so a menu is drawn twice.
    it('draws the object and not the children when `items` is given', () => {
        const { container } = render(
            <NavSidebar items={[{ label: 'A', to: '/a' }]}>
                <a data-testid="slotted">B</a>
            </NavSidebar>,
        );
        expect(all(container, ITEM)).toHaveLength(1);
        expect(get(container, '[data-testid="slotted"]')).toBeNull();
    });

    // Fails if: a width stops following the record (216px expanded, 56px rail). A class name is
    // not a drawn width (jsdom has no cascade); the browser reading is the playground's.
    it('draws the record’s two in-page widths', () => {
        const open = classesOf(get(render(<NavSidebar />).container, COLUMN));
        expect(open).toContain('w-54');
        expect(open).not.toContain('w-14');
        cleanup();
        const rail = classesOf(get(render(<NavSidebar collapsed />).container, COLUMN));
        expect(rail).toContain('w-14');
        expect(rail).not.toContain('w-54');
        expect(rail).toContain('px-1.5');
    });

    // Fails if: the rail state stops reaching the rows, so a collapsed column still prints labels.
    it('tells its rows they are in a rail', () => {
        const { container } = render(<NavSidebar collapsed items={MENU} current="/customers" />);
        const row = all(container, ITEM).find((r) => r.getAttribute('href') === '/customers')!;
        expect(row.getAttribute('aria-label')).toBe('Customers');
        expect(row.textContent).not.toContain('Customers');
        // The record's `.railicon`: 38 by 34 with a 16px icon, whatever the row's depth.
        expect(classesOf(row)).toEqual(expect.arrayContaining(['h-[34px]', 'w-[38px]']));
        expect(classesOf(row)).not.toContain('h-[31px]');
        // The record sizes the svg itself (`.railicon svg`), so the wrapper sizes its svg child.
        expect(get(row, '[data-testid="icon"]').parentElement!.className).toContain(
            '[&>svg]:size-4',
        );
        const deep = all(container, ITEM).find((r) => r.getAttribute('href') === '/benches')!;
        expect(classesOf(deep)).toContain('h-[34px]');
    });

    // Fails if: the rail keeps a band's header, or the open column loses it. The rule that the
    // first band's separator is hidden is a CSS selector jsdom cannot evaluate.
    it('draws a band as a separator in the rail and as a header in the column', () => {
        const rail = render(<NavSidebar collapsed items={MENU} />).container;
        expect(all(rail, '[data-slot="nav-section-header"]')).toHaveLength(0);
        expect(all(rail, '[data-slot="nav-section-rail-sep"]')).toHaveLength(2);
        cleanup();
        const open = render(<NavSidebar items={MENU} />).container;
        expect(all(open, '[data-slot="nav-section-header"]')).toHaveLength(2);
        expect(all(open, '[data-slot="nav-section-rail-sep"]')).toHaveLength(0);
    });

    // Fails if: the separator loses the record's `.railsep` figures (22 by 1px, 6px above and
    // below) or its centring in the band's grid. Classes only: the drawn position is measured.
    it('gives the rail separator the record’s figures', () => {
        const sep = get(
            render(<NavSidebar collapsed items={MENU} />).container,
            '[data-slot="nav-section-rail-sep"]',
        );
        expect(classesOf(sep)).toEqual(
            expect.arrayContaining(['w-[22px]', 'h-px', 'my-1.5', 'justify-self-center']),
        );
    });

    // Fails if: the column can shrink below the record's `flex: 0 0 216px` / 56px basis.
    it('never shrinks, in either width', () => {
        expect(classesOf(get(render(<NavSidebar />).container, COLUMN))).toContain('shrink-0');
        cleanup();
        expect(classesOf(get(render(<NavSidebar collapsed />).container, COLUMN))).toContain(
            'shrink-0',
        );
    });

    // Fails if: a rail group announces a disclosure over a region that is not there. It keeps
    // `aria-expanded`, because its flyout is a real disclosure, and names nothing while that is
    // shut.
    it('keeps a rail group’s disclosure and names nothing while its flyout is shut', () => {
        const trigger = (collapsed: boolean) => {
            const { container } = render(
                <NavSidebar collapsed={collapsed} items={MENU} current="/parts" />,
            );
            const row = get(container, '[data-slot="nav-group-trigger"]');
            const read = [row.getAttribute('aria-expanded'), row.getAttribute('aria-controls')];
            cleanup();
            return read;
        };
        const [openExpanded, openControls] = trigger(false);
        expect(openExpanded).toBe('true');
        expect(openControls).not.toBeNull();
        expect(trigger(true)).toEqual(['false', null]);
    });

    // Fails if: `top` loses its state, so a consumer's search field cannot shrink with the rail.
    it('hands the collapsed state to `top`', () => {
        let seen: unknown;
        const top = ({ collapsed }: { collapsed: boolean }) => {
            seen = collapsed;
            return <i data-testid="top" />;
        };
        const rail = render(<NavSidebar collapsed top={top} />).container;
        expect(get(rail, '[data-testid="top"]')).not.toBeNull();
        expect(seen).toBe(true);
        cleanup();
        render(<NavSidebar top={top} />);
        expect(seen).toBe(false);
    });

    // Fails if: `overflow-y-auto` leaves `navSidebarClass`, so a column shorter than its content
    // spills out of its host instead of scrolling.
    it('scrolls its own overflow', () => {
        const root = get(render(<NavSidebar aria-label="Main" />).container, COLUMN);
        expect(root.className).toMatch(/(^|\s)overflow-y-auto(\s|$)/);
    });

    // Fails if: the drawer's `min-h-full` displaces the scroll in the merge.
    it('keeps the scroll in a drawer too, where the column fills the panel', () => {
        render(<NavSidebar drawer open aria-label="Main" />);
        const root = get(document, COLUMN);
        expect(root.className).toMatch(/(^|\s)overflow-y-auto(\s|$)/);
        expect(root.className).toMatch(/(^|\s)min-h-full(\s|$)/);
    });

    // Fails if: the drawer column keeps `w-54` inside a wider (branded) panel, which leaves a strip.
    it('fills the panel in a drawer, branded or not, and keeps w-54 outside one', () => {
        const plain = render(<NavSidebar aria-label="Main" />);
        const column = get(document, COLUMN);
        expect(column.className).toMatch(/(^|\s)w-54(\s|$)/);
        expect(column.className).not.toMatch(/(^|\s)w-full(\s|$)/);
        plain.unmount();
        for (const branded of [false, true]) {
            const view = render(
                <NavSidebar drawer open aria-label="Main" brand={branded ? 'Brand' : undefined} />,
            );
            const root = get(document, branded ? FRAME : COLUMN);
            expect(root.className).toMatch(/(^|\s)w-full(\s|$)/);
            expect(root.className).not.toMatch(/(^|\s)w-54(\s|$)/);
            view.unmount();
        }
    });

    // Fails if: the children lose their state. The three components read the rail through a
    // context the barrel does not export, so a consumer's own row had no other way to learn
    // that the column had narrowed. In a drawer it is false: a drawer is the expanded column.
    it('hands the collapsed state to children given as a function', () => {
        let seen: unknown;
        const own = ({ collapsed }: { collapsed: boolean }) => {
            seen = collapsed;
            return <i data-testid="own-row" />;
        };
        const rail = render(
            <NavSidebar collapsed aria-label="Main">
                {own}
            </NavSidebar>,
        );
        expect(get(rail.container, '[data-testid="own-row"]')).not.toBeNull();
        expect(seen).toBe(true);
        rail.unmount();
        render(<NavSidebar aria-label="Main">{own}</NavSidebar>).unmount();
        expect(seen).toBe(false);

        seen = undefined;
        render(
            <NavSidebar drawer open collapsed aria-label="Main">
                {own}
            </NavSidebar>,
        );
        expect(get(document, '[data-testid="own-row"]')).not.toBeNull();
        expect(seen).toBe(false);
    });

    // Fails if: the column's contents cannot tell a drawer from the column. The tree navigation
    // takes no drop in a drawer and reads it here; the rail is not a drawer either.
    it('tells its contents whether the column is a drawer', () => {
        function Probe() {
            return <i data-testid="probe" data-drawer={String(use(NAV_DRAWER))} />;
        }
        const read = (root: ParentNode) =>
            get(root, '[data-testid="probe"]')?.getAttribute('data-drawer');
        const column = render(
            <NavSidebar aria-label="Main">
                <Probe />
            </NavSidebar>,
        );
        expect(read(column.container)).toBe('false');
        column.unmount();
        const rail = render(
            <NavSidebar collapsed aria-label="Main">
                <Probe />
            </NavSidebar>,
        );
        expect(read(rail.container)).toBe('false');
        rail.unmount();
        render(
            <NavSidebar drawer open aria-label="Main">
                <Probe />
            </NavSidebar>,
        );
        expect(read(document)).toBe('true');
    });

    // Fails if: `onCollapsedChange` has no way to be called.
    it('asks for the opposite rail state through `top`’s `toggle`', () => {
        const onCollapsedChange = vi.fn();
        const { container } = render(
            <NavSidebar
                collapsed
                onCollapsedChange={onCollapsedChange}
                top={({ toggle }) => <button data-testid="btn" onClick={toggle} />}
            />,
        );
        fireEvent.click(get(container, '[data-testid="btn"]'));
        expect(onCollapsedChange.mock.calls).toEqual([[false]]);
    });

    // Fails if: the column stops being a landmark, or the consumer's name cannot reach it, or a
    // consumer attribute can overwrite the selector anchor.
    it('is a navigation landmark that takes its name from the consumer', () => {
        const hostile = { 'data-slot': 'other' };
        const { container } = render(
            <NavSidebar className="mine" aria-label="Main" id="x" {...(hostile as object)} />,
        );
        const nav = get(container, '#x');
        expect(nav.tagName).toBe('NAV');
        expect(nav.getAttribute('aria-label')).toBe('Main');
        expect(nav.getAttribute('data-slot')).toBe('nav-sidebar');
        expect(classesOf(nav)).toContain('mine');
    });

    // Fails if: a consumer class cannot win over the column's own through tailwind-merge, or a
    // consumer data attribute does not land on the `<nav>`.
    it('lets a consumer class win and puts a data attribute on the `<nav>`', () => {
        const nav = get(render(<NavSidebar className="w-60" data-extra="y" />).container, COLUMN);
        expect(classesOf(nav)).toContain('w-60');
        expect(classesOf(nav)).not.toContain('w-54');
        expect(nav.getAttribute('data-extra')).toBe('y');
    });

    // An optional prop is written `prop={cond ? value : undefined}`, and a key whose value is
    // `undefined` still overrides in a spread: the column's own attributes must survive one.
    it('erases nothing it writes when a consumer passes a prop as undefined', () => {
        const props = { 'data-slot': undefined, className: undefined };
        const nav = render(<NavSidebar collapsed {...(props as object)} />).container
            .firstElementChild as HTMLElement;
        expect(nav.getAttribute('data-slot')).toBe('nav-sidebar');
        expect(classesOf(nav)).toEqual(expect.arrayContaining(['w-14', 'shrink-0']));
    });

    // Fails if: the drawer grows a second scrim, focus trap or dismissal of its own, or stops
    // being the shipped edge dialog. The Vue case reads the dialog's props; here the start
    // edge's own classes say which dialog was drawn.
    it('draws the drawer with the shipped edge dialog and nothing of its own', () => {
        const { container } = render(<NavSidebar drawer open items={MENU} aria-label="Main" />);
        const dialog = get(document, '[role="dialog"]');
        expect(classesOf(dialog)).toEqual(expect.arrayContaining(['inset-y-0', 'start-0']));
        expect(all(document, '[data-slot="nav-scrim"]')).toHaveLength(0);
        expect(all(document, '[data-testid="dialog-overlay"]')).toHaveLength(1);
        // The drawer has no close button of its own; the scrim and Escape dismiss it.
        expect(get(document, '[data-testid="dialog-close"]')).toBeNull();
        // The dialog is named by the consumer's `aria-label`, drawn as the dialog's hidden title.
        const titleId = dialog.getAttribute('aria-labelledby')!;
        expect(document.getElementById(titleId)?.textContent).toBe('Main');
        const nav = get(document, '[role="dialog"] nav[data-slot="nav-sidebar"]');
        expect(nav).not.toBeNull();
        expect(nav.getAttribute('aria-label')).toBe('Main');
        // Nothing of the column is left in the page behind the drawer.
        expect(get(container, COLUMN)).toBeNull();
        // The column stays inside a panel narrower than 216px and fills its height.
        expect(classesOf(nav)).toEqual(expect.arrayContaining(['min-h-full', 'max-w-full']));
        cleanup();
        const page = classesOf(get(render(<NavSidebar />).container, COLUMN));
        expect(page).not.toContain('min-h-full');
        expect(page).not.toContain('max-w-full');
    });

    // Fails if: a drawer named with `aria-labelledby` has no accessible name.
    it('names the drawer’s dialog from an aria-labelledby element', () => {
        const heading = document.createElement('h2');
        heading.id = 'menu-heading';
        heading.textContent = 'Site menu';
        document.body.append(heading);
        render(<NavSidebar drawer open aria-labelledby="menu-heading" />);
        const dialog = get(document, '[role="dialog"]');
        expect(document.getElementById(dialog.getAttribute('aria-labelledby')!)?.textContent).toBe(
            'Site menu',
        );
    });

    // Fails if: the drawer is drawn while closed, or `open` stops reaching the dialog.
    it('draws nothing of the column while the drawer is shut', () => {
        render(<NavSidebar drawer open={false} items={MENU} aria-label="Main" />);
        expect(get(document, COLUMN)).toBeNull();
    });

    // Fails if: the drawer forwards its dismissal nowhere, so Escape closes nothing for the
    // consumer, or the drawer closes itself.
    it('asks for the drawer’s close instead of owning it', () => {
        const onOpenChange = vi.fn();
        render(<NavSidebar drawer open onOpenChange={onOpenChange} aria-label="Main" />);
        fireEvent.keyDown(document.activeElement ?? document.body, { key: 'Escape' });
        expect(onOpenChange.mock.calls).toEqual([[false]]);
        expect(get(document, '[role="dialog"]')).not.toBeNull();
    });

    // Fails if: the drawer panel loses the record's menu width and spreads to the dialog's 95vw.
    // This reads the panel the dialog actually drew, so it sees the merge and not only the class
    // handed over; it is still classes, not a measured width (jsdom has no cascade).
    it('holds the drawer panel at the menu’s own width', () => {
        render(<NavSidebar drawer open aria-label="Main" />);
        const classes = classesOf(get(document, '[role="dialog"]'));
        expect(classes).toEqual(expect.arrayContaining(['w-54', 'max-w-[85vw]', 'p-0']));
        expect(classes).not.toContain('w-[95vw]');
        expect(classes).not.toContain('max-w-2xl');
    });

    // Fails if: a drawer opened with `collapsed` set draws the rail, which has no room for labels
    // in a panel the menu's own width.
    it('is always the expanded column in a drawer', () => {
        render(
            <NavSidebar
                drawer
                open
                collapsed
                items={MENU}
                current="/customers"
                aria-label="Main"
            />,
        );
        const nav = get(document, COLUMN);
        expect(nav.className).toContain('w-full');
        expect(nav.className).not.toContain('w-54');
        expect(nav.className).not.toContain('w-14');
        expect(nav.textContent).toContain('Customers');
    });

    describe('onNavigate', () => {
        // Fails if: the column's handler does not reach a row it draws, from either door.
        it('reaches every row of the column, from markup and from an object', () => {
            const onNavigate = vi.fn();
            const { container } = render(
                <NavSidebar items={MENU} current="/parts" onNavigate={onNavigate} />,
            );
            fireEvent.click(
                all(container, ITEM).find((r) => r.textContent === 'Parts')!,
                {
                    button: 0,
                },
            );
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onNavigate.mock.calls[0]![0]).toBe('/parts');
            expect(onNavigate.mock.calls[0]![1].type).toBe('click');
            cleanup();

            const markup = vi.fn();
            const second = render(
                <NavSidebar onNavigate={markup}>
                    <NavSection title="Workshop">
                        <NavItem to="/benches">Benches</NavItem>
                    </NavSection>
                </NavSidebar>,
            ).container;
            fireEvent.click(get(second, ITEM), { button: 0 });
            expect(markup.mock.calls[0]![0]).toBe('/benches');
        });

        // Fails if: a row in the drawer, which the dialog portals out of the column's tree in
        // the document but not in React's, loses the column's handler.
        it('reaches a row in the drawer', () => {
            const onNavigate = vi.fn();
            render(
                <NavSidebar drawer open items={MENU} onNavigate={onNavigate} aria-label="Main" />,
            );
            const row = all(document, ITEM).find((r) => r.textContent === 'Customers')!;
            act(() => {
                fireEvent.click(row, { button: 0 });
            });
            expect(onNavigate.mock.calls.map((call) => call[0])).toEqual(['/customers']);
        });

        // Fails if: a row's own handler is shadowed by the column's.
        it('lets a row’s own `onNavigate` stand in for the column’s', () => {
            const column = vi.fn();
            const own = vi.fn();
            const { container } = render(
                <NavSidebar onNavigate={column}>
                    <NavItem to="/parts" onNavigate={own}>
                        Parts
                    </NavItem>
                </NavSidebar>,
            );
            fireEvent.click(get(container, ITEM), { button: 0 });
            expect(own).toHaveBeenCalledTimes(1);
            expect(column).not.toHaveBeenCalled();
        });

        // Fails if: a press with a modifier, or on a row without `to`, is routed.
        it('is not called with a modifier held or for a row without `to`', () => {
            const onNavigate = vi.fn();
            const { container } = render(
                <NavSidebar onNavigate={onNavigate}>
                    <NavItem to="/parts">Parts</NavItem>
                    <NavItem>Bench</NavItem>
                </NavSidebar>,
            );
            const [link, bare] = all(container, ITEM);
            fireEvent.click(link!, { button: 0, ctrlKey: true });
            fireEvent.click(bare!, { button: 0 });
            expect(onNavigate).not.toHaveBeenCalled();
        });

        // Fails if: a column with no handler stops drawing plain anchors.
        it('leaves a plain anchor when not given', () => {
            const { container } = render(<NavSidebar items={MENU} />);
            const press = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
            // The window listener cancels every press after React; the document's runs after
            // React's root and before the window's, so it reads what the row made of the press.
            let seen: boolean | undefined;
            const read = (event: Event) => {
                seen = event.defaultPrevented;
            };
            document.addEventListener('click', read);
            const row = get(container, ITEM);
            row.dispatchEvent(press);
            document.removeEventListener('click', read);
            expect(seen).toBe(false);
            expect(row.getAttribute('href')).toBe('/jobs');
        });
    });

    describe('the footer', () => {
        // Fails if: a column without a footer changes shape: the `<nav>` stops being the scroller
        // or the rows move into a wrapper nobody asked for.
        it('keeps today’s column without a footer', () => {
            const nav = get(render(<NavSidebar items={MENU} />).container, COLUMN);
            expect(classesOf(nav)).toContain('overflow-y-auto');
            expect(classesOf(nav)).not.toContain('overflow-hidden');
            expect(get(nav, '[data-slot="nav-sidebar-rows"]')).toBeNull();
            expect(get(nav, '[data-slot="nav-sidebar-footer"]')).toBeNull();
            const children = [...nav.children].map((el) => el.getAttribute('data-slot'));
            expect(children).toEqual(['nav-section', 'nav-section']);
        });

        // Fails if: the footer scrolls with the rows, or the rows stop scrolling, or the footer
        // (a user menu, a sign-out row: not navigation) is drawn inside the `<nav>`.
        it('pins a footer below the rows, after the nav', () => {
            const nav = get(
                render(
                    <NavSidebar
                        items={MENU}
                        top={() => <i data-testid="search" />}
                        footer={<b data-testid="sign-out">Sign out</b>}
                    />,
                ).container,
                FRAME,
            );
            expect(classesOf(nav)).toContain('overflow-hidden');
            expect(classesOf(nav)).not.toContain('overflow-y-auto');
            const children = [...nav.children].map((el) => el.getAttribute('data-slot'));
            expect(children).toEqual(['nav-sidebar', 'nav-sidebar-footer']);
            const rows = get(nav, COLUMN);
            expect(rows.tagName).toBe('NAV');
            expect(classesOf(rows)).toEqual(
                expect.arrayContaining(['min-h-0', 'flex-1', 'overflow-y-auto']),
            );
            expect(get(rows, '[data-testid="search"]')).not.toBeNull();
            expect(all(rows, '[data-slot="nav-section"]')).toHaveLength(2);
            const footer = get(nav, '[data-slot="nav-sidebar-footer"]');
            expect(classesOf(footer)).toContain('shrink-0');
            expect(get(footer, '[data-testid="sign-out"]')).not.toBeNull();
            expect(get(rows, '[data-testid="sign-out"]')).toBeNull();
        });

        // Fails if: the footer cannot learn that the column has narrowed to its rail.
        it('hands the footer the rail', () => {
            const seen: boolean[] = [];
            const footer = (state: { collapsed: boolean }) => {
                seen.push(state.collapsed);
                return <i />;
            };
            render(<NavSidebar collapsed footer={footer} />);
            cleanup();
            render(<NavSidebar collapsed={false} footer={footer} />);
            expect(seen).toEqual([true, false]);
        });

        // Fails if: the rail's first-band rule stays addressed to the column's children, which
        // the sections no longer are once a footer moves them into the scroller. Classes only:
        // jsdom cannot evaluate the selector, which is read in the browser.
        it('hides the first separator in a rail with a footer', () => {
            const nav = get(
                render(<NavSidebar collapsed items={MENU} footer={<i />} />).container,
                FRAME,
            );
            const rows = get(nav, COLUMN);
            expect(classesOf(rows)).toContain(
                '[&>[data-slot=nav-section]:not([data-slot=nav-section]~[data-slot=nav-section])>[data-slot=nav-section-rail-sep]]:hidden',
            );
            expect(classesOf(rows)).toEqual(expect.arrayContaining(['-mx-1.5', 'px-1.5']));
        });

        it('draws the footer in the drawer', () => {
            render(
                <NavSidebar
                    drawer
                    open
                    items={MENU}
                    aria-label="Main"
                    footer={<b data-testid="sign-out" />}
                />,
            );
            const footer = get(document, '[role="dialog"] [data-slot="nav-sidebar-footer"]');
            expect(footer).not.toBeNull();
            expect(get(footer, '[data-testid="sign-out"]')).not.toBeNull();
        });

        // Fails if: a drawer's column with a footer keeps an auto height, so it grows with its rows
        // inside the dialog's scrolling body and the footer scrolls away with them. Classes only:
        // jsdom lays nothing out, so the pinning itself is read in a browser.
        it('bounds the drawer column’s height when there is a footer, and only then', () => {
            render(<NavSidebar drawer open items={MENU} aria-label="Main" footer={<b />} />);
            expect(get(document, FRAME).classList.contains('h-full')).toBe(true);
            cleanup();

            render(<NavSidebar drawer open items={MENU} aria-label="Main" />);
            const column = get(document, COLUMN);
            expect(column.classList.contains('h-full')).toBe(false);
            expect(column.classList.contains('min-h-full')).toBe(true);
            cleanup();

            render(<NavSidebar items={MENU} footer={<b />} />);
            expect(get(document, FRAME).classList.contains('h-full')).toBe(false);
        });

        // Fails if: the scroller starts at the column's top padding, so an outset focus ring on a
        // control in `top` (2px and its 2px gap) is clipped by the scroller on its top side.
        it('gives a control in the top slot the room its focus ring needs', () => {
            for (const collapsed of [false, true]) {
                render(
                    <NavSidebar
                        items={MENU}
                        collapsed={collapsed}
                        top={() => <i />}
                        footer={<b />}
                    />,
                );
                const rows = get(document, COLUMN);
                expect(rows.classList.contains('-mt-2')).toBe(true);
                expect(rows.classList.contains('pt-2')).toBe(true);
                cleanup();
            }
        });
    });

    describe('closing the drawer', () => {
        const row = (name: string) =>
            all(document, ITEM).find((el) => el.textContent?.includes(name))!;
        const press = (el: HTMLElement, init: MouseEventInit = {}) =>
            act(() => {
                fireEvent.click(el, { button: 0, ...init });
            });

        it('closes the drawer on navigation', () => {
            const onOpenChange = vi.fn();
            const onNavigate = vi.fn((_to: string, event: { preventDefault(): void }) =>
                event.preventDefault(),
            );
            render(
                <NavSidebar
                    drawer
                    open
                    closeOnNavigate
                    items={MENU}
                    onNavigate={onNavigate}
                    onOpenChange={onOpenChange}
                    aria-label="Main"
                />,
            );
            press(row('Customers'));
            expect(onNavigate).toHaveBeenCalledTimes(1);
            expect(onOpenChange.mock.calls).toEqual([[false]]);
            // After the row's own routing, not before it.
            expect(onNavigate.mock.invocationCallOrder[0]!).toBeLessThan(
                onOpenChange.mock.invocationCallOrder[0]!,
            );
        });

        it('closes the drawer on navigation without onNavigate', () => {
            const onOpenChange = vi.fn();
            render(
                <NavSidebar
                    drawer
                    open
                    closeOnNavigate
                    items={MENU}
                    onOpenChange={onOpenChange}
                    aria-label="Main"
                />,
            );
            press(row('Customers'));
            expect(onOpenChange.mock.calls).toEqual([[false]]);
        });

        it('does not close on a modified press or a new-tab target', () => {
            const onOpenChange = vi.fn();
            render(
                <NavSidebar
                    drawer
                    open
                    closeOnNavigate
                    onOpenChange={onOpenChange}
                    aria-label="Main"
                >
                    <NavItem to="/jobs">Repair jobs</NavItem>
                    <NavItem to="/hub" target="_blank">
                        Workshop hub
                    </NavItem>
                </NavSidebar>,
            );
            press(row('Repair jobs'), { metaKey: true });
            press(row('Repair jobs'), { button: 1 });
            press(row('Workshop hub'));
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('does not close on a press the consumer prevented', () => {
            const onOpenChange = vi.fn();
            render(
                <NavSidebar
                    drawer
                    open
                    closeOnNavigate
                    onOpenChange={onOpenChange}
                    aria-label="Main"
                >
                    <NavItem to="/jobs" onClick={(event) => event.preventDefault()}>
                        Repair jobs
                    </NavItem>
                </NavSidebar>,
            );
            press(row('Repair jobs'));
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        it('does not close without closeOnNavigate', () => {
            const onOpenChange = vi.fn();
            render(
                <NavSidebar
                    drawer
                    open
                    items={MENU}
                    onOpenChange={onOpenChange}
                    aria-label="Main"
                />,
            );
            press(row('Customers'));
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        // Fails if: a row in the page (not a drawer) asks for a close nobody is showing.
        it('asks nothing of a column in the page', () => {
            const onOpenChange = vi.fn();
            render(<NavSidebar closeOnNavigate items={MENU} onOpenChange={onOpenChange} />);
            press(row('Customers'));
            expect(onOpenChange).not.toHaveBeenCalled();
        });

        describe('above a breakpoint', () => {
            /** A `matchMedia` whose one answer the test flips, telling every listener. */
            const stubMatchMedia = () => {
                const state = { matches: false };
                const listeners = new Set<() => void>();
                const matchMedia = vi.fn((media: string) => ({
                    get matches() {
                        return state.matches;
                    },
                    media,
                    addEventListener: (_type: string, listener: () => void) =>
                        listeners.add(listener),
                    removeEventListener: (_type: string, listener: () => void) =>
                        listeners.delete(listener),
                }));
                vi.stubGlobal('matchMedia', matchMedia);
                const widen = () =>
                    act(() => {
                        state.matches = true;
                        for (const listener of [...listeners]) listener();
                    });
                return { matchMedia, widen, state, listening: () => listeners.size };
            };
            afterEach(() => vi.unstubAllGlobals());

            // Fails if: closeAbove is not read, or reads a breakpoint of its own.
            it('closes the drawer above the breakpoint', () => {
                const media = stubMatchMedia();
                const onOpenChange = vi.fn();
                const { unmount } = render(
                    <NavSidebar
                        drawer
                        open
                        closeAbove="md"
                        items={MENU}
                        onOpenChange={onOpenChange}
                        aria-label="Main"
                    />,
                );
                expect(media.matchMedia).toHaveBeenCalledWith('(min-width: 768px)');
                media.widen();
                expect(onOpenChange.mock.calls).toEqual([[false]]);
                unmount();
                expect(media.listening()).toBe(0);
            });

            it('leaves a closed drawer alone above the breakpoint', () => {
                const media = stubMatchMedia();
                const onOpenChange = vi.fn();
                render(
                    <NavSidebar
                        drawer
                        open={false}
                        closeAbove="md"
                        items={MENU}
                        onOpenChange={onOpenChange}
                        aria-label="Main"
                    />,
                );
                media.widen();
                expect(onOpenChange).not.toHaveBeenCalled();
            });

            // Fails if: a column that is not asked to close above a breakpoint asks a query.
            it("keeps today's drawer without closeAbove", () => {
                const media = stubMatchMedia();
                const onOpenChange = vi.fn();
                render(
                    <NavSidebar
                        drawer
                        open
                        items={MENU}
                        onOpenChange={onOpenChange}
                        aria-label="Main"
                    />,
                );
                media.widen();
                expect(media.matchMedia).not.toHaveBeenCalled();
                expect(onOpenChange).not.toHaveBeenCalled();
            });

            // Fails if: a new target keeps the old target's answer as its baseline.
            it('starts a fresh baseline when closeAbove changes', () => {
                const media = stubMatchMedia();
                const onOpenChange = vi.fn();
                const column = (closeAbove: 'md' | 'xl') => (
                    <NavSidebar
                        drawer
                        open
                        closeAbove={closeAbove}
                        items={MENU}
                        onOpenChange={onOpenChange}
                        aria-label="Main"
                    />
                );
                const { rerender } = render(column('xl'));
                // The window is wide for the new target already, and nobody told the old one.
                media.state.matches = true;
                rerender(column('md'));
                expect(onOpenChange).not.toHaveBeenCalled();
                expect(media.listening()).toBe(1);
            });

            describe('focus', () => {
                function Host() {
                    const [open, setOpen] = useState(false);
                    return (
                        <>
                            <button
                                type="button"
                                data-testid="opener"
                                onClick={() => setOpen(true)}
                            >
                                Menu
                            </button>
                            <NavSidebar
                                drawer
                                open={open}
                                closeAbove="md"
                                items={MENU}
                                onOpenChange={setOpen}
                                aria-label="Main"
                            />
                        </>
                    );
                }
                const setUp = (hideOpener: boolean) => {
                    const media = stubMatchMedia();
                    const view = render(<Host />);
                    const opener = view.getByTestId('opener');
                    opener.focus();
                    fireEvent.click(opener);
                    if (hideOpener) opener.style.display = 'none';
                    return { media, opener };
                };
                const settle = () => act(() => new Promise((resolve) => setTimeout(resolve, 30)));

                // Fails if: a drawer closed by closeAbove while focus is inside it leaves the
                // focus on body although the opener is still there to take it.
                it('returns focus to the opener when focus was inside the drawer', async () => {
                    const { media, opener } = setUp(false);
                    (document.querySelector(ITEM) as HTMLElement).focus();
                    media.widen();
                    await settle();
                    expect(document.querySelector(COLUMN)).toBeNull();
                    expect(document.activeElement).toBe(opener);
                });

                // The consumer who hides the opener at the breakpoint places the focus itself.
                it('leaves focus to the browser when the opener is hidden', async () => {
                    const { media } = setUp(true);
                    (document.querySelector(ITEM) as HTMLElement).focus();
                    media.widen();
                    await settle();
                    expect(document.activeElement).toBe(document.body);
                });

                // Fails if: closing moves focus that was never in the drawer.
                it('moves nothing when focus was outside the drawer', async () => {
                    const { media } = setUp(false);
                    (document.activeElement as HTMLElement).blur();
                    expect(document.activeElement).toBe(document.body);
                    media.widen();
                    await settle();
                    expect(document.activeElement).toBe(document.body);
                });
            });

            it('asks nothing of a column in the page', () => {
                const media = stubMatchMedia();
                const onOpenChange = vi.fn();
                render(<NavSidebar closeAbove="md" items={MENU} onOpenChange={onOpenChange} />);
                media.widen();
                expect(media.matchMedia).not.toHaveBeenCalled();
                expect(onOpenChange).not.toHaveBeenCalled();
            });
        });
    });

    // Fails if: NavSidebar.tsx's, NavNodes.tsx's, NavItem.tsx's or NavGroup.tsx's own source
    // carries a colour utility, inline or inside an arbitrary variant. Every colour of this
    // family lives in navClasses. Pattern copied from NavSection.test.tsx. Comments are stripped
    // first; the source is read as written, not as rendered. The Vue suite pins the chevron's two
    // geometry attributes as known hits; in JSX they are camel-cased and the pattern does not
    // reach them, so here no file has a known hit.
    it('carries no colour utility in its own source', () => {
        const dir = dirname(fileURLToPath(import.meta.url));
        for (const file of ['NavSidebar.tsx', 'NavNodes.tsx', 'NavItem.tsx', 'NavGroup.tsx']) {
            const source = readFileSync(join(dir, file), 'utf8')
                .replace(/\/\*[\s\S]*?\*\//g, '')
                .replace(/^\s*\/\/.*$/gm, '');
            const hits =
                source.match(
                    /(?<![\w-])(?:bg|text|border|ring|fill|stroke|outline|divide|decoration|accent|caret|placeholder|shadow|from|via|to)-[\w[#(]\S*/g,
                ) ?? [];
            expect({ file, hits }).toEqual({ file, hits: [] });
        }
    });
});

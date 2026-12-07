import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { MouseEvent, ReactNode } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import * as navClasses from './navClasses';
import { NAV_FLYOUT_CLOSE_DELAY, NAV_FLYOUT_OPEN_DELAY } from './navChain';
import { NavGroup } from './NavGroup';
import { NavItem } from './NavItem';
import { NavSidebar } from './NavSidebar';
import { NAV_COLLAPSED } from './navRegistry';

installDomShims();

const PANEL = '[data-slot="nav-flyout"]';
const TITLE = '[data-slot="nav-flyout-title"]';
const TRIGGER = '[data-slot="nav-group-trigger"]';
const KIDS = '[data-slot="nav-group-kids"]';
const ITEM = '[data-slot="nav-item"]';
const GROUP = '[data-slot="nav-group"]';
const HOLDS = '[data-slot="nav-group-holds"]';

/**
 * WHAT THIS SUITE CANNOT SEE. jsdom computes no layout and every rect is zero, so the panel's
 * DRAWN position is read in a browser. What IS read here is where the engine puts the panel for
 * a row of a known size in a viewport of a known size: the case below gives the rail's row a
 * rect and the document a 1024 by 768 viewport, which is what the configuration (the side, the
 * alignment, the two offsets, and the engine's own collision handling) is measured through. jsdom
 * reports a zero-wide viewport unless one is given, and the panel then flips to the left.
 */
const VIEWPORT = { clientWidth: 1024, clientHeight: 768 };
const saved = new Map<string, PropertyDescriptor | undefined>();
beforeAll(() => {
    for (const [name, value] of Object.entries(VIEWPORT)) {
        saved.set(name, Object.getOwnPropertyDescriptor(document.documentElement, name));
        Object.defineProperty(document.documentElement, name, { configurable: true, value });
    }
});
afterAll(() => {
    for (const [name, descriptor] of saved) {
        if (descriptor) Object.defineProperty(document.documentElement, name, descriptor);
        else delete (document.documentElement as unknown as Record<string, unknown>)[name];
    }
});

// One rail: a group holding a link and a nested group, which is the record's
// Catalog -> Assemblies -> Wheels chain. `current` names the page the menu holds.
function Menu({ current = '' }: { current?: string }) {
    return (
        <NavGroup label="Catalog" icon={<svg data-testid="catalog-icon" />}>
            <NavItem to="/manufacturers" current={current === '/manufacturers'}>
                Manufacturers
            </NavItem>
            <NavGroup label="Assemblies" icon={<svg data-testid="assemblies-icon" />}>
                <NavItem to="/wheels" current={current === '/wheels'}>
                    Wheels
                </NavItem>
            </NavGroup>
        </NavGroup>
    );
}

let view: ReturnType<typeof render> | undefined;

/**
 * The rail, mounted in the document. The rail state is the CALLER's, so a case can widen the
 * column under a mounted group — which is what a consumer's own `toggle` does — by rendering
 * again with `collapsed` false.
 */
function railWith(collapsed: boolean, current = '', extra: ReactNode = null) {
    const tree = (rail: boolean) => (
        <>
            <NAV_COLLAPSED value={rail}>
                <Menu current={current} />
            </NAV_COLLAPSED>
            {extra}
        </>
    );
    view = render(tree(collapsed));
    return { setCollapsed: (rail: boolean) => view!.rerender(tree(rail)) };
}

const rail = (current = '') => railWith(true, current);

/** The expanded column, for the half of every case that says what a rail does differently. */
function column(current = '') {
    view = render(<Menu current={current} />);
    return view.container;
}

/** Let the engine settle: the panel and its position arrive behind effects and promises. */
const settle = () => act(() => vi.advanceTimersByTimeAsync(0));
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));

/** Every open flyout panel, in the order they were opened. */
const panels = () => [...document.querySelectorAll<HTMLElement>(PANEL)];

/** The row that opens the chain, in the rail column itself. */
const railRow = () => view!.container.querySelector<HTMLElement>(TRIGGER)!;

async function hoverOpen(row: HTMLElement): Promise<void> {
    fireEvent.pointerEnter(row);
    await wait(NAV_FLYOUT_OPEN_DELAY);
    await settle();
}

async function arrowOpen(row: HTMLElement): Promise<void> {
    row.focus();
    fireEvent.keyDown(row, { key: 'ArrowRight' });
    await settle();
    await settle();
}

function press(key: string): void {
    fireEvent.keyDown(document.activeElement!, { key });
}

/**
 * The rows ONE panel draws: its own links, and the triggers of the groups it holds. Written out
 * structurally rather than by calling the component's own `navFlyoutRows`, so that the test and
 * the code cannot agree on a wrong answer.
 */
const rowsOf = (panel: Element) => [
    ...panel.querySelectorAll<HTMLElement>(
        `:scope > ${ITEM}, :scope > [data-slot="nav-group"] > ${TRIGGER}`,
    ),
];

const labels = (panel: Element) => rowsOf(panel).map((row) => row.textContent?.trim());
const classesOf = (el: Element): string[] =>
    (el.getAttribute('class') ?? '').split(/\s+/).filter(Boolean);

// The panel's pointer intent is bound to the element itself, as the Vue panel's is, so the
// DOM's own non-bubbling events are what a hand crossing it sends.
const enter = (el: Element) => el.dispatchEvent(new PointerEvent('pointerenter'));
const leave = (el: Element) => el.dispatchEvent(new PointerEvent('pointerleave'));

/**
 * The hand coming to rest on a row inside a panel long enough to open it, and then crossing into
 * the panel that opened. A nested panel is NOT inside the panel whose row opened it — both are
 * children of `body` — so that crossing is a `pointerleave` on the outer panel as well as on the
 * row, and the case sends all three, in the order a browser sends them.
 */
async function hoverInto(panel: HTMLElement): Promise<HTMLElement> {
    const row = panel.querySelector<HTMLElement>(TRIGGER)!;
    fireEvent.pointerEnter(row);
    await wait(NAV_FLYOUT_OPEN_DELAY);
    await settle();
    const opened = panels().at(-1)!;
    fireEvent.pointerLeave(row);
    leave(panel);
    enter(opened);
    await settle();
    return opened;
}

/** A primary press, as the engine sees one: the pointer goes down, then the click. */
function pressOn(el: Element, button = 0): boolean {
    fireEvent.pointerDown(el, { button, pointerType: 'mouse' });
    return fireEvent.click(el, { button });
}

beforeEach(() => {
    vi.useFakeTimers();
});

afterEach(() => {
    view?.unmount();
    view = undefined;
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.restoreAllMocks();
});

describe('NavFlyout', () => {
    // Fails if: a rail group stops using the flyout, or an expanded group starts using one.
    it('flies out only in a rail', async () => {
        const open = column();
        await hoverOpen(open.querySelector<HTMLElement>(TRIGGER)!);
        expect(panels()).toHaveLength(0);
        // The children stay where the open column draws them, one level in.
        expect(open.querySelector(`${KIDS} > ${ITEM}`)).not.toBeNull();
        view!.unmount();

        rail();
        await hoverOpen(railRow());
        expect(panels()).toHaveLength(1);
        expect(labels(panels()[0]!)).toEqual(['Manufacturers', 'Assemblies']);
        // And they are no longer in the column's own container: the panel holds them.
        expect(view!.container.querySelector(`${KIDS} > ${ITEM}`)).toBeNull();
    });

    // Fails if: nothing resets the group's own disclosure when the rail goes away. A panel state
    // left standing is read twice: no panel, because the rail is gone, and no children in the
    // kids container, because the panel holds them. The keyboard path this case takes does not
    // heal by itself.
    it('gives the children back to the column when it is widened under an open flyout', async () => {
        const { setCollapsed } = railWith(true, '/wheels');
        await settle();
        await arrowOpen(railRow());
        expect(panels()).toHaveLength(1);

        setCollapsed(false);
        await settle();

        expect(panels()).toHaveLength(0);
        // Back in the column's own container: mounted, as they always are, and hidden only
        // because this group's `open` is the consumer's and nobody has opened it.
        const kids = view!.container.querySelector(KIDS)!;
        expect(kids.querySelectorAll(`:scope > ${ITEM}`)).toHaveLength(1);
        expect(kids.querySelectorAll(`:scope > ${GROUP}`)).toHaveLength(1);
        expect(railRow().getAttribute('aria-controls')).toBe(kids.getAttribute('id'));
        // And the group knows again which page it holds, which is what those registrations are.
        expect(classesOf(railRow())).toContain('bg-sidebar-accent');
        expect(view!.container.querySelector(HOLDS)!.textContent).toContain('Wheels');

        // Narrowing again opens nothing by itself: no pointer and no key have asked for it.
        setCollapsed(true);
        await settle();
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: the flyout's children take menu roles, making every page of an app a command.
    it('holds links, not menu items', async () => {
        rail();
        await hoverOpen(railRow());
        const panel = panels()[0]!;
        expect(panel.querySelectorAll('[role="menuitem"]')).toHaveLength(0);
        expect(panel.querySelectorAll('[role="menu"]')).toHaveLength(0);
        expect(panel.querySelector(ITEM)!.tagName).toBe('A');
        // The panel is a named group of links and not a menu of commands, and not the engine's
        // dialog either.
        expect(panel.getAttribute('role')).toBe('group');
        expect(panel.getAttribute('aria-labelledby')).toBe(
            panel.querySelector(TITLE)!.getAttribute('id'),
        );
        expect(panel.querySelector(TITLE)!.textContent).toBe('Catalog');
        expect(panel.hasAttribute('aria-label')).toBe(false);
    });

    // Fails if: the panel's own chrome drifts from the record.
    it('draws the panel at the record’s scale', async () => {
        rail();
        await hoverOpen(railRow());
        expect(classesOf(panels()[0]!)).toEqual(
            expect.arrayContaining([
                'min-w-[178px]',
                'rounded-lg',
                'p-[5px]',
                'bg-popover',
                'text-popover-foreground',
                'border',
                'border-border',
            ]),
        );
    });

    // THE RADIUS IS A PAIR AND BOTH HALVES ARE PINNED HERE: `--radius-md` is `--radius` less 2px,
    // so neither half may drift into the other.
    // Fails if: the row takes `rounded-lg`, the panel takes `rounded-md`, or either takes a
    // bracketed radius.
    it('draws the panel and its rows as the record’s two radius steps, not one', async () => {
        rail();
        await hoverOpen(railRow());
        const panel = panels()[0]!;
        const radiiOf = (el: Element) =>
            classesOf(el).filter((name) => name.startsWith('rounded-'));

        expect(radiiOf(panel)).toEqual(['rounded-lg']);
        expect(radiiOf(panel.querySelector(ITEM)!)).toEqual(['rounded-md']);
        // The same pair in the column the panel hangs off, so the rail's own row is covered too.
        expect(radiiOf(railRow())).toEqual(['rounded-md']);
    });

    // The Vue case reads the configuration off the engine's components. Here the engine's
    // result is read instead, for a row of a known rect in a known viewport: the side, the
    // alignment, the 4px offset off the row, the 8px kept from the viewport's edge, and the
    // engine's own flip. And the panel is anchored to the ROW, not to the column.
    // Fails if: `side`, `align`, `sideOffset` or `collisionPadding` changes, or the anchor does.
    describe('placed beside the row that opened it', () => {
        async function openAt(rect: { left: number; top: number }): Promise<HTMLElement> {
            rail();
            vi.spyOn(railRow(), 'getBoundingClientRect').mockReturnValue(
                DOMRect.fromRect({ x: rect.left, y: rect.top, width: 56, height: 38 }),
            );
            await hoverOpen(railRow());
            await settle();
            return panels()[0]!;
        }
        const wrapper = (panel: HTMLElement) =>
            panel.closest<HTMLElement>('[data-radix-popper-content-wrapper]')!;

        it('opens to the right of the row, top-aligned and 4px off it', async () => {
            const panel = await openAt({ left: 10, top: 50 });
            expect(panel.getAttribute('data-side')).toBe('right');
            expect(panel.getAttribute('data-align')).toBe('start');
            // 10 + 56 + 4.
            expect(wrapper(panel).style.transform).toBe('translate(70px, 50px)');
        });

        it('keeps 8px from the viewport’s edge', async () => {
            // A row scrolled partly out at the top: aligned to it, the panel would start at -20.
            const panel = await openAt({ left: 10, top: -20 });
            expect(wrapper(panel).style.transform).toBe('translate(70px, 8px)');
        });

        it('turns back on itself at the edge of the window', async () => {
            const panel = await openAt({ left: 1000, top: 50 });
            expect(panel.getAttribute('data-side')).toBe('left');
        });
    });

    // Fails if: the panel's rows lose their tab stops, or the panel becomes a focus target
    // itself. The engine's focus scope writes `tabindex="-1"` on the panel; the Vue engine writes
    // it on every row.
    it('leaves the panel’s rows in the tab order', async () => {
        rail();
        await hoverOpen(railRow());
        const panel = panels()[0]!;
        const rows = rowsOf(panel);
        expect(rows).toHaveLength(2);
        for (const row of rows) {
            expect(row.getAttribute('tabindex'), row.textContent ?? '').toBeNull();
        }
        expect(panel.hasAttribute('tabindex')).toBe(false);
        // The control: the same two rows drawn in the expanded column carry no tabindex either,
        // so "no attribute" is the state a link and a button are in when nothing has touched
        // them.
        const open = column();
        const inPlace = [
            ...open
                .querySelector(KIDS)!
                .querySelectorAll(`:scope > ${ITEM}, :scope > ${GROUP} > ${TRIGGER}`),
        ];
        expect(inPlace).toHaveLength(2);
        for (const row of inPlace) {
            expect(row.getAttribute('tabindex'), row.textContent ?? '').toBeNull();
        }
    });

    // Fails if: the engine's focus scope keeps Tab inside the panel. It catches Tab on the last
    // row, cancels it and focuses the first; the panel's native listener keeps that from running,
    // and the browser's own Tab (which jsdom does not perform) is left to leave the panel.
    it('lets Tab leave the panel instead of looping it', async () => {
        rail();
        await arrowOpen(railRow());
        const rows = rowsOf(panels()[0]!);
        const last = rows.at(-1)!;
        last.focus();
        expect(fireEvent.keyDown(last, { key: 'Tab' })).toBe(true);
        expect(document.activeElement).toBe(last);
        rows[0]!.focus();
        expect(fireEvent.keyDown(rows[0]!, { key: 'Tab', shiftKey: true })).toBe(true);
        expect(document.activeElement).toBe(rows[0]);
    });

    // Fails if: widening the column under an open panel drops focus to `body`. Focus moves to the
    // group's own row only if the chain held it.
    describe('when the column is widened under an open panel', () => {
        // The assertion about WHERE focus lands is only worth anything if focus was inside the
        // panel to begin with, so each case states that first.
        it('moves focus to the group’s row when it was inside the panel', async () => {
            const { setCollapsed } = railWith(true);
            await arrowOpen(railRow());
            expect(panels()[0]!.contains(document.activeElement)).toBe(true);

            setCollapsed(false);
            await settle();

            expect(panels()).toHaveLength(0);
            expect(document.activeElement).toBe(railRow());
        });

        // The chain is a sequence of portalled siblings, and focus is in the innermost one.
        it('moves focus to the root group’s row when it was in a nested panel', async () => {
            const { setCollapsed } = railWith(true);
            await arrowOpen(railRow());
            await arrowOpen(panels()[0]!.querySelector<HTMLElement>(TRIGGER)!);
            expect(panels()).toHaveLength(2);
            expect(panels()[1]!.contains(document.activeElement)).toBe(true);

            setCollapsed(false);
            await settle();

            expect(panels()).toHaveLength(0);
            expect(document.activeElement).toBe(railRow());
        });

        // Fails if: the move is made whatever the user was doing, which would take the caret out
        // of the field being typed in.
        it('leaves focus in a field outside the chain', async () => {
            const { setCollapsed } = railWith(true, '', <input data-testid="field" />);
            const field = view!.getByTestId('field');
            await hoverOpen(railRow());
            expect(panels()).toHaveLength(1);
            field.focus();
            expect(document.activeElement).toBe(field);

            setCollapsed(false);
            await settle();

            expect(panels()).toHaveLength(0);
            expect(document.activeElement).toBe(field);
        });

        // Fails if: a dismissal's answer is kept and read by a later widen. Escape with focus in
        // the chain puts it on the row; the field then takes it, and a widen with nothing open
        // must leave it there.
        it('does not act on an earlier dismissal', async () => {
            const { setCollapsed } = railWith(true, '', <input data-testid="field" />);
            const field = view!.getByTestId('field');
            await arrowOpen(railRow());
            press('Escape');
            await settle();
            expect(panels()).toHaveLength(0);
            field.focus();

            setCollapsed(false);
            await settle();
            expect(document.activeElement).toBe(field);
        });
    });

    // Fails if: a dismissal focuses the rail's row whatever the user was doing. The engine's
    // layer answers Escape wherever focus is, and a hover-opened chain asked for no focus at all.
    it('leaves focus where it was when the chain is dismissed from outside it', async () => {
        railWith(true, '', <input data-testid="field" />);
        const field = view!.getByTestId('field');
        await hoverOpen(railRow());
        expect(panels()).toHaveLength(1);
        field.focus();
        expect(document.activeElement).toBe(field);

        fireEvent.keyDown(field, { key: 'Escape' });
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(field);
    });

    // Review Focus 1: the same, for a press outside. A primary press is answered on its click.
    it('leaves focus where it was when the chain is dismissed by a press outside', async () => {
        railWith(true, '', <input data-testid="field" />);
        const field = view!.getByTestId('field');
        await hoverOpen(railRow());
        await wait(10); // the layer arms its outside-press listener one task after it mounts
        field.focus();

        pressOn(field);
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(field);
    });

    // Review Focus 1. Fails if: a panel outlives the row that opened it.
    it('leaves no panel behind when the group that opened it goes', async () => {
        function Host({ show }: { show: boolean }) {
            return <NAV_COLLAPSED value>{show ? <Menu /> : null}</NAV_COLLAPSED>;
        }
        view = render(<Host show />);
        await arrowOpen(railRow());
        await arrowOpen(panels()[0]!.querySelector<HTMLElement>(TRIGGER)!);
        expect(panels()).toHaveLength(2);

        view.rerender(<Host show={false} />);
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.querySelectorAll('[data-radix-focus-guard]')).toHaveLength(0);
    });

    // Fails if: the panel's look is written out inline instead of taken from navClasses.
    it('renders the class strings navClasses exports', async () => {
        rail();
        await hoverOpen(railRow());
        const panel = panels()[0]!;
        expect(classesOf(panel)).toEqual(
            expect.arrayContaining(navClasses.navFlyoutClass.split(' ')),
        );
        expect(classesOf(panel.querySelector(TITLE)!)).toEqual(
            expect.arrayContaining(navClasses.navFlyoutTitleClass.split(' ')),
        );
    });

    // Fails if: the panel opens on a bare pointer crossing instead of on intent.
    it('does not open while the pointer only crosses the row', async () => {
        rail();
        const row = railRow();
        fireEvent.pointerEnter(row);
        await wait(NAV_FLYOUT_OPEN_DELAY - 1);
        // The first of the two assertions is the one that can fail: without a delay the panel is
        // already here by now.
        expect(panels()).toHaveLength(0);
        fireEvent.pointerLeave(row);
        await wait(NAV_FLYOUT_OPEN_DELAY * 10);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // The other half: without this one, a flyout that never opens at all would pass it.
    it('opens once the pointer has rested on the row, and takes no focus', async () => {
        railWith(true, '', <input data-testid="field" />);
        const field = view!.getByTestId('field');
        field.focus();
        await hoverOpen(railRow());
        expect(panels()).toHaveLength(1);
        expect(document.activeElement).toBe(field);
    });

    // Fails if: the pending timer outlives the group.
    it('clears its pending timer when it unmounts', async () => {
        rail();
        fireEvent.pointerEnter(railRow());
        expect(vi.getTimerCount()).toBe(1);
        view!.unmount();
        view = undefined;
        expect(vi.getTimerCount()).toBe(0);
    });

    // Fails if: the panel closes the moment the pointer leaves the row, so it cannot be reached.
    it('stays open while the pointer moves from the row onto the panel', async () => {
        rail();
        await hoverOpen(railRow());
        fireEvent.pointerLeave(railRow());
        await wait(NAV_FLYOUT_CLOSE_DELAY - 1);
        enter(panels()[0]!);
        await wait(NAV_FLYOUT_CLOSE_DELAY * 10);
        await settle();
        expect(panels()).toHaveLength(1);

        leave(panels()[0]!);
        await wait(NAV_FLYOUT_CLOSE_DELAY);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: ArrowLeft stops stepping back up the chain.
    it('opens with ArrowRight and steps back with ArrowLeft', async () => {
        rail();
        await arrowOpen(railRow());
        expect(panels()).toHaveLength(1);
        expect(document.activeElement!.textContent).toContain('Manufacturers');

        const nested = panels()[0]!.querySelector<HTMLElement>(TRIGGER)!;
        await arrowOpen(nested);
        expect(panels()).toHaveLength(2);
        expect(document.activeElement!.textContent).toContain('Wheels');

        press('ArrowLeft');
        await settle();
        expect(panels()).toHaveLength(1);
        expect(document.activeElement).toBe(nested);
        // The outer panel's identity, re-read after the inner one closed.
        const outer = panels()[0]!;
        expect(outer.getAttribute('role')).toBe('group');
        expect(outer.getAttribute('aria-labelledby')).toBe(
            outer.querySelector(TITLE)!.getAttribute('id'),
        );
        expect(outer.getAttribute('id')).toBe(railRow().getAttribute('aria-controls'));

        press('ArrowLeft');
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(railRow());
    });

    // Fails if: the press that shuts the chain is read by the engine's layer as a press OUTSIDE
    // it, so one gesture would shut the chain and open it again.
    it('shuts the chain when the row that opened it is pressed', async () => {
        rail();
        await hoverOpen(railRow());
        expect(panels()).toHaveLength(1);
        // The engine's layer arms its own outside-press listener one task after it mounts.
        await wait(10);
        fireEvent.pointerDown(railRow(), { button: 0, pointerType: 'mouse' });
        await settle();
        expect(panels()).toHaveLength(1);
        fireEvent.click(railRow());
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // The engine defers a primary press to its click, so the case above would pass without the
    // guard. A press with another button is answered at the pointer down, and this is the case
    // that needs the guard: without it the layer dismisses the chain under the row.
    it('keeps the chain on a non-primary press of the row that opened it', async () => {
        rail();
        await hoverOpen(railRow());
        await wait(10);
        fireEvent.pointerDown(railRow(), { button: 1, pointerType: 'mouse' });
        await settle();
        expect(panels()).toHaveLength(1);
    });

    // Fails if: pointer intent stops at one link of the chain. A nested panel is portalled to the
    // end of `body`, so it is NOT inside the panel whose row opened it.
    it('keeps the whole chain while the pointer rests in the panel it opened', async () => {
        rail();
        await hoverOpen(railRow());
        const outer = panels()[0]!;
        fireEvent.pointerLeave(railRow());
        enter(outer);
        await settle();

        const inner = await hoverInto(outer);
        expect(panels()).toHaveLength(2);
        // The fact that makes the relay necessary, stated rather than assumed.
        expect(outer.contains(inner)).toBe(false);

        await wait(NAV_FLYOUT_CLOSE_DELAY * 2);
        await settle();
        expect(labels(panels()[0]!)).toEqual(['Manufacturers', 'Assemblies']);
        expect(panels()).toHaveLength(2);
    });

    // The other half: leaving the innermost panel takes every link with it, root included.
    it('closes the whole chain once the pointer has left the innermost panel', async () => {
        rail();
        await hoverOpen(railRow());
        fireEvent.pointerLeave(railRow());
        enter(panels()[0]!);
        const inner = await hoverInto(panels()[0]!);
        expect(panels()).toHaveLength(2);

        leave(inner);
        await wait(NAV_FLYOUT_CLOSE_DELAY);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: a resting pointer keeps the links BELOW it as well as the links above it. This
    // is also the case that needs the panel's pointer listeners to be the DOM's: along the
    // component tree a nested panel is a descendant of this one, so the hand coming back would
    // be no enter here, and the root would close under it.
    it('closes only the inner link when the pointer returns to its parent panel', async () => {
        rail();
        await hoverOpen(railRow());
        fireEvent.pointerLeave(railRow());
        enter(panels()[0]!);
        const inner = await hoverInto(panels()[0]!);
        expect(panels()).toHaveLength(2);

        leave(inner);
        enter(panels()[0]!);
        await wait(NAV_FLYOUT_CLOSE_DELAY * 2);
        await settle();
        expect(panels()).toHaveLength(1);
        expect(panels()[0]!.querySelector(TITLE)!.textContent).toBe('Catalog');
    });

    // Fails if: the press guard asks one link instead of the chain. With two links open the
    // engine's active layer is the INNER panel, whose own trigger does not contain the rail's.
    it('shuts the chain when the row that opened it is pressed two links deep', async () => {
        rail();
        await arrowOpen(railRow());
        await arrowOpen(panels()[0]!.querySelector<HTMLElement>(TRIGGER)!);
        expect(panels()).toHaveLength(2);
        await wait(10);

        fireEvent.pointerDown(railRow(), { button: 1, pointerType: 'mouse' });
        await settle();
        expect(panels()).toHaveLength(2);
        pressOn(railRow());
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: following a link leaves the chain standing. A keyboard user would be left with
    // the panel over the new page and focus inside it. Enter on a link reaches this through the
    // click an anchor makes of it, which jsdom does not synthesise, so the click is sent here.
    it('closes the whole chain when a link inside it is followed', async () => {
        rail();
        await arrowOpen(railRow());
        const inner = await hoverInto(panels()[0]!);
        expect(panels()).toHaveLength(2);

        const link = inner.querySelector(ITEM)!;
        // jsdom has no navigation to give, and says so on stderr unless the default is taken off.
        link.addEventListener('click', (event) => event.preventDefault(), { once: true });
        fireEvent.click(link);
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(railRow());
    });

    // And a press on a row that has children is NOT following a link: it opens that row's panel.
    it('does not close the chain when a row with children is pressed', async () => {
        rail();
        await arrowOpen(railRow());
        fireEvent.click(panels()[0]!.querySelector(TRIGGER)!);
        await settle();
        await settle();
        expect(panels()).toHaveLength(2);
    });

    // Fails if: the rail's row drops the wash and the bar while its own chain stands open, which
    // is the one cue a 56px column has to the page the whole menu holds.
    it('keeps the rail row marked as the current row while its flyout stands open', async () => {
        rail('/wheels');
        await settle();
        expect(classesOf(railRow())).toContain('bg-sidebar-accent');

        await hoverOpen(railRow());
        await settle();
        expect(panels()).toHaveLength(1);
        expect(classesOf(railRow())).toContain('bg-sidebar-accent');
        expect(classesOf(railRow())).toContain('before:bg-accent-base');
        expect(classesOf(railRow())).not.toContain('text-sidebar-foreground');
    });

    // Fails if: the cascade stops at its second link, which is where a hand-rolled one would.
    it('nests a third link off the second', async () => {
        view = render(
            <NAV_COLLAPSED value>
                <NavGroup label="Catalog">
                    <NavGroup label="Assemblies">
                        <NavGroup label="Wheels">
                            <NavItem to="/rims">Rims</NavItem>
                        </NavGroup>
                    </NavGroup>
                </NavGroup>
            </NAV_COLLAPSED>,
        );
        await arrowOpen(railRow());
        await arrowOpen(panels()[0]!.querySelector<HTMLElement>(TRIGGER)!);
        await arrowOpen(panels()[1]!.querySelector<HTMLElement>(TRIGGER)!);
        expect(panels().map((panel) => panel.querySelector(TITLE)!.textContent)).toEqual([
            'Catalog',
            'Assemblies',
            'Wheels',
        ]);
        expect(document.activeElement!.textContent).toContain('Rims');
    });

    // Fails if: Escape is handled per panel, so it closes one link of the chain.
    it('closes the whole chain on Escape, not one panel', async () => {
        rail();
        await arrowOpen(railRow());
        await arrowOpen(panels()[0]!.querySelector<HTMLElement>(TRIGGER)!);
        expect(panels()).toHaveLength(2);

        press('Escape');
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(railRow());
    });

    // Fails if: the arrows wrap inside a panel, or step into the chain's other links.
    it('clamps ArrowDown and ArrowUp inside one panel', async () => {
        rail();
        await arrowOpen(railRow());
        const rows = rowsOf(panels()[0]!);
        expect(rows).toHaveLength(2);

        press('ArrowUp'); // already on the first row
        await settle();
        expect(document.activeElement).toBe(rows[0]);

        press('ArrowDown');
        await settle();
        expect(document.activeElement).toBe(rows[1]);

        press('ArrowDown'); // already on the last row
        await settle();
        expect(document.activeElement).toBe(rows[1]);
    });

    // Fails if: the panel moves focus over a key a row's own handler has already taken.
    it('leaves an arrow a row has already handled alone', async () => {
        view = render(
            <NAV_COLLAPSED value>
                <NavGroup label="Catalog">
                    <NavItem
                        to="/manufacturers"
                        onKeyDown={(event) => {
                            if (event.key === 'ArrowDown') event.preventDefault();
                        }}
                    >
                        Manufacturers
                    </NavItem>
                    <NavItem to="/price-lists">Price lists</NavItem>
                </NavGroup>
            </NAV_COLLAPSED>,
        );
        await arrowOpen(railRow());
        const first = rowsOf(panels()[0]!)[0]!;
        expect(document.activeElement).toBe(first);
        press('ArrowDown');
        await settle();
        expect(document.activeElement).toBe(first);
    });

    // Fails if: the rail's trigger claims a disclosure over something other than the flyout, or
    // claims one while nothing is open.
    it('points the rail trigger’s disclosure at the panel that opens', async () => {
        rail();
        const row = railRow();
        expect(row.getAttribute('aria-expanded')).toBe('false');
        expect(row.hasAttribute('aria-controls')).toBe(false);

        await hoverOpen(row);
        expect(railRow().getAttribute('aria-expanded')).toBe('true');
        const id = railRow().getAttribute('aria-controls');
        expect(id).toBeTruthy();
        expect(panels()[0]!.getAttribute('id')).toBe(id);
    });

    // Fails if: a rail group's items only exist while its flyout stands open.
    it('keeps naming the page it holds while the flyout is shut', async () => {
        rail('/wheels');
        await settle();
        expect(classesOf(railRow())).toContain('bg-sidebar-accent');
    });

    // Fails if: a current row inside a panel keeps the bar. The bar marks the edge of a column,
    // and a panel has none. `before:content-[""]` has to be GONE and not merely outranked.
    it('drops the current row’s bar inside a panel and keeps its ink', async () => {
        rail('/manufacturers');
        await hoverOpen(railRow());
        const link = panels()[0]!.querySelector(ITEM)!;
        expect(link.getAttribute('aria-current')).toBe('page');
        expect(classesOf(link)).toContain('text-primary-on-wash');
        expect(classesOf(link)).toContain('bg-sidebar-accent');
        expect(classesOf(link)).toContain('before:content-none');
        expect(classesOf(link)).not.toContain('before:content-[""]');
    });

    // The half that keeps the case above from passing for a family that never draws a bar.
    it('keeps the current row’s bar in the column', async () => {
        const open = column('/manufacturers');
        await settle();
        const link = open.querySelector(`${KIDS} ${ITEM}`)!;
        expect(classesOf(link)).toContain('text-primary-on-wash');
        expect(classesOf(link)).toContain('before:content-[""]');
        expect(classesOf(link)).not.toContain('before:content-none');
    });

    // Fails if: a group row inside a panel that holds the current page keeps the bar.
    it('drops the bar on a group row inside a panel that holds the current page', async () => {
        rail('/wheels');
        await hoverOpen(railRow());
        await settle();
        const nested = panels()[0]!.querySelector(TRIGGER)!;
        expect(classesOf(nested)).toContain('text-primary-on-wash');
        expect(classesOf(nested)).toContain('before:content-none');
        expect(classesOf(nested)).not.toContain('before:content-[""]');
        // And the rail's own row, which IS against a column edge, keeps it.
        expect(classesOf(railRow())).toContain('before:content-[""]');
        expect(classesOf(railRow())).not.toContain('before:content-none');
    });

    // Fails if: a row inside a panel is drawn as a rail row, which would drop its label.
    it('draws the rows inside a panel with their labels, at the record’s base scale', async () => {
        rail();
        await hoverOpen(railRow());
        const item = panels()[0]!.querySelector(ITEM)!;
        expect(item.textContent).toBe('Manufacturers');
        expect(classesOf(item)).toContain('h-[31px]');
        expect(classesOf(item)).not.toContain('w-[38px]');
    });

    // Fails if: a press or a key inside a panel runs a handler above the column (ADR 0024).
    it('ends React’s dispatch at the panel', async () => {
        const onClick = vi.fn();
        const onKeyDown = vi.fn();
        view = render(
            <div onClick={onClick} onKeyDown={onKeyDown}>
                <NAV_COLLAPSED value>
                    <Menu />
                </NAV_COLLAPSED>
            </div>,
        );
        await arrowOpen(railRow());
        onKeyDown.mockClear();
        const link = panels()[0]!.querySelector(ITEM)!;
        link.addEventListener('click', (event) => event.preventDefault(), { once: true });
        press('ArrowDown');
        fireEvent.click(link);
        await settle();
        expect(onKeyDown).not.toHaveBeenCalled();
        expect(onClick).not.toHaveBeenCalled();
    });

    // Fails if: NavFlyout.tsx or navChain.ts carries a colour utility, inline or inside an
    // arbitrary variant. Comments are stripped first; the source is read as written.
    it('carries no colour utility in its own source', () => {
        const dir = dirname(fileURLToPath(import.meta.url));
        for (const file of ['NavFlyout.tsx', 'navChain.ts']) {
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

/**
 * `onNavigate` in a panel, and the press on a link that a panel above the innermost one holds
 * (Review Focus 2). The column's `onNavigate` reaches a panel's rows through a context that
 * crosses the portal, and the row's own handler runs before the panel's, so the press is handed
 * on before the chain closes.
 */
describe('NavFlyout, following a link', () => {
    function Rail({ onNavigate }: { onNavigate?: (to: string, event: MouseEvent) => void }) {
        return (
            <NavSidebar collapsed aria-label="Workshop" onNavigate={onNavigate}>
                <Menu />
            </NavSidebar>
        );
    }

    async function twoDeep(onNavigate: (to: string, event: MouseEvent) => void) {
        view = render(<Rail onNavigate={onNavigate} />);
        await arrowOpen(railRow());
        await arrowOpen(panels()[0]!.querySelector<HTMLElement>(TRIGGER)!);
        expect(panels()).toHaveLength(2);
        await wait(10);
    }

    // Fails if: the column's handler does not reach a row two links deep, or the chain stays.
    it('hands a press in a second-link panel to `onNavigate`, and closes the chain', async () => {
        let pressed: EventTarget | null = null;
        const onNavigate = vi.fn((_to: string, event: MouseEvent) => {
            pressed = event.currentTarget;
            event.preventDefault();
        });
        await twoDeep(onNavigate);
        const link = panels()[1]!.querySelector(ITEM)!;
        const followed = pressOn(link);
        expect(onNavigate).toHaveBeenCalledTimes(1);
        expect(onNavigate.mock.calls[0]![0]).toBe('/wheels');
        expect(pressed).toBe(link);
        // The consumer cancelled the anchor's default and routes; the chain closes all the same.
        expect(followed).toBe(false);
        await settle();
        expect(panels()).toHaveLength(0);
        expect(document.activeElement).toBe(railRow());
    });

    // Fails if: the chain's close waits on the consumer cancelling the press.
    it('closes the chain when `onNavigate` does not cancel the press', async () => {
        const onNavigate = vi.fn();
        await twoDeep(onNavigate);
        const link = panels()[1]!.querySelector(ITEM)!;
        // jsdom would report the navigation it cannot perform, so the default is taken off at
        // the document, after every handler of the family has run.
        document.addEventListener('click', (event) => event.preventDefault(), { once: true });
        pressOn(link);
        expect(onNavigate).toHaveBeenCalledWith('/wheels', expect.anything());
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Review Focus 2, the ruling: a press on a link of an OUTER panel while an inner one is open
    // is followed, and the panel's own click closes the chain once the link has had the press.
    // WHICH MECHANISM THIS GUARDS: the engine's, first. Radix defers an outside PRIMARY press to
    // the document's click, which runs after the link's own, so this case stays green with the
    // link half of `ownsTrigger` removed (probed: only the next case reddened). It goes red if
    // the deferral AND the exemption are both gone (the chain is dismissed at the pointer down,
    // so `toHaveLength(2)` fails). The exemption itself is pinned by the non-primary case below;
    // do not delete it on the strength of this one.
    it('follows a link of an outer panel while an inner one is open', async () => {
        const onNavigate = vi.fn((_to: string, event: MouseEvent) => event.preventDefault());
        await twoDeep(onNavigate);
        const link = panels()[0]!.querySelector(ITEM)!;
        let connectedAtClick: boolean | undefined;
        link.addEventListener('click', () => {
            connectedAtClick = link.isConnected;
        });
        fireEvent.pointerDown(link, { button: 0, pointerType: 'mouse' });
        await settle();
        expect(panels()).toHaveLength(2);
        fireEvent.click(link);
        expect(connectedAtClick).toBe(true);
        expect(onNavigate).toHaveBeenCalledWith('/manufacturers', expect.anything());
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // The half of it that the engine's own deferral does not cover, and the ONE case that pins
    // the link half of `ownsTrigger`: a press with another button (a middle press that opens the
    // link in a new tab) is answered at the pointer down, and dismissing the chain there would
    // take the link out from under the press.
    it('keeps the chain on a non-primary press of a link in an outer panel', async () => {
        await twoDeep(vi.fn());
        const link = panels()[0]!.querySelector(ITEM)!;
        fireEvent.pointerDown(link, { button: 1, pointerType: 'mouse' });
        await settle();
        expect(panels()).toHaveLength(2);
        expect(link.isConnected).toBe(true);
    });

    // And only a link counts: a press on anything else in an outer panel is still outside the
    // inner panel, and dismisses the chain.
    it('dismisses the chain on a press elsewhere in an outer panel', async () => {
        await twoDeep(vi.fn());
        fireEvent.pointerDown(panels()[0]!.querySelector(TITLE)!, {
            button: 1,
            pointerType: 'mouse',
        });
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: the chain's close is tied to `onNavigate` rather than to the link: a row with no
    // handler at all still closes the chain.
    it('closes the chain for a plain anchor as well', async () => {
        view = render(<Rail />);
        await arrowOpen(railRow());
        const link = panels()[0]!.querySelector(ITEM)!;
        link.addEventListener('click', (event) => event.preventDefault(), { once: true });
        fireEvent.click(link);
        await settle();
        expect(panels()).toHaveLength(0);
    });

    // Fails if: the click a row's `onNavigate` receives stops at the row and never reaches the
    // panel's handler, or the panel's handler reads `defaultPrevented`.
    it('closes the chain when the row’s own `onClick` cancels the press', async () => {
        const onNavigate = vi.fn();
        function Host() {
            return (
                <NavSidebar collapsed onNavigate={onNavigate}>
                    <NavGroup label="Catalog">
                        <NavItem to="/manufacturers" onClick={(event) => event.preventDefault()}>
                            Manufacturers
                        </NavItem>
                    </NavGroup>
                </NavSidebar>
            );
        }
        view = render(<Host />);
        await arrowOpen(railRow());
        fireEvent.click(panels()[0]!.querySelector(ITEM)!);
        expect(onNavigate).not.toHaveBeenCalled();
        await settle();
        expect(panels()).toHaveLength(0);
    });
});

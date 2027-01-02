import { use, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentProps, ReactNode, Ref } from 'react';
import { NAV_LABELS, navCountTotal, type LinkMatch, type LinkTarget } from '@noix-dev/brix-core';
import type { BreakpointName } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useComposedRef } from '../../lib/Slot';
import { Button } from '../button';
import { XIcon } from '../icon';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { Dialog } from '../dialog';
import { currentFocus, focusInDrawer, isShown } from './closeFocus';
import {
    navColumnHeadClass,
    navColumnHeadRailClass,
    navDrawerBrandPanelClass,
    navDrawerCloseClass,
    navDrawerHeadClass,
    navDrawerPanelClass,
    navSidebarClass,
    navSidebarDrawerClass,
    navSidebarDrawerFooteredClass,
    navSidebarFooterClass,
    navSidebarFooteredClass,
    navSidebarRailClass,
    navSidebarRailRowsClass,
    navSidebarRowsClass,
} from './navClasses';
import type { NavNode } from './navNode';
import { NavNodes, matchedCurrent } from './NavNodes';
import {
    NAV_COLLAPSED,
    NAV_DRAWER,
    NAV_COUNTS,
    NAV_COUNT_CAP,
    NAV_FOLLOWED,
    NAV_NAVIGATE,
} from './navRegistry';
import type { NavCountsApi, NavNavigate } from './navRegistry';

export type NavSidebarProps = Omit<ComponentProps<'nav'>, 'children'> & {
    // ADR 0017.

    /** Whether the column is folded to its narrow rail. The consumer owns it. */
    collapsed?: boolean;
    /** Asked for through the `toggle` `top` is handed; nothing inside the column toggles the rail. */
    onCollapsedChange?: (collapsed: boolean) => void;
    /** The drawer. Absent means the column is in the page, not over it. */
    drawer?: boolean;
    /** Whether the drawer is open. The consumer owns it. */
    open?: boolean;
    /**
     * Asked for when the drawer is dismissed (Escape, a press on the scrim), and with
     * `closeOnNavigate` when a row in it is followed, and with `closeAbove` when the viewport
     * reaches that breakpoint.
     */
    onOpenChange?: (open: boolean) => void;
    /** The object door. Absent means the markup door. */
    items?: NavNode[];
    /** The object door's current page, matched against a node's `to` (a route object by content). */
    current?: LinkTarget;
    /**
     * How the object door matches `current` against the rows' `to`: `exact` (the default), the
     * same destination; `prefix`, also a page under a row's path at a segment boundary
     * (`/settings` is current on `/settings/users`, never on `/settingsx`). The longest row wins
     * and the root (`/`) and a route object match exactly only, so at most one destination is
     * current (two rows with that same `to` both are).
     */
    match?: LinkMatch;
    /**
     * In a drawer, ask for `onOpenChange(false)` when a row is followed in place. Absent, the
     * drawer stays open until it is dismissed.
     */
    closeOnNavigate?: boolean;
    /**
     * In a drawer, ask for `onOpenChange(false)` when the viewport reaches this breakpoint while
     * the drawer is open. Absent, a widening window leaves the drawer as it is.
     */
    closeAbove?: BreakpointName;
    /** How high a row's visible count may read: above it the count reads `cap+`. */
    countCap?: number;
    /**
     * Called with the sum of the counts in the column, on mount and whenever it changes; a shut
     * markup drawer reports nothing (see COUNTS).
     */
    onWaitingChange?: (total: number) => void;
    /**
     * In a drawer, the brand drawn in the header row beside the close button; with `columnBrand`,
     * the brand at the head of the column (the Vue `#brand`). A node, or a function handed the
     * rail state that returns one.
     */
    brand?: ReactNode | ((state: { collapsed: boolean }) => ReactNode);
    /**
     * Outside a drawer, draw `brand` as a head row at the top of the column, at the height of the
     * frame's bar. Absent, `brand` is drawn in a drawer only.
     */
    columnBrand?: boolean;
    /**
     * Delivered to every row the column draws, in the column, in the drawer and in every flyout
     * panel of the rail; a row's own `onNavigate` stands in for it. Called with the destination
     * and the press for a primary press without modifier keys on a row that has `to` and no
     * `target` other than `_self`, after the row's own `onClick`; cancel the event and route. Not
     * given, a row is a plain anchor. A row followed in a flyout panel closes the whole chain,
     * whether or not the event was cancelled. React-only.
     */
    onNavigate?: NavNavigate;
    /** Drawn above the rows, handed the rail state and a `toggle` that asks for the other one. */
    top?: (state: { collapsed: boolean; toggle: () => void }) => ReactNode;
    /**
     * Pinned below the rows, outside their scroller, such as a sign-out row: a node, or a function
     * handed the rail state that returns one (the Vue `#footer` slot).
     */
    footer?: ReactNode | ((state: { collapsed: boolean }) => ReactNode);
    /** The markup door's rows, or a function handed the rail state that returns them. */
    children?: ReactNode | ((state: { collapsed: boolean }) => ReactNode);
};

/**
 * The navigation column, in three widths: 216px in the page, the 56px rail, and a drawer over
 * the page. It is written in one of two ways that draw the same menu: as markup (`NavSection`,
 * `NavGroup` and `NavItem` as children) or as an object (`items`, walked into those same three
 * components). With `items` the children are not drawn.
 *
 * `collapsed` (the rail) and `open` (the drawer) belong to the consumer (ADR 0017); the column
 * only asks for a change, and holds neither, so there is no `defaultCollapsed` or `defaultOpen`.
 * Nothing inside it toggles the rail, so `onCollapsedChange` is called through the `toggle` the
 * `top` render function is handed, for a consumer who wants the button there. `top` is handed
 * `{ collapsed, toggle }` so a search field can shrink with the rail.
 *
 * CHILDREN MAY BE A FUNCTION HANDED `{ collapsed }`, for the reason the markup door exists. The
 * three components read the rail through a context that is not exported from the package barrel
 * and is not meant to be, but the argument for markup over an object is that an object door
 * breaks at the first row that is not a menu item (a separator carrying a count, a live status
 * line), and those are exactly the rows that have to shrink when the column does. `collapsed`
 * is the RAIL, false in a drawer, which is always the expanded column.
 *
 * THE ONE ASYMMETRY BETWEEN THE DOORS. They draw the same rows, but not the same behaviour: a
 * markup group's `open` is the consumer's, while an object group's is kept inside the column,
 * because a `NavNode` carries no open state to own. It opens by default when it holds the current
 * page, and a press overrides that until the column unmounts. A consumer who must drive open
 * state writes markup.
 *
 * ROUTING. Every row is drawn through the application's link door (`LinkDoorProvider`), else as a
 * plain anchor. `onNavigate` (React-only) overrides the door for a string `to`; it reaches every
 * row the column draws, through a context that crosses the drawer's portal and the portals of the
 * rail's flyout panels.
 *
 * THE WIDTHS. `w-54` is 216px and `w-14` is 56px. A class name is not a drawn width, so what is
 * drawn is read in the browser, not here.
 *
 * THE DRAWER is the shipped edge `Dialog` (`edge="start"`), which owns the scrim, the focus
 * trap and dismissal; Escape and a press on the scrim arrive here as `onOpenChange`. The panel
 * takes `w-54 max-w-[85vw]` through the dialog's `className`, which merges after its edge map's
 * `w-[95vw]`, and `p-0 gap-0` so the column, not the dialog's padding, is what fills it. A
 * drawer is always the expanded column; `collapsed` is ignored there. Without `brand` it has no
 * close button of its own (`hideClose`): the scrim and Escape dismiss it.
 *
 * THE LANDMARK. The column is a `<nav>`. Several navigation landmarks on a page each need their
 * own accessible name, so pass `aria-label` (or `aria-labelledby`): DOM props land on the
 * `<nav>`. In a drawer they also name the dialog, which has no heading: an `aria-label` is used
 * as it stands, and an `aria-labelledby` is resolved to the text of the element it points at
 * when the drawer is drawn (the `Dialog` itself reads only `aria-label`).
 *
 * A ROW IN THE RAIL NEEDS AN ICON (see `NavItem`): the rail prints no labels.
 *
 * THE FOOTER. `footer` is pinned below the rows and never scrolls: the column becomes a wrapper
 * that stops scrolling, the `<nav>` inside it holds `top` and the rows and scrolls, and the footer
 * follows the `<nav>` (see "the column around the `<nav>`" below). Given as a function it is handed
 * `{ collapsed }`, like the children, so it can shrink with the rail, and it is drawn in a drawer
 * as well, below the rows. It draws no edge or ground of its own. Without it the column is drawn
 * as it always was, the `<nav>` its own scroller (see `navSidebarFooteredClass`). Pinning needs a
 * bounded height: in the page the column is as tall as the box the consumer puts it in (a column in
 * an unbounded box grows and nothing scrolls), and in a drawer it takes the dialog body's height
 * (`navSidebarDrawerFooteredClass`).
 *
 * CLOSING THE DRAWER ON NAVIGATION. With `closeOnNavigate`, a drawer asks for
 * `onOpenChange(false)` when one of its rows is followed in place: a primary press without
 * modifier keys on a row with `to` and no `target` other than `_self`, not prevented by the
 * row's own `onClick`. It is asked for after that `onClick` and after `onNavigate`.
 *
 * CLOSING THE DRAWER ABOVE A BREAKPOINT. With `closeAbove` (a name of core's `BREAKPOINTS`), an
 * open drawer asks for `onOpenChange(false)` when the viewport reaches that breakpoint, so a drawer
 * left open while the window widens past it gives the page back. It answers the change only: a
 * drawer opened on a viewport that is already wider stays open. Without `closeAbove`, or outside a
 * drawer, no media query is asked. A new `closeAbove` while the drawer is open starts from its own
 * answer: one that already matches closes nothing. When it closes the drawer and the focus was
 * inside it, the focus goes to the element the drawer opened from, if that is in the document and
 * shown; otherwise nothing is moved and the browser leaves the focus on the page, which is the
 * consumer's to place when the opener is hidden at that breakpoint. Focus that was outside the
 * drawer is never moved.
 *
 * COUNTS. A row's `count` is drawn at its end (see `NavItem`); `countCap` caps the visible text of
 * every count in the column (`99+`), and the screen reader still hears the full number. The
 * column reports what waits in it through `onWaitingChange`, on mount and whenever the sum
 * CHANGES, and never a sum it cannot see whole. The object door sums its nodes with core's
 * `navCountTotal`, from the data, so it reports from mount whether a drawer is open or shut. The
 * markup door sums the counts its mounted rows give, and a shut markup drawer mounts no rows: A
 * MARKUP DRAWER CANNOT FEED THE MENU BUTTON WHILE IT IS SHUT, which is when the button is seen. It
 * says nothing while shut (never a 0, and never a figure older than the rows), reports once its
 * rows are all in when it opens, and only if the total differs from what it said last. So a
 * consumer of the markup door passes the total to `NavMenuButton` themselves (core's
 * `navCountTotal` over their own data, or their own sum), or passes `items`. A rail group's rows
 * moving into its flyout change nothing. `NavMenuButton` draws the total as a dot on the menu
 * button.
 *
 * THE COMPLETE DRAWER. `brand` in a drawer draws a header row above the rows: the brand and a
 * ghost close button ("Close menu", from the label contract), which takes the focus when the
 * drawer opens, whatever the brand holds, and asks for `onOpenChange(false)`. The panel is then
 * `min(85vw, 288px)` wide instead of the column's 216px. Outside a drawer `brand` is not drawn,
 * unless `columnBrand` asks for it (below). Without it the drawer is today's.
 *
 * THE BRAND AT THE HEAD OF THE COLUMN. With `columnBrand`, outside a drawer, `brand` is drawn as
 * a head row at the top of the column, above the rows and outside their scroller, in
 * `data-slot="nav-sidebar-head"`: the drawer head's look without its close button, at least as
 * tall as the frame's bar (`--brix-frame-bar-height`) and never under 46px, also where no frame
 * writes it or the bar is empty, so that the head's rule meets the bar's when `FrameSidebar` puts its bar over the content column only. The
 * column is then the wrapper described below. Given as a function, `brand` is handed
 * `{ collapsed }`: in the rail the head is centred in the rail's width and shows what it draws
 * for it, such as the mark alone. In a drawer `columnBrand` changes nothing: the brand is the
 * complete drawer's header.
 *
 * A SIGN-OUT ROW in the footer is the consumer's, and the spec's recipe for it is a destructive
 * `NavItem`: `className` `text-destructive hover:text-sidebar-accent-foreground`, which draws
 * `--destructive` on `--sidebar` and the hover ink on the hover fill, both measured pairs. Neither
 * door draws it, because it is an action and not a page.
 *
 * THE COLUMN AROUND THE `<nav>`. With a footer, a complete drawer's header or the column's head,
 * the column is a wrapper that carries the column's classes, `className` and `style`, so those two always land on
 * the element that is the column; the `<nav>` inside it holds `top` and the rows and scrolls, and
 * the footer follows the `<nav>`, because a user menu or a sign-out row is not navigation. Every
 * other prop, the `ref` included, still lands on the `<nav>`. Without either, the `<nav>` is the
 * column, as it always was.
 *
 * The consumer's props are spread before `data-slot`, so they cannot overwrite the selector
 * anchor.
 */
export function NavSidebar({
    collapsed,
    onCollapsedChange,
    drawer,
    open,
    onOpenChange,
    items,
    current,
    match,
    closeOnNavigate,
    closeAbove,
    countCap,
    onWaitingChange,
    brand,
    columnBrand,
    onNavigate,
    top,
    footer,
    className,
    style,
    children,
    ref,
    ...rest
}: NavSidebarProps) {
    // The object door's groups' open state, keyed by node path (see NavNodes).
    const [openState, setOpenState] = useState<Record<string, boolean>>({});
    const rail = !drawer && !!collapsed;

    // Read on every render: the element an `aria-labelledby` points at is read from the document
    // when the drawer is drawn.
    function dialogName(): string | undefined {
        const label = rest['aria-label'];
        if (typeof label === 'string' && label.trim()) return label;
        const ids = rest['aria-labelledby'];
        // No document in a server render: there is nothing to read the name from.
        if (typeof ids !== 'string' || typeof document === 'undefined') return undefined;
        const text = ids
            .split(/\s+/)
            .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
            .filter(Boolean)
            .join(' ');
        return text || undefined;
    }

    // The focus the drawer opened from, and whether focus was inside it when `closeAbove` closed
    // it. The Dialog's own return is not used for that close: it moves focus even when it was on
    // the page and does not ask whether the opener can take it.
    const openedFrom = useRef<HTMLElement | null>(null);
    const closing = useRef<{ focusInside: boolean } | null>(null);
    useLayoutEffect(() => {
        if (open) {
            openedFrom.current = currentFocus();
            closing.current = null;
        }
    }, [open]);

    const footed = footer !== undefined && footer !== null && footer !== false;
    const labels = useFamilyLabels(NAV_LABELS);
    const hasBrand = brand !== undefined && brand !== null && brand !== false;
    const branded = !!drawer && hasBrand;
    // The brand at the head of a column in the page.
    const headed = !drawer && !!columnBrand && hasBrand;
    // A wrapper around the `<nav>` where something that is not navigation sits beside it.
    const framed = footed || branded || headed;
    const brandNode = typeof brand === 'function' ? brand({ collapsed: rail }) : brand;
    const closeRef = useRef<HTMLButtonElement>(null);

    // What waits in the column. The markup door's rows register their counts in a map the column
    // reads in its own layout effect, which runs after theirs in the same commit; a change bumps
    // `version` so the column renders, and reads again, even when only a row rendered.
    const rowCounts = useRef(new Map<object, number>());
    const [, setVersion] = useState(0);
    const registry = useMemo<NavCountsApi>(
        () => ({
            register(count) {
                const token = {};
                rowCounts.current.set(token, count);
                setVersion((version) => version + 1);
                return () => {
                    rowCounts.current.delete(token);
                    setVersion((version) => version + 1);
                };
            },
        }),
        [],
    );
    const reportWaiting = useRef(onWaitingChange);
    useEffect(() => {
        reportWaiting.current = onWaitingChange;
    });
    // The `<nav>` while it is in the document: a markup drawer's rows are mounted exactly then, and
    // its rows' layout effects have run by the time its ref is attached. In a drawer the ref's
    // arrival renders the column again, because the drawer's content commits after the column.
    const navMounted = useRef(false);
    const markNav = useCallback(
        (node: HTMLElement | null) => {
            navMounted.current = node !== null;
            if (drawer) setVersion((version) => version + 1);
        },
        [drawer],
    );
    const navRef = useComposedRef(ref as Ref<HTMLElement> | undefined, markNav);
    // What was last reported, so that only a change is: a reopen that finds the same total says
    // nothing. A markup door reads its rows only while the `<nav>` is in the document, after they
    // have all registered, so neither a 0 nor a partial sum is said, and a shut drawer says nothing.
    const reported = useRef<number | null>(null);
    useLayoutEffect(() => {
        let total = 0;
        if (items) total = navCountTotal(items);
        else if (!navMounted.current) return;
        else for (const count of rowCounts.current.values()) total += count;
        if (reported.current === total) return;
        reported.current = total;
        reportWaiting.current?.(total);
    });
    // A column that is not a drawer closing on navigation passes on what encloses it: the sheet of
    // a tab bar's More entry holds a column and closes when one of its rows is followed.
    const enclosing = use(NAV_FOLLOWED);
    const followed = drawer && open && closeOnNavigate ? () => onOpenChange?.(false) : enclosing;

    const rows = (
        <>
            {top?.({ collapsed: rail, toggle: () => onCollapsedChange?.(!rail) })}
            {items ? (
                <NavNodes
                    nodes={items}
                    current={matchedCurrent(items, current, match)}
                    state={openState}
                    onStateChange={(key, value) =>
                        setOpenState((state) => ({ ...state, [key]: value }))
                    }
                />
            ) : typeof children === 'function' ? (
                children({ collapsed: rail })
            ) : (
                children
            )}
        </>
    );

    const column = (
        <NAV_COLLAPSED value={rail}>
            <NAV_DRAWER value={!!drawer}>
                <NAV_NAVIGATE value={onNavigate}>
                    <NAV_FOLLOWED value={followed}>
                        <NAV_COUNTS value={registry}>
                            <NAV_COUNT_CAP value={countCap}>
                                {framed ? framedColumn() : plainColumn()}
                            </NAV_COUNT_CAP>
                        </NAV_COUNTS>
                    </NAV_FOLLOWED>
                </NAV_NAVIGATE>
            </NAV_DRAWER>
        </NAV_COLLAPSED>
    );

    // The column with something beside the `<nav>`: a wrapper carries the column's classes, the
    // `<nav>` holds the rows and scrolls, and the header and the footer sit outside it.
    function framedColumn() {
        return (
            <div
                data-slot="nav-sidebar-column"
                data-rail={rail ? '' : undefined}
                className={cn(
                    navSidebarClass,
                    navSidebarFooteredClass,
                    rail && navSidebarRailClass,
                    drawer && navSidebarDrawerClass,
                    drawer && navSidebarDrawerFooteredClass,
                    className,
                )}
                style={style}
            >
                {headed ? (
                    <div
                        data-slot="nav-sidebar-head"
                        className={cn(navColumnHeadClass, rail && navColumnHeadRailClass)}
                    >
                        {brandNode}
                    </div>
                ) : null}
                {branded ? (
                    <div data-slot="nav-sidebar-head" className={navDrawerHeadClass}>
                        {brandNode}
                        <Button
                            ref={closeRef}
                            type="button"
                            variant="ghost"
                            size="icon-sm"
                            className={navDrawerCloseClass}
                            aria-label={labels.navCloseMenu}
                            onClick={() => onOpenChange?.(false)}
                        >
                            <XIcon />
                        </Button>
                    </div>
                ) : null}
                <nav
                    {...rest}
                    ref={navRef}
                    data-slot="nav-sidebar"
                    className={cn(navSidebarRowsClass, rail && navSidebarRailRowsClass)}
                >
                    {rows}
                </nav>
                {footed ? (
                    <div data-slot="nav-sidebar-footer" className={navSidebarFooterClass}>
                        {typeof footer === 'function' ? footer({ collapsed: rail }) : footer}
                    </div>
                ) : null}
            </div>
        );
    }

    // The column as it always was: the `<nav>` is the column and scrolls itself.
    function plainColumn() {
        return (
            <nav
                {...rest}
                ref={navRef}
                style={style}
                data-slot="nav-sidebar"
                data-rail={rail ? '' : undefined}
                className={cn(
                    navSidebarClass,
                    rail && navSidebarRailClass,
                    drawer && navSidebarDrawerClass,
                    className,
                )}
            >
                {rows}
            </nav>
        );
    }

    if (!drawer) return column;
    return (
        <>
            {closeAbove !== undefined && (
                <CloseAbove
                    target={closeAbove}
                    onReach={() => {
                        if (!open) return;
                        closing.current = { focusInside: focusInDrawer('nav-sidebar') };
                        onOpenChange?.(false);
                    }}
                />
            )}
            <Dialog
                open={!!open}
                edge="start"
                hideClose
                aria-label={dialogName()}
                className={cn(navDrawerPanelClass, branded && navDrawerBrandPanelClass)}
                onOpenChange={(value) => onOpenChange?.(value)}
                onOpenAutoFocus={(event) => {
                    // A complete drawer opens on its close button, whatever the brand holds.
                    const close = closeRef.current;
                    if (!branded || close === null) return;
                    event.preventDefault();
                    close.focus();
                }}
                onCloseAutoFocus={(event) => {
                    const request = closing.current;
                    closing.current = null;
                    if (request === null) return;
                    event.preventDefault();
                    const opener = openedFrom.current;
                    if (request.focusInside && opener !== null && isShown(opener)) opener.focus();
                }}
            >
                {column}
            </Dialog>
        </>
    );
}

/**
 * Asks `useBreakpoint(target)` and calls `onReach` when it turns true, never at the first render.
 * A component of its own so that a column without `closeAbove` asks no media query at all.
 */
function CloseAbove({ target, onReach }: { target: BreakpointName; onReach: () => void }) {
    const wide = useBreakpoint(target);
    const reach = useRef(onReach);
    const before = useRef(wide);
    const asked = useRef(target);
    useEffect(() => {
        reach.current = onReach;
    });
    useEffect(() => {
        // A new target starts from its own answer: one that already matches closes nothing.
        if (asked.current !== target) {
            asked.current = target;
            before.current = wide;
            return;
        }
        if (wide && !before.current) reach.current();
        before.current = wide;
    }, [wide, target]);
    return null;
}

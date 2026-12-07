import { use, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentProps, KeyboardEvent, ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { NavFlyout } from './NavFlyout';
import { NAV_CHAIN, NAV_FLYOUT_CLOSE_DELAY, NAV_FLYOUT_OPEN_DELAY } from './navChain';
import {
    navChevronClass,
    navChevronShutClass,
    navHoldsClass,
    navIconClass,
    navIconCurrentClass,
    navIconRailClass,
    navIconRestClass,
    navKidsClass,
    navLabelClass,
    navRowBarlessClass,
    navRowClass,
    navRowCollapsedClass,
    navRowCurrentClass,
    navRowDepthClass,
    navRowInteractiveClass,
} from './navClasses';
import { given } from './navNode';
import { NAV_COLLAPSED, NAV_DEPTH, NAV_GROUP } from './navRegistry';
import type { NavEntry, NavGroupApi } from './navRegistry';

export type NavGroupProps = Omit<ComponentProps<'div'>, 'children'> & {
    /** The trigger row's label, and the name the group is known by. */
    label: string;
    // ADR 0017.

    /** Whether the group is open in the column. The consumer owns it. */
    open?: boolean;
    /** Asked for by a press on the trigger in the column; the group never sets `open` itself. */
    onOpenChange?: (open: boolean) => void;
    /** The trigger row's leading glyph, a node (the Vue `#icon` slot). */
    icon?: ReactNode;
    /** The rows and groups the group holds. */
    children?: ReactNode;
};

/**
 * A navigation level that holds levels: a trigger row and, beneath it, the items and groups it
 * contains. `open` is the consumer's; the group only asks for a change, through `onOpenChange`,
 * and holds no open state of its own in the column, so there is no `defaultOpen`.
 *
 * Who owns `open` is ADR 0017.
 *
 * While shut it names the current page it holds, and is drawn as a current row while it does,
 * as the record draws it. To know that it needs its items mounted even when they are not on
 * screen, so the kids are hidden with `display: none` (the Vue `v-show`) and stay mounted: they
 * still register, and are out of the accessibility tree, the pointer's reach and the tab order.
 *
 * WHERE THE CHILDREN GO, AND WHO OWNS THE DISCLOSURE. In the open column they are drawn in place,
 * one level in, under the consumer's `open`. In a 56px rail there is no room for 22px of indent,
 * and in a 178px panel no more, so a group **in either** hands its children to a panel beside the
 * row instead (the record's cascade, `NavFlyout`) and the group's own disclosure state is then the
 * panel's, kept here and NOT the consumer's: a panel that opens under the pointer must not quietly
 * expand a group the consumer believes is shut. So a press there asks the consumer for nothing,
 * and `open` is left untouched.
 *
 * THE CHILDREN ARE MOUNTED IN ONE OF THE TWO PLACES, AND ALWAYS IN EXACTLY ONE. While the panel is
 * shut they sit in the hidden kids container; while it is open they are in the panel. Both halves
 * register, so the one cue a 56px column has to the page the whole menu holds — the row drawn as
 * the current row — survives a shut panel. The state to rule out is the one where they are in
 * NEITHER, which is what the widen handling below exists for.
 *
 * THE TRIGGER'S ATTRIBUTES DESCRIBE THE THING THAT OPENS. `aria-expanded` is the disclosure's
 * state wherever the children are, and `aria-controls` names them: the kids container in the open
 * column, and the panel in a rail — but only while that panel is rendered, because a shut panel is
 * not in the document and an `aria-controls` pointing at nothing is worse than none.
 *
 * DRAWN AS THE CURRENT ROW, which is a different question from being open. Where the children
 * are drawn in place, an open group must not take the marking: the current row is on screen one
 * level in and would be said twice. IN THE RAIL the children are never in the column at all, so
 * the row carries it whether its panel stands open or not, and prints no holds label, which needs
 * the room a label has. A row inside a PANEL keeps the in-place rule and steps back while its own
 * panel is open, and draws no bar, because a panel has no column edge to hang one on.
 *
 * POINTER INTENT is the difference between a pointer that crosses the row and one that stays on
 * it: 200ms before a panel opens and 300ms before it goes (`navChain.ts`), one pending timer at a
 * time, cleared on unmount. Entering the row cancels a pending close, leaving it cancels a pending
 * open, and the panel reports its own intent through the same two calls. A press is intent
 * already stated and waits for nothing. `ArrowRight` opens the panel and steps into it.
 *
 * A WIDEN UNDER AN OPEN PANEL. The panel's state goes when the rail does: the column widened by
 * the `toggle` its `top` is handed takes the panel out, and the group's own state is reset with
 * it, or the children would be in neither place and narrowing again would open a panel nobody
 * asked for. Focus moves to this row only if the chain held it, read as the panel leaves, while
 * it is still in the document, so a caret in a field elsewhere stays there.
 *
 * REGISTRATION. The items and groups inside announce themselves in a layout effect through the
 * `NAV_GROUP` context, and a nested group tells its own parent about the page it holds, so a shut
 * ancestor can name a page two levels down. The context crosses a portal, so a row drawn in the
 * panel still registers with the group whose children it is. "The first current entry" is read
 * from registration order and nothing order-sensitive is.
 */
export function NavGroup({
    label,
    open,
    onOpenChange,
    icon,
    className,
    children,
    ...rest
}: NavGroupProps) {
    const depth = use(NAV_DEPTH);
    const collapsed = use(NAV_COLLAPSED);
    const parent = use(NAV_GROUP);
    const chain = use(NAV_CHAIN);

    // A rail row flies out; so does a row already inside a panel, which is what carries the
    // cascade past its second link. Nothing else does.
    const flyout = collapsed || chain !== null;

    const nextId = useRef(0);
    const [entries, setEntries] = useState<ReadonlyArray<{ id: number; entry: NavEntry }>>([]);
    const api = useMemo<NavGroupApi>(
        () => ({
            register(entry) {
                const id = nextId.current++;
                setEntries((list) => [...list, { id, entry }]);
                return () => setEntries((list) => list.filter((item) => item.id !== id));
            },
        }),
        [],
    );

    const holds = entries.find((item) => item.entry.current)?.entry;

    // A nested group tells its own parent about the page it holds, so a shut ancestor can name it.
    const ownLabel = holds?.label ?? label;
    const ownCurrent = !!holds;
    useLayoutEffect(
        () => parent?.register({ label: ownLabel, current: ownCurrent }),
        [parent, ownLabel, ownCurrent],
    );

    const rowRef = useRef<HTMLButtonElement>(null);
    const [flyoutOpen, setFlyoutOpen] = useState(false);
    // Whether the open now in flight is also to take focus into the panel. ArrowRight asks for
    // that; a pointer never does, or a hand crossing the column would take the keyboard with it.
    const [enterOnOpen, setEnterOnOpen] = useState(false);
    // The panel's state as last set, for the pointer's timer, which reads it when it is asked.
    const flyoutOpenNow = useRef(false);

    // The rail is gone, so the panel's state goes with it (see the docblock). Adjusted while
    // rendering, so the commit that takes the panel out puts the children back in the column.
    const [flew, setFlew] = useState(flyout);
    if (flew !== flyout) {
        setFlew(flyout);
        if (!flyout) {
            setFlyoutOpen(false);
            setEnterOnOpen(false);
        }
    }

    // The group's disclosure: the panel's state where there is one, the consumer's where not.
    const isOpen = flyout ? flyoutOpen : !!open;
    const holdsCurrent = (collapsed || !isOpen) && !!holds;
    const kidsId = useId();

    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    function cancel(): void {
        if (timer.current !== undefined) clearTimeout(timer.current);
        timer.current = undefined;
    }

    /** State stated outright: a press, a key, or the panel saying it has been dismissed. */
    function setFlyout(next: boolean, enter = false): void {
        cancel();
        flyoutOpenNow.current = next;
        setEnterOnOpen(next && enter);
        setFlyoutOpen(next);
    }

    /** State asked for by a pointer, which has to mean it by staying. */
    function intend(next: boolean): void {
        cancel();
        if (next === flyoutOpenNow.current) return;
        timer.current = setTimeout(
            () => {
                timer.current = undefined;
                setFlyout(next);
            },
            next ? NAV_FLYOUT_OPEN_DELAY : NAV_FLYOUT_CLOSE_DELAY,
        );
    }
    useEffect(() => () => cancel(), []);

    // Whether focus stood in the chain as its panel left the document, told by the panel. Read in
    // the same commit and then forgotten, so a dismissal's answer cannot reach a later widen.
    const chainHeldFocus = useRef(false);
    useLayoutEffect(() => {
        if (flyout) return;
        cancel();
        flyoutOpenNow.current = false;
        if (chainHeldFocus.current) rowRef.current?.focus();
    }, [flyout]);
    useLayoutEffect(() => {
        chainHeldFocus.current = false;
    });

    function press(): void {
        if (flyout) setFlyout(!flyoutOpen);
        else onOpenChange?.(!isOpen);
    }

    /**
     * ArrowRight opens the panel and steps into it. The step in is not counted in commits here:
     * `NavFlyout` is handed `enter` and takes the focus when its own panel element arrives.
     */
    function onKeyDown(event: KeyboardEvent<HTMLButtonElement>): void {
        if (!flyout || event.key !== 'ArrowRight' || event.defaultPrevented) return;
        event.preventDefault();
        setFlyout(true, true);
    }

    return (
        <div {...rest} data-slot="nav-group" className={cn('grid', className)}>
            <button
                ref={rowRef}
                type="button"
                data-slot="nav-group-trigger"
                aria-expanded={isOpen}
                aria-controls={flyout && !flyoutOpen ? undefined : kidsId}
                title={collapsed ? label : undefined}
                className={cn(
                    navRowClass,
                    navRowDepthClass(depth),
                    navRowInteractiveClass,
                    holdsCurrent && navRowCurrentClass,
                    holdsCurrent && chain !== null && navRowBarlessClass,
                    collapsed && navRowCollapsedClass,
                )}
                onClick={press}
                onKeyDown={onKeyDown}
                onPointerEnter={flyout ? () => intend(true) : undefined}
                onPointerLeave={flyout ? () => intend(false) : undefined}
            >
                {given(icon) ? (
                    <span
                        className={cn(
                            navIconClass,
                            holdsCurrent ? navIconCurrentClass : navIconRestClass,
                            collapsed && navIconRailClass,
                        )}
                    >
                        {icon}
                    </span>
                ) : null}
                {!collapsed ? (
                    <>
                        <span className={cn(navLabelClass, holdsCurrent && 'flex-initial')}>
                            {label}
                        </span>
                        {holdsCurrent ? (
                            <span data-slot="nav-group-holds" className={navHoldsClass}>
                                · {holds!.label}
                            </span>
                        ) : null}
                        <svg
                            data-slot="nav-group-chevron"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2.5"
                            strokeLinecap="round"
                            aria-hidden="true"
                            className={cn(
                                navChevronClass,
                                (flyout || !isOpen) && navChevronShutClass,
                            )}
                        >
                            <path d="m6 9 6 6 6-6" />
                        </svg>
                    </>
                ) : (
                    <span className="sr-only">{label}</span>
                )}
            </button>
            {flyout && flyoutOpen ? (
                <NAV_GROUP value={api}>
                    <NavFlyout
                        id={kidsId}
                        label={label}
                        reference={rowRef}
                        enter={enterOnOpen}
                        onClose={() => setFlyout(false)}
                        onIntent={intend}
                        onGone={(held) => {
                            chainHeldFocus.current = held;
                        }}
                    >
                        {children}
                    </NavFlyout>
                </NAV_GROUP>
            ) : null}
            <div
                id={flyout ? undefined : kidsId}
                data-slot="nav-group-kids"
                className={navKidsClass(depth + 1)}
                style={isOpen && !flyout ? undefined : { display: 'none' }}
            >
                {!flyoutOpen ? (
                    <NAV_GROUP value={api}>
                        <NAV_DEPTH value={depth + 1}>{children}</NAV_DEPTH>
                    </NAV_GROUP>
                ) : null}
            </div>
        </div>
    );
}

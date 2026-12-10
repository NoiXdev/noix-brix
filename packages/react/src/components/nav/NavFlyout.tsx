import {
    use,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useMemo,
    useRef,
    useState,
} from 'react';
import type { KeyboardEvent, MouseEvent, ReactNode, RefObject } from 'react';
import { Popover } from 'radix-ui';
import { portalBoundaryProps } from '../../lib/portalBoundary';
import { drawPortal, usePortalPlace, type PortalPlace } from '../../lib/portalTarget';
import { NAV_CHAIN, navFlyoutRows } from './navChain';
import type { NavChainApi } from './navChain';
import { navFlyoutClass, navFlyoutTitleClass } from './navClasses';
import { NAV_COLLAPSED, NAV_DEPTH } from './navRegistry';

const LINK = 'a[data-slot="nav-item"]';

export interface NavFlyoutProps {
    /** The group this panel belongs to: its title, and the panel's accessible name. */
    label: string;
    /** The id the group's trigger names in `aria-controls` while this panel stands open. */
    id: string;
    /** The row the panel hangs off and returns focus to. */
    reference: RefObject<HTMLButtonElement | null>;
    /**
     * Take focus into the panel as it appears. `ArrowRight` on the trigger asks for it; a pointer
     * never does. It is answered when the panel's own element arrives rather than after a counted
     * number of commits, because how many the engine takes is the engine's business.
     */
    enter: boolean;
    /** This link is shut: the Vue `update:open` with `false`, the only value it ever carries. */
    onClose: () => void;
    /** True while the pointer is on the panel, false when it has left it. */
    onIntent: (open: boolean) => void;
    /**
     * Told, as the panel leaves the document and while it is still in it, whether focus stood
     * anywhere in the chain from this link down. The group reads it when the column is widened
     * under an open chain (the Vue `chainHoldsFocus`, which the group asks in a pre-flush watch).
     */
    onGone: (chainHeldFocus: boolean) => void;
    children?: ReactNode;
}

const cancelDefault = (event: Event): void => event.preventDefault();

/**
 * One link of the chain a collapsed rail opens: the panel that holds a group's children when the
 * column has no room to hold them in place. A group inside this panel opens another of these
 * beside it, and so on without a limit, which is what makes it a cascade rather than a menu.
 *
 * It is internal to the family and not exported from the package barrel. `NavGroup` is the only
 * thing that renders it, and it is rendered only while it is open: shut, it is not here at all.
 *
 * WHAT IT IS, IN ARIA. A `group`, named by the uppercase title it draws (the record's `.ftitle`),
 * holding links. NOT a `menu` of `menuitem`s: a menu role would make every page of the
 * application a command, and `aria-current="page"` on a command is a contradiction. The trigger
 * that opens it is a disclosure (`aria-expanded`, and `aria-controls` naming this panel while it
 * stands open), which `NavGroup` writes, because `NavGroup` owns the row.
 *
 * WHAT THE ENGINE IS, AND WHY IT IS THIS ONE. Radix's `Popover`: `Root`, `Anchor` with a virtual
 * reference, `Portal` and `Content`, and never `Trigger`, `Close` or `Title` (ADR 0023, the
 * amendment for this family, has the measurements against the hover card the Vue twin uses). The
 * anchor renders no element and writes nothing on the row, which stays the group's own. The
 * engine gives the position (`avoidCollisions` is its default, so the chain turns back on itself
 * at the edge of the window instead of running off it), the portal, and the layer that answers
 * Escape and a press outside. It does NOT give the pointer intent or the arrows, which are the
 * family's (`navChain.ts`'s two delays).
 *
 * WHAT IS UNDONE, each measured under jsdom and read in the library source (the ADR):
 *
 * - the role and the name: the engine writes `role="dialog"` and an `id` before the props it is
 *   handed, so the `group` role, the group's `id` and an `aria-labelledby` naming the title, all
 *   passed here, are the ones that land;
 * - the panel's own `tabindex="-1"`, which the engine's focus scope writes: `tabIndex` is passed
 *   as `undefined`, so the panel, like the Vue one, is not a focus target itself;
 * - the scope's Tab loop: a native `keydown` listener on the panel stops Tab before React's
 *   listener for the portal sees it, so the loop never runs and the browser's own Tab is
 *   untouched. THE COST: no React `onKeyDown` inside the panel hears Tab, and neither does a
 *   native bubble-phase listener on `body` or the document;
 * - the scope's focus on opening (`onOpenAutoFocus`): without the cancel a pointer open took
 *   focus to the first row that is not a link;
 * - the dismissal on focus leaving the layer (`onFocusOutside`): without the cancel, focus
 *   returning to the rail's row closed the chain.
 *
 * The rows are left in the tab order because the engine writes nothing on them, where the Vue
 * engine's hover card writes `tabindex="-1"` on every one and the Vue panel takes it off. As in
 * Vue, the panel is portalled to the end of `body`, so its rows sit at the end of the tab order
 * rather than after the trigger: `ArrowRight` is the designed way in.
 *
 * DISMISSAL IS THE CHAIN'S, NOT ONE LINK'S. Escape, a press outside, and following a link all
 * shut the whole chain from its root; the first two arrive from the engine's layer as
 * `onOpenChange(false)`, which nothing else can send, because no `Trigger` and no `Close` are
 * rendered. `ArrowLeft` is the other half of that rule and the only thing that shuts one link: it
 * closes this panel and returns to the row that opened it. FOCUS GOES BACK TO THE ROW ONLY IF
 * THE CHAIN HELD IT — the engine's layer answers Escape and an outside press wherever the user
 * is, and a chain the pointer opened holds no focus at all. A press on a row that opened ANY link
 * of the chain, or on a link in any panel of it, is not a dismissal (`ownsTrigger`).
 *
 * THE ENGINE DIFFERS FROM THE VUE ONE IN WHAT A READER CAN SEE: an outside press with the primary
 * button dismisses on its `click`, not on the pointer down; two focus guards stand at the ends of
 * `body` while a panel is open; and a focus scope that was active before the panel opened is
 * paused while it is open.
 *
 * THE LISTENERS. `keydown` and `click` are React props on the panel, and the panel carries
 * `portalBoundaryProps`, so a key or a press inside ends React's dispatch here (ADR 0024) and a
 * row's own handler, a consumer's included, runs first and can cancel the arrows. `pointerenter`
 * and `pointerleave` are NATIVE listeners on the panel element, as the Vue panel binds them:
 * React computes enter and leave along the component tree, where a nested panel is a descendant
 * of this one, so the hand returning from it to this panel would be a leave of the nested panel
 * with no enter here, and the whole chain closed under it (probed). The DOM's own events say what
 * the Vue chain relies on: a nested panel is a sibling, and the hand crossing into it leaves this
 * one.
 *
 * INSIDE THE PANEL the rail is over: rows draw their labels again (`NAV_COLLAPSED` is false
 * here) at the record's base scale (`NAV_DEPTH` is 0, as a section does it), and the registry is
 * left alone, so a row in here still registers with the group that holds it and the rail's row
 * keeps naming the page it holds.
 *
 * KNOWN LIMIT: `side` is physical, as the engine's is. The chain opens to the right whatever the
 * document's direction, so a right-to-left column needs a slice of its own.
 */
export function NavFlyout({
    label,
    id,
    reference,
    enter,
    onClose,
    onIntent,
    onGone,
    children,
}: NavFlyoutProps) {
    const parent = use(NAV_CHAIN);
    const titleId = useId();

    /**
     * The panel's own element. It arrives a commit after this component mounts (the portal
     * mounts in a layout effect), so it is held in state as well, and the effects below run when
     * it arrives.
     */
    const panelRef = useRef<HTMLDivElement | null>(null);
    const [panelEl, setPanelEl] = useState<HTMLDivElement | null>(null);
    const setPanel = useCallback((el: HTMLDivElement | null) => {
        panelRef.current = el;
        setPanelEl(el);
    }, []);

    // The group's handlers as of the last commit, read by the chain's functions when they run.
    const latest = useRef({ onClose, onIntent, onGone });
    useLayoutEffect(() => {
        latest.current = { onClose, onIntent, onGone };
    });

    // The `holdsFocus` of every link below this one, however deep (see `adopt`).
    const below = useRef(new Set<() => boolean>());

    const chain = useMemo(() => {
        /**
         * Does focus stand inside this link, or inside any link above it? Asked upwards, because
         * a panel is portalled away from the panel whose row opened it.
         */
        function holdsFocus(): boolean {
            const active = document.activeElement;
            if (!(active instanceof Node)) return false;
            if (panelRef.current?.contains(active)) return true;
            if (reference.current?.contains(active)) return true;
            return parent?.holdsFocus() ?? false;
        }

        /**
         * Shut this link alone and give focus back to its trigger — BUT ONLY IF THE CHAIN WAS
         * HOLDING IT. A chain the pointer opened holds no focus, and a dismissal must not hand it
         * anywhere.
         */
        function close(restore = holdsFocus()): void {
            if (restore) reference.current?.focus();
            latest.current.onClose();
        }

        /**
         * Shut every link, from the root down. The answer to `holdsFocus` travels UP with the
         * request: the link that is dismissed is the innermost open one, which is where focus is
         * if the chain has it at all, while the row focus belongs on is the ROOT's.
         */
        function closeAll(restore = holdsFocus()): void {
            if (parent) parent.closeAll(restore);
            else close(restore);
        }

        /** Pointer intent, told to the group that owns this link and then to every link above. */
        function intent(open: boolean): void {
            latest.current.onIntent(open);
            parent?.intent(open);
        }

        /** Does the press belong to the chain rather than dismiss it? Ask upwards (`navChain.ts`). */
        function ownsTrigger(target: Node): boolean {
            if (reference.current?.contains(target)) return true;
            const element = target instanceof Element ? target : target.parentElement;
            const link = element?.closest(LINK);
            if (link && panelRef.current?.contains(link)) return true;
            return parent?.ownsTrigger(target) ?? false;
        }

        function adopt(holds: () => boolean): () => void {
            below.current.add(holds);
            const release = parent?.adopt(holds);
            return () => {
                below.current.delete(holds);
                release?.();
            };
        }

        /**
         * Does focus stand ANYWHERE in this chain — this link's panel or row, or any link below
         * it? The question a widen asks of the root. Read before the panel is removed, while it is
         * still in the document.
         */
        function chainHoldsFocus(): boolean {
            return holdsFocus() || [...below.current].some((holds) => holds());
        }

        const api: NavChainApi = { closeAll, holdsFocus, adopt, intent, ownsTrigger };
        return { api, close, chainHoldsFocus };
    }, [parent, reference]);

    // Each link hands its own `holdsFocus` to the links above it while it stands, so the root
    // can answer for the whole chain.
    useLayoutEffect(() => parent?.adopt(chain.api.holdsFocus), [parent, chain]);

    // Run as the panel leaves, while it and every panel below it are still in the document: a
    // layout effect's cleanup runs before the elements of the subtree it belongs to are removed.
    useLayoutEffect(() => () => latest.current.onGone(chain.chainHoldsFocus()), [chain]);

    useEffect(() => {
        if (panelEl && enter) navFlyoutRows(panelEl)[0]?.focus();
    }, [panelEl, enter]);

    useEffect(() => {
        if (!panelEl) return;
        const stopTab = (event: globalThis.KeyboardEvent): void => {
            if (event.key === 'Tab') event.stopPropagation();
        };
        const rest = (): void => chain.api.intent(true);
        const away = (): void => chain.api.intent(false);
        panelEl.addEventListener('keydown', stopTab);
        panelEl.addEventListener('pointerenter', rest);
        panelEl.addEventListener('pointerleave', away);
        return () => {
            panelEl.removeEventListener('keydown', stopTab);
            panelEl.removeEventListener('pointerenter', rest);
            panelEl.removeEventListener('pointerleave', away);
        };
    }, [panelEl, chain]);

    /**
     * FOLLOWING A LINK CLOSES THE WHOLE CHAIN. A press on a row that has children opens that row's
     * own panel instead and is not this, which is why only a link counts. The two ways a user
     * follows one — a press, and `Enter` with the link focused — are the same `click` to an
     * anchor, so one handler answers both. It runs after the row's own handler, so the row has
     * already called `onNavigate`, and it does not ask whether the default was prevented: an
     * application that routes cancels the anchor's default, and the chain still closes.
     *
     * It is deferred by a microtask, as the Vue panel's is: the chain closing unmounts the very
     * anchor that was pressed, and the press is left to finish first. jsdom follows no link, so
     * the suite can measure the closing but not the navigation.
     */
    function onClick(event: MouseEvent<HTMLDivElement>): void {
        const target = event.target;
        if (target instanceof Element && target.closest(LINK)) {
            queueMicrotask(() => chain.api.closeAll());
        }
    }

    /**
     * The arrows that move inside one panel, and the one that steps back out of it. Down and up
     * clamp at the ends, as a listbox does; they never step into another link of the chain,
     * because a nested panel is portalled away and is not inside this element to be found.
     */
    function onKeyDown(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.defaultPrevented) return;
        if (event.key === 'ArrowLeft') {
            event.preventDefault();
            chain.close();
            return;
        }
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
        const rows = navFlyoutRows(event.currentTarget);
        if (rows.length === 0) return;
        event.preventDefault();
        const at = rows.indexOf(document.activeElement as HTMLElement);
        const last = rows.length - 1;
        const next =
            event.key === 'ArrowDown'
                ? at < 0
                    ? 0
                    : Math.min(at + 1, last)
                : at < 0
                  ? last
                  : Math.max(at - 1, 0);
        rows[next]?.focus();
    }

    /** A press on a row that opened a link of this chain belongs to that row, not to a dismissal. */
    function onPointerDownOutside(event: CustomEvent<{ originalEvent: PointerEvent }>): void {
        const target = event.detail.originalEvent.target;
        if (target instanceof Node && chain.api.ownsTrigger(target)) event.preventDefault();
    }

    // The panel's boundary (ADR 0024). The two handlers of the panel's own run first, then the
    // boundary ends React's dispatch, which is what `portalBoundaryProps` does with a handler it
    // is handed; they are written beside it here rather than handed to it.
    const boundary = portalBoundaryProps();
    // The application's portal target, where one is provided; `body` otherwise, and `body` for a
    // provided `null` too: the chain's panels are never drawn in place. Each panel is a link of one
    // chain whose keys must reach that link only, and a panel inside the row or the panel that
    // opened it would hand ArrowLeft and Escape to them as well, as the Vue chain's would.
    const placed = usePortalPlace();
    const place: PortalPlace = placed.kind === 'in-place' ? { kind: 'body' } : placed;

    const chainPanel = (
        <Popover.Content
            ref={setPanel}
            id={id}
            data-slot="nav-flyout"
            role="group"
            aria-labelledby={titleId}
            side="right"
            align="start"
            sideOffset={4}
            collisionPadding={8}
            className={navFlyoutClass}
            tabIndex={undefined}
            onOpenAutoFocus={cancelDefault}
            onFocusOutside={cancelDefault}
            onPointerDownOutside={onPointerDownOutside}
            {...boundary}
            onKeyDown={(event) => {
                onKeyDown(event);
                boundary.onKeyDown?.(event);
            }}
            onClick={(event) => {
                onClick(event);
                boundary.onClick?.(event);
            }}
        >
            <div id={titleId} data-slot="nav-flyout-title" className={navFlyoutTitleClass}>
                {label}
            </div>
            {children}
        </Popover.Content>
    );

    return (
        <NAV_CHAIN value={chain.api}>
            <NAV_COLLAPSED value={false}>
                <NAV_DEPTH value={0}>
                    <Popover.Root
                        open
                        onOpenChange={(next) => {
                            if (!next) chain.api.closeAll();
                        }}
                    >
                        <Popover.Anchor virtualRef={reference} />
                        {drawPortal(place, chainPanel, (container) => (
                            <Popover.Portal container={container}>{chainPanel}</Popover.Portal>
                        ))}
                    </Popover.Root>
                </NAV_DEPTH>
            </NAV_COLLAPSED>
        </NAV_CHAIN>
    );
}

import {
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentType,
    type CSSProperties,
    type MouseEvent,
    type ReactElement,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import {
    ROW_ACTIONS_LABELS,
    claimRowMenu,
    focusBeforeRowMenu,
    holdFocusReturn,
    menuHref,
    pressSwitchesMenu,
    rowMenuOpenElsewhere,
    rowMenuAnchorPlace,
    scrollClosesRowMenu,
    type RowMenuAnchorPlace,
    turnedClientPoint,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLinkDoor, type DrawnLink } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { boundaryFor, drawPortal, usePortalPlace } from '../../lib/portalTarget';
import { nodeOr } from '../../lib/slotContent';
import {
    MenuContent,
    MenuItem,
    MenuRoot,
    MenuSub,
    MenuSubContent,
    MenuSubTrigger,
    MenuTrigger,
    menuItemHintClass,
} from '../menu';
import { Spinner } from '../spinner';
import { Tooltip } from '../tooltip';
import {
    isBusyAction,
    isLinkAction,
    isSubmenuAction,
    submenuRows,
    type RowAction,
    type RowLinkAction,
    type RowMenuAction,
} from './rowAction';

/** A point of the window, where a right-click happened. */
export type RowMenuPoint = { x: number; y: number };

export type RowActionsMenuProps = {
    /** The row's actions, in order: commands and links. */
    actions: RowMenuAction[];
    /** The kebab's `data-testid`. */
    kebabTestid?: string;
    /** Accessible name of the kebab. Defaults to the contract's `moreActions`. */
    menuLabel?: string;
    /** Whether the menu is open. */
    open: boolean;
    /** Called with the open state the menu asks for. */
    onOpenChange: (open: boolean) => void;
    /** Where the menu opens: `null` under the kebab, a point at that point of the window. */
    point: RowMenuPoint | null;
    /**
     * Called with the point the menu asks for: `null` when the kebab opens it, and `null` once a
     * menu opened at a point has finished closing and handed the focus back.
     */
    onPointChange: (point: RowMenuPoint | null) => void;
    /** Where focus goes when the menu closes, in place of the kebab; see FOCUS BACK. */
    returnFocus?: () => HTMLElement | null;
    /**
     * The element the menu belongs to, whose scroll containers close it: `ContextMenu`'s target,
     * which may take no focus. Defaults to `returnFocus`'s element, else the kebab.
     */
    scrollAnchor?: () => Element | null;
    /** Called with the destination of a plain press on an in-app link row, which it cancels. */
    onNavigate?: LinkNavigate;
    /** The character on the kebab. Defaults to `⋮`; an empty node falls back to it. */
    kebabIcon?: ReactNode;
    /**
     * Whether the kebab is drawn. Without it the menu opens only at a `point`; `ContextMenu`
     * composes it so, with `returnFocus` always given.
     */
    kebab?: boolean;
    /**
     * Shows the kebab's name in a tooltip on hover and on keyboard focus. The tooltip names the
     * kebab (`Tooltip as="label"`) in place of its `aria-label`, so the name is read once.
     */
    kebabTooltip?: boolean;
    /**
     * An element drawn as the menu's trigger in place of the kebab: the selection bar's
     * "More actions" button. It carries its own name; give `returnFocus` with it.
     */
    trigger?: ReactElement;
    /**
     * Draws a disabled row's hint under its label rather than beside it: the reason, as the
     * selection bar's menu says it.
     */
    reasonBelow?: boolean;
    /**
     * The reading direction the menu's arrow keys follow, a submenu's included. Defaults to the
     * computed direction of the element the menu belongs to, read as it opens (SUBMENUS).
     */
    dir?: 'ltr' | 'rtl';
};

/**
 * What a running row says to assistive technology (BUSY). The library writes `aria-disabled` from
 * its own `disabled`, which would fade the row and take it out of the arrows' path, and the menu
 * row takes the name off a caller's props, so it is written on the element once it is there.
 */
function markBusy(row: HTMLElement | null) {
    row?.setAttribute('aria-disabled', 'true');
    return () => row?.removeAttribute('aria-disabled');
}

/** The direction an element is read in, for the menu engine's arrow keys (SUBMENUS). */
function directionOf(el: Element | null): 'ltr' | 'rtl' {
    if (el === null) return 'ltr';
    const read = getComputedStyle(el).direction || el.closest('[dir]')?.getAttribute('dir');
    return read === 'rtl' ? 'rtl' : 'ltr';
}

/**
 * The panel both paths draw. `onOpenAutoFocus` is a loose prop: the menu engine hands it on to
 * its panel and runs the consumer's handler first, so a `preventDefault()` there replaces the
 * engine's own choice of what to focus (read in `@radix-ui/react-menu` 2.2.2), but the dropdown
 * wrapper's prop type leaves it out.
 */
function RowActionsPanel({
    align,
    onOpenAutoFocus,
    onCloseAutoFocus,
    onInteractOutside,
    children,
}: {
    align: 'start' | 'end';
    onOpenAutoFocus: (event: Event) => void;
    onCloseAutoFocus?: (event: Event) => void;
    onInteractOutside?: (event: Event) => void;
    children: ReactNode;
}) {
    return (
        <MenuContent
            align={align}
            className="min-w-36"
            // private prop of the engine's panel, absent from its public type
            {...{ onOpenAutoFocus }}
            onCloseAutoFocus={onCloseAutoFocus}
            onInteractOutside={onInteractOutside}
        >
            {children}
        </MenuContent>
    );
}

/** Whether an element outside every menu panel holds focus (FOCUS BACK stands down then). */
function focusPlacedElsewhere(): boolean {
    const focused = document.activeElement;
    return (
        focused instanceof HTMLElement &&
        focused !== document.body &&
        focused.isConnected &&
        focused.closest('[data-slot="menu-content"], [data-slot="menu-sub-content"]') === null
    );
}

/**
 * The menu half of `RowActions`: the kebab and the panel, and no row. Private to the family.
 * `RowActions` composes it inside its own list row, and `DataTable` composes it in a table row's
 * trailing cell, which is why it draws no wrapper element: the kebab is its one element in place,
 * and the panel and the cursor anchor are portalled to the body, or to the portal target an
 * ancestor provides (`PortalTargetProvider`; in place for `null`).
 *
 * It carries everything the menu of `RowActions` does (see that component's docblock): two menu
 * roots that share one open state, the kebab's and, while `point` is set, a cursor root with a
 * zero-size anchor at the point; one menu at a time across every instance (`claimRowMenu`); a
 * scroll that moves its anchor closes it (`scrollClosesRowMenu`); focus goes to the first enabled
 * action as it opens; the kebab speaks for both paths (`aria-expanded`, `aria-controls`); a hint is
 * drawn on the row and referenced by `aria-describedby`, and the row is named by its label alone
 * (`aria-labelledby`); `danger` is the destructive ink.
 *
 * `open` and `point` are the owner's. A press on the kebab asks for `point` `null` and `open`
 * `true`; a menu opened at a point asks for `point` `null` once it has finished closing.
 *
 * LINK ROWS. A `RowLinkAction` is the same menu row drawn over an anchor (`asChild`). A plain
 * press on an in-app path is handed to `onNavigate(href, event)` (`routesInApp`), which cancels
 * it and routes; the engine skips its own select on a cancelled click, so a routed row closes the
 * menu itself, as the breadcrumbs' folded rows do. Anything else (an absolute address, a new tab,
 * a download, a modified press) is the browser's. A disabled row, and one with an empty `href`,
 * draws no `href`, because a browser follows a disabled anchor that has one, and so does one whose
 * `href` can run script (`javascript:`, `vbscript:`, `data:`; `@noix-dev/brix-core`'s `menuHref`).
 * Every other address is the application's and is drawn as given (`mailto:`, `tel:`, `blob:`).
 *
 * SUBMENUS. A `RowSubmenuAction` is a row that opens a sub-panel of its `children`, the menu
 * family's `MenuSub`: Enter, Space and the arrow into it in the reading direction (ArrowRight, or
 * ArrowLeft right to left) open it and move the focus in; the other arrow closes it and puts the
 * focus back on its row, and Escape closes the whole menu. Its rows are command rows like any
 * other, and choosing one closes the whole menu; a link row among them is not drawn
 * (`submenuRows`). A submenu with no rows is drawn disabled. The reading direction is `dir` where
 * the host gives one, else the computed direction of the element the menu belongs to (the kebab,
 * or `scrollAnchor`'s or `returnFocus`'s element), read as the menu opens, because the menu
 * engine reads only a direction provider of its own and would take a right-to-left page as left
 * to right.
 *
 * ICONS. An action's `icon` is drawn before its label at 14px (`size-3.5`), `aria-hidden`, with the
 * label beside it in one group so the row's `justify-between` still puts a hint at the end. A row
 * without one is drawn as it was.
 *
 * BUSY. A command with `busy` shows a spinner in its glyph's place, at full strength, and says
 * `aria-busy` and `aria-disabled`. It stays in the arrows' path; choosing it calls nothing and
 * leaves the menu open. A submenu's row shows the spinner while one of its rows is running, and
 * still opens.
 *
 * THE SECOND RIGHT-CLICK. A right press outside the open panel, aimed at another registered
 * target (a row of `RowActions`, a table row, a `ContextMenu` target), does not dismiss the menu:
 * the `contextmenu` that follows switches it there in one gesture (`@noix-dev/brix-core`'s
 * `claimRowMenu` and `registerMenuTarget`). Any other outside press dismisses it as before.
 *
 * FOCUS BACK. However the menu closes (Escape, a chosen row, a press outside, a switch to another
 * target and then a close), on either path, focus goes to the element `returnFocus` returns,
 * else to the kebab, else, when neither is in the document any more, to what held focus before
 * the menu first opened (`focusBeforeRowMenu`: for a menu opened while focus sat in another row
 * menu, the place that menu would have handed it back to); never to the body while one of them is
 * there. The one close that takes no focus is the one a switch causes, because the new menu holds
 * it, and none is taken from an element outside the panel that already holds it (a field a chosen
 * row's handler focused after removing its own row). A command row holds the same element as the place a dialog its action opens returns to,
 * ahead of the kebab (the first hold in a task wins, `@noix-dev/brix-core`'s `focusReturn`).
 */
export function RowActionsMenu({
    actions,
    kebabTestid = 'kebab',
    menuLabel,
    open,
    onOpenChange,
    point,
    onPointChange,
    returnFocus,
    scrollAnchor,
    onNavigate,
    kebabIcon,
    kebab = true,
    kebabTooltip = false,
    trigger,
    reasonBelow = false,
    dir,
}: RowActionsMenuProps) {
    const labels = useFamilyLabels(ROW_ACTIONS_LABELS);
    const linkDoor = useLinkDoor();
    const cursorOpen = open && point !== null;
    /** This instance's prefix for hint ids, so two rows on a page never share one. */
    const uid = useId();
    const kebabRef = useRef<HTMLButtonElement>(null);
    const anchorRef = useRef<HTMLSpanElement>(null);
    // Inside a portal target said to be turned, `left` and `top` run along the target's own axes,
    // so the anchor is moved to the pointer's point mapped into that frame. It is done as the
    // anchor is attached, which is before the panel is placed against it.
    const placeAnchor = useCallback(
        (element: HTMLSpanElement | null) => {
            anchorRef.current = element;
            if (element === null || point === null) return;
            const at = turnedClientPoint(element, point);
            if (at === point) return;
            element.style.left = `${at.x}px`;
            element.style.top = `${at.y}px`;
        },
        [point],
    );
    // The cursor anchor goes where the menu's panel goes: the application's portal target, where
    // one is provided, else the body.
    const anchorPlace = usePortalPlace();
    /** The open state of the latest render, read by a close that finishes after it. */
    const openNow = useRef(false);
    /** What held focus as the menu opened, for when neither `returnFocus` nor the kebab can take it. */
    const before = useRef<HTMLElement | null>(null);
    const returnFocusNow = useRef(returnFocus);
    const scrollAnchorNow = useRef(scrollAnchor);
    /**
     * `returnFocus` as the menu opened. A caller may stop giving one once its state has moved on
     * to another menu (the data table holds one open row menu, and a switch moves it), while this
     * menu is still closing; what it gave at the open is still where this menu's focus belongs.
     */
    const openedReturn = useRef(returnFocus);
    // Read in the layout phase, before the panel's own focus moves into it on mount; in a switch,
    // focus still sits in the menu being replaced.
    useLayoutEffect(() => {
        if (open && !openNow.current) {
            before.current = focusBeforeRowMenu(document);
            openedReturn.current = returnFocus;
        }
        openNow.current = open;
        returnFocusNow.current = returnFocus;
        scrollAnchorNow.current = scrollAnchor;
    });

    /** Where focus goes when the menu closes (FOCUS BACK). */
    const returnTarget = useCallback((): HTMLElement | null => {
        const given = (returnFocusNow.current ?? openedReturn.current)?.() ?? null;
        if (given?.isConnected) return given;
        const kebab = kebabRef.current;
        if (kebab?.isConnected) return kebab;
        const held = before.current;
        return held?.isConnected ? held : null;
    }, []);

    /**
     * The element the menu belongs to: `scrollAnchor`, else `returnFocus`'s, else the kebab.
     */
    const anchorElement = useCallback((): Element | null => {
        const given =
            scrollAnchorNow.current?.() ??
            (returnFocusNow.current ?? openedReturn.current)?.() ??
            null;
        if (given?.isConnected) return given;
        const kebab = kebabRef.current;
        return kebab?.isConnected ? kebab : null;
    }, []);

    const label = menuLabel ?? labels.moreActions;
    /** The direction read from the page as the menu opened (SUBMENUS). */
    const [readDir, setReadDir] = useState<'ltr' | 'rtl'>('ltr');
    const menuDir = dir ?? readDir;
    // Read before the first paint of the open panel, so the first key already follows it. The
    // direction is the document's, outside React, and is read once per opening.
    useLayoutEffect(() => {
        if (!open || dir !== undefined) return;
        // eslint-disable-next-line react-hooks/set-state-in-effect -- see the line above
        setReadDir(directionOf(anchorElement()));
    }, [open, dir, anchorElement]);

    // The engine's own toggles (the kebab, Escape, an outside press, a chosen row) come through
    // here, and none of them has a cursor.
    function onKebabOpenChange(next: boolean): void {
        if (next) {
            onPointChange(null);
        }
        onOpenChange(next);
    }

    // The engine's default focuses the panel itself on a pointer open and the first row on a
    // key open. The source put focus on the first action either way, and a right-click that
    // leaves nothing focused is a menu a keyboard user has to find first.
    function focusFirstAction(event: Event): void {
        event.preventDefault();
        const panel = event.target as HTMLElement | null;
        const first = panel?.querySelector<HTMLElement>('[role="menuitem"]:not([data-disabled])');
        (first ?? panel)?.focus({ preventScroll: true });
    }

    // Kept open for the `contextmenu` that switches it (THE SECOND RIGHT-CLICK).
    function holdForSwitch(event: Event): void {
        if (pressSwitchesMenu(event)) {
            event.preventDefault();
        }
    }

    /**
     * Hands focus back as the panel closes (FOCUS BACK); the engine's own stands down. Not when
     * something outside every menu panel already holds focus, which a chosen row's handler put
     * there (a field of the page, once the list it removed its own row from has redrawn): the
     * hand-back acts only on the body, an element that has left the document, or a panel.
     */
    function giveFocusBack(event: Event): void {
        event.preventDefault();
        if (rowMenuOpenElsewhere(closeMenu) || focusPlacedElsewhere()) {
            return;
        }
        returnTarget()?.focus({ preventScroll: true });
    }

    function returnFromCursor(event: Event): void {
        giveFocusBack(event);
        // The engine has finished closing the cursor menu and handed back the focus, so its root
        // can go. A right press that opened it again in the meantime keeps it.
        if (!openNow.current) {
            onPointChange(null);
        }
    }

    const closeMenu = useCallback(() => onOpenChange(false), [onOpenChange]);

    /**
     * The kebab speaks for both paths (KEBAB STATE in `RowActions`' docblock). Its own trigger
     * writes the kebab root's state, which is closed while the cursor menu is open, so after every
     * commit this restates `aria-expanded` as the row's state and, while the cursor menu is open,
     * points `aria-controls` at that menu's panel. On every other commit the kebab root's own
     * value is already the truth and stands; a value this wrote and React never rewrites is taken
     * back.
     */
    useLayoutEffect(() => {
        const kebab = kebabRef.current;
        if (kebab === null) {
            return;
        }
        // Written only when it differs, so a render that changes nothing leaves the kebab's
        // attributes (and any observer of them) alone.
        const write = (name: string, value: string | null): void => {
            if (kebab.getAttribute(name) === value) {
                return;
            }
            if (value === null) {
                kebab.removeAttribute(name);
            } else {
                kebab.setAttribute(name, value);
            }
        };
        write('aria-expanded', String(open));
        const cursorPanel = cursorOpen ? anchorRef.current?.getAttribute('aria-controls') : null;
        if (cursorPanel) {
            write('aria-controls', cursorPanel);
        } else if (!open) {
            write('aria-controls', null);
        }
    });

    // Where the anchor was as the menu opened, for `scrollClosesRowMenu`. Kept over a run of the
    // effect below that only follows a new callback, which is not an opening.
    const openedAt = useRef<RowMenuAnchorPlace | null>(null);
    useEffect(() => {
        if (!open) {
            openedAt.current = null;
            return;
        }
        const anchor = anchorElement();
        if (openedAt.current === null || openedAt.current.element !== anchor) {
            openedAt.current = rowMenuAnchorPlace(anchor);
        }
        const release = claimRowMenu(closeMenu, returnTarget);
        /**
         * A scroll that moves the menu's anchor closes it, because the panel is fixed to the
         * window and its row would move away under it: the page's, or a box that holds the anchor
         * (a table's own). One that has not moved the anchor since the menu opened, and any other
         * scroll, leaves it open (`scrollClosesRowMenu`). The panel's
         * **own** scroll is one, and not a nicety: a menu longer than the window caps its height
         * and scrolls inside that cap (`menu/menuClasses.ts`), and the capture listener below sees
         * that scroll like any other, so without that rule the first ArrowDown past the cap closes
         * the menu and the rows the cap exists to reach are unreachable again by a second route. A
         * box beside the anchor is another: a focused field whose text is wider than it resets its
         * scroll a frame after the right-click that took its focus, and closed the menu that click
         * had just opened.
         */
        const onScrollAnywhere = (event: Event): void => {
            if (scrollClosesRowMenu(event.target, anchorElement(), openedAt.current)) {
                closeMenu();
            }
        };
        // Capture: a scroll inside any box (a table's own) does not bubble.
        window.addEventListener('scroll', onScrollAnywhere, true);
        return () => {
            release();
            window.removeEventListener('scroll', onScrollAnywhere, true);
        };
    }, [open, closeMenu, returnTarget, anchorElement]);

    // A danger row is `MenuItem`'s destructive tone, which is its resting ink only and is not
    // drawn on a disabled row: that row is the shared recipe's `opacity-50` over
    // `--popover-foreground` and no more, because an ink under that fade halves the label against
    // the panel (1.96-2.92 where the shared form reads 3.33-5.12, in the six theme/mode pairs).
    // Highlighted, the row takes the shared `accent-foreground`: `--destructive` on the `--accent`
    // wash is **4.495** in kingfisher light, under the 4.5 a 12.5px label needs
    // (`menu/menuClasses.ts` has the figures).
    function toneOf(action: RowAction | RowLinkAction): 'destructive' | undefined {
        return action.danger === true ? 'destructive' : undefined;
    }

    /**
     * The quiet text beside a label, for an action that carries a hint. On an enabled row it is
     * the package's hint ink. On a **disabled** row it is the row's own ink at the row's own
     * fade and nothing more, for the reason the disabled row above takes no ink of its own: the
     * row is already at `opacity-50`, and the quiet ink underneath that fade measures 1.96-2.92
     * against the panel where the row's own reads 3.33-5.12. The reason an action is unavailable
     * is the last thing to dim twice.
     */
    function hintClass(action: RowAction | RowLinkAction): string {
        return action.disabled === true ? 'text-[11px]' : menuItemHintClass;
    }

    /** A hint's own id, so the row can point `aria-describedby` at it. */
    function hintId(index: number | string): string {
        return `${uid}-hint-${index}`;
    }

    /**
     * A hinted row's label id. The row is named by its label alone (`aria-labelledby`), so the
     * hint, which it draws beside the label, is its description and not also part of its name.
     */
    function labelId(index: number | string): string {
        return `${uid}-label-${index}`;
    }

    /**
     * A link row's press. `onNavigate` or the link door's `navigate` cancels the event, and the
     * engine skips its own select on a cancelled click, so a routed row closes the menu itself;
     * the panel's close hands the focus back as a row the engine selects does.
     */
    function linkPress(link: DrawnLink) {
        return (event: MouseEvent<HTMLAnchorElement>) => {
            if (link.follow(event) && event.defaultPrevented) onOpenChange(false);
        };
    }

    /** The label, with the action's glyph before it in one group when it has one (ICONS). */
    function labelOf(action: RowMenuAction, id: string | undefined): ReactNode {
        const Icon = action.icon as
            ComponentType<{ className?: string; 'aria-hidden'?: 'true' }> | undefined;
        const busy = isBusyAction(action);
        if (Icon === undefined && !busy) {
            return <span id={id}>{action.label}</span>;
        }
        return (
            // The glyph at 14px, a little quieter than the label's ink; glyph and label as one
            // group, 10px apart, so a hint still goes to the row's end.
            <span id={id} className="flex items-center gap-2.5">
                {busy || Icon === undefined ? (
                    <Spinner size="sm" />
                ) : (
                    <Icon className="size-3.5 shrink-0 opacity-80" aria-hidden="true" />
                )}
                <span>{action.label}</span>
            </span>
        );
    }

    /** A row's label and its hint: beside each other, or a disabled row's reason under its label. */
    function rowWords(action: RowAction | RowLinkAction, where: number | string): ReactNode {
        if (action.hint === undefined) return labelOf(action, undefined);
        const words = (
            <>
                {labelOf(action, labelId(where))}
                <span id={hintId(where)} className={hintClass(action)}>
                    {action.hint}
                </span>
            </>
        );
        return reasonBelow && action.disabled === true ? (
            <span className="flex flex-col">{words}</span>
        ) : (
            words
        );
    }

    /** What a running command adds to its row (BUSY), and what choosing a command does. */
    function commandProps(action: RowAction) {
        if (isBusyAction(action)) {
            return {
                ref: markBusy,
                'aria-busy': true,
                onSelect: (event: Event) => event.preventDefault(),
            };
        }
        return {
            onSelect: () => {
                // The caller's element, else the kebab: the first hold in a task wins (FOCUS
                // BACK). The cursor path's trigger is the hidden anchor, which cannot take the
                // focus back from a dialog the action opens.
                holdFocusReturn(returnTarget());
                action.handler();
            },
        };
    }

    /** A command row at the top level. */
    function commandRow(action: RowAction, index: number): ReactNode {
        const key = action.testid === undefined ? `i:${index}` : `t:${action.testid}`;
        const describedBy = action.hint === undefined ? undefined : hintId(index);
        const labelledBy = action.hint === undefined ? undefined : labelId(index);
        return (
            <MenuItem
                key={key}
                data-testid={action.testid}
                disabled={action.disabled === true}
                aria-labelledby={labelledBy}
                aria-describedby={describedBy}
                tone={toneOf(action)}
                {...commandProps(action)}
            >
                {rowWords(action, index)}
            </MenuItem>
        );
    }

    const rows = actions.map((action, index) => {
        // Prefixed, as `DropdownItems` does: React compares keys as strings, so a `testid`
        // of "0" would otherwise collide with the unnamed row at index 0.
        const key = action.testid === undefined ? `i:${index}` : `t:${action.testid}`;
        if (isSubmenuAction(action)) {
            return (
                <MenuSub key={key}>
                    <MenuSubTrigger
                        data-testid={action.testid}
                        disabled={action.disabled === true || submenuRows(action).length === 0}
                    >
                        {labelOf(action, undefined)}
                    </MenuSubTrigger>
                    <MenuSubContent className="min-w-36">
                        {submenuRows(action).map((child, at) => {
                            const where = `${index}-${at}`;
                            const hinted = child.hint !== undefined;
                            return (
                                <MenuItem
                                    key={
                                        child.testid === undefined ? `i:${at}` : `t:${child.testid}`
                                    }
                                    data-testid={child.testid}
                                    disabled={child.disabled === true}
                                    aria-labelledby={hinted ? labelId(where) : undefined}
                                    aria-describedby={hinted ? hintId(where) : undefined}
                                    tone={toneOf(child)}
                                    {...commandProps(child)}
                                >
                                    {rowWords(child, where)}
                                </MenuItem>
                            );
                        })}
                    </MenuSubContent>
                </MenuSub>
            );
        }
        const describedBy = action.hint === undefined ? undefined : hintId(index);
        const labelledBy = action.hint === undefined ? undefined : labelId(index);
        if (isLinkAction(action)) {
            const live = action.disabled !== true && menuHref(action.href) !== null;
            const target = live ? action.target : undefined;
            // A record's address: only an in-app path is routed, by `onNavigate` or the link door.
            const link = live
                ? linkDoor(action.href, {
                      onNavigate,
                      pathOnly: true,
                      target,
                      download: action.download,
                      addressOnly: true,
                  })
                : null;
            const Row = link?.as ?? 'a';
            return (
                <MenuItem
                    key={key}
                    asChild
                    data-testid={action.testid}
                    disabled={!live}
                    aria-labelledby={labelledBy}
                    aria-describedby={describedBy}
                    tone={toneOf(action)}
                >
                    <Row
                        {...link?.props}
                        target={target}
                        rel={target?.toLowerCase() === '_blank' ? 'noopener' : undefined}
                        download={live ? action.download : undefined}
                        onClick={link ? linkPress(link) : undefined}
                    >
                        {rowWords(action, index)}
                    </Row>
                </MenuItem>
            );
        }
        return commandRow(action, index);
    });

    // A zero-size box at the cursor, which is all the collision logic asks of an anchor.
    const anchorStyle: CSSProperties = {
        position: 'fixed',
        left: point?.x,
        top: point?.y,
        width: 0,
        height: 0,
        pointerEvents: 'none',
    };
    const anchor = (
        <MenuTrigger asChild>
            <span
                ref={placeAnchor}
                aria-hidden="true"
                aria-label={label}
                style={anchorStyle}
                {...boundaryFor(anchorPlace)}
            />
        </MenuTrigger>
    );

    // The kebab: under its tooltip with `kebabTooltip`, which then names it in place of the label.
    const kebabButton = (
        <MenuTrigger asChild>
            <button
                ref={kebabRef}
                type="button"
                data-slot="row-actions-trigger"
                data-testid={kebabTestid}
                aria-label={kebabTooltip ? undefined : label}
                className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
            >
                {nodeOr(kebabIcon, '⋮')}
            </button>
        </MenuTrigger>
    );

    return (
        <>
            {kebab && (
                <MenuRoot
                    open={open && point === null}
                    onOpenChange={onKebabOpenChange}
                    dir={menuDir}
                >
                    {trigger !== undefined ? (
                        <MenuTrigger asChild>{trigger}</MenuTrigger>
                    ) : kebabTooltip ? (
                        <Tooltip as="label" trigger={kebabButton} content={label} />
                    ) : (
                        kebabButton
                    )}
                    <RowActionsPanel
                        align="end"
                        onOpenAutoFocus={focusFirstAction}
                        onCloseAutoFocus={giveFocusBack}
                        onInteractOutside={holdForSwitch}
                    >
                        {rows}
                    </RowActionsPanel>
                </MenuRoot>
            )}
            {point !== null && (
                <MenuRoot open={cursorOpen} onOpenChange={onOpenChange} dir={menuDir}>
                    {drawPortal(anchorPlace, anchor, (container) =>
                        createPortal(anchor, container ?? document.body),
                    )}
                    <RowActionsPanel
                        align="start"
                        onOpenAutoFocus={focusFirstAction}
                        onCloseAutoFocus={returnFromCursor}
                        onInteractOutside={holdForSwitch}
                    >
                        {rows}
                    </RowActionsPanel>
                </MenuRoot>
            )}
        </>
    );
}

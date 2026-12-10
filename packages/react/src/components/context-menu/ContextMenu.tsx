import {
    holdKeyContextmenu,
    keepsBrowserMenu,
    registerMenuTarget,
    rowMenuPoint,
} from '@noix-dev/brix-core';
import {
    Children,
    isValidElement,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState,
    type KeyboardEvent,
    type MouseEvent,
    type ReactElement,
} from 'react';
import { useUiLabels } from '../../labels';
import type { LinkNavigate } from '../../lib/linkPress';
import { Slot } from '../../lib/Slot';
import { RowActionsMenu, type RowMenuPoint } from '../row-actions/RowActionsMenu';
import { isLinkAction, type RowMenuAction } from '../row-actions/rowAction';

export type ContextMenuProps = {
    /** The menu's actions, in order: commands and links, as on row actions. */
    actions: RowMenuAction[];
    /** The menu's accessible name. Defaults to the contract's `tableActions`. */
    label?: string;
    /** Called when a command row was chosen, after its handler: its `testid`, or its label without one. */
    onSelect?: (id: string) => void;
    /**
     * Called with the destination and the press for a plain primary press on a link row whose
     * `href` is an in-app path; cancel the event and route. Unset, every link row is the browser's.
     */
    onNavigate?: LinkNavigate;
    /** The target: ONE element. */
    children: ReactElement;
};

/** The target's start corner: the left edge, or the right one in a right-to-left page. */
function startOf(el: HTMLElement): RowMenuPoint {
    const box = el.getBoundingClientRect();
    const rtl = getComputedStyle(el).direction === 'rtl';
    return { x: rtl ? box.right : box.left, y: box.top };
}

/**
 * The row menu, on any element: a card in a grid, an item in a list. It draws no element of its
 * own. Its one child is the target, cloned with the part's handlers and state (`lib/Slot.tsx`):
 * the child's own handlers run first, its `ref` is kept (an object, a function, or one that
 * returns a cleanup), and its `className` and `style` stay. A right-click on the target opens the
 * row actions' menu at the pointer, with that family's panel, rows, flip and shift, close on
 * scroll and one menu at a time; there is no kebab. It imports no `radix-ui` of its own.
 *
 * OPENING. A right-click on the target opens the menu at the pointer, except on a link, an image,
 * a field or a selection inside it, where the browser's own menu stays and nothing is prevented
 * (`keepsBrowserMenu`, the row actions' rule). The ContextMenu key and Shift+F10, while the target
 * itself holds focus, open it at the target's start corner (the right edge in a right-to-left
 * page); a key held down opens it once. A `contextmenu` whose point lies outside the target was
 * raised from the keyboard and opens at that corner too. With a menu open anywhere, a right-click
 * on another target switches to its menu in one gesture, and on this target moves the menu to the
 * new point (the row actions' target registry). A long press on a touch screen is the browser's
 * `contextmenu` where the platform raises one (Chrome on Android), so it opens the same menu;
 * iOS Safari raises none, and a target that must be reached there needs a visible way in too. An
 * empty `actions` opens nothing and prevents nothing.
 *
 * ORDER. The child's `onContextMenu` and `onKeyDown` run before the part's own. A
 * `preventDefault()` in them does not stop the menu: it is this part's, not a veto. The menu is a
 * different trigger from the package's menu buttons, which open on the pointer going down: this
 * one opens on the `contextmenu` event, as the Vue family does.
 *
 * FOCUS. The menu puts focus on its first enabled action. When it closes, focus goes back to the
 * target if the target is focusable (`tabIndex` 0 or more), else to the element that held focus
 * before the menu opened. Escape closes the menu and nothing under it: inside a dialog the dialog
 * stays open, because the menu is the top layer.
 *
 * TARGET STATE. While its menu is open the target carries `data-menu-open`. The held wash is the
 * caller's class: on a card, `data-[menu-open]:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))]`,
 * the interactive stat tile's hover; on the page, `data-[menu-open]:bg-muted/50`.
 *
 * NAMES. The panel is named by `label`, the contract's `tableActions` by default.
 */
export function ContextMenu({ actions, label, onSelect, onNavigate, children }: ContextMenuProps) {
    const labels = useUiLabels();
    const [menu, setMenu] = useState<{ open: boolean; point: RowMenuPoint | null }>({
        open: false,
        point: null,
    });
    const target = useRef<HTMLElement | null>(null);
    /** The element that held focus as the menu opened, for a target that cannot take it back. */
    const before = useRef<HTMLElement | null>(null);
    const hasActions = actions.length > 0;
    const hasActionsNow = useRef(hasActions);
    useEffect(() => {
        hasActionsNow.current = hasActions;
    });

    useEffect(() => {
        if (process.env.NODE_ENV === 'production') return;
        if (Children.count(children) !== 1 || !isValidElement(children)) {
            console.warn('ContextMenu: its children should be one element, the target.');
        }
    }, [children]);

    const openAt = useCallback((at: RowMenuPoint) => {
        setMenu((current) => {
            if (!current.open) {
                const active = document.activeElement;
                before.current = active instanceof HTMLElement ? active : null;
            }
            return { open: true, point: at };
        });
    }, []);

    // The target is a target of the second right-click for as long as it is in the document.
    const register = useCallback(
        (node: HTMLElement | null) => {
            target.current = node;
            if (node === null) return;
            const unregister = registerMenuTarget(node, (at) => {
                if (!hasActionsNow.current) return false;
                openAt(at);
            });
            return () => {
                unregister();
                target.current = null;
            };
        },
        [openAt],
    );

    function onContextMenu(event: MouseEvent<HTMLElement>): void {
        const el = event.currentTarget;
        // A node portalled out of the target is no part of it, though React bubbles through it.
        if (
            !hasActions ||
            !el.contains(event.target as Node) ||
            keepsBrowserMenu(event.nativeEvent, el)
        ) {
            return;
        }
        event.preventDefault();
        openAt(rowMenuPoint(event.nativeEvent, el) ?? startOf(el));
    }

    function onKeyDown(event: KeyboardEvent<HTMLElement>): void {
        const el = event.currentTarget;
        const menuKey =
            event.key === 'ContextMenu' ||
            (event.key === 'F10' &&
                event.shiftKey &&
                !event.altKey &&
                !event.ctrlKey &&
                !event.metaKey);
        if (!menuKey || event.target !== el || !hasActions) return;
        // A key held down opens the menu once, and its repeats are not the browser's either.
        event.preventDefault();
        if (event.repeat) return;
        holdKeyContextmenu(el.ownerDocument);
        openAt(startOf(el));
    }

    const returnFocus = useCallback((): HTMLElement | null => {
        const el = target.current;
        if (el !== null && el.isConnected && el.tabIndex >= 0) return el;
        const held = before.current;
        return held !== null && held.isConnected ? held : null;
    }, []);

    /** The actions, each command reporting its choice after its own handler. */
    const menuActions = useMemo(
        () =>
            actions.map((action) =>
                isLinkAction(action)
                    ? action
                    : {
                          ...action,
                          handler: () => {
                              action.handler();
                              onSelect?.(action.testid ?? action.label);
                          },
                      },
            ),
        [actions, onSelect],
    );

    const setOpen = useCallback(
        (next: boolean) => setMenu((current) => ({ ...current, open: next })),
        [],
    );
    const setPoint = useCallback(
        (next: RowMenuPoint | null) => setMenu((current) => ({ ...current, point: next })),
        [],
    );

    // Not one element: nothing to put the part on, so the children are drawn as given (see the warning).
    if (!isValidElement(children)) return <>{children}</>;

    return (
        <>
            <Slot
                ref={register}
                data-menu-open={menu.open ? '' : undefined}
                onContextMenu={onContextMenu}
                onKeyDown={onKeyDown}
            >
                {children}
            </Slot>
            <RowActionsMenu
                kebab={false}
                actions={menuActions}
                menuLabel={label ?? labels.tableActions}
                open={menu.open}
                onOpenChange={setOpen}
                point={menu.point}
                onPointChange={setPoint}
                returnFocus={returnFocus}
                onNavigate={onNavigate}
            />
        </>
    );
}

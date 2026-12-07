import {
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type CSSProperties,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { holdFocusReturn } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { portalBoundaryProps } from '../../lib/portalBoundary';
import { nodeOr } from '../../lib/slotContent';
import { MenuContent, MenuItem, MenuRoot, MenuTrigger, menuItemHintClass } from '../menu';
import { claimRowMenu, type RowAction } from './rowAction';

export type RowActionsProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /**
     * The row's actions, in order: each a label and a handler, optionally with a hint, danger ink
     * or disabled. They fill both the kebab menu and the right-click menu.
     */
    actions: RowAction[];
    /** The kebab's `data-testid`. */
    kebabTestid?: string;
    /** Accessible name of the kebab, which has no text of its own. Defaults to the contract's `moreActions`. */
    menuLabel?: string;
    /** The row's own content, at the left of the kebab. */
    children?: ReactNode;
    /** The character on the kebab. Defaults to `⋮`; an empty node falls back to it. */
    kebabIcon?: ReactNode;
};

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

/**
 * One row of a listing, with its actions. Every listing row exposes them twice and from the
 * same `actions` array: a right-click anywhere on the row opens the menu at the cursor, and a
 * visible kebab at the row's end opens it under itself, for the pointer that does not
 * right-click and for the keyboard.
 *
 * **It composes the package's `menu/` family**, which the split button and the dropdown also
 * use, and builds no positioning of its own. Both paths show the same `actions` and share one
 * open state, so only one of them is ever open, but they are two `MenuRoot`s: the engine this
 * package's menus are built on anchors a panel to its trigger and offers no virtual reference,
 * so the right-click path has a trigger of its own, an empty `position: fixed` box at the
 * cursor (zero size, no pointer events, hidden from assistive technology), portalled to the
 * body so that a transformed ancestor of the row, such as the centred `Dialog`, cannot become
 * the containing block of that fixed box and move the anchor off the cursor. That second root,
 * its anchor and its portal exist only while a cursor point is held: the right press mounts them
 * already open, in one render, and they go once that menu has finished closing and the focus is
 * back (its panel's `onCloseAutoFocus`, below). A resting row adds nothing to the body, so a table
 * of five hundred rows does not carry five hundred empty anchors. The panel is then
 * placed by the same collision logic on both paths: it flips a panel that would leave the
 * window and shifts one that is too wide. That covers *where* the panel goes and nothing about
 * how tall it is: a menu with more actions than the window has room for is capped by
 * `menu/menuClasses.ts` and scrolls.
 *
 * KEYBOARD. The kebab is a tab stop; ArrowDown, Enter or Space opens the menu with focus on
 * the first enabled action; the arrow keys move between actions and **stop at the ends** (a
 * menu is the listbox shape in CLAUDE.md's "Keyboard ends"); Enter or Space chooses; Escape
 * closes and returns focus to the kebab. No action is a tab stop but the one that holds focus
 * (the engine's roving focus writes `tabindex` 0 on it and -1 on the others) and Tab is held
 * inside the open menu, which is the engine's modal menu, so the arrow keys are the only way
 * between rows. A disabled action stays on the page, for its hint, and is never focused: by the
 * pointer or by a key it runs nothing and leaves the menu open.
 *
 * THE KEBAB OPENS ON THE POINTER GOING DOWN, not on the click that follows it: that is how the
 * menu engine this package is built on opens a menu (ADR 0023), and the Vue family's kebab
 * opens on the click. A bare click opens nothing; a press does. The keys above are the same.
 *
 * AN EMPTY LIST draws the kebab all the same, and what opens is an empty panel, by the kebab
 * and by a right-click, as in the Vue family. Nothing is dropped or disabled and nothing throws.
 *
 * THE HINT is drawn on the row, beside the label, and referenced by `aria-describedby`, because
 * a `title` on a row that is `aria-disabled` and skipped in arrow navigation is a reason only a
 * pointer can read.
 *
 * FOCUS. Both paths put focus on the first enabled action when the panel opens (the engine's
 * own choice, the panel itself on a pointer open, is replaced), and both hand it back to the
 * kebab when the menu closes. The engine does so for the kebab path. The right-click path has
 * the hidden anchor as its trigger, which cannot hold focus, so its panel's `onCloseAutoFocus`
 * does it, unless the menu was closed by a right click (or ctrl+left) outside it, which is the
 * engine's own rule for the kebab path too. Any other press outside returns focus to the kebab
 * on both paths.
 * An action that opens a dialog takes its row out of the document with the menu, and the dialog
 * then returns the focus to the element the menu held as the row was chosen. Each row holds the
 * kebab before the menu holds its own trigger (the first hold in a task wins, `menu/menuReturn.ts`),
 * so a dialog opened from either path gives the focus back to the kebab, never to the anchor.
 *
 * KEBAB STATE. The kebab says `aria-expanded="true"` while either menu is open, as the Vue kebab
 * does, and while the cursor menu is open its `aria-controls` names that menu's panel. The part
 * does not let a consumer write those two (`menu/MenuTrigger.tsx` takes them off a child and off
 * the props, so the trigger always says what its menu is doing), and this family does not try to
 * pass them in. It restates them on the kebab after every commit, from the one open state that
 * drives both roots: the kebab root's own value already stands whenever that root is the open
 * one or nothing is open, and on the cursor path the row's menu is open and the kebab says so,
 * which is what the part's rule protects. Two things still differ from the Vue kebab: its
 * `data-state` is its own root's, `closed` on the cursor path, where Vue's says `open`; and the
 * cursor panel is labelled by the anchor, which carries the kebab's label, where the Vue panel
 * is labelled by the kebab.
 *
 * A RIGHT-CLICK INSIDE THE OPEN PANEL is ignored by the row, and by a consumer's `onContextMenu`.
 * React delivers an event along the component tree, and the panel is a child of the row there
 * although it is portalled to the body; the panel ends React's dispatch at itself
 * (`menu/MenuContent.tsx`, ADR 0024), and so does the cursor menu's portalled anchor, so no
 * press, key or right-click inside either reaches the row or a handler given to it, as in the
 * Vue family. The row's `onContextMenu` still acts only on an event whose target is inside the
 * row's own DOM.
 *
 * Opening one row's menu closes any other row's (`claimRowMenu`). Scrolling closes it: the panel
 * is fixed to the window and would stay where it opened while its row moved away under it. The
 * one exception is the panel's own scroll, which is how a capped long menu is read at all.
 *
 * COLOUR. The panel is `--popover`, the same as the other menus. `danger` is the destructive
 * ink (`menu/menuClasses.ts` holds the rest). A highlighted danger row takes the ordinary
 * highlighted ink, because the destructive one measures 4.495 on the highlight wash in
 * kingfisher light. The kebab is `muted-foreground` at rest and carries the control-state
 * recipe's focus ring.
 *
 * The kebab's glyph is the character `⋮`; `kebabIcon` replaces it. Its accessible name is
 * `menuLabel`, falling back to the contract's `moreActions`.
 *
 * ATTRIBUTES. `id`, `className`, `aria-*`, `data-*` and the handlers of a `div` land on the
 * row, which is always `data-slot="row-actions"` and whose kebab is its direct child button,
 * the two hooks `density.css` reaches for inside a table cell. A consumer's `onContextMenu`
 * runs first. The module `rowAction.ts` is the Vue family's `rowActions.ts` under another name,
 * because the two files are one on a case-insensitive filesystem.
 */
export function RowActions({
    actions,
    kebabTestid = 'kebab',
    menuLabel,
    children,
    kebabIcon,
    className,
    onContextMenu,
    ...rest
}: RowActionsProps) {
    const labels = useUiLabels();
    /**
     * Whether a menu is open, and where a right-click happened. `point` is `null` when the menu
     * belongs to the kebab, and it is what mounts the cursor path's root: it is set with `open` by
     * the right press and held until that menu has finished closing (`returnToKebab`), so one
     * state carries both and a press can never mount the root without opening it.
     */
    const [menu, setMenu] = useState<{
        open: boolean;
        point: { x: number; y: number } | null;
    }>({ open: false, point: null });
    const { open, point } = menu;
    const cursorOpen = open && point !== null;
    /** This instance's prefix for hint ids, so two rows on a page never share one. */
    const uid = useId();
    const kebabRef = useRef<HTMLButtonElement>(null);
    const anchorRef = useRef<HTMLSpanElement>(null);
    /** Set by a press outside the right-click panel, so closing it does not take the focus. */
    const pressedOutside = useRef(false);

    const label = menuLabel ?? labels.moreActions;

    function openAtPointer(event: ReactMouseEvent<HTMLDivElement>): void {
        onContextMenu?.(event);
        // The panel is in this component's tree but not in its DOM; see the docblock.
        if (!event.currentTarget.contains(event.target as Node)) {
            return;
        }
        event.preventDefault();
        pressedOutside.current = false;
        setMenu({ open: true, point: { x: event.clientX, y: event.clientY } });
    }

    const setOpen = useCallback(
        (next: boolean) => setMenu((current) => ({ ...current, open: next })),
        [],
    );

    // The engine's own toggles (the kebab, Escape, an outside press, a chosen row) come through
    // here, and none of them has a cursor.
    function onKebabOpenChange(next: boolean): void {
        if (next) {
            setMenu({ open: true, point: null });
        } else {
            setOpen(false);
        }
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

    // Only a right click (or ctrl+left, which is one on macOS) leaves focus where the press put
    // it: the engine's own rule, because a modal menu makes the page inert, so any other press
    // outside cannot have moved focus anywhere.
    function markPressedOutside(event: Event): void {
        const original = (event as CustomEvent<{ originalEvent: PointerEvent }>).detail
            ?.originalEvent;
        if (original && (original.button === 2 || (original.button === 0 && original.ctrlKey))) {
            pressedOutside.current = true;
        }
    }

    function returnToKebab(event: Event): void {
        event.preventDefault();
        if (!pressedOutside.current) {
            kebabRef.current?.focus({ preventScroll: true });
        }
        pressedOutside.current = false;
        // The engine has finished closing the cursor menu and handed back the focus, so its root
        // can go. A right press that opened it again in the meantime keeps it.
        setMenu((current) => (current.open ? current : { open: false, point: null }));
    }

    const closeMenu = useCallback(() => setOpen(false), [setOpen]);

    /**
     * The kebab speaks for both paths (KEBAB STATE in the docblock). Its own trigger writes the
     * kebab root's state, which is closed while the cursor menu is open, so after every commit
     * this restates `aria-expanded` as the row's state and, while the cursor menu is open, points
     * `aria-controls` at that menu's panel. On every other commit the kebab root's own value is
     * already the truth and stands; a value this wrote and React never rewrites is taken back.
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

    useEffect(() => {
        if (!open) {
            return;
        }
        const release = claimRowMenu(closeMenu);
        /**
         * A scroll anywhere but inside the panel closes the menu, because the panel is fixed to
         * the window and its row would move away under it. The panel's **own** scroll is the
         * exception and not a nicety: a menu longer than the window caps its height and scrolls
         * inside that cap (`menu/menuClasses.ts`), and the capture listener below sees that
         * scroll like any other, so without this guard the first ArrowDown past the cap closes
         * the menu and the rows the cap exists to reach are unreachable again by a second route.
         */
        const onScrollAnywhere = (event: Event): void => {
            const target = event.target;
            if (
                target instanceof Element &&
                target.closest('[data-slot="menu-content"]') !== null
            ) {
                return;
            }
            closeMenu();
        };
        // Capture: a scroll inside any box (a table's own) does not bubble.
        window.addEventListener('scroll', onScrollAnywhere, true);
        return () => {
            release();
            window.removeEventListener('scroll', onScrollAnywhere, true);
        };
    }, [open, closeMenu]);

    function itemClass(action: RowAction): string | undefined {
        if (action.disabled === true) {
            // Nothing. A disabled row is the shared recipe's `opacity-50` over
            // `--popover-foreground` and no more: an ink on top of that opacity halves the label
            // against the panel (1.96-2.92 where the shared form reads 3.33-5.12, in the six
            // theme/mode pairs). Both are WCAG-exempt, so no gate sees it, and
            // `portability.test.ts` cannot: it checks the opacity token, not an ink change. A
            // disabled row in one menu reading as a different kind of unavailable from a disabled
            // row in the next is exactly what the recipe exists to prevent.
            //
            // `cursor-not-allowed` and `data-disabled:pointer-events-auto` are not there either:
            // both existed so a `title` tooltip could be hovered, and the reason is on the row.
            return undefined;
        }
        // The destructive ink is the row's resting ink only. Highlighted, the row takes the shared
        // `accent-foreground` (12.80 to 16.42): `--destructive` on the `--accent` wash is **4.495**
        // in kingfisher light, under the 4.5 a 12.5px label needs (it is 4.64 to 5.76 in the
        // other five pairs, and 4.90 to 6.86 on the popover at rest).
        return action.danger === true ? 'text-destructive' : undefined;
    }

    /**
     * The quiet text beside a label, for an action that carries a hint. On an enabled row it is
     * the package's hint ink. On a **disabled** row it is the row's own ink at the row's own
     * fade and nothing more, for the reason the disabled row above takes no ink of its own: the
     * row is already at `opacity-50`, and the quiet ink underneath that fade measures 1.96-2.92
     * against the panel where the row's own reads 3.33-5.12. The reason an action is unavailable
     * is the last thing to dim twice.
     */
    function hintClass(action: RowAction): string {
        return action.disabled === true ? 'text-[11px]' : menuItemHintClass;
    }

    /** A hint's own id, so the row can point `aria-describedby` at it. */
    function hintId(index: number): string {
        return `${uid}-hint-${index}`;
    }

    const rows = actions.map((action, index) => (
        <MenuItem
            // Prefixed, as `DropdownItems` does: React compares keys as strings, so a `testid`
            // of "0" would otherwise collide with the unnamed row at index 0.
            key={action.testid === undefined ? `i:${index}` : `t:${action.testid}`}
            data-testid={action.testid}
            disabled={action.disabled === true}
            aria-describedby={action.hint === undefined ? undefined : hintId(index)}
            className={itemClass(action)}
            onSelect={() => {
                // The cursor path's trigger is the hidden anchor, which cannot take the focus back
                // from a dialog the action opens; the kebab is held first and wins (FOCUS above).
                holdFocusReturn(kebabRef.current);
                action.handler();
            }}
        >
            <span>{action.label}</span>
            {action.hint !== undefined && (
                <span id={hintId(index)} className={hintClass(action)}>
                    {action.hint}
                </span>
            )}
        </MenuItem>
    ));

    // A zero-size box at the cursor, which is all the collision logic asks of an anchor.
    const anchorStyle: CSSProperties = {
        position: 'fixed',
        left: point?.x,
        top: point?.y,
        width: 0,
        height: 0,
        pointerEvents: 'none',
    };

    return (
        <div
            {...rest}
            data-slot="row-actions"
            className={cn(
                'border-border relative flex items-center gap-3 border-b py-2.5 last:border-b-0',
                className,
            )}
            onContextMenu={openAtPointer}
        >
            {children}
            <MenuRoot open={open && point === null} onOpenChange={onKebabOpenChange}>
                <MenuTrigger asChild>
                    <button
                        ref={kebabRef}
                        type="button"
                        data-testid={kebabTestid}
                        aria-label={label}
                        className="text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-ring focus-visible:ring-offset-background ml-auto rounded-md px-1.5 py-0.5 text-lg leading-none transition-colors outline-none focus-visible:ring-2 focus-visible:ring-offset-2"
                    >
                        {nodeOr(kebabIcon, '⋮')}
                    </button>
                </MenuTrigger>
                <RowActionsPanel align="end" onOpenAutoFocus={focusFirstAction}>
                    {rows}
                </RowActionsPanel>
            </MenuRoot>
            {point !== null && (
                <MenuRoot open={cursorOpen} onOpenChange={setOpen}>
                    {createPortal(
                        <MenuTrigger asChild>
                            <span
                                ref={anchorRef}
                                aria-hidden="true"
                                aria-label={label}
                                style={anchorStyle}
                                {...portalBoundaryProps()}
                            />
                        </MenuTrigger>,
                        document.body,
                    )}
                    <RowActionsPanel
                        align="start"
                        onOpenAutoFocus={focusFirstAction}
                        onCloseAutoFocus={returnToKebab}
                        onInteractOutside={markPressedOutside}
                    >
                        {rows}
                    </RowActionsPanel>
                </MenuRoot>
            )}
        </div>
    );
}

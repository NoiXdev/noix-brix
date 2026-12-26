import {
    useCallback,
    useRef,
    useState,
    type Ref,
    type ComponentPropsWithRef,
    type MouseEvent as ReactMouseEvent,
    type ReactNode,
} from 'react';
import { keepsBrowserMenu, registerMenuTarget } from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useComposedRef } from '../../lib/Slot';
import type { LinkNavigate } from '../../lib/linkPress';
import { RowActionsMenu, type RowMenuPoint } from './RowActionsMenu';
import type { RowMenuAction } from './rowAction';

export type RowActionsProps = Omit<ComponentPropsWithRef<'div'>, 'children'> & {
    /**
     * The row's actions, in order: each a label and a handler, a label and an `href` (a
     * `RowLinkAction`), or a label and `children` (a `RowSubmenuAction`, a row that opens a
     * submenu of commands, which reaches every host of the row menu), optionally with a hint,
     * danger ink or disabled. They fill both the kebab menu and the right-click menu. A submenu
     * opens with Enter, Space or the arrow into it in the reading direction, the other arrow
     * closes it back onto its row, and Escape closes the whole menu.
     */
    actions: RowMenuAction[];
    /** The kebab's `data-testid`. */
    kebabTestid?: string;
    /** Accessible name of the kebab, which has no text of its own. Defaults to the contract's `moreActions`. */
    menuLabel?: string;
    /** Shows the kebab's name in a tooltip on hover and on keyboard focus, as its name. */
    kebabTooltip?: boolean;
    /** The row's own content, at the left of the kebab. */
    children?: ReactNode;
    /** The character on the kebab. Defaults to `⋮`; an empty node falls back to it. */
    kebabIcon?: ReactNode;
    /**
     * Called with the destination and the press for a plain primary press on a link row whose
     * `href` is an in-app path; cancel the event and route. It overrides the application's link
     * door (`LinkDoorProvider`). Given neither, every link row is the browser's.
     */
    onNavigate?: LinkNavigate;
};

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
 * pointer can read. A hinted row is named by its label alone (`aria-labelledby`), so the hint is
 * its description and is not read a second time in its name.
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
 * THE SECOND RIGHT-CLICK. With a menu open, a right-click on another row switches to that row's
 * menu in one gesture, at the new point, and a right-click on the same row moves its menu there.
 * The modal menu sets `pointer-events: none` on the body, so the row never hears that press; the
 * row is registered as a menu target instead (`@noix-dev/brix-core`'s `registerMenuTarget`), and a
 * capture listener on the document, there only while a menu is open, finds the target under the
 * pointer among the targets of the topmost layer (a dialog's, when the menu was opened in one), so
 * a row behind a dialog's scrim stays inert: it asks the browser what it draws at the point, with
 * that layer live for the one call, so a toolbar, a sticky header or a row scrolled out of view is
 * never mistaken for the row behind it. The menu keeps its modal lock. That
 * listener runs ahead of a consumer's `contextmenu` handler and ignores its prevented default. A consumer's `ref` on the row is kept: the row's
 * own registration is composed with it (an object, a function, or one that returns a cleanup).
 *
 * THE BROWSER'S MENU. A right-click on a link, an image or a field inside the row, or one whose
 * press went down inside a text selection that was there before it, keeps the browser's own menu
 * ("Open link in new tab", "Copy") and opens nothing (`keepsBrowserMenu`); everywhere else in
 * the row, a word a right-click selects on its own included, it opens the row's menu. A long press on a
 * touch screen is the browser's `contextmenu` where the platform raises one, so it opens the same
 * menu; where it raises none (iOS Safari), the kebab is the way in.
 *
 * Opening one row's menu closes any other row's (`claimRowMenu`). A scroll that moves the row
 * closes it, the page's or a box that holds the row: the panel is fixed to the window and would
 * stay where it opened while its row moved away under it. Any other scroll leaves it open: the
 * panel's own, which is how a capped long menu is read at all, and a box beside the row, such as a
 * focused field that resets its own scroll as the right-click takes its focus
 * (`scrollClosesRowMenu`).
 *
 * COLOUR. The panel is `--popover`, the same as the other menus. `danger` is the destructive
 * ink (`menu/menuClasses.ts` holds the rest). A highlighted danger row takes the ordinary
 * highlighted ink, because the destructive one measures 4.495 on the highlight wash in
 * kingfisher light. The kebab is `muted-foreground` at rest and carries the control-state
 * recipe's focus ring.
 *
 * The kebab's glyph is the character `⋮`; `kebabIcon` replaces it. Its accessible name is
 * `menuLabel`, falling back to the contract's `moreActions`. `kebabTooltip` shows that name in a
 * tooltip on hover and on keyboard focus; the tooltip then names the kebab (`Tooltip as="label"`)
 * in place of its `aria-label`, so the name is read once. Without it the row is drawn as it was.
 *
 * ATTRIBUTES. `id`, `className`, `aria-*`, `data-*` and the handlers of a `div` land on the
 * row, which is always `data-slot="row-actions"` and whose kebab is its direct child button,
 * the two hooks `density.css` reaches for inside a table cell. A consumer's `onContextMenu`
 * runs first. The module `rowAction.ts` is the Vue family's `rowActions.ts` under another name,
 * because the two files are one on a case-insensitive filesystem.
 *
 * LINK ACTIONS. An action with an `href` (`RowLinkAction`) is a link row: the same menu row over
 * a real anchor, or the link door's component for an in-app path. A plain primary press on an
 * in-app path is handed to `onNavigate`, else to the door, which cancels it and routes; an
 * absolute address, a new tab, a download and a modified press are the
 * browser's.
 *
 * The kebab, both roots and the panel are `RowActionsMenu.tsx`, the family's private menu half,
 * which a data table composes in its own rows; this component is that menu inside a list row.
 */
export function RowActions({
    actions,
    kebabTestid = 'kebab',
    menuLabel,
    kebabTooltip = false,
    children,
    kebabIcon,
    onNavigate,
    className,
    onContextMenu,
    ref,
    ...rest
}: RowActionsProps) {
    /**
     * Whether a menu is open, and where a right-click happened. `point` is `null` when the menu
     * belongs to the kebab, and it is what mounts the cursor path's root: it is set with `open` by
     * the right press and held until that menu has finished closing, so one state carries both
     * and a press can never mount the root without opening it.
     */
    const [menu, setMenu] = useState<{ open: boolean; point: RowMenuPoint | null }>({
        open: false,
        point: null,
    });

    function openAtPointer(event: ReactMouseEvent<HTMLDivElement>): void {
        onContextMenu?.(event);
        // The panel is in this component's tree but not in its DOM; see the docblock.
        if (!event.currentTarget.contains(event.target as Node)) {
            return;
        }
        // Where the browser's own menu belongs, the row opens nothing (THE BROWSER'S MENU).
        if (keepsBrowserMenu(event.nativeEvent, event.currentTarget)) {
            return;
        }
        event.preventDefault();
        setMenu({ open: true, point: { x: event.clientX, y: event.clientY } });
    }

    // The row is a target of the second right-click (THE SECOND RIGHT-CLICK), for as long as it
    // is in the document.
    const rowNode = useRef<HTMLElement | null>(null);
    const register = useCallback((node: HTMLElement | null) => {
        rowNode.current = node;
        if (node === null) return;
        return registerMenuTarget(node, (point) => setMenu({ open: true, point }));
    }, []);
    /** The row, whose scroll containers close its menu (a scroll inside or beside it does not). */
    const scrollAnchor = useCallback((): HTMLElement | null => rowNode.current, []);
    const rowRef = useComposedRef(ref as Ref<HTMLElement> | undefined, register);

    const setOpen = useCallback(
        (next: boolean) => setMenu((current) => ({ ...current, open: next })),
        [],
    );
    const setPoint = useCallback(
        (next: RowMenuPoint | null) => setMenu((current) => ({ ...current, point: next })),
        [],
    );

    return (
        <div
            {...rest}
            ref={rowRef}
            data-slot="row-actions"
            className={cn(
                'border-border relative flex items-center gap-3 border-b py-2.5 last:border-b-0',
                className,
            )}
            onContextMenu={openAtPointer}
        >
            {children}
            <RowActionsMenu
                actions={actions}
                kebabTestid={kebabTestid}
                menuLabel={menuLabel}
                kebabTooltip={kebabTooltip}
                open={menu.open}
                onOpenChange={setOpen}
                point={menu.point}
                onPointChange={setPoint}
                scrollAnchor={scrollAnchor}
                onNavigate={onNavigate}
                kebabIcon={kebabIcon}
            />
        </div>
    );
}

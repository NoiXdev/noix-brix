import { createContext } from 'react';

/**
 * The contract of the rail's flyout cascade: what one link of the chain gives the links it
 * holds, and the two figures that make a pointer crossing different from a pointer resting.
 *
 * It is a module of its own rather than an addition to `navRegistry.ts` because that module is
 * the family's registration contract and the contexts in it are read by every component here;
 * the chain is read by `NavGroup`, `NavItem` and `NavFlyout` alone.
 */

export interface NavChainApi {
    /**
     * Shut every link of the chain at once, the rail's own panel included, and put focus back on
     * the row in the rail that opened it IF the chain was holding focus. Escape asks for this,
     * and so does following a link; `ArrowLeft` does not — it closes one link and returns to that
     * link's own trigger.
     *
     * `restore` is the answer to `holdsFocus` below, read at the link the dismissal arrived at
     * and carried up with the request. It is a parameter rather than a question the root asks
     * for itself because the two are not the same question: the link that is dismissed is the
     * innermost open one, which is where focus is if the chain has it, while the row focus
     * belongs on is the root's. A root asking again would read false for a chain two links deep.
     */
    closeAll(restore?: boolean): void;
    /**
     * Whether focus stands in this link's own panel, on the row that opened it, or anywhere in
     * the links above it. A chain the POINTER opened holds no focus at all, and Escape and an
     * outside press arrive at the engine's layer whatever the user is doing, so a dismissal that
     * focused the trigger regardless took the caret out of the field they were typing in.
     */
    holdsFocus(): boolean;
    /**
     * Tell this link and every link above it that `holds` is a link below, so that the root can
     * ask the question `holdsFocus` answers upwards DOWNWARDS as well. Returns the way to take it
     * back. A column widened under an open chain unmounts the whole chain from its root, and
     * focus may be in a panel the root's own `holdsFocus` cannot see: the nested panels are
     * portalled away from it, and the answer only ever travels up.
     */
    adopt(holds: () => boolean): () => void;
    /**
     * A pointer has come to rest on this link (`true`) or left it (`false`), to be relayed to
     * every link above it.
     *
     * THE CHAIN IS NOT A DOM TREE, and that is the whole reason this exists. Each panel is
     * portalled to the end of `body`, so a nested panel is a SIBLING of the panel whose row opened
     * it, not a descendant: `outer.contains(inner)` is false. The hand crossing from one into the
     * next therefore fires `pointerleave` on the outer panel, which reads as the pointer having
     * left that link, and the link schedules its close — taking the panel under the hand with it,
     * since closing a link unmounts everything it holds.
     *
     * So intent walks UP. A pointer anywhere in the chain is intent to keep every link above it,
     * and a pointer leaving the innermost panel is intent to close all of them.
     */
    intent(open: boolean): void;
    /**
     * Whether a press on `target` belongs to the chain rather than dismissing it: `target` lies
     * in the row that opened this link or any link above it, or on a LINK inside the panel of any
     * link above this one.
     *
     * The engine's layer calls a press on such a row a press OUTSIDE the panel, which it is, and
     * would dismiss on it — and then the row's own click would open the chain straight back up, so
     * the chain could never be pressed shut. The layer that answers a press is the INNERMOST open
     * one, whose own row is two levels below the rail's, which is why this question has to walk the
     * chain rather than ask one link.
     *
     * The second half is React's alone. A panel above the innermost one is no part of the
     * innermost panel's layer, so a press on a link there is outside it too, and a layer that
     * dismissed on it would take the link out of the document before the press could follow it.
     * The engine defers a primary press to its `click`, after the link's own, but a press with
     * another button (a middle press that opens the link in a new tab) is answered at the pointer
     * down. Following a link closes the whole chain anyway (`NavFlyout`), so a press on one is the
     * chain's own, and only a link counts: a press on another row of an outer panel still
     * dismisses.
     */
    ownsTrigger(target: Node): boolean;
}

/**
 * Provided by a flyout panel to the rows inside it. Its PRESENCE is also what tells a group that
 * it stands inside a flyout and must open its own children as a further panel rather than in
 * place: a 178px panel has as little room for 22px of indent as the 56px rail does.
 *
 * Module-level and not kept on `globalThis`, as the registry's contexts are: an application
 * never provides it.
 */
export const NAV_CHAIN = createContext<NavChainApi | null>(null);

/**
 * Pointer intent, in milliseconds. A crossing is a pointer that does not stay, so the panel waits
 * before it opens and waits again before it goes, and the second figure is the larger of the two
 * because the gap between a 38px row and its panel is crossed by hand.
 *
 * The record fixes no figure for either, so these are the house's, the Vue family's figures,
 * taken there from the two the Vue engine itself ships: `reka-ui`'s `NavigationMenuRoot` opens a
 * menu after `delayDuration: 200`, and its `HoverCardRoot` closes one after `closeDelay: 300`.
 */
export const NAV_FLYOUT_OPEN_DELAY = 200;
export const NAV_FLYOUT_CLOSE_DELAY = 300;

/**
 * The rows of ONE flyout panel, in document order: its links and the triggers of the groups it
 * holds, and nothing a nested panel holds — a nested panel is portalled to the document's end,
 * so it is not inside this element to be found. A row without `to` is a `div` and takes no focus,
 * which is why the query names the two focusable shapes instead of the slot attributes alone.
 *
 * THE FILTER IS NOT COSMETIC. A group inside a panel keeps its own children mounted in its own
 * hidden kids container even while its panel is shut, because that is how the rail's row knows
 * which page the whole menu holds. Those rows are `display: none` and take no focus, but they are
 * inside this element, so a query that did not drop them would hand the arrows a row nobody can
 * see and `ArrowRight` a first row that is not the first row. A row inside a kids container
 * belongs to that group's level, never to this panel.
 *
 * Both halves of the keyboard pattern read it: the arrows that move within a panel, and the
 * `ArrowRight` on a trigger that enters the panel it has just opened.
 */
export function navFlyoutRows(panel: Element | null | undefined): HTMLElement[] {
    if (!panel) return [];
    return [
        ...panel.querySelectorAll<HTMLElement>(
            'a[data-slot="nav-item"], button[data-slot="nav-group-trigger"]',
        ),
    ].filter((row) => row.closest('[data-slot="nav-group-kids"]') === null);
}

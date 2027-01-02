/**
 * Where the focus goes when a layer closes and the element it was opened from has left the
 * document. Shared by the dialog surfaces of both component packages and by the menus that hand
 * them an element to fall back to; framework-free, so the Vue and React packages hold one copy.
 *
 * THE CASE. A menu row whose action opens a dialog is the ordinary edit-or-delete flow. The
 * dialog records the element that held the focus as it opens, which is the row; the menu then
 * closes and takes the row with it, so on close the recorded element is gone and the focus falls
 * to `body`, at the top of the document. The element a keyboard user expects is the menu's
 * trigger, which the menu returns the focus to on every other close.
 *
 * THE HAND-OVER. The two sides do not know each other. A side that is about to take away the
 * element the focus is on (a menu, as a row is chosen) holds the element the focus should go
 * back to with `holdFocusReturn`; a layer that opens in the same task takes it with
 * `takeFocusReturn` and keeps it as its fallback. Whatever nobody took is dropped at the end of
 * the task, so a hold can never reach a layer that opens later — by then the menu has returned
 * the focus to its trigger itself, and that is what such a layer records.
 *
 * THE FIRST HOLD IN A TASK WINS. The handler that knows the better element runs first (a
 * consumer's handler runs before a part's own in both packages), so a later hold in the same task
 * does not replace it. A hold is dropped by being taken or by the task ending, nothing else.
 *
 * WHAT IT RESTS ON, and where it fails quietly:
 *
 * - **"The task ending" is a real `setTimeout(0)`.** Under fake timers (a consumer's
 *   `vi.useFakeTimers()`) a hold nobody took lives until the timers advance, and since the first
 *   hold wins it also shuts out a later menu's hold: the next dialog falls back to the earlier
 *   menu's trigger. Advance the timers between such steps.
 * - **The hold is module state, one per copy of this package.** Like the label key's registry
 *   symbol (CLAUDE.md, invariant 7), it only meets its taker when both resolve the same copy of
 *   `@noix-dev/brix-core`. Inside one component package they always do; a consumer that holds from
 *   a second copy (another version, hoisted apart) is ignored, and the dialog ends where it would
 *   with no hold, on `body`.
 * - **An element from another realm is ignored.** `instanceof HTMLElement` is this window's, so
 *   an element of an iframe's document is neither held nor focused.
 */

let held: HTMLElement | null = null;
/** What was held in this task, taken or not: for a layer that only records it. */
let inTask: HTMLElement | null = null;

/**
 * Holds `element` as the place the focus goes back to, for a layer that opens in this task.
 * Ignored when something is already held, and when there is no element.
 */
export function holdFocusReturn(element: Element | null | undefined): void {
    if (held !== null || !(element instanceof HTMLElement)) {
        return;
    }
    held = element;
    inTask = element;
    setTimeout(() => {
        if (inTask === element) {
            inTask = null;
        }
        if (held === element) {
            held = null;
        }
    }, 0);
}

/** The held element, if any, which is released by being taken. */
export function takeFocusReturn(): HTMLElement | null {
    const element = held;
    held = null;
    return element;
}

/**
 * The element held in this task, without taking it: for a layer that is no dialog of its own (a
 * frame's side panel) and may open in the same task as one that takes it. It answers after the
 * element was taken too, until the task ends.
 */
export function peekFocusReturn(): HTMLElement | null {
    return inTask;
}

const successors = new WeakMap<Element, () => Element | null | undefined>();

/**
 * Names where the focus goes in place of `element` once it has left the document, for a layer that
 * recorded it as the place to return to. A selection bar's buttons are such elements: a dialog
 * opened from one empties the selection, the bar leaves, and the focus belongs in the collection.
 * Asked only when the return happens and only for a detached element. The last one named wins.
 */
export function setFocusSuccessor(
    element: Element | null | undefined,
    successor: () => Element | null | undefined,
): void {
    if (element) successors.set(element, successor);
}

/**
 * Focuses the first target that is still in the document and takes the focus, and returns it;
 * `null` when none does. A detached element is never focused; its successor
 * (`setFocusSuccessor`), where it has one, is tried in its place. An element that cannot hold the
 * focus (a plain `span`, a disabled button) is passed over for the next.
 */
export function returnFocusTo(
    targets: readonly (Element | null | undefined)[],
): HTMLElement | null {
    for (const given of targets) {
        const target = given && !given.isConnected ? successors.get(given)?.() : given;
        if (!(target instanceof HTMLElement) || !target.isConnected) {
            continue;
        }
        target.focus({ preventScroll: true });
        if (target.ownerDocument.activeElement === target) {
            return target;
        }
    }
    return null;
}

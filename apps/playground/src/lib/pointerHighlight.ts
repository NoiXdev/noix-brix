import { nextTick } from 'vue';

/**
 * Putting a highlight on a row **from the measurement**, by pointer, and refusing to carry on
 * if it did not take.
 *
 * This exists because of the widest blind spot the contrast instrument has had. Every family
 * with a highlighted row drove it from the keyboard — focus the control, press ArrowDown —
 * and in a browser pane `document.hasFocus()` is `false`. A programmatic `.focus()` then fires
 * no `focus` event at all, so reka never sets `data-highlighted`, and the page **reported a
 * clean panel without having read the highlighted row**. Six families were measured that way
 * and three of them were approved on it; one ink was moved to `accent-foreground` for the
 * highlighted state on a computed figure rather than on a reading.
 *
 * Two things change here, and the second is the one that lasts:
 *
 * - **The pointer, not focus.** In reka's `MenuItemImpl` the highlight is
 *   `isFocused || highlightedElement === el`, and a `pointermove` whose `pointerType` is
 *   `mouse` sets `highlightedElement` outright — no focus anywhere in it. That reaches the
 *   **hover** highlight as well, which a focus-driven walk never touches: a pointer user's
 *   highlight and a keyboard user's are different surfaces, and neither had been read.
 * - **It throws when the highlight is absent.** Measuring is the point, and a row that is not
 *   highlighted is not the surface the state claims to be about. The walk prints a throw as
 *   "Not measured", which is an answer; a clean panel over a row that never lit up is not.
 *
 * Three events rather than one, because the four families listen for three: reka's menu rows
 * and `SelectItem` take `pointermove`, `SearchSelect`'s rows take `mousemove` and
 * `Combobox`'s take `mouseenter`. A real pointer arriving over a row fires all of them (plus
 * the `over`/`enter` pair nothing here listens for), so sending the three is a faithful subset
 * of one pointer movement rather than three different gestures.
 *
 * What it cannot do is set the CSS `:hover` state, which only real pointer input gives: a
 * `hover:` utility on the same row is therefore **not** covered by a walk, and
 * `SearchSelect`'s `hover:bg-muted` is the one in this catalogue. That figure is taken by hand.
 *
 * `note` is appended to the throw, and it belongs to the **caller** rather than to the mark.
 * Only `SelectItem` reads its highlight from a focus event; a menu row takes
 * `highlightedElement` with no focus anywhere in it, so telling a menu row's reader to go and
 * look for the document's focus would send them after a cause this very file rules out.
 */
export async function pointerHighlight(
    row: Element,
    mark: string,
    what: string,
    note?: string,
): Promise<void> {
    row.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse' }));
    row.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    // `mouseenter` does not bubble, which is exactly why it is dispatched at the row itself.
    row.dispatchEvent(new MouseEvent('mouseenter'));
    // Two ticks: the components above set their own state inside the handler, and reka's
    // `SelectItem` reaches `data-highlighted` only through the `focus` event its handler
    // raises a tick later.
    await nextTick();
    await nextTick();
    if (!row.hasAttribute(mark)) {
        throw new Error(
            `the pointer over ${what} left no ${mark}: the highlighted surface was not measured${
                note === undefined ? '' : ` (${note})`
            }`,
        );
    }
}

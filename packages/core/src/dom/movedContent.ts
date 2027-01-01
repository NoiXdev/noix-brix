/**
 * Moving one stable element between two places in a page without building it anew, for a part
 * whose content is drawn once and shown in more than one place (`PanelStack`: its row and the
 * dialog). Framework-free, so the Vue and React packages hold one copy.
 *
 * WHAT A MOVE KEEPS. The nodes stay the same nodes, so what a component holds, what is typed and a
 * rich editor's document and undo history stay. Where the browser has `Element.moveBefore`, an
 * embedded page keeps running and the focus never leaves. Elsewhere the element is appended: the
 * scroll positions, the focus and a text field's selection are put back, and an embedded page
 * loads again.
 *
 * WHAT IT DOES NOT. Either way the browser drops its own undo history of plain text fields.
 */

/** What a plain move loses, read before it. */
export interface ContentPlace {
    /** The element that held the focus, inside the content. */
    active: HTMLElement | null;
    /** A text field's selection. */
    selection: readonly [number, number] | null;
    /** Every scrolled element, with how far. */
    scrolls: readonly (readonly [Element, number, number])[];
}

/** Reads the focus, a text field's selection and every scroll position inside `content`. */
export function readContentPlace(content: HTMLElement): ContentPlace {
    const focused = content.ownerDocument.activeElement;
    const active = focused instanceof HTMLElement && content.contains(focused) ? focused : null;
    let selection: ContentPlace['selection'] = null;
    if (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) {
        // `null` for an input whose kind has no selection.
        const { selectionStart: start, selectionEnd: end } = active;
        if (start !== null && end !== null) selection = [start, end];
    }
    const scrolls: [Element, number, number][] = [];
    for (const element of [content, ...content.querySelectorAll('*')]) {
        if (element.scrollTop !== 0 || element.scrollLeft !== 0) {
            scrolls.push([element, element.scrollTop, element.scrollLeft]);
        }
    }
    return { active, selection, scrolls };
}

/** Puts the scroll positions back. */
export function restoreContentScroll(place: ContentPlace): void {
    for (const [element, top, left] of place.scrolls) {
        element.scrollTop = top;
        element.scrollLeft = left;
    }
}

/** Puts the focus and a text field's selection back; false when the focus did not take. */
export function restoreContentFocus(place: ContentPlace): boolean {
    const { active, selection } = place;
    if (active === null || !active.isConnected) return false;
    const page = active.ownerDocument;
    if (page.activeElement !== active) {
        active.focus({ preventScroll: true });
        if (page.activeElement !== active) return false;
        if (selection !== null) {
            (active as HTMLInputElement | HTMLTextAreaElement).setSelectionRange(...selection);
        }
    }
    return true;
}

type Moving = Element & { moveBefore?: (node: Node, before: Node | null) => void };

/**
 * Makes `content` the last child of `slot`, keeping its focus and its scroll positions. Does
 * nothing when it is there already.
 */
export function moveContent(content: HTMLElement, slot: HTMLElement): void {
    if (content.parentElement === slot) return;
    const place = readContentPlace(content);
    const target = slot as Moving;
    if (typeof target.moveBefore === 'function' && content.isConnected && slot.isConnected) {
        target.moveBefore(content, null);
    } else {
        slot.appendChild(content);
    }
    restoreContentScroll(place);
    restoreContentFocus(place);
}

/**
 * The document's one polite live region: a visually hidden element at the end of `body` that a
 * part writes a sentence into for a screen reader to say without moving the focus. The tooltip's
 * press mode (`openOnPress`, in both component packages) says through it what a press opened,
 * because a description that appears after a press is not announced by itself.
 *
 * WHY AT THE END OF `body`. A live region inside a part is inside whatever holds the part, and its
 * text joins that element's name while it is there: a region beside a column head's hint made the
 * header, and so every cell of the column, say the hint. At the end of `body` it is inside no
 * table, landmark or control, so its text is never part of another element's name.
 *
 * ONE PER DOCUMENT, FOUND BY ITS ATTRIBUTE. The region is the element carrying
 * `data-brix-live="polite"`, looked up in the document rather than kept in module state, and its
 * holders and its turns are counted on the element itself (`data-brix-live-holders`,
 * `data-brix-live-turn`), so two copies of this package (two component packages on one page)
 * share it and never take it from one another. `attachPoliteRegion` makes it exist before anything
 * is said, which a live region needs in order to be heard, and returns its own detach; the region
 * leaves the document when the last part that attached it detaches. Nothing is drawn on a server:
 * both calls are for the browser, after the part mounts, with the document the part is drawn in.
 *
 * NO STYLE ATTRIBUTE. The visually hidden box is set through the element's `style` object, which
 * a host page's Content Security Policy allows, where a `style` attribute it may refuse, and the
 * text would then be drawn at the foot of the page.
 */

/** The attribute that marks the region, and what it is looked up by. */
export const POLITE_REGION_ATTRIBUTE = 'data-brix-live';

/** The visually hidden box, set inline so that no stylesheet has to reach it. */
const HIDDEN_STYLE =
    'position:absolute;width:1px;height:1px;margin:-1px;padding:0;border:0;overflow:hidden;' +
    'clip:rect(0,0,0,0);white-space:nowrap';

/** The attributes on the region that count its holders and its sentences, shared by every copy. */
const HOLDERS = 'data-brix-live-holders';
const TURN = 'data-brix-live-turn';

const count = (el: Element, name: string): number => Number(el.getAttribute(name) ?? 0) || 0;

function regionOf(doc: Document): HTMLElement | null {
    return doc.querySelector<HTMLElement>(`[${POLITE_REGION_ATTRIBUTE}="polite"]`);
}

/**
 * Makes the document's polite live region exist, at the end of `body`, and returns the detach
 * that gives the hold up again. The region is removed when its last holder detaches.
 */
export function attachPoliteRegion(doc: Document = document): () => void {
    let region = regionOf(doc);
    if (!region) {
        region = doc.createElement('div');
        region.setAttribute(POLITE_REGION_ATTRIBUTE, 'polite');
        region.setAttribute('aria-live', 'polite');
        region.setAttribute('aria-atomic', 'true');
        region.style.cssText = HIDDEN_STYLE;
        doc.body.appendChild(region);
    }
    region.setAttribute(HOLDERS, String(count(region, HOLDERS) + 1));
    let held = true;
    return () => {
        if (!held) return;
        held = false;
        const current = regionOf(doc);
        if (!current) return;
        const left = count(current, HOLDERS) - 1;
        if (left <= 0) current.remove();
        else current.setAttribute(HOLDERS, String(left));
    };
}

/**
 * Writes `text` into the document's polite live region, attaching it for as long as the sentence
 * is held, and returns the `clear` that empties the region again, only while this sentence is
 * still the last one written: a later one, from another part or with the same words, is left
 * alone. Each sentence takes a turn, counted on the region.
 */
export function sayPolitely(text: string, doc: Document = document): { clear: () => void } {
    const detach = attachPoliteRegion(doc);
    const region = regionOf(doc)!;
    const turn = String(count(region, TURN) + 1);
    region.setAttribute(TURN, turn);
    region.textContent = text;
    let cleared = false;
    return {
        clear: () => {
            if (cleared) return;
            cleared = true;
            const current = regionOf(doc);
            if (current && current.getAttribute(TURN) === turn) current.textContent = '';
            detach();
        },
    };
}

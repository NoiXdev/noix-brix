/** One listed section of a page: its id and its element's top edge, in viewport pixels. */
export interface SectionTop {
    id: string;
    top: number;
}

/**
 * The section an in-page navigation marks as the one in view. `entries` are the listed sections
 * that have an element, in list order, each with its element's top edge in viewport pixels (as
 * `getBoundingClientRect().top` gives it); `line` is the observer line, in pixels below the
 * viewport's top. The answer is the last entry whose top is at or above the line; when none has
 * reached it, the first; and when `atEnd` (the page is scrolled to its end), the last entry,
 * whether its top reached the line or not, so a short last section can still be marked. `null`
 * for an empty list. Touches neither `window` nor `document`.
 */
export function currentSection(
    entries: readonly SectionTop[],
    line: number,
    atEnd: boolean,
): string | null {
    if (entries.length === 0) return null;
    if (atEnd) return entries[entries.length - 1]!.id;
    let current = entries[0]!.id;
    for (const entry of entries) {
        if (entry.top <= line) current = entry.id;
    }
    return current;
}

/**
 * The element an in-page navigation watches its sections in: an element that scrolls, or `null`
 * (or `undefined`) for the window.
 */
export type SectionScroller = HTMLElement | null | undefined;

/**
 * How far below the observer line a section's top may sit and still count as past it, in pixels.
 * A followed section lands on the line, and a browser may land it a fraction of a pixel short; a
 * section whose `scroll-margin-top` equals the line lands there too when the browser jumps to it.
 */
export const SECTION_LINE_SLACK = 4;

/** A scroller is at its end when its bottom is this close to the end of its content. */
const END_SLACK = 2;

/**
 * A custom property of `element`, read as a number of pixels (`48px` and `48` both read 48); 0
 * when it is not set or does not start with a number. Another unit is not converted: `3rem`
 * reads 3.
 */
export function customPropertyPixels(element: Element, name: string): number {
    const value = Number.parseFloat(getComputedStyle(element).getPropertyValue(name));
    return Number.isFinite(value) ? value : 0;
}

/**
 * The frame bar's height, read from the `--brix-frame-bar-height` custom property on `element`
 * (the frame writes it on its root, and it inherits), in pixels; 0 when it is not set.
 */
export function frameBarHeight(element: Element): number {
    return customPropertyPixels(element, '--brix-frame-bar-height');
}

/**
 * Whether `scroller` (the window when `null`) can scroll and is scrolled to its end, within two
 * pixels. A scroller whose content fits is never at its end, so a page that does not scroll
 * marks its sections by the ordinary rule.
 */
export function scrolledToEnd(scroller?: SectionScroller): boolean {
    if (typeof document === 'undefined') return false;
    if (scroller) {
        const room = scroller.scrollHeight - scroller.clientHeight;
        return room > END_SLACK && scroller.scrollTop >= room - END_SLACK;
    }
    const room = document.documentElement.scrollHeight - window.innerHeight;
    return room > END_SLACK && window.scrollY >= room - END_SLACK;
}

/** The top edge of `scroller`'s box in viewport pixels: 0 for the window. */
function scrollerTop(scroller: SectionScroller): number {
    return scroller ? scroller.getBoundingClientRect().top : 0;
}

/**
 * The section in view among `ids`, as `currentSection` decides it, with each top measured from
 * `scroller`'s top edge (the viewport's for the window), `SECTION_LINE_SLACK` pixels of room
 * under `line`, and `scrolledToEnd` for the end. An id with no element, or whose element draws no
 * box (`display: none`, `hidden`), is skipped; `null` when none is left. Without
 * `IntersectionObserver`, which jsdom and the server lack, the first section left is current.
 */
export function sectionInView(
    ids: readonly string[],
    line: number,
    scroller?: SectionScroller,
): string | null {
    if (typeof document === 'undefined') return null;
    const found: { id: string; element: HTMLElement }[] = [];
    for (const id of ids) {
        const element = document.getElementById(id);
        if (element && element.getClientRects().length > 0) found.push({ id, element });
    }
    if (found.length === 0) return null;
    if (typeof IntersectionObserver === 'undefined') return found[0]!.id;
    const origin = scrollerTop(scroller);
    return currentSection(
        found.map(({ id, element }) => ({ id, top: element.getBoundingClientRect().top - origin })),
        line + SECTION_LINE_SLACK,
        scrolledToEnd(scroller),
    );
}

const HEADINGS = 'h1, h2, h3, h4, h5, h6';

/**
 * Follows a section: scrolls `scroller` (the window when `null`) so that the top of the element
 * with `id` lands on `line` (smoothly, or at once under reduced motion, whatever the page's own
 * `scroll-behavior`), focuses the element's
 * first heading (else the element), giving it `tabindex="-1"` if it has none, and replaces the
 * URL's hash with `history.replaceState`, keeping the entry's `history.state`, so Back leaves the
 * page and a router keeps what it stored there. The element's own `scroll-margin-top` is not
 * used: `line` is. Returns the element focused, or `null`, having done nothing, when the id names
 * no element or its element draws no box (`display: none`, `hidden`).
 */
export function followSection(
    id: string,
    line: number,
    scroller?: SectionScroller,
): HTMLElement | null {
    const element = document.getElementById(id);
    // A section that draws no box has no top to land on, so it is not followed (as
    // `sectionInView` skips it), and the press is left to the browser.
    if (!element || element.getClientRects().length === 0) return null;
    const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // `instant`, not `auto`: a page's own `scroll-behavior: smooth` turns `auto` smooth again.
    const behavior: ScrollBehavior = reduced ? 'instant' : 'smooth';
    const distance = element.getBoundingClientRect().top - scrollerTop(scroller) - line;
    const from = scroller ? scroller.scrollTop : window.scrollY;
    (scroller ?? window).scrollTo({ top: Math.max(0, from + distance), behavior });
    const heading = element.matches(HEADINGS)
        ? element
        : (element.querySelector<HTMLElement>(HEADINGS) ?? element);
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    history.replaceState(history.state, '', `#${id}`);
    return heading;
}

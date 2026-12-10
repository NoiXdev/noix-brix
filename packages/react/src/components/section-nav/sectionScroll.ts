import { customPropertyPixels, frameBarHeight, type BreakpointName } from '@noix-dev/brix-core';
import type { MouseEvent as ReactMouseEvent } from 'react';
import type { StateTone } from '../badge';

/** One section an in-page navigation lists. */
export interface SectionNavEntry {
    /** The id of the section's element on the page; the link goes to `#<id>`. */
    id: string;
    /** The link's text. */
    label: string;
    /**
     * A badge at the row's end: its `text` is drawn and hidden from assistive technology, its
     * `label` (else its `text`) is read as part of the link's name.
     */
    badge?: { text: string; tone?: StateTone; label?: string };
}

/** The default narrow breakpoint, which `DetailLayout`'s `stackBelow` shares. */
export const SECTION_NAV_NARROW: BreakpointName = 'lg';

/**
 * The space under the frame's bar, or under the top of the viewport or of the scroller, the
 * observer line sits at by default.
 */
export const SECTION_NAV_GAP = 8;

/** What a nav watches its sections in: an element, a function that returns one, or the window. */
export type SectionNavScroller = HTMLElement | (() => HTMLElement | null | undefined) | null;

/** The element `scroller` names now, or `null` for the window. */
export function scrollerElement(scroller: SectionNavScroller | undefined): HTMLElement | null {
    return (typeof scroller === 'function' ? scroller() : scroller) ?? null;
}

/**
 * The observer line, in pixels below the top of the viewport (or of `scroller`): `offset` when it
 * is a number; the custom property it names, read on `element`, when it is a string; else the
 * frame bar's height plus `SECTION_NAV_GAP` on the window, and the gap alone inside a scroller.
 */
export function sectionLine(
    element: Element | null,
    offset: number | string | undefined,
    scroller: HTMLElement | null,
): number {
    if (typeof offset === 'number') return offset;
    if (!element) return SECTION_NAV_GAP;
    if (typeof offset === 'string') return customPropertyPixels(element, offset);
    return (scroller ? 0 : frameBarHeight(element)) + SECTION_NAV_GAP;
}

/** A primary press without modifier keys: the one a link follows in place. */
export function followsHere(event: ReactMouseEvent): boolean {
    return (
        !event.defaultPrevented &&
        event.button === 0 &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.shiftKey &&
        !event.altKey
    );
}

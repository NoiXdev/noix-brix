import { currentSection, type BreakpointName } from '@noix-dev/brix-core';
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

/** The space under the frame's bar, or under the viewport's top, the observer line sits at. */
export const SECTION_NAV_GAP = 8;

/** The page is at its end when its bottom is this close to the viewport's. */
const END_SLACK = 2;

/** The frame bar's height, read from the custom property the frame writes, else 0. */
export function frameBarHeight(element: Element): number {
    const value = getComputedStyle(element).getPropertyValue('--brix-frame-bar-height');
    const height = Number.parseFloat(value);
    return Number.isFinite(height) ? height : 0;
}

/** Whether the page is scrolled to its end, within two pixels. */
export function atPageEnd(): boolean {
    const root = document.documentElement;
    return window.innerHeight + window.scrollY >= root.scrollHeight - END_SLACK;
}

/**
 * The section in view among `sections`, as core's `currentSection` decides it. An id with no
 * element is skipped; with no element at all the answer is the first listed id (or `null`).
 * Without `IntersectionObserver`, which jsdom and the server lack, the first section that has an
 * element is current.
 */
export function sectionInView(sections: readonly SectionNavEntry[], line: number): string | null {
    if (typeof document === 'undefined') return sections[0]?.id ?? null;
    const found = sections
        .map((section) => ({ id: section.id, element: document.getElementById(section.id) }))
        .filter((entry): entry is { id: string; element: HTMLElement } => entry.element !== null);
    if (found.length === 0) return sections[0]?.id ?? null;
    if (typeof IntersectionObserver === 'undefined') return found[0]!.id;
    return currentSection(
        found.map(({ id, element }) => ({ id, top: element.getBoundingClientRect().top })),
        line,
        atPageEnd(),
    );
}

const HEADINGS = 'h1, h2, h3, h4, h5, h6';

/**
 * Follows a section: scrolls its element into view (`smooth`, or `auto` under reduced motion),
 * focuses its first heading (else the element), giving it `tabindex="-1"` if it has none, and
 * replaces the hash, so Back leaves the page. Returns the element focused, or `null` when the id
 * names no element.
 */
export function followSection(id: string): HTMLElement | null {
    const element = document.getElementById(id);
    if (!element) return null;
    const reduced =
        typeof window.matchMedia === 'function' &&
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    element.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    const heading = element.matches(HEADINGS)
        ? element
        : (element.querySelector<HTMLElement>(HEADINGS) ?? element);
    if (!heading.hasAttribute('tabindex')) heading.setAttribute('tabindex', '-1');
    heading.focus({ preventScroll: true });
    history.replaceState(null, '', `#${id}`);
    return heading;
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

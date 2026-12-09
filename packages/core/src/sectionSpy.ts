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

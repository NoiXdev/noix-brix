// Where an availability grid opens (`initialScroll`, #344): the day and the instant a caller names,
// the minute of the axis that comes to stand beside the names, and the move of the grid's own
// scroller that brings it there. Both packages' grids read it from here.
import { availabilityPieces } from './availabilityGrid';
import type { AvailabilityAxis } from './availabilityGrid';
import { calendarDate, zonedDay } from './calendarView';

/** What an availability grid opens at: a day, and the instant within it where one was given. */
export interface AvailabilityScrollTarget {
    /** 'YYYY-MM-DD', in the grid's zone. */
    day: string;
    /** Epoch ms, or `null` where the caller gave a day alone. */
    at: number | null;
}

/**
 * Reads `initialScroll`: `'now'` is `now`, 'YYYY-MM-DD' a day, and anything else an instant, an ISO
 * string with an offset or epoch ms. `null` for a value that does not read.
 */
export function availabilityScrollTarget(
    given: string | number | undefined,
    now: number,
    timeZone?: string,
): AvailabilityScrollTarget | null {
    if (given === undefined) return null;
    if (typeof given === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(given)) {
        const day = calendarDate(given);
        return day ? { day, at: null } : null;
    }
    const at =
        given === 'now' ? now : typeof given === 'number' ? given : new Date(given).getTime();
    if (!Number.isFinite(at) || Math.abs(at) > 8.64e15) return null;
    return { day: zonedDay(at, timeZone), at };
}

/**
 * The minute of `axis` an availability grid's hours open at, with `room` minutes in view: the start
 * of the target's day, or, where its instant and the hour after it would then be out of view, the
 * full hour before the instant. `null` when the axis does not show the day.
 */
export function availabilityScrollMinute(
    axis: AvailabilityAxis,
    target: AvailabilityScrollTarget,
    room: number,
): number | null {
    const index = axis.days.indexOf(target.day);
    if (index < 0) return null;
    const start = axis.starts[index]!;
    if (target.at === null) return start;
    const at = availabilityPieces(axis, target.at, target.at + 1)[0]?.from;
    if (at === undefined || at - start + 60 <= room) return start;
    return start + Math.max(0, Math.floor((at - start) / 60) * 60 - 60);
}

/**
 * Scrolls `scroller`, and nothing around it, until the point `share` of the way along `target` (0 to
 * 1, in the reading direction) stands `inset` px after the scroller's start edge. It takes no focus.
 */
export function scrollToInlineStart(
    scroller: HTMLElement,
    target: Element,
    share: number,
    inset: number,
): void {
    const frame = scroller.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const by =
        getComputedStyle(scroller).direction === 'rtl'
            ? box.right - box.width * share - (frame.right - inset)
            : box.left + box.width * share - (frame.left + inset);
    if (by !== 0) scroller.scrollLeft += by;
}

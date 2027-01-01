/**
 * What every hand-drawn chart kind shares, framework-free: how the parts of a whole are folded
 * into "Other" past the five series colours, and how the keys move over a list of marks.
 */

/** The categorical palette's colours: the five series roles, `--series-1` to `--series-5`. */
export const CHART_SERIES_COLOURS = 5;

/** What `foldOther` keeps and what it folds into "Other". */
export interface FoldedParts<T> {
    /** The parts drawn in their own colour, in the caller's order. */
    kept: T[];
    /** The parts folded into one "Other" mark, in the caller's order; empty when none is. */
    folded: T[];
}

/**
 * The parts of a whole, split into those drawn in their own colour and those folded into one
 * "Other" mark (stage 25, X-2 A).
 *
 * `max` is the most marks drawn, "Other" included, so the default of a chart, 6, is five colours
 * and "Other". It is never more than six, because the palette has five colours and "Other" is never
 * a sixth one, and never less than two; a `max` that is not a finite number reads as 6. When the
 * parts fit (no more than `max`, and no more than five), every part is kept and nothing is folded.
 * Otherwise the `max - 1` largest by `valueOf` are kept, a tie to the earlier part, and the rest
 * are folded, so a list of six parts at the default draws five and folds the sixth: "Other" then
 * holds that one part. Both lists keep the caller's order.
 */
export function foldOther<T>(
    items: readonly T[],
    max: number,
    valueOf: (item: T) => number,
): FoldedParts<T> {
    const limit = Number.isFinite(max)
        ? Math.min(CHART_SERIES_COLOURS + 1, Math.max(2, Math.floor(max)))
        : CHART_SERIES_COLOURS + 1;
    if (items.length <= Math.min(limit, CHART_SERIES_COLOURS)) {
        return { kept: [...items], folded: [] };
    }
    const keep = new Set(
        items
            .map((item, index) => ({ index, value: valueOf(item) }))
            .sort((a, b) => b.value - a.value || a.index - b.index)
            .slice(0, limit - 1)
            .map((part) => part.index),
    );
    return {
        kept: items.filter((_, index) => keep.has(index)),
        folded: items.filter((_, index) => !keep.has(index)),
    };
}

/** What a key does on a chart's list of marks. */
export type ChartMarkAction =
    { kind: 'move'; index: number } | { kind: 'release' } | { kind: 'press' } | { kind: 'held' };

/** The parts of a keyboard event `chartMarkKey` reads. */
export interface ChartMarkKeyEvent {
    key: string;
    altKey?: boolean;
    ctrlKey?: boolean;
    metaKey?: boolean;
    repeat?: boolean;
}

/**
 * What a key does on a chart whose marks are a list (a pie's slices, a funnel's steps): the
 * listbox rule of "Keyboard ends" (stage 25, X-7 A). `index` is the mark the keyboard holds, `-1`
 * for none, and `count` how many marks there are.
 *
 * ArrowRight and ArrowDown go to the next mark and ArrowLeft and ArrowUp to the one before,
 * clamping at the ends; arriving from no mark, the first two go to the first mark and the other two
 * to the last. Home and End go to the first and the last. A key at an end still moves, to the mark
 * it is on, so the caller can prevent its default. Escape lets go of the mark it holds, and Enter
 * or Space presses it, once however long it is held: a repeat is `held`, the chart's key that does
 * nothing, so its default (a scroll, for Space) is still prevented. An arrow, Home or End
 * with Alt, Ctrl or Meta is the browser's (`null`), and so is any key with no marks, Escape with
 * none held, and a press with none held.
 */
export function chartMarkKey(
    event: ChartMarkKeyEvent,
    index: number,
    count: number,
): ChartMarkAction | null {
    if (count <= 0 || event.altKey || event.ctrlKey || event.metaKey) return null;
    const last = count - 1;
    const held = index >= 0 && index <= last ? index : -1;
    const at = (next: number): ChartMarkAction => ({
        kind: 'move',
        index: Math.max(0, Math.min(last, next)),
    });
    switch (event.key) {
        case 'ArrowRight':
        case 'ArrowDown':
            return at(held === -1 ? 0 : held + 1);
        case 'ArrowLeft':
        case 'ArrowUp':
            return at(held === -1 ? last : held - 1);
        case 'Home':
            return at(0);
        case 'End':
            return at(last);
        case 'Escape':
            return held === -1 ? null : { kind: 'release' };
        case 'Enter':
        case ' ':
            if (held === -1) return null;
            return event.repeat ? { kind: 'held' } : { kind: 'press' };
        default:
            return null;
    }
}

/**
 * Calls `onKey` once, on the next keydown anywhere in the document, seen in the capture phase
 * before any listener of the page. A chart arms it as a pointer goes down on its marks, so the ring
 * it hides for that pointer comes back for the next key, a Tab into the chart included, and a
 * press that never moved the focus leaves no stale state behind. Returns the call that disarms
 * it, for the next press and for unmounting. Without a document (a server) it does nothing.
 */
export function onNextKeydown(onKey: () => void): () => void {
    if (typeof document === 'undefined') return () => {};
    const listener = (): void => {
        document.removeEventListener('keydown', listener, true);
        onKey();
    };
    document.addEventListener('keydown', listener, true);
    return () => document.removeEventListener('keydown', listener, true);
}

/** A cell's box in the drawing's own units. */
export interface HeatmapBox {
    x: number;
    y: number;
    width: number;
    height: number;
}

const percent = (part: number, whole: number): string =>
    `${Math.round((part / whole) * 100000) / 1000}%`;

/**
 * Where a cell's readout opens, as inline styles of the heatmap's card box, read off the screen:
 * the readout is drawn in the box and not in the drawing's scroller, which would clip it. It opens
 * 8px past the cell's right edge when the cell is left of the box's middle and past its left edge
 * otherwise, so it never covers the cell; its top at the cell's top on the upper half and its
 * bottom at the cell's bottom on the lower one. The rects are the screen's, after the scroll and
 * the mirror right to left, so the sides are physical. Given the drawing's scroller, a cell
 * scrolled out of its view keeps its readout hidden, which would otherwise hang past the box.
 */
export function heatmapReadoutPlace(
    cell: Element,
    box: Element,
    scroller?: Element | null,
): Record<string, string> {
    const at = cell.getBoundingClientRect();
    const frame = box.getBoundingClientRect();
    const style: Record<string, string> = {};
    if (scroller) {
        const view = scroller.getBoundingClientRect();
        const middle = at.left + at.width / 2;
        if (view.width > 0 && (middle < view.left || middle > view.right)) {
            style.visibility = 'hidden';
        }
    }
    if (at.left + at.width / 2 <= frame.left + frame.width / 2) {
        style.left = `${Math.round(at.right - frame.left + 8)}px`;
    } else {
        style.right = `${Math.round(frame.right - at.left + 8)}px`;
    }
    if (at.top + at.height / 2 <= frame.top + frame.height / 2) {
        style.top = `${Math.round(at.top - frame.top)}px`;
    } else {
        style.bottom = `${Math.round(frame.bottom - at.bottom)}px`;
    }
    return style;
}

/** A box's place in the drawing's box, as inline properties, for a name or a plate over it. */
export function heatmapBoxStyle(
    cell: HeatmapBox,
    width: number,
    height: number,
): Record<string, string> {
    return {
        insetInlineStart: percent(cell.x, width),
        top: percent(cell.y, height),
        width: percent(cell.width, width),
        height: percent(cell.height, height),
    };
}

/** A length of the drawing, in screen pixels at the heatmap's scale. */
export function heatmapLength(units: number): string {
    return `calc(${units}px * var(--brix-heatmap-scale, 1))`;
}

/** The width of a column of names, from an estimate of the longest one's width. */
export function heatmapNamesWidth(names: readonly string[]): string {
    const longest = names.reduce((most, name) => Math.max(most, name.length), 0);
    return `${Math.ceil(longest * 11 * 0.6) + 2}px`;
}

/** A hatch pattern id a `url(#…)` reference can read: the characters round a generated id go. */
export function heatmapPatternId(id: string): string {
    return `heatmap-${id.replace(/[^\w-]/g, '')}-hatch`;
}

/**
 * The focus ring round a cell, as CSS geometry over its attributes: its 2px stroke keeps its width
 * on the screen (`HEATMAP_RING`), and its edge stands `offset` screen pixels past the cell at every
 * scale, so the ring is 2px past a 1px gap of the card at the touch size too, as the tree diagram's
 * ring is at every zoom. Its corner is the cell's, grown by the same screen pixels.
 */
export function heatmapRingStyle(
    cell: HeatmapBox,
    offset: number,
    radius: number,
    ringRadius: number,
): Record<string, string> {
    const by = (units: number) => `${units}px / var(--brix-heatmap-scale, 1)`;
    return {
        x: `calc(${cell.x}px - ${by(offset)})`,
        y: `calc(${cell.y}px - ${by(offset)})`,
        width: `calc(${cell.width}px + ${by(offset * 2)})`,
        height: `calc(${cell.height}px + ${by(offset * 2)})`,
        rx: `calc(${radius}px + ${by(ringRadius - radius)})`,
    };
}

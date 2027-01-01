/** A box in viewport coordinates, the subset of `DOMRect` read here. */
interface Box {
    left: number;
    top: number;
    right: number;
    bottom: number;
}

/**
 * Where a point falls among boxes that wrap in lines, in their order: the line nearest the point
 * on the block axis, then before the first box of that line whose midpoint the point has not
 * passed in the reading direction, else after the line's last box. Internal to core: the pointer
 * drag's `wrap` flow and `recipientDropIndex` share it.
 */
export function wrappedIndex(
    point: { x: number; y: number },
    rects: readonly Box[],
    dir: 'ltr' | 'rtl',
): number {
    if (rects.length === 0) return 0;
    // The lines, in order: a chip starts a new line when it sits below the previous one's middle.
    const lines: { from: number; to: number; top: number; bottom: number }[] = [];
    rects.forEach((rect, index) => {
        const line = lines.at(-1);
        if (line !== undefined && rect.top < (line.top + line.bottom) / 2) {
            line.to = index;
            line.top = Math.min(line.top, rect.top);
            line.bottom = Math.max(line.bottom, rect.bottom);
        } else {
            lines.push({ from: index, to: index, top: rect.top, bottom: rect.bottom });
        }
    });
    let nearest = lines[0]!;
    let gap = Infinity;
    for (const line of lines) {
        const away = Math.max(line.top - point.y, 0, point.y - line.bottom);
        if (away < gap) {
            gap = away;
            nearest = line;
        }
    }
    for (let index = nearest.from; index <= nearest.to; index++) {
        const rect = rects[index]!;
        const middle = (rect.left + rect.right) / 2;
        if (dir === 'rtl' ? point.x > middle : point.x < middle) return index;
    }
    return nearest.to + 1;
}

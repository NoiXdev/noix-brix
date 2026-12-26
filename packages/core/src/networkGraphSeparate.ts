/**
 * The overlap pass of the network graph's layouts, private to `networkGraph.ts`: it is not in the
 * barrel, and its suite reads it directly to count its work.
 */

/** The overlap pass's most rounds: it stops as soon as a round moves nothing. */
export const GRAPH_SEPARATE_PASSES = 60;

/** What one run of the overlap pass did: the rounds it took and the pairs it compared. */
export interface GraphSeparateWork {
    passes: number;
    checks: number;
}

/**
 * Moves free nodes apart wherever two boxes would overlap, along the shorter way. Each round sorts
 * the nodes into a grid of cells one box (and gap) wide and high, so only nodes in the same or a
 * neighbouring cell are compared: two boxes that overlap are never further apart than that.
 */
export function graphSeparate(
    keys: readonly string[],
    at: Map<string, { x: number; y: number }>,
    fixed: ReadonlySet<string>,
    size: { width: number; height: number },
    gap = 8,
): GraphSeparateWork {
    const w = size.width + gap;
    const h = size.height + gap;
    const work: GraphSeparateWork = { passes: 0, checks: 0 };
    const points = keys.map((key) => at.get(key)!);
    const free = keys.map((key) => !fixed.has(key));
    for (let pass = 0; pass < GRAPH_SEPARATE_PASSES; pass += 1) {
        work.passes += 1;
        const cells = new Map<string, number[]>();
        const cellOf = points.map((point, i) => {
            const cx = Math.floor(point.x / w);
            const cy = Math.floor(point.y / h);
            const id = `${cx},${cy}`;
            const bucket = cells.get(id);
            if (bucket === undefined) cells.set(id, [i]);
            else bucket.push(i);
            return [cx, cy] as const;
        });
        let moved = false;
        for (let i = 0; i < points.length; i += 1) {
            const [cx, cy] = cellOf[i]!;
            for (let ox = -1; ox <= 1; ox += 1) {
                for (let oy = -1; oy <= 1; oy += 1) {
                    const bucket = cells.get(`${cx + ox},${cy + oy}`);
                    if (bucket === undefined) continue;
                    for (const j of bucket) {
                        if (j <= i) continue;
                        if (!free[i] && !free[j]) continue;
                        work.checks += 1;
                        const a = points[i]!;
                        const b = points[j]!;
                        const dx = b.x - a.x;
                        const dy = b.y - a.y;
                        const overX = w - Math.abs(dx);
                        const overY = h - Math.abs(dy);
                        if (overX <= 0 || overY <= 0) continue;
                        moved = true;
                        // The shorter way out, which for a wide pill is nearly always vertical.
                        const vertical = overY <= overX;
                        const push = (vertical ? overY : overX) + 0.5;
                        const sign = vertical ? (dy >= 0 ? 1 : -1) : dx >= 0 ? 1 : -1;
                        const share = free[i] && free[j] ? push / 2 : push;
                        if (vertical) {
                            if (free[i]) a.y -= sign * share;
                            if (free[j]) b.y += sign * share;
                        } else {
                            if (free[i]) a.x -= sign * share;
                            if (free[j]) b.x += sign * share;
                        }
                    }
                }
            }
        }
        if (!moved) break;
    }
    return work;
}

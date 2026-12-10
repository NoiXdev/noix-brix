import { linkKey, type LinkTarget } from '@noix-dev/brix-core';

/**
 * One level of a trail. The last entry of a list is the current page and its `to` is ignored.
 * `to` is a path or a route object, drawn through the application's link door.
 */
export type BreadcrumbItem = { label: string; to?: LinkTarget };

/** What a trail draws, in order: a crumb, the one "…" that holds the folded levels, the current page. */
export type TrailPart =
    | { kind: 'crumb'; index: number }
    | { kind: 'more'; folded: number[] }
    | { kind: 'current'; index: number };

/**
 * How far the width has folded the trail: 0 draws every level, 1 folds the middle (first, "…",
 * current) and 2 folds the first level too ("…", current).
 */
export type FoldStage = 0 | 1 | 2;

/** The folded levels as an inclusive range of indices among the entries before the current one. */
type Range = readonly [number, number];

/**
 * What a list of items draws. `maxItems` keeps at most that many entries visible (the first, "…"
 * and the last `maxItems - 1`, the current page among them; a value under 2 counts as 2), and the
 * width stage folds the middle or more. The three folds are nested, so the stronger one wins.
 */
export function planTrail(
    count: number,
    maxItems: number | undefined,
    stage: FoldStage,
): TrailPart[] {
    if (count <= 0) return [];
    const ranges: Range[] = [];
    if (maxItems !== undefined && Number.isFinite(maxItems)) {
        const keep = Math.max(2, Math.floor(maxItems));
        if (count > keep) ranges.push([1, count - keep]);
    }
    if (stage >= 1 && count >= 3) ranges.push([1, count - 2]);
    if (stage >= 2 && count >= 2) ranges.push([0, count - 2]);
    const size = (range: Range) => range[1] - range[0] + 1;
    const fold = ranges.reduce<Range | undefined>(
        (best, range) => (best === undefined || size(range) > size(best) ? range : best),
        undefined,
    );

    const parts: TrailPart[] = [];
    for (let index = 0; index < count; index++) {
        if (fold && index >= fold[0] && index <= fold[1]) {
            if (index === fold[0]) {
                parts.push({
                    kind: 'more',
                    folded: Array.from({ length: size(fold) }, (_, at) => fold[0] + at),
                });
            }
        } else {
            parts.push({ kind: index === count - 1 ? 'current' : 'crumb', index });
        }
    }
    return parts;
}

/** What identifies a list of items for the width fold: a change measures again from the full trail. */
export function trailKey(items: readonly BreadcrumbItem[]): string {
    return items.map((item) => `${item.label}\u0000${linkKey(item.to)}`).join('\u0001');
}

/**
 * The width fold's decision. `width` is what the trail as drawn needs and `available` what its
 * `nav` has. `slack` is how far `width` may pass `available` and still fit: each part's width is a
 * rounded figure and their sum can pass the rounded room by a pixel or two (the components give a
 * pixel a level). A trail that does not fit folds the middle, and if it still does not fit, the
 * first level too. What the full trail needed, less its slack, is remembered as `needed`, and the
 * trail unfolds only when the `nav` is at least that wide again, so it never flips back and forth
 * at the edge.
 */
export function nextFold(state: {
    stage: FoldStage;
    needed: number | null;
    width: number;
    available: number;
    slack?: number;
}): { stage: FoldStage; needed: number | null } {
    const { stage, needed, width, available, slack = 0 } = state;
    const least = width - slack;
    if (stage === 0) {
        return least > available ? { stage: 1, needed: least } : { stage: 0, needed: least };
    }
    if (needed !== null && available >= needed) return { stage: 0, needed };
    if (stage === 1 && least > available) return { stage: 2, needed };
    return { stage, needed };
}

/**
 * The width the list needs with nothing cut: the larger of the `ol`'s own scroll width and the
 * sum of its levels at their natural size. A crumb's natural size is its text (its scroll width)
 * held to the `max-width` it is drawn with, because the levels shrink before the list overflows
 * and the list's own scroll width then never exceeds the `nav`.
 */
export function trailWidth(list: HTMLElement): number {
    // The computed style of each element is read once per measure.
    const gap = (style: CSSStyleDeclaration) => Number.parseFloat(style.columnGap) || 0;
    let sum = 0;
    const levels = [...list.children];
    for (const li of levels) {
        const liStyle = getComputedStyle(li);
        let width = 0;
        let count = 0;
        for (const kid of li.children) {
            const style = getComputedStyle(kid);
            if (style.display === 'none') continue;
            const slot = kid.getAttribute('data-slot');
            const el = kid as HTMLElement;
            if (slot === 'breadcrumbs-link') {
                const cap = Number.parseFloat(style.maxWidth);
                width += Math.min(el.scrollWidth, Number.isFinite(cap) ? cap : Infinity);
            } else if (slot === 'breadcrumbs-current') {
                width += el.scrollWidth;
            } else {
                width += el.offsetWidth;
            }
            count += 1;
        }
        sum += width + gap(liStyle) * Math.max(0, count - 1);
    }
    sum += gap(getComputedStyle(list)) * Math.max(0, levels.length - 1);
    return Math.max(list.scrollWidth, sum);
}

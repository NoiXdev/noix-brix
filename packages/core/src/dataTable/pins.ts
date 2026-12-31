/**
 * The columns a data table pins to its start edge (`pinned: 'start'`): where each one sticks, and
 * when a box is too narrow to pin at all.
 */

/** The custom property a cell pinned at `index` reads its inset from. */
export const startPinProperty = (index: number): string => `--brix-table-pin-${index}`;
/** The custom property that holds the width the start pins take together. */
export const START_PINS_WIDTH = '--brix-table-pins';

/**
 * The inset of each column pinned to a table's start edge, in order, and the width they take
 * together. A column sticks where the pinned ones before it end. The pins, with `endWidth` of a
 * cell pinned at the other edge, may take two thirds of the box: past that nothing is left to
 * scroll the other columns through, so every inset is `auto`, which holds nothing, and the width is
 * zero. `boxWidth` is the box's visible width; all are in pixels.
 */
export function startPinInsets(
    widths: readonly number[],
    boxWidth: number,
    endWidth = 0,
): { insets: string[]; width: string } {
    const total = widths.reduce((sum, width) => sum + width, 0);
    if ((total + endWidth) * 3 > boxWidth * 2) {
        return { insets: widths.map(() => 'auto'), width: '0px' };
    }
    let at = 0;
    const insets = widths.map((width) => {
        const inset = `${at}px`;
        at += width;
        return inset;
    });
    return { insets, width: `${total}px` };
}

/**
 * Keeps the insets of a table's start pins on its scroll box, as custom properties, while the box
 * and the pinned heads change size. The heads are the `th[data-pinned="start"]` of the first header
 * row, in order, and `th[data-pinned="end"]` is the cell at the other edge. Returns what stops it
 * and takes the properties off again. Without a `ResizeObserver` it does nothing, and every pin
 * keeps its fallback inset of zero.
 */
export function watchStartPins(box: HTMLElement): () => void {
    if (typeof ResizeObserver === 'undefined') {
        return () => {};
    }
    const heads = (edge: string): HTMLElement[] => [
        ...box.querySelectorAll<HTMLElement>(`thead > tr:first-child > th[data-pinned="${edge}"]`),
    ];
    const start = heads('start');
    const end = heads('end');
    // The observer's own size is taken before any transform, so a turned table measures right, and
    // it is not rounded, so no sliver shows between two pins.
    const widths = new Map<Element, number>();
    const width = (el: Element): number => widths.get(el) ?? 0;
    const observer = new ResizeObserver((entries) => {
        for (const entry of entries) {
            widths.set(
                entry.target,
                entry.borderBoxSize?.[0]?.inlineSize ?? (entry.target as HTMLElement).offsetWidth,
            );
        }
        const pins = startPinInsets(
            start.map(width),
            box.clientWidth,
            end.reduce((sum, el) => sum + width(el), 0),
        );
        pins.insets.forEach((inset, at) => box.style.setProperty(startPinProperty(at), inset));
        box.style.setProperty(START_PINS_WIDTH, pins.width);
    });
    observer.observe(box);
    [...start, ...end].forEach((el) => observer.observe(el, { box: 'border-box' }));
    return () => {
        observer.disconnect();
        start.forEach((_, at) => box.style.removeProperty(startPinProperty(at)));
        box.style.removeProperty(START_PINS_WIDTH);
    };
}

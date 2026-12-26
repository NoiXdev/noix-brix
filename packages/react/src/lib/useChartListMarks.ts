import { BAR_CHART_WIDTH, carryEscapeGuard, chartListKey } from '@noix-dev/brix-core';
import type { CarryEscapeGuard, ChartBox, ChartListAxis } from '@noix-dev/brix-core';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, RefObject } from 'react';

/** What a bar-shaped chart hands the keyboard and pointer model it shares with the others. */
export interface ChartListMarksOptions {
    /** How many marks there are. */
    count: number;
    /** The axis the marks are laid along: `inline` in the reading direction, or `block`. */
    axis: ChartListAxis;
    /** A mark's name, which the status line says as the keyboard reaches it. */
    nameOf: (index: number) => string;
    /**
     * Whether the page reads right to left. The drawing is laid out mirrored and carries
     * `direction="ltr"`, so the marks' own computed direction is always `ltr`: the frame's is read.
     */
    rtl: boolean;
    /** The press, where one is listened for: Enter and Space are the page's otherwise. */
    press: ((index: number) => void) | undefined;
    /** The marks' group, inside which an Escape that lets a mark go is hidden from what is round it. */
    group: RefObject<Element | null>;
}

/**
 * The bar-shaped charts' keyboard and pointer model (stage 25c), the pie chart's: the held mark
 * (`active`) is read out, the focused one (`focused`) takes the ring, and the two are kept apart, so
 * a pointer over another mark reads that one and leaves the ring where the focus is. The marks are
 * one tab stop with a roving `tabIndex`, and the keys (core's `chartListKey`) act on the focused
 * mark. Escape lets the held mark go and is hidden from a dialog or a panel round the chart (core's
 * `carryEscapeGuard`); the next one is theirs. A mark the pointer focused draws no ring until the
 * focus leaves the marks and comes back.
 */
export function useChartListMarks(options: ChartListMarksOptions) {
    const [active, setActive] = useState(-1);
    const [focused, setFocused] = useState(-1);
    const [released, setReleased] = useState(false);
    const [rover, setRover] = useState(0);
    const [focusInside, setFocusInside] = useState(false);
    const [byPointer, setByPointer] = useState(false);
    const [status, setStatus] = useState('');
    const marks = useRef<Array<Element | null>>([]);

    const { count, group } = options;
    const stop = Math.max(0, Math.min(rover, count - 1));
    const ring = focusInside && !byPointer ? focused : -1;

    // The release names only state setters, which React keeps the same, so the guard made once
    // calls the current one.
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => group.current,
            () => {
                setActive(-1);
                setReleased(true);
                setStatus('');
            },
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, [group]);
    const holding = focusInside && active >= 0;
    useEffect(() => {
        if (holding) guard.current?.arm();
        else guard.current?.disarm();
    }, [holding]);

    // One ref callback per mark, made once for each count, so a render that moves nothing
    // re-attaches no mark.
    const refs = useMemo(
        () =>
            Array.from({ length: count }, (_, index) => (element: Element | null) => {
                marks.current[index] = element;
            }),
        [count],
    );
    const markRef = useCallback((index: number) => refs[index], [refs]);

    const onFocus = (index: number): void => {
        setFocusInside(true);
        setFocused(index);
        setReleased(false);
        setActive(index);
        setRover(index);
    };

    const onBlur = (event: FocusEvent<Element>): void => {
        const next = event.relatedTarget as Node | null;
        if (next && event.currentTarget.contains(next)) return;
        setFocusInside(false);
        setFocused(-1);
        setByPointer(false);
        setActive(-1);
    };

    const onKeyDown = (event: KeyboardEvent<Element>): void => {
        const from = focused >= 0 ? focused : active;
        const action = chartListKey(event, from, count, options.axis, options.rtl);
        if (action === null) return;
        if (action.kind === 'release') {
            if (active < 0) return;
            event.preventDefault();
            setActive(-1);
            setReleased(true);
            setStatus('');
            return;
        }
        if ((action.kind === 'press' || action.kind === 'held') && !options.press) return;
        event.preventDefault();
        setByPointer(false);
        if (action.kind === 'move') {
            setReleased(false);
            setActive(action.index);
            setRover(action.index);
            setStatus(options.nameOf(action.index));
            (marks.current[action.index] as HTMLElement | null)?.focus();
        } else if (action.kind === 'press') {
            options.press?.(from);
        }
    };

    return {
        active,
        ring,
        status,
        stop,
        markRef,
        onFocus,
        onBlur,
        onKeyDown,
        onPointerEnter: (index: number): void => setActive(index),
        onPointerLeave: (): void => setActive(focusInside && !released ? focused : -1),
        onPointerDown: (): void => setByPointer(true),
        onClick: (index: number): void => options.press?.(index),
    };
}

/**
 * Whether an element reads right to left: its computed direction, or, where none is computed (a
 * document without a style engine), the nearest `dir` round it.
 */
function readsRightToLeft(element: Element): boolean {
    const direction = getComputedStyle(element).direction;
    if (direction) return direction === 'rtl';
    return element.closest('[dir]')?.getAttribute('dir')?.toLowerCase() === 'rtl';
}

/**
 * The width a bar-shaped chart is laid out at and its direction (X-10 A): `BAR_CHART_WIDTH` from
 * left to right on a server and in the first render, so a server and a client draw the same marks,
 * then the box's own width and direction once it is mounted, and its width again as it changes.
 * The box is the element `attach` is given as its ref: the drawing's own box, while it is drawn.
 */
export function useChartFrame() {
    const [element, attach] = useState<Element | null>(null);
    const [frame, setFrame] = useState<{ width: number; rtl: boolean }>({
        width: BAR_CHART_WIDTH,
        rtl: false,
    });
    useEffect(() => {
        if (!element) return;
        const measure = (): void => {
            const rtl = readsRightToLeft(element);
            const measured = Math.round(element.getBoundingClientRect().width);
            setFrame((last) => {
                const next = {
                    width: measured > 0 ? measured : last.width,
                    rtl,
                };
                return next.width === last.width && next.rtl === last.rtl ? last : next;
            });
        };
        measure();
        if (typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(element);
        return () => observer.disconnect();
    }, [element]);
    return { ...frame, attach };
}

/**
 * Where a mark's readout opens, as inline styles of the drawing's box, from the mark's box in the
 * drawing's units: 8px past the mark's right edge when it is left of the middle and past its left
 * edge otherwise, so it never covers the mark, at the mark's top. The sides are physical: the
 * layout is mirrored already. A drawing of rows (`rows`) opens it under the row, or over it for a
 * row in the lower half (`above`), from the inline start, so on a phone it stays inside the chart.
 */
export function chartReadoutAt(
    box: ChartBox,
    width: number,
    height: number,
    rows?: { rtl: boolean; above: boolean },
): Record<string, string> {
    const share = (value: number, whole = width) =>
        `${Math.round((value / whole) * 100000) / 1000}%`;
    if (rows) {
        const side: Record<string, string> = rows.rtl ? { right: '0' } : { left: '0' };
        return rows.above
            ? { ...side, bottom: `calc(${share(height - box.y, height)} + 4px)` }
            : { ...side, top: `calc(${share(box.y + box.height, height)} + 4px)` };
    }
    const middle = box.x + box.width / 2;
    const top = share(Math.max(0, box.y), height);
    return middle <= width / 2
        ? { left: `calc(${share(box.x + box.width)} + 8px)`, top }
        : { right: `calc(${share(width - box.x)} + 8px)`, top };
}

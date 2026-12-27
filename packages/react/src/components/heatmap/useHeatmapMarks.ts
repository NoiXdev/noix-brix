import { carryEscapeGuard, onNextKeydown } from '@noix-dev/brix-core';
import type { CarryEscapeGuard, ChartMarkAction, ChartMarkKeyEvent } from '@noix-dev/brix-core';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, RefObject } from 'react';
import { heatmapReadoutPlace } from './heatmapPlace';

/** What the two heatmaps hand the keyboard and the pointer model they share. */
export interface HeatmapMarksOptions {
    /** How many cells there are. */
    count: number;
    /** The cell that takes the tab stop before any has been reached. */
    initial: number;
    /** The grid's keys (core's `heatmapKeyAction` or `calendarHeatmapKeyAction`). */
    keyAction: (event: ChartMarkKeyEvent, from: number, rtl: boolean) => ChartMarkAction | null;
    /** A cell's name, which the status line says as the keyboard reaches it. */
    nameOf: (index: number) => string;
    /** The press, where one is listened for: Enter and Space are the page's otherwise. */
    press: ((index: number) => void) | undefined;
    /** The grid, inside which an Escape that lets a cell go is hidden from what is round it. */
    grid: RefObject<Element | null>;
    /** The card box the readout is drawn in, outside the scroller that would clip it. */
    box: RefObject<Element | null>;
}

// Before a browser paints, so the readout never shows unplaced; on a server, where nothing is held.
const useBeforePaint = typeof window === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The heatmaps' keyboard and pointer model, the pie chart's: the held cell (`active`) is read out,
 * the focused one (`focused`) takes the ring, and the two are kept apart, so a pointer over another
 * cell reads that one and leaves the ring where the focus is. The grid is one tab stop with a
 * roving `tabIndex`; the keys act on the focused cell. Escape lets the held cell go and is hidden
 * from a dialog or a panel round the chart (core's `carryEscapeGuard`), and the next one is theirs.
 * A cell the pointer focused draws no ring until the focus leaves the grid and comes back.
 */
export function useHeatmapMarks(options: HeatmapMarksOptions) {
    const [active, setActive] = useState(-1);
    const [focused, setFocused] = useState(-1);
    const [released, setReleased] = useState(false);
    const [rover, setRover] = useState(-1);
    const [focusInside, setFocusInside] = useState(false);
    const [byPointer, setByPointer] = useState(false);
    const [status, setStatus] = useState('');
    const [readoutStyle, setReadoutStyle] = useState<Record<string, string>>({});
    const marks = useRef<Array<SVGElement | null>>([]);

    const { count, initial, grid, box } = options;
    const stop = count === 0 ? -1 : Math.max(0, Math.min(count - 1, rover >= 0 ? rover : initial));
    const ring = focusInside && !byPointer ? focused : -1;

    // The release names only state setters, which React keeps the same, so the guard made once
    // calls the current one.
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(
            () => grid.current,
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
    }, [grid]);
    const holding = focusInside && active >= 0;
    useEffect(() => {
        if (holding) guard.current?.arm();
        else guard.current?.disarm();
    }, [holding]);

    // The readout is placed beside the held cell once it is drawn, from the screen's rects, and
    // again as the drawing scrolls or the window changes size; it is hidden while its cell is
    // scrolled out of view. The listeners read the held cell through a ref, so they are made once.
    const held = useRef(-1);
    const scroller = useRef<Element | null>(null);
    // Placing reads only refs and a state setter, so the functions are made once and the listeners
    // they add are taken off by the same function.
    const [follow] = useState(() => {
        const place = (): void => {
            const cell = marks.current[held.current];
            const frame = box.current;
            setReadoutStyle(
                cell && frame ? heatmapReadoutPlace(cell, frame, scroller.current) : {},
            );
        };
        const onScroll = (): void => {
            if (held.current >= 0) place();
        };
        /** The drawing's scroller, as a ref: the readout follows the held cell as it scrolls. */
        const scrollerRef = (element: Element | null): void => {
            scroller.current?.removeEventListener('scroll', onScroll);
            scroller.current = element;
            element?.addEventListener('scroll', onScroll, { passive: true });
        };
        return { place, onScroll, scrollerRef };
    });
    useBeforePaint(() => {
        held.current = active;
        follow.place();
    }, [active, follow]);
    useEffect(() => {
        window.addEventListener('resize', follow.onScroll);
        return () => window.removeEventListener('resize', follow.onScroll);
    }, [follow]);

    // One ref callback per cell, made once for each count, so a render that moves nothing
    // re-attaches no cell.
    const refs = useMemo(
        () =>
            Array.from({ length: count }, (_, index) => (element: SVGElement | null) => {
                marks.current[index] = element;
            }),
        [count],
    );
    const markRef = useCallback((index: number) => refs[index], [refs]);

    const hold = (index: number): void => {
        setActive(index);
        setRover(index);
    };

    // A cell's own handlers name only state setters and the latest press, so they are made once
    // and a cell drawn with the same props is not drawn again while a pointer moves.
    const press = useRef(options.press);
    useBeforePaint(() => {
        press.current = options.press;
    });
    const [cell] = useState(() => ({
        onFocus: (index: number): void => {
            setFocusInside(true);
            setFocused(index);
            setReleased(false);
            setActive(index);
            setRover(index);
        },
        onPointerEnter: (index: number): void => setActive(index),
        onClick: (index: number): void => press.current?.(index),
    }));

    const onBlur = (event: FocusEvent<SVGGElement>): void => {
        const next = event.relatedTarget as Node | null;
        if (next && event.currentTarget.contains(next)) return;
        setFocusInside(false);
        setFocused(-1);
        setByPointer(false);
        setActive(-1);
    };

    const onKeyDown = (event: KeyboardEvent<SVGGElement>): void => {
        const from = focused >= 0 ? focused : active;
        const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        const action = options.keyAction(event, from, rtl);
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
            hold(action.index);
            setStatus(options.nameOf(action.index));
            (marks.current[action.index] as HTMLElement | null)?.focus();
        } else if (action.kind === 'press') {
            options.press?.(from);
        }
    };

    const onPointerLeave = (): void => setActive(focusInside && !released ? focused : -1);
    const disarmKey = useRef<() => void>(() => {});
    useEffect(() => () => disarmKey.current(), []);
    // A pointer going down hides the ring until the next key, a Tab back in included.
    const onPointerDown = (): void => {
        setByPointer(true);
        disarmKey.current();
        disarmKey.current = onNextKeydown(() => setByPointer(false));
    };

    return {
        active,
        ring,
        status,
        stop,
        readoutStyle,
        markRef,
        attachScroller: follow.scrollerRef,
        onFocus: cell.onFocus,
        onBlur,
        onKeyDown,
        onPointerEnter: cell.onPointerEnter,
        onPointerLeave,
        onPointerDown,
        onClick: cell.onClick,
    };
}

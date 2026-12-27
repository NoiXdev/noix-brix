import {
    TREE_NAV_TYPEAHEAD_MS,
    carryEscapeGuard,
    onNextKeydown,
    shareKeyAction,
    treeNavTypeAhead,
} from '@noix-dev/brix-core';
import type { CarryEscapeGuard, ShareMark } from '@noix-dev/brix-core';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { FocusEvent, KeyboardEvent, RefObject } from 'react';

/** One mark as the keys and the status line see it. */
export interface ShareMarkView extends ShareMark {
    key: string;
    /** The mark's own name, what type-ahead reads. */
    label: string;
    /** Its whole name, what the status line says. */
    name: string;
}

/** A level the keys or a press ask to be drawn: the shown path it draws, and the mark to focus. */
export interface ShareLevel {
    /** The mark to focus there, by key; `null` for the first. */
    key: string | null;
    /** The shown path once it is drawn, the ids below the root. */
    path: string[];
}

/** What the family gives the marks' keyboard. */
export interface ShareMarksOptions {
    marks: ShareMarkView[];
    /** The shown path, the ids below the root. */
    path: string[];
    /** The marks' group, which the component draws and Escape's guard is kept inside. */
    group: RefObject<SVGGElement | null>;
    /** The shown level is not the root, so ArrowLeft from its own marks goes up. */
    canUp: boolean;
    /** Whether a press of a leaf is listened for. */
    pressListened: boolean;
    /** Show what the mark holds; return the level asked for, or `null` when it holds nothing. */
    into: (index: number) => ShareLevel | null;
    /** Go up a level; return the level asked for. */
    up: () => ShareLevel | null;
    press: (index: number) => void;
    /** Words said before a mark's name once a new level is drawn: after going into one, and up. */
    level: () => string;
    upWords: () => string;
}

/**
 * Which words go before the mark's name: the new level's, "Up a level", or none; `'up-only'` says
 * "Up a level" and the new level's name, and holds and focuses no mark.
 */
export type Said = 'level' | 'up' | 'up-only' | null;

interface Pending {
    key: string | null;
    said: Said;
    focus: boolean;
    /** The path the request waits for, and the one it was made on. */
    expect: string;
    from: string;
}

const pathKey = (path: readonly string[]): string => path.join('\u0000');

const useClientLayoutEffect = typeof document === 'undefined' ? useEffect : useLayoutEffect;

/**
 * The marks' roving tab stop and keys for the treemap and the sunburst, the pie's model (25a):
 * the held mark (lifted into the readout) apart from the focused one (ringed), the keys acting on
 * the focused one, Escape hidden from a dialog around the chart while a mark is held, and a polite
 * status line. The tree view's keys are core's `shareKeyAction`, with type-ahead over the names.
 */
export function useShareMarks(options: ShareMarksOptions) {
    const { marks, group } = options;
    const [active, setActive] = useState(-1);
    const [focused, setFocused] = useState(-1);
    const [released, setReleased] = useState(false);
    const [rover, setRover] = useState(0);
    const [focusInside, setFocusInside] = useState(false);
    const [byPointer, setByPointer] = useState(false);
    const disarmKey = useRef<() => void>(() => {});
    useEffect(() => () => disarmKey.current(), []);
    // A pointer going down hides the ring until the next key, a Tab back in included.
    const onPointerDown = (): void => {
        setByPointer(true);
        disarmKey.current();
        disarmKey.current = onNextKeydown(() => setByPointer(false));
    };
    const [status, setStatus] = useState('');
    const els = useRef<Array<SVGElement | null>>([]);
    const prefix = useRef('');
    const prefixTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const pending = useRef<Pending | null>(null);
    const optionsRef = useRef(options);
    useClientLayoutEffect(() => {
        optionsRef.current = options;
    });

    // One ref callback per mark, made once for each count, so a render that moves nothing
    // re-attaches no mark.
    const count = marks.length;
    const refs = useMemo(
        () =>
            Array.from({ length: count }, (_, index) => (element: SVGElement | null) => {
                els.current[index] = element;
            }),
        [count],
    );
    const attach = useCallback((index: number) => refs[index], [refs]);
    const stop = Math.max(0, Math.min(rover, marks.length - 1));
    const tabIndexOf = (index: number): number => (index === stop ? 0 : -1);

    const hold = (index: number): void => {
        setActive(index);
        setRover(index);
    };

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
            clearTimeout(prefixTimer.current);
        };
    }, [group]);
    const holding = focusInside && active >= 0;
    useEffect(() => {
        if (holding) guard.current?.arm();
        else guard.current?.disarm();
    }, [holding]);

    // Any key or press after a request is the user's next act, and the request goes stale.
    const dropOnAct = useRef<() => void>(() => undefined);
    const drop = (): void => {
        if (pending.current === null) return;
        pending.current = null;
        document.removeEventListener('keydown', dropOnAct.current, true);
        document.removeEventListener('pointerdown', dropOnAct.current, true);
    };
    useEffect(() => {
        dropOnAct.current = () => {
            pending.current = null;
            document.removeEventListener('keydown', dropOnAct.current, true);
            document.removeEventListener('pointerdown', dropOnAct.current, true);
        };
        return () => dropOnAct.current();
    }, []);

    /** The chart's own box, which the focus has to be in (or nowhere) for a request to take it. */
    const chartRoot = (): Element | null =>
        group.current?.closest('[data-slot="treemap-chart"], [data-slot="sunburst-chart"]') ?? null;

    /**
     * Moves the tab stop to the mark `level.key` (the first mark for `null`) once `level.path` is
     * the shown path, says it after `said` (read from the render that draws it), and focuses it. A
     * controlled `path` draws the level when the caller writes it back, so this waits for it. The
     * request is dropped when the shown path becomes another, when the focus leaves the chart for
     * another control, and on the next key or press anywhere; and it takes the focus only from
     * inside the chart, or from nowhere.
     */
    const focusKey = (level: ShareLevel | null, said: Said, focus: boolean): void => {
        drop();
        if (level === null) return;
        pending.current = {
            key: level.key,
            said,
            focus,
            expect: pathKey(level.path),
            from: pathKey(optionsRef.current.path),
        };
        document.addEventListener('keydown', dropOnAct.current, true);
        document.addEventListener('pointerdown', dropOnAct.current, true);
        if (pending.current.expect === pending.current.from) setAgain((count) => count + 1);
    };
    // A request for the level already drawn has no new render to wait for, so it asks for one.
    const [again, setAgain] = useState(0);

    // The drawn level, by its marks' keys and its path: a new level is a new signature, a
    // re-render is not.
    const signature = marks.map((mark) => mark.key).join('\u0001');
    const shownPath = pathKey(options.path);
    useClientLayoutEffect(() => {
        const asked = pending.current;
        if (asked === null) return;
        if (shownPath !== asked.expect) {
            if (shownPath !== asked.from) drop();
            return;
        }
        if (marks.length === 0) return;
        drop();
        const now = document.activeElement;
        // A focus the user has put somewhere else is theirs: the request says nothing and takes
        // nothing.
        if (now && now !== document.body && !chartRoot()?.contains(now)) return;
        const current = optionsRef.current;
        if (asked.said === 'up-only') {
            setStatus(`${current.upWords()}. ${current.level()}`);
            return;
        }
        const at = Math.max(
            0,
            marks.findIndex((mark) => mark.key === asked.key),
        );
        const words =
            asked.said === 'level' ? current.level() : asked.said === 'up' ? current.upWords() : '';
        hold(at);
        setStatus(words ? `${words}. ${marks[at]!.name}` : marks[at]!.name);
        if (asked.focus) els.current[at]?.focus();
        // Only a new level, a new path or a request for the drawn one runs it; `marks` is read
        // from the render that drew that level.
    }, [signature, shownPath, again]);

    const move = (index: number): void => {
        setReleased(false);
        hold(index);
        setStatus(marks[index]!.name);
        els.current[index]?.focus();
    };

    const typeAhead = (event: KeyboardEvent<SVGGElement>): boolean => {
        const typed = event.key;
        if (typed.length !== 1 || event.altKey || event.ctrlKey || event.metaKey) return false;
        if (typed === ' ' && prefix.current === '') return false;
        const from = focused >= 0 ? focused : active;
        prefix.current += typed;
        clearTimeout(prefixTimer.current);
        prefixTimer.current = setTimeout(() => (prefix.current = ''), TREE_NAV_TYPEAHEAD_MS);
        const index = treeNavTypeAhead(
            marks.map((mark) => mark.label),
            from,
            prefix.current,
        );
        event.preventDefault();
        if (index >= 0) move(index);
        return true;
    };

    const onKeyDown = (event: KeyboardEvent<SVGGElement>): void => {
        if (typeAhead(event)) return;
        const from = focused >= 0 ? focused : active;
        const rtl = getComputedStyle(event.currentTarget).direction === 'rtl';
        const action = shareKeyAction(event, from, marks, rtl, options.canUp);
        if (action === null) return;
        if (action.kind === 'release') {
            if (active < 0) return;
            event.preventDefault();
            setActive(-1);
            setReleased(true);
            setStatus('');
            return;
        }
        // Enter and Space on a leaf press nothing where no press is listened for: the page's.
        if (action.kind === 'press' && !options.pressListened) return;
        event.preventDefault();
        setByPointer(false);
        const now = optionsRef.current;
        if (action.kind === 'move') move(action.index);
        else if (action.kind === 'press') now.press(from);
        else if (action.kind === 'into') focusKey(now.into(action.index), 'level', true);
        else if (action.kind === 'up') focusKey(now.up(), 'up', true);
    };

    const onFocus = (index: number): void => {
        setFocusInside(true);
        setFocused(index);
        setReleased(false);
        hold(index);
    };

    const onBlur = (event: FocusEvent<SVGGElement>): void => {
        const next = event.relatedTarget as Node | null;
        if (next && event.currentTarget.contains(next)) return;
        // Focus taken to another control outside the chart ends a waiting request; a mark that is
        // removed with the old level hands the focus to nobody, and keeps it.
        if (next && !chartRoot()?.contains(next)) drop();
        setFocusInside(false);
        setFocused(-1);
        setByPointer(false);
        setActive(-1);
    };

    return {
        active,
        status,
        attach,
        tabIndexOf,
        ringIndex: focusInside && !byPointer ? focused : -1,
        focusKey,
        onFocus,
        onBlur,
        onKeyDown,
        onPointerDown,
        onPointerEnter: (index: number) => setActive(index),
        onPointerLeave: () => setActive(focusInside && !released ? focused : -1),
    };
}

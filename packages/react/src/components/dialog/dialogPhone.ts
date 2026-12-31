import { useCallback, useSyncExternalStore, type RefObject } from 'react';
import { BREAKPOINTS, type DialogFocusGetter, type DialogInitialFocus } from '@noix-dev/brix-core';
import type { DialogEdge } from './dialogEdges';

/** The breakpoints a dialog can go full screen below. */
export type DialogFullscreenBelow = 'sm' | 'md';

export type { DialogInitialFocus };

/**
 * An element of the caller's own for a dialog to start the focus on: a ref object, or a getter
 * that returns the element. It is read as the dialog opens, when its content is on the page. A
 * ref or a getter that holds nothing, an element outside the dialog, or one that refuses the
 * focus (a disabled button) sends the focus to the panel.
 */
export type DialogFocusElement = RefObject<HTMLElement | null> | DialogFocusGetter;

/** The caller's `initialFocus` in core's two forms: a place by its name, or a getter. */
export function dialogFocusMode(
    focus: DialogInitialFocus | DialogFocusElement,
): DialogInitialFocus | DialogFocusGetter {
    return typeof focus === 'object' ? () => focus.current : focus;
}

/** `window.matchMedia`, or `undefined` on the server and where it does not exist (jsdom). */
function matcher(): ((query: string) => MediaQueryList) | undefined {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia.bind(window)
        : undefined;
}

/**
 * Whether a dialog draws its full-screen form now: `fullscreenBelow` is given, neither `edge` nor
 * `sheet` is, and the viewport is narrower than the breakpoint. The query is asked as "narrower
 * than" (`max-width`), not as `!useBreakpoint(name)`: without `matchMedia` (on the server, in
 * jsdom) the answer is then false, which is the centred card, as it always was.
 *
 * A dialog without `fullscreenBelow` asks no query at all, which is why this reads the media
 * query itself rather than through `useBreakpoint`, a hook that always asks one.
 */
export function useDialogFullscreen(props: {
    fullscreenBelow?: DialogFullscreenBelow;
    edge?: DialogEdge;
    sheet?: boolean;
}): boolean {
    const below = props.fullscreenBelow;
    const query = below === undefined ? null : `(max-width: ${BREAKPOINTS[below] - 1}px)`;
    const subscribe = useCallback(
        (onChange: () => void) => {
            const match = matcher();
            if (query === null || match === undefined) return () => {};
            const list = match(query);
            list.addEventListener('change', onChange);
            return () => list.removeEventListener('change', onChange);
        },
        [query],
    );
    const narrow = useSyncExternalStore(
        subscribe,
        () => (query === null ? false : (matcher()?.(query).matches ?? false)),
        () => false,
    );
    return below !== undefined && !props.edge && !props.sheet && narrow;
}

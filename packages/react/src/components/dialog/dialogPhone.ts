import { useCallback, useSyncExternalStore } from 'react';
import { BREAKPOINTS, type DialogInitialFocus } from '@noix-dev/brix-core';
import type { DialogEdge } from './dialogEdges';

/** The breakpoints a dialog can go full screen below. */
export type DialogFullscreenBelow = 'sm' | 'md';

export type { DialogInitialFocus };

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

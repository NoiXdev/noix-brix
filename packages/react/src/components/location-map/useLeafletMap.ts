import type { LocationPoint } from '@noix-dev/brix-core';
import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';
import { loadMap } from './loadMap';
import { createMapDriver, type MapDriver, type MapStart } from './mapDriver';

/** Where the map is: on its way, drawing, or failed to load. */
export type MapState = 'loading' | 'ready' | 'failed';

/** What the map tells its component, read at the moment it says it. */
export interface MapCallbacks {
    press(point: LocationPoint): void;
    failed(error: unknown): void;
}

/**
 * The lifetime of one map, private to the family: the door exports neither this hook nor
 * anything it returns. The library is loaded with `import()` in an effect, and the map is built
 * once it arrives, in the element `canvasRef` holds, from `start` as it stands then; the effect's
 * cleanup takes the map out. The flag that stops a cleaned-up run from building belongs to that
 * run, so StrictMode's second run builds the one map that stays. `boxRef` is watched for size, so
 * the map reads its size again when the box changes it.
 *
 * Returns the driver (`null` until built), the state, a count of the view's changes, for what
 * is drawn over the map to be placed again, and `again`, called as other tiles are handed to the
 * driver: a map whose tiles failed is loading again, and a new failure is reported.
 */
export function useLeafletMap(
    canvasRef: RefObject<HTMLElement | null>,
    boxRef: RefObject<HTMLElement | null>,
    start: () => MapStart,
    callbacks: RefObject<MapCallbacks>,
): { driver: MapDriver | null; state: MapState; view: number; again: () => void } {
    const [driver, setDriver] = useState<MapDriver | null>(null);
    const [state, setState] = useState<MapState>('loading');
    const [view, setView] = useState(0);
    const startRef = useRef(start);
    const reported = useRef(false);
    // Written in an effect, never in render; the build reads it after the import, later still.
    useEffect(() => {
        startRef.current = start;
    });

    useEffect(() => {
        let cancelled = false;
        let built: MapDriver | null = null;
        let resizes: ResizeObserver | undefined;
        const failed = (error: unknown) => {
            if (cancelled || reported.current) return;
            reported.current = true;
            setState('failed');
            callbacks.current.failed(error);
        };
        loadMap().then((library) => {
            const element = canvasRef.current;
            if (cancelled || element === null) return;
            try {
                built = createMapDriver(library, element, startRef.current(), {
                    view: () => {
                        if (!cancelled) setView((count) => count + 1);
                    },
                    press: (point) => {
                        if (!cancelled) callbacks.current.press(point);
                    },
                    ready: () => {
                        if (!cancelled) setState((now) => (now === 'loading' ? 'ready' : now));
                    },
                    failed,
                });
            } catch (error) {
                failed(error);
                return;
            }
            setDriver(built);
            setView((count) => count + 1);
            const box = boxRef.current;
            if (typeof ResizeObserver !== 'undefined' && box) {
                resizes = new ResizeObserver(() => built?.resize());
                resizes.observe(box);
            }
        }, failed);
        return () => {
            cancelled = true;
            resizes?.disconnect();
            built?.destroy();
            built = null;
            setDriver(null);
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps -- built once per mount, from refs
    }, []);

    const again = useCallback(() => {
        reported.current = false;
        setState((now) => (now === 'failed' ? 'loading' : now));
    }, []);

    return { driver, state, view, again };
}

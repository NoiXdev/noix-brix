import { useCallback, useSyncExternalStore } from 'react';

/** `window.matchMedia`, or `undefined` on the server and in an environment without it (jsdom). */
function matcher(): ((query: string) => MediaQueryList) | undefined {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia.bind(window)
        : undefined;
}

/**
 * Whether the document matches `query` right now, kept current as it changes. `fallback`
 * (default `false`) on the server and where `window.matchMedia` does not exist, so a component
 * that asks without one renders its wide layout there.
 *
 * The package's own small replacement for the Vue family's `useMediaQuery` from `@vueuse/core`
 * (the spec has the React package write its own small hooks). It subscribes to the query's
 * `change` event, drops that listener when the component unmounts or asks another query, and
 * reads `matches` afresh on every render, so a value that changed while nothing listened is
 * still the one shown. A `query` of `null` asks nothing: it opens no query, listens to nothing and
 * answers `fallback`, so a component whose question is optional still calls the hook every render.
 * Private to the package.
 */
export function useMediaQuery(query: string | null, fallback = false): boolean {
    const subscribe = useCallback(
        (onChange: () => void) => {
            const match = matcher();
            if (match === undefined || query === null) return () => {};
            const list = match(query);
            list.addEventListener('change', onChange);
            return () => list.removeEventListener('change', onChange);
        },
        [query],
    );
    const read = () => (query === null ? fallback : (matcher()?.(query).matches ?? fallback));

    return useSyncExternalStore(subscribe, read, () => fallback);
}

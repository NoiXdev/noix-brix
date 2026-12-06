import { useCallback, useEffect, useRef } from 'react';

/**
 * A function that runs `callback` once, `delay` milliseconds after the last call, with the last
 * call's arguments (a trailing debounce). The returned function is stable across renders and
 * always reaches the callback of the latest one, so it can sit in an effect or a handler without
 * going stale. A call still waiting when the component goes away is dropped.
 */
export function useDebouncedCallback<A extends unknown[]>(
    callback: (...args: A) => void,
    delay: number,
): (...args: A) => void {
    const latest = useRef(callback);
    const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    // Written in an effect, never in render.
    useEffect(() => {
        latest.current = callback;
    });
    useEffect(() => () => clearTimeout(timer.current), []);

    return useCallback(
        (...args: A) => {
            clearTimeout(timer.current);
            timer.current = setTimeout(() => latest.current(...args), delay);
        },
        [delay],
    );
}

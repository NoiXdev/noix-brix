import { useCallback, useEffect, useRef, useState } from 'react';

interface ControllableStateOptions<T> {
    /** The parent's value. When it is given, the parent owns the state. */
    value?: T;
    /** The starting value while the parent gives none. */
    defaultValue: T;
    /** Called with every requested change, in both modes. */
    onChange?: (next: T) => void;
}

/**
 * State that is either the parent's or the component's own. With a `value` the hook shows it
 * and keeps nothing; without one it keeps its own state. Either way a change is reported.

 * Every request is reported, as given: no comparison against the value shown, which inside
 * one batched handler would be stale.
 */
export function useControllableState<T>({
    value,
    defaultValue,
    onChange,
}: ControllableStateOptions<T>): [T, (next: T) => void] {
    const [own, setOwn] = useState(defaultValue);
    const controlled = value !== undefined;
    const current = controlled ? value : own;

    // Read at call time, so the setter stays stable. Written in an effect, never in render.
    const latest = useRef({ controlled, onChange });
    useEffect(() => {
        latest.current = { controlled, onChange };
    });

    const set = useCallback((next: T) => {
        if (!latest.current.controlled) setOwn(next);
        latest.current.onChange?.(next);
    }, []);

    return [current, set];
}

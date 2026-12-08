import { useCallback, useEffect, useRef, useState } from 'react';

interface ControllableStateOptions<T> {
    /** The parent's value. When it is given, the parent owns the state. */
    value?: T;
    /** The starting value while the parent gives none. */
    defaultValue: T;
    /** Called with every requested change, in both modes. */
    onChange?: (next: T) => void;
    /**
     * Opt in to staying controlled. Once the parent has given a defined `value`, the parent owns
     * the state from then on, and a later `undefined` is shown as a value of its own (a cleared
     * choice) rather than handing the state back to the component. A parent that has never given
     * one leaves the component uncontrolled. Off by default.
     */
    latch?: boolean;
    /**
     * Opt in to keeping the last value. While the parent gives a `value`, the hook's own copy
     * follows it, so a parent that stops giving one hands the state over as it stands, not as it
     * started. Off by default. Ignored while `latch` holds the state.
     */
    keepOnRelease?: boolean;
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
    latch = false,
    keepOnRelease = false,
}: ControllableStateOptions<T>): [T, (next: T) => void] {
    const [own, setOwn] = useState(keepOnRelease && value !== undefined ? value : defaultValue);
    const defined = value !== undefined;
    // State derived from a prop, set during render, as `latched` is below.
    if (keepOnRelease && defined && !Object.is(own, value)) setOwn(value as T);
    // Set during render, which React allows for state derived from props: it renders again at
    // once, before anything is committed.
    const [latched, setLatched] = useState(false);
    if (latch && defined && !latched) setLatched(true);
    const controlled = defined || (latch && latched);
    const current = controlled ? (value as T) : own;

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

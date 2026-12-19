import { useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { DATE_PICKER_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { DateFieldRegistryContext } from './dateFieldGuard';

/**
 * The state every date picker keeps around its `DateField`: whether the calendar is open, and
 * the component's own error, mirrored into the input's native validity.
 *
 * `setError` sets the validity in the same call, before any render, rather than from a prop the
 * field reads (with `message` when the caller has words the last render does not, else the last
 * render's): an Enter that commits invalid text must block the browser's implicit submit,
 * which follows the keydown at once. The validity also follows the error after every commit, so
 * a changed `dateInvalid` label re-words a shown error.
 *
 * The validity message is `message()` when the picker gives one (the error worded for its typed
 * format), else the `dateInvalid` label.
 *
 * The field also registers with a host's date field guard, if one is provided (see
 * `dateFieldGuard.tsx`), in an effect, and withdraws in its cleanup: `reseed` re-shows the value
 * and drops the error when the host resets.
 */
export function useDateField(
    input: () => HTMLInputElement | null | undefined,
    reseed: () => void,
    message?: () => string,
): {
    open: boolean;
    setOpen: (open: boolean) => void;
    error: boolean;
    setError: (error: boolean, message?: string) => void;
    /**
     * Drops the error as state only, for a render: the validity and the guard's reading follow
     * in the layout effect below, once the render is committed.
     */
    dropError: () => void;
} {
    const labels = useFamilyLabels(DATE_PICKER_LABELS);
    const [open, setOpen] = useState(false);
    /** Only the component's own parse or min/max error; a parent's aria-invalid is separate. */
    const [error, setErrorState] = useState(false);
    /** The error as last set, for a guard that asks before the next render. */
    const errorNow = useRef(false);

    // What the callbacks below read at call time, written after every commit, never in render.
    const text = message?.() ?? labels.dateInvalid;
    const latest = useRef({ input, reseed, message: text });
    useLayoutEffect(() => {
        latest.current = { input, reseed, message: text };
    });

    const setError = useCallback((next: boolean, message?: string) => {
        errorNow.current = next;
        latest.current.input()?.setCustomValidity(next ? (message ?? latest.current.message) : '');
        setErrorState(next);
    }, []);

    useLayoutEffect(() => {
        errorNow.current = error;
        latest.current.input()?.setCustomValidity(error ? text : '');
    }, [error, text]);

    const registry = useContext(DateFieldRegistryContext);
    useEffect(() => {
        if (registry === null) {
            return undefined;
        }
        return registry.add({
            error: () => errorNow.current,
            input: () => latest.current.input(),
            reseed: () => latest.current.reseed(),
        });
    }, [registry]);

    const dropError = useCallback(() => setErrorState(false), []);

    return { open, setOpen, error, setError, dropError };
}

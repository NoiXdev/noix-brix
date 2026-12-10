import { useEffect, useRef, type RefObject } from 'react';

/**
 * While `active`, an Escape whose target is inside `ref`'s element closes the field's list: the
 * guard cancels it (`preventDefault()`) before any listener on the document sees it, and calls
 * `close` itself.
 *
 * The package's `Dialog` answers Escape from a capture-phase listener on the document and
 * dismisses unless the key is already cancelled. That listener runs before a field's own React
 * `onKeyDown`, so stopping the key there is too late: an Escape meant to close a field's open list
 * closed the dialog around it as well. A capture-phase listener on `window` runs before every one
 * on the document, whichever was added first, which is what lets one Escape do one thing.
 *
 * The guard closes the list itself rather than leaving that to a handler on the target, because
 * not every target inside the root has one (a clear button, a chip): an Escape it cancelled there
 * closed nothing, and the key was dead. Cancelling and closing go together, so an Escape it takes
 * always closes the list. `close` may run again from the target's own handler for the same key,
 * so it has to be safe to call twice. It is read at call time, so the latest render's runs.
 *
 * THE COST: while `active`, every handler inside the element, a consumer's `onKeyDown` included,
 * sees that Escape already cancelled. The listener is attached only while `active`, which a field
 * sets while its list is open, so a closed field leaves Escape to whatever encloses it.
 */
export function useEscapeGuard(
    ref: RefObject<Element | null>,
    active: boolean,
    close: () => void,
): void {
    const latest = useRef(close);
    useEffect(() => {
        latest.current = close;
    });

    useEffect(() => {
        if (!active) return undefined;
        function closeOnEscape(event: KeyboardEvent): void {
            const el = ref.current;
            if (event.key !== 'Escape' || el === null || !(event.target instanceof Node)) return;
            if (!el.contains(event.target)) return;
            event.preventDefault();
            latest.current();
        }
        window.addEventListener('keydown', closeOnEscape, { capture: true });
        return () => window.removeEventListener('keydown', closeOnEscape, { capture: true });
    }, [ref, active]);
}

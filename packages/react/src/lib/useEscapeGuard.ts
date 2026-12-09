import { useEffect, type RefObject } from 'react';

/**
 * While `active`, cancels (`preventDefault()`) an Escape whose target is inside `ref`'s element,
 * before any listener on the document sees it.
 *
 * The package's `Dialog` answers Escape from a capture-phase listener on the document and
 * dismisses unless the key is already cancelled. That listener runs before a field's own React
 * `onKeyDown`, so stopping the key there is too late: an Escape meant to close a field's open list
 * closed the dialog around it as well. A capture-phase listener on `window` runs before every one
 * on the document, whichever was added first, which is what lets one Escape do one thing. The
 * field's own handler still runs and closes its list.
 *
 * THE COST: while `active`, every handler inside the element, a consumer's `onKeyDown` included,
 * sees that Escape already cancelled. The listener is attached only while `active`, which a field
 * sets while its list is open, so a closed field leaves Escape to whatever encloses it.
 */
export function useEscapeGuard(ref: RefObject<Element | null>, active: boolean): void {
    useEffect(() => {
        if (!active) return undefined;
        function cancelEscape(event: KeyboardEvent): void {
            const el = ref.current;
            if (event.key !== 'Escape' || el === null || !(event.target instanceof Node)) return;
            if (el.contains(event.target)) event.preventDefault();
        }
        window.addEventListener('keydown', cancelEscape, { capture: true });
        return () => window.removeEventListener('keydown', cancelEscape, { capture: true });
    }, [ref, active]);
}

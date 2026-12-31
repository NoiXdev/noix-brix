import { useEffect, useRef, type RefObject } from 'react';

/**
 * While `active`, an Escape whose target is inside `ref`'s element is the field's: the guard
 * cancels it (`preventDefault()`) before any listener on the document sees it, and calls `close`
 * itself, with the event.
 *
 * The package's layers (`Dialog`, `PopoverPanel`) answer Escape from a capture-phase listener on
 * the document and dismiss unless the key is already cancelled. That listener runs before a
 * field's own React `onKeyDown`, so stopping the key there is too late: an Escape meant to close a
 * field's open list, or to clear a search field, closed the layer around it as well. A
 * capture-phase listener on `window` runs before every one on the document, whichever was added
 * first, which is what lets one Escape do one thing.
 *
 * The guard performs the action itself rather than leaving it to a handler on the target, because
 * not every target inside the element has one (a clear button, a chip): an Escape it cancelled
 * there would do nothing, and the key would be dead. Cancelling and acting go together, so an
 * Escape it takes always acts. `close` may run again from the target's own handler for the same
 * key, so it has to be safe to call twice. It is read at call time, so the latest render's runs.
 *
 * A held Escape is one press. The key the guard took repeats while it is held, and by then the
 * list is shut (or the field empty) and the guard no longer `active`: each repeat would reach the
 * layer and close it. So a repeat of a taken Escape is cancelled too, until the key goes up. A
 * fresh Escape, or one that started while the guard was not `active`, is never cancelled for the
 * field's sake. An Escape pressed while an input method composes is the input method's, and is
 * left alone.
 *
 * `above`, where given, is asked first: while it says a layer is open over the element (a tooltip
 * of one of its controls), the Escape is that layer's and the guard leaves it alone.
 *
 * THE COST: while `active`, every handler inside the element, a consumer's `onKeyDown` included,
 * sees that Escape already cancelled and after the action. A field that is not `active` leaves
 * Escape to whatever encloses it.
 */
export function useEscapeGuard(
    ref: RefObject<Element | null>,
    active: boolean,
    close: (event: KeyboardEvent) => void,
    above?: () => boolean,
): void {
    const latest = useRef(close);
    const covered = useRef(above);
    useEffect(() => {
        latest.current = close;
        covered.current = above;
    });
    // The guard took the Escape that is held down now.
    const held = useRef(false);

    useEffect(() => {
        function inside(event: KeyboardEvent): boolean {
            const el = ref.current;
            return el !== null && event.target instanceof Node && el.contains(event.target);
        }
        function onKeyDown(event: KeyboardEvent): void {
            if (event.key !== 'Escape' || !inside(event)) return;
            if (event.repeat) {
                if (held.current) event.preventDefault();
                return;
            }
            held.current = false;
            if (!active || event.isComposing || event.keyCode === 229) return;
            if (covered.current?.()) return;
            event.preventDefault();
            held.current = true;
            holdEscape();
            latest.current(event);
        }
        function onKeyUp(event: KeyboardEvent): void {
            if (event.key === 'Escape') held.current = false;
        }
        window.addEventListener('keydown', onKeyDown, { capture: true });
        window.addEventListener('keyup', onKeyUp, { capture: true });
        return () => {
            window.removeEventListener('keydown', onKeyDown, { capture: true });
            window.removeEventListener('keyup', onKeyUp, { capture: true });
        };
    }, [ref, active]);
}

/**
 * A HELD ESCAPE CLOSES ONE LAYER. The press the guard takes arms `holdEscape()`: while the key stays
 * down its repeats go to whatever has focus then (the trigger, the input, outside the element), and
 * every one is cancelled and stopped from the window's capture phase until the key comes up (or the
 * window loses focus, which loses the `keyup` too). A fresh press is never swallowed: it ends the
 * hold. One hold at a time. The Vue package keeps the same rule in `lib/escapeHold.ts`.
 */
let release: (() => void) | null = null;

/** Swallows the repeats of the Escape that is down now, until it comes up. */
export function holdEscape(): void {
    release?.();
    if (typeof window === 'undefined') return;
    const onKeydown = (event: KeyboardEvent): void => {
        if (event.key !== 'Escape') return;
        if (!event.repeat) {
            // A fresh press: the key came up without a `keyup` reaching the window.
            release?.();
            return;
        }
        event.preventDefault();
        event.stopImmediatePropagation();
    };
    const onKeyup = (event: KeyboardEvent): void => {
        if (event.key === 'Escape') release?.();
    };
    const onBlur = (): void => release?.();
    window.addEventListener('keydown', onKeydown, { capture: true });
    window.addEventListener('keyup', onKeyup, { capture: true });
    window.addEventListener('blur', onBlur);
    release = () => {
        window.removeEventListener('keydown', onKeydown, { capture: true });
        window.removeEventListener('keyup', onKeyup, { capture: true });
        window.removeEventListener('blur', onBlur);
        release = null;
    };
}

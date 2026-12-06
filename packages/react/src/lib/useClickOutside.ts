import { useEffect, useRef, type RefObject } from 'react';

/**
 * Calls `handler` for a click that lands outside `ref`'s element, the way `onClickOutside` of
 * `@vueuse/core` does for the Vue families.
 *
 * Two listeners on the window. A `click` listener in the capture phase closes, so a click on
 * something that stops propagation is still seen. A passive `pointerdown` listener records
 * whether the press began inside the element: a click whose press began inside does not close,
 * so a drag that starts in a field and is released outside it leaves the control open. A press
 * alone closes nothing, so a right-button press (a context menu, no click) does not either. A
 * click with no press before it (`detail` 0, a keyboard activation) always counts, and the
 * record is spent by the click that reads it.
 *
 * It listens only while `enabled`, which keeps a page of closed controls from each holding a
 * window listener. The handler is read at call time, so the latest render's is the one that runs.
 */
export function useClickOutside(
    ref: RefObject<Element | null>,
    handler: (event: Event) => void,
    enabled = true,
): void {
    const latest = useRef(handler);
    useEffect(() => {
        latest.current = handler;
    });

    useEffect(() => {
        if (!enabled) return;
        let shouldListen = true;
        const isInside = (event: Event): boolean => {
            const el = ref.current;
            return !!el && (event.target === el || event.composedPath().includes(el));
        };
        const onClick = (event: MouseEvent): void => {
            if (event.target === null) return;
            if (!ref.current || isInside(event)) return;
            if (event.detail === 0) shouldListen = true;
            if (!shouldListen) {
                shouldListen = true;
                return;
            }
            latest.current(event);
        };
        const onPointerDown = (event: Event): void => {
            shouldListen = !!ref.current && !isInside(event);
        };
        window.addEventListener('click', onClick, { passive: true, capture: true });
        window.addEventListener('pointerdown', onPointerDown, { passive: true });
        return () => {
            window.removeEventListener('click', onClick, { capture: true });
            window.removeEventListener('pointerdown', onPointerDown);
        };
    }, [ref, enabled]);
}

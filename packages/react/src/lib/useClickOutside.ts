import { useEffect, useRef, type RefObject } from 'react';

/**
 * Calls `handler` for a press that lands outside `ref`'s element. It listens on the document, in
 * the capture phase, so a press on something that stops propagation, or that removes itself, is
 * still seen. It listens only while `enabled`, which keeps a page of closed controls from each
 * holding a document listener. The handler is read at call time, so the latest render's is the
 * one that runs.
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
        const onPress = (event: Event): void => {
            const target = event.target;
            if (target instanceof Node && ref.current?.contains(target)) return;
            latest.current(event);
        };
        document.addEventListener('pointerdown', onPress, true);
        return () => document.removeEventListener('pointerdown', onPress, true);
    }, [ref, enabled]);
}

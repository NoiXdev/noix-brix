import {
    createPointerDrag,
    type DragPressOptions,
    type DragState,
    type PointerDrag,
    type PointerDragOptions,
} from '@noix-dev/brix-core';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent, RefObject } from 'react';

/** The engine's state at rest, what a component draws before its first press. */
const IDLE: DragState = Object.freeze({
    phase: 'idle',
    id: null,
    pointerType: null,
    from: null,
    target: null,
    point: null,
    offset: null,
    translate: Object.freeze({ x: 0, y: 0 }),
    origin: null,
    reducedMotion: false,
});

export type FamilyPointerDragOptions = PointerDragOptions & {
    /** Every state change, synchronously, before `onDrop` or `onCancel`, with the state before. */
    onChange?: (state: DragState, previous: DragState) => void;
};

/** What a family holds of core's pointer drag engine: its state and the calls a handle makes. */
export interface FamilyPointerDrag {
    /** The engine's state, as last rendered. */
    state: DragState;
    /**
     * A handle's `onPointerDown`: the event's `currentTarget` is the handle the drag is held by.
     * `options` are the engine's own (`origin`, for a press that starts on no item).
     */
    press(event: ReactPointerEvent<HTMLElement>, id: string, options?: DragPressOptions): void;
    /** Ends a press, or a drag with the reason `cancel` (which calls `onCancel`). */
    cancel(): void;
    /** Reads the containers and every rect again, after the family drew something that moves. */
    remeasure(): void;
}

/**
 * Core's pointer drag engine for one component (ADR 0028's recipe): created inside one effect
 * whose cleanup destroys it, so StrictMode's second run gets a live engine and leaves one; the
 * mounted `root` guarded from the same effect. The options are read through a ref on every call,
 * so the callbacks see the latest render; `axis` and the thresholds are read once.
 */
export function usePointerDrag(
    root: RefObject<HTMLElement | null>,
    options: FamilyPointerDragOptions,
): FamilyPointerDrag {
    const live = useRef(options);
    useLayoutEffect(() => {
        live.current = options;
    });
    const engine = useRef<PointerDrag | null>(null);
    const [state, setState] = useState<DragState>(IDLE);
    useEffect(() => {
        // `onChange` is the family's, called from the subscription below, not the engine's.
        const { onChange, ...first } = live.current;
        void onChange;
        let last: DragState = IDLE;
        const made = createPointerDrag({
            ...first,
            containers: () => live.current.containers(),
            onDrop: (drop) => live.current.onDrop?.(drop),
            onCancel: (cancel) => live.current.onCancel?.(cancel),
            constrain: (target, id, from) => {
                const constrain = live.current.constrain;
                return constrain ? constrain(target, id, from) : target;
            },
        });
        made.subscribe((next) => {
            const previous = last;
            last = next;
            setState(next);
            live.current.onChange?.(next, previous);
        });
        engine.current = made;
        return () => {
            // Final: every listener, the capture, the timer and the document's styles go with it.
            made.destroy();
            if (engine.current === made) engine.current = null;
        };
    }, [root]);
    // The guard follows the element: registered once it is mounted, moved when the ref points at
    // another element, and removed when it goes (a handle drawn only sometimes). Checked after
    // every render, because a ref's change renders nothing of its own; destroying an engine
    // removes its guards, so a new engine (StrictMode's second run) is guarded afresh.
    const guarded = useRef<{ engine: PointerDrag; element: Element; undo: () => void } | null>(
        null,
    );
    useEffect(() => {
        const made = engine.current;
        const element = root.current;
        const now = guarded.current;
        if (now !== null && now.engine === made && now.element === element) return;
        if (now !== null && now.engine === made) now.undo();
        guarded.current =
            made !== null && element !== null
                ? { engine: made, element, undo: made.guard(element) }
                : null;
    });
    return {
        state,
        press(event, id, pressOptions) {
            engine.current?.press(event.nativeEvent, id, event.currentTarget, pressOptions);
        },
        cancel: () => engine.current?.cancel(),
        remeasure: () => engine.current?.remeasure(),
    };
}

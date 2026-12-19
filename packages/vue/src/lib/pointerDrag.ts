import {
    createPointerDrag,
    type DragPressOptions,
    type DragState,
    type PointerDrag,
    type PointerDragOptions,
} from '@noix-dev/brix-core';
import { onBeforeUnmount, shallowRef, watch, type Ref, type ShallowRef } from 'vue';

/** What a family holds of core's pointer drag engine: its state and the calls a handle makes. */
export interface FamilyPointerDrag {
    /** The engine's state, replaced on every change. */
    state: ShallowRef<DragState>;
    /**
     * A handle's `pointerdown`: the event's `currentTarget` is the handle the drag is held by.
     * `options` are the engine's own (`origin`, for a press that starts on no item).
     */
    press(event: PointerEvent, id: string, options?: DragPressOptions): void;
    /** Ends a press, or a drag with the reason `cancel` (which calls `onCancel`). */
    cancel(): void;
    /** Reads the containers and every rect again, after the family drew something that moves. */
    remeasure(): void;
}

/**
 * Core's pointer drag engine for one component (ADR 0028's recipe): created in `setup`, the
 * mounted `root` guarded (and guarded again when the ref points at another element, or not at
 * all once it is gone), destroyed when the component unmounts, every listener with it.
 * `onChange` hears every state change synchronously, before `onDrop` or `onCancel`, with the
 * state before it, so that a family moves its own carry in the same order the engine does. The
 * options are read once; `containers`, `constrain` and the outcomes should read live data.
 */
export function usePointerDrag(
    root: Ref<HTMLElement | null>,
    options: PointerDragOptions & {
        onChange?: (state: DragState, previous: DragState) => void;
    },
): FamilyPointerDrag {
    const { onChange, ...engineOptions } = options;
    const engine: PointerDrag = createPointerDrag(engineOptions);
    const state = shallowRef<DragState>(engine.state);
    engine.subscribe((next) => {
        const previous = state.value;
        state.value = next;
        onChange?.(next, previous);
    });
    let unguard: (() => void) | null = null;
    let guarded: HTMLElement | null = null;
    // The guard follows the element: registered once it is mounted, moved when the ref points at
    // another element, and removed when it goes (a handle drawn only sometimes).
    watch(
        root,
        (element) => {
            if (element === guarded) return;
            unguard?.();
            unguard = null;
            guarded = element;
            if (element !== null) unguard = engine.guard(element);
        },
        { flush: 'post', immediate: true },
    );
    onBeforeUnmount(() => {
        unguard?.();
        unguard = null;
        // Final: every listener, the capture, the timer and the document's styles go with it.
        engine.destroy();
        state.value = engine.state;
    });
    return {
        state,
        press(event, id, pressOptions) {
            if (event.currentTarget instanceof HTMLElement) {
                engine.press(event, id, event.currentTarget, pressOptions);
            }
        },
        cancel: () => engine.cancel(),
        remeasure: () => engine.remeasure(),
    };
}

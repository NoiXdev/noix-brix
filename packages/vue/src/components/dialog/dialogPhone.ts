import { BREAKPOINTS, type DialogFocusGetter, type DialogInitialFocus } from '@noix-dev/brix-core';
import {
    computed,
    effectScope,
    isRef,
    onScopeDispose,
    ref,
    watch,
    type ComputedRef,
    type EffectScope,
    type Ref,
} from 'vue';
import { useBreakpoint } from '../../lib/useBreakpoint';
import type { DialogEdge } from './dialogEdges';

/** The breakpoints a dialog can go full screen below. */
export type DialogFullscreenBelow = 'sm' | 'md';

export type { DialogInitialFocus };

/** What a template ref holds: an element, a component, whose root element is meant, or nothing. */
type DialogFocusTarget = HTMLElement | { $el: unknown } | null | undefined;

/**
 * An element of the caller's own for a dialog to start the focus on: a template ref, given as
 * the template unwraps it (`:initial-focus="cancel"`) or as the ref itself, on an element or on
 * a component, or a getter that returns one of these. It is read as the dialog opens, when its
 * content is on the page. `null`, an element outside the dialog, or one that refuses the focus
 * (a disabled button) sends the focus to the panel.
 */
export type DialogFocusElement =
    | HTMLElement
    | { $el: unknown }
    | null
    | Readonly<Ref<DialogFocusTarget>>
    | (() => DialogFocusTarget);

/** The caller's `initialFocus` in core's two forms: a place by its name, or a getter. */
export function dialogFocusMode(
    focus: DialogInitialFocus | DialogFocusElement,
): DialogInitialFocus | DialogFocusGetter {
    if (typeof focus === 'string') return focus;
    return () => {
        const held = typeof focus === 'function' ? focus() : isRef(focus) ? focus.value : focus;
        const el = held instanceof HTMLElement ? held : held?.$el;
        return el instanceof HTMLElement ? el : null;
    };
}

/**
 * Whether a dialog draws its full-screen form now: `fullscreenBelow` is given, neither `edge` nor
 * `sheet` is, and the viewport is narrower than the breakpoint. The query is asked as "narrower
 * than" (`max-width`), not as `!useBreakpoint(name)`: without `matchMedia` (on the server, in
 * jsdom) the answer is then false, which is the centred card, as it always was.
 *
 * A dialog without `fullscreenBelow` asks no query at all: the breakpoint is read inside a scope
 * of its own, started when the prop arrives and stopped when it goes.
 */
export function useDialogFullscreen(props: {
    fullscreenBelow?: DialogFullscreenBelow;
    edge?: DialogEdge;
    sheet?: boolean;
}): ComputedRef<boolean> {
    const narrow = ref(false);
    let scope: EffectScope | undefined;
    watch(
        () => props.fullscreenBelow,
        (below) => {
            scope?.stop();
            scope = undefined;
            narrow.value = false;
            if (below === undefined) return;
            scope = effectScope();
            scope.run(() => {
                const matches: Readonly<Ref<boolean>> = useBreakpoint(
                    `(max-width: ${BREAKPOINTS[below] - 1}px)`,
                );
                watch(matches, (value) => (narrow.value = value), { immediate: true });
            });
        },
        { immediate: true },
    );
    onScopeDispose(() => scope?.stop());
    return computed(
        () => props.fullscreenBelow !== undefined && !props.edge && !props.sheet && narrow.value,
    );
}

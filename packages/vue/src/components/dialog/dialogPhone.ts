import { BREAKPOINTS, type DialogInitialFocus } from '@noix-dev/brix-core';
import {
    computed,
    effectScope,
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

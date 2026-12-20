import { placePortal, readPortalRotation, type PortalTarget } from '@noix-dev/brix-core';
import { computed, type ComputedRef } from 'vue';
import { injectPortalRotation, injectPortalTarget } from '../portalTarget';

/** What a part hands its portal: reka's `*Portal` and Vue's `Teleport` take the same three. */
export interface PortalBinding {
    /** The selector or element, or `undefined` for the engine's own default, `body`. */
    to: string | HTMLElement | undefined;
    /** True for in place: the portal draws its content where it is declared. */
    disabled: boolean;
    /**
     * True for a named target. Vue's `Teleport` then looks the element up after the rest of the
     * application has mounted (its `defer`), so a target drawn by the same application is found
     * even when it comes later in the tree. A reka portal waits for its own mount anyway.
     */
    defer: boolean;
}

/**
 * Where a part's overlay goes: `prop` (a shell's own `portalTarget`), else the provided target,
 * else `body` (core's `placePortal`). A composing family passes no `prop` and so reads the
 * provided value only. Call it in `setup`; read the result while rendering.
 */
export function usePortalBinding(
    prop: () => PortalTarget | undefined = () => undefined,
): ComputedRef<PortalBinding> {
    const provided = injectPortalTarget();
    return computed(() => {
        const chosen = placePortal(prop(), provided());
        if (chosen.kind === 'body') return { to: undefined, disabled: false, defer: false };
        if (chosen.kind === 'in-place') return { to: undefined, disabled: true, defer: false };
        return { to: chosen.target, disabled: false, defer: true };
    });
}

/**
 * True while the part's overlay goes to a provided target that is said to be turned
 * (`rotation` other than 0) and the part names no target of its own: only then is the turn known
 * to apply to it. A part whose own positioning the turn cannot map takes one it can then (the select
 * list opens under its trigger). Call it in `setup`; read the result while rendering.
 */
export function usePortalTurned(
    prop: () => PortalTarget | undefined = () => undefined,
): ComputedRef<boolean> {
    const provided = injectPortalTarget();
    const rotation = injectPortalRotation();
    return computed(() => {
        if (prop() !== undefined) return false;
        const target = provided();
        if (target === null || target === undefined) return false;
        return Boolean(readPortalRotation(rotation()));
    });
}

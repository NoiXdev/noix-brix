/**
 * The framework-free half of the open-state switch: where the pick is kept, and who is told
 * when it changes. `openStates.ts` wraps it in a Vue ref, and the React reference
 * (`apps/playground-react`) reads the same functions, so the two applications arm and remember
 * the switch by one rule and under one key. What the switch is for, and the measurements behind
 * it, are in `openStates.ts`.
 */
const KEY = 'brix-playground:drive-open-states';

/**
 * Read at import, which is once per page load. A store that refuses — a private window, a
 * blocked store, a test environment without one — leaves the switch working and unremembered
 * rather than breaking the page it is on.
 */
function stored(): boolean {
    try {
        return window.sessionStorage.getItem(KEY) === 'on';
    } catch {
        return false;
    }
}

let current = stored();
const listeners = new Set<() => void>();

export function getDriveOpenStates(): boolean {
    return current;
}

/** Tells every subscriber when the value **changes**; setting what is already set is silent. */
export function setDriveOpenStates(on: boolean): void {
    try {
        window.sessionStorage.setItem(KEY, on ? 'on' : 'off');
    } catch {
        // See `stored()`: the switch holds for this page either way.
    }
    if (on === current) return;
    current = on;
    for (const listener of [...listeners]) listener();
}

/** The shape `useSyncExternalStore` wants, and a plain unsubscribe for everything else. */
export function subscribeDriveOpenStates(listener: () => void): () => void {
    listeners.add(listener);

    return () => {
        listeners.delete(listener);
    };
}

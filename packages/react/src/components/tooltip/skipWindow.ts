/** How long after a tooltip closes the next one opens with no wait, in milliseconds. */
export const SKIP_WINDOW_MS = 300;

let skipping = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const listeners = new Set<() => void>();

function set(next: boolean): void {
    if (skipping === next) return;
    skipping = next;
    for (const listener of listeners) listener();
}

/**
 * The family's one skip window, as a store a component reads with `useSyncExternalStore`. A reader
 * moving along a row of icon buttons should not wait 500 ms at each: a tooltip that closes opens a
 * window in which every tooltip, in any instance, skips its delay. It lives here and not in the
 * library's provider because each tooltip wraps its own provider, so that a consumer never has to
 * place one.
 */
export const skipWindow = {
    subscribe(listener: () => void): () => void {
        listeners.add(listener);
        return () => void listeners.delete(listener);
    },
    snapshot: (): boolean => skipping,
    /** Called as a tooltip closes. */
    closed(): void {
        clearTimeout(timer);
        set(true);
        timer = setTimeout(() => set(false), SKIP_WINDOW_MS);
    },
};

/** For the family's own suites: forgets a close that is still inside its window. Not exported. */
export function resetSkipWindow(): void {
    clearTimeout(timer);
    set(false);
}

import { shallowRef } from 'vue';

/** How long after a tooltip closes the next one opens with no wait, in milliseconds. */
export const SKIP_WINDOW_MS = 300;

const skipping = shallowRef(false);
let timer: ReturnType<typeof setTimeout> | undefined;

/**
 * The family's one skip window. A reader moving along a row of icon buttons should not wait
 * 500 ms at each: a tooltip that closes opens a window in which every tooltip, in any instance,
 * skips its delay. It lives here and not in the library's provider because each tooltip wraps its
 * own provider, so that a consumer never has to place one.
 */
export const skipWindow = {
    skipping,
    /** Called as a tooltip closes. */
    closed(): void {
        clearTimeout(timer);
        skipping.value = true;
        timer = setTimeout(() => (skipping.value = false), SKIP_WINDOW_MS);
    },
};

/** For the family's own suites: forgets a close that is still inside its window. Not exported. */
export function resetSkipWindow(): void {
    clearTimeout(timer);
    skipping.value = false;
}

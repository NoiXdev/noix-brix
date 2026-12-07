/**
 * How long a press that reported shuts out the next one, in milliseconds. Two presses of one
 * double click arrive well inside it; anything longer than a double click is the caller's `busy`.
 */
export const CONFIRM_GUARD_MS = 500;

/**
 * The window a confirming control opens when a press reports. While it is open, further guarded
 * presses are dropped. It ends on its own after `CONFIRM_GUARD_MS`, and the dialog ends it early
 * when it closes or is opened again (`release`).
 *
 * It compares readings of a monotonic clock (`performance.now()`) instead of running a timer, so
 * nothing is left running when the dialog is unmounted, a step of the wall clock cannot stretch
 * or cut the window, and it is not state, so a second press in the same tick reads it at once.
 */
export interface ConfirmGuard {
    /** True when the press may report, and then opens the window; false inside an open one. */
    take(): boolean;
    /** Ends the window now: the dialog closed, or is open again. */
    release(): void;
}

export function createConfirmGuard(): ConfirmGuard {
    let until = 0;
    return {
        take(): boolean {
            const now = performance.now();
            if (now < until) {
                return false;
            }
            until = now + CONFIRM_GUARD_MS;
            return true;
        },
        release(): void {
            until = 0;
        },
    };
}

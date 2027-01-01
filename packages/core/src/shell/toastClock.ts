import { TOAST_ACTION_MS, TOAST_WARNING_MS, type ToastItem } from './toast';

/**
 * The longest clock a toast can have: the largest delay `setTimeout` takes. A longer one would
 * overflow there and fire at once, so a finite duration is capped here instead.
 */
export const TOAST_CLOCK_MAX_MS = 2 ** 31 - 1;

/**
 * What holds a toast's clock. `pointer`: the pointer is on the toast. `focus`: focus is inside
 * it. `window`: the window has lost focus or the document is hidden, as far as the host counts
 * that cause at all. `busy`: the toast's action is still running.
 */
export type ToastHoldCause = 'pointer' | 'focus' | 'window' | 'busy';

/**
 * The clock rule, for one toast: its length in milliseconds, or `null` for none, in which case
 * the toast stays until it is closed.
 *
 * A task never has one. A toast that named a `duration` uses it (`null` is none). One that named
 * none takes `hostDuration` when it is a success without a link or a neutral toast, takes
 * {@link TOAST_WARNING_MS} when it is a warning, whatever `hostDuration` is, and has none
 * otherwise: an error stays, and so does a success that carries a link, because a host draws its
 * toasts among the last tab stops of a page and a short clock expires before a keyboard user can
 * reach the link. A toast with an action takes {@link TOAST_ACTION_MS}, whatever `hostDuration` is
 * and with a link beside it too: its button has a key of its own, so it is reached in time.
 *
 * A length that is not a finite number greater than 0 (`Infinity`, `NaN`, `0`, a negative) is no
 * clock either: `Infinity` is a natural way to say "keep it", and none of them is a term a timer
 * can run. A finite one is capped at {@link TOAST_CLOCK_MAX_MS}.
 */
export function toastClockLength(
    item: Pick<ToastItem, 'kind' | 'link' | 'duration' | 'action'>,
    hostDuration: number | null,
): number | null {
    if (item.kind === 'task') {
        return null;
    }
    const ms =
        item.duration !== undefined
            ? item.duration
            : item.action !== undefined
              ? TOAST_ACTION_MS
              : item.kind === 'warning'
                ? TOAST_WARNING_MS
                : (item.kind === 'success' || item.kind === 'neutral') && item.link === null
                  ? hostDuration
                  : null;
    if (ms === null || !Number.isFinite(ms) || ms <= 0) {
        return null;
    }

    return Math.min(ms, TOAST_CLOCK_MAX_MS);
}

/**
 * One toast's clock: a length, the remainder of it, the causes that hold it, and one timeout for
 * the remainder while nothing does.
 *
 * It runs only while no cause holds it. A hold stops the timeout and keeps what was left; the
 * release of the last cause starts a timeout for exactly that much, never the full length again.
 * Holding a cause twice, or releasing one that does not hold, changes nothing, so a host can
 * report every event as it arrives without counting.
 *
 * Time is read from `performance.now()`, which is monotonic: a wall clock stepped back during a
 * run would otherwise hand the toast more time than it had.
 */
export interface ToastClock {
    /** The clock's full length in milliseconds. */
    readonly total: number;
    /** Whether any cause holds it. */
    readonly held: boolean;
    /** Whether it has run out or been stopped; it never runs again. */
    readonly ended: boolean;
    /** What is left, in milliseconds, at the moment of the call. */
    remaining(): number;
    /** `total - remaining()`: how far the clock has run, at the moment of the call. */
    elapsed(): number;
    hold(cause: ToastHoldCause): void;
    release(cause: ToastHoldCause): void;
    /** Clears the timeout for good; `onEnd` is never called after it. */
    stop(): void;
}

/**
 * Starts a clock of `total` milliseconds (taken as given: pass a length from
 * {@link toastClockLength}). `held` lists the causes that hold it from the start; with none it
 * runs at once. `onEnd` is called once, when the remainder runs out.
 */
export function startToastClock(
    total: number,
    onEnd: () => void,
    held: Iterable<ToastHoldCause> = [],
): ToastClock {
    const causes = new Set<ToastHoldCause>(held);
    let left = Math.max(0, total);
    let since = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let ended = false;

    const remaining = (): number =>
        timer === undefined ? left : Math.max(0, left - (performance.now() - since));

    function pause(): void {
        if (timer !== undefined) {
            left = remaining();
            clearTimeout(timer);
            timer = undefined;
        }
    }

    function run(): void {
        if (timer !== undefined || ended || causes.size > 0) {
            return;
        }
        since = performance.now();
        timer = setTimeout(() => {
            timer = undefined;
            left = 0;
            ended = true;
            onEnd();
        }, left);
    }

    const clock: ToastClock = {
        total,
        get held() {
            return causes.size > 0;
        },
        get ended() {
            return ended;
        },
        remaining,
        elapsed() {
            return total - remaining();
        },
        hold(cause) {
            causes.add(cause);
            pause();
        },
        release(cause) {
            causes.delete(cause);
            run();
        },
        stop() {
            ended = true;
            pause();
        },
    };
    run();

    return clock;
}

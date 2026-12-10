/**
 * Whether the application can reach its server, and when it next asks: a framework-free store a
 * blocking screen is wired to. It holds no component and draws nothing; the application tells it
 * the connection was lost (a failed request, the browser's `offline` event), and it probes on a
 * backoff until a probe answers `true`.
 *
 * Getters, not reactive state: a component reads `status` and `retryAt` inside a `subscribe`
 * listener, as the update check is read. `retryAt` is a time on the store's clock (`now`,
 * `Date.now` by default), so a countdown is the caller's: `Math.ceil((retryAt - now()) / 1000)`
 * on a timer of its own, printed with the `blockingRetryIn` label. The countdown is never live.
 */

export type ReachabilityStatus = 'online' | 'offline' | 'checking';

export interface ReachabilityOptions {
    /**
     * Asks the server whether it can be reached. Resolving `true` is recovery; `false`, a
     * rejection or a throw are a failed probe. Never called twice at once.
     */
    probe: () => Promise<boolean>;
    /** The first wait after `lost()`, and the wait again after a recovery; 3000 ms. */
    minDelayMs?: number;
    /** The longest wait between two probes, which the doubling stops at; 30000 ms. */
    maxDelayMs?: number;
    /** Called once when a probe answers `true` after the connection was lost. */
    onRecover?: () => void;
    /** The clock `retryAt` is read on; `Date.now`. */
    now?: () => number;
}

export interface Reachability {
    /** `online` until `lost()`; `offline` while a probe is scheduled; `checking` while one runs. */
    readonly status: ReachabilityStatus;
    /** When the next probe runs, on the store's clock; `null` while online, checking or stopped. */
    readonly retryAt: number | null;
    /** The connection was lost: from `online`, go `offline` and probe after `minDelayMs`. */
    lost(): void;
    /** Probe now, cancelling the scheduled one. Nothing while online or while a probe runs. */
    retry(): void;
    /** Cancel the scheduled probe for good; a probe in flight changes nothing when it answers. */
    stop(): void;
    /** Be told after every change of `status` or `retryAt`. Returns the unsubscribe. */
    subscribe(listener: () => void): () => void;
}

const MIN_DELAY_MS = 3000;
const MAX_DELAY_MS = 30_000;

/**
 * A reachability store. `lost()` from `online` moves to `offline` and schedules a probe after
 * `minDelayMs`; each failed probe doubles the wait, up to `maxDelayMs` (3, 6, 12, 24, 30, 30 s by
 * default); `retry()` probes at once, and a failed retry doubles the wait as a scheduled probe
 * does. A probe that answers `true` moves to `online`, resets the wait to `minDelayMs` and calls
 * `onRecover` once. Nothing is probed while online: the store does not watch a working
 * connection, the application reports the loss.
 */
export function createReachability(options: ReachabilityOptions): Reachability {
    const { probe, onRecover } = options;
    const now = options.now ?? Date.now;
    const minDelay = Math.max(0, options.minDelayMs ?? MIN_DELAY_MS);
    const maxDelay = Math.max(minDelay, options.maxDelayMs ?? MAX_DELAY_MS);

    let status: ReachabilityStatus = 'online';
    let retryAt: number | null = null;
    let delay = minDelay;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let stopped = false;
    const listeners = new Set<() => void>();

    function notify(): void {
        for (const listener of [...listeners]) {
            try {
                listener();
            } catch {
                // A listener's error is not the store's, and must not stop the others.
            }
        }
    }

    function clearTimer(): void {
        if (timer !== null) clearTimeout(timer);
        timer = null;
    }

    function schedule(): void {
        clearTimer();
        status = 'offline';
        retryAt = now() + delay;
        timer = setTimeout(() => void run(), delay);
        notify();
    }

    async function run(): Promise<void> {
        if (stopped || status === 'checking') return;
        clearTimer();
        status = 'checking';
        retryAt = null;
        notify();

        let reached = false;
        try {
            reached = (await probe()) === true;
        } catch {
            reached = false;
        }
        if (stopped) return;

        if (reached) {
            status = 'online';
            delay = minDelay;
            notify();
            onRecover?.();
            return;
        }
        delay = Math.min(delay * 2, maxDelay);
        schedule();
    }

    return {
        get status() {
            return status;
        },
        get retryAt() {
            return retryAt;
        },
        lost() {
            if (stopped || status !== 'online') return;
            delay = minDelay;
            schedule();
        },
        retry() {
            if (stopped || status !== 'offline') return;
            void run();
        },
        stop() {
            stopped = true;
            clearTimer();
            retryAt = null;
            notify();
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}

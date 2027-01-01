// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * Whether the application can reach its server, and when it next asks: a framework-free store a
 * blocking screen is wired to. It holds no component and draws nothing; the application tells it
 * the connection was lost (a failed request, the browser's `offline` event), and it probes on a
 * backoff until a probe answers `true`.
 *
 * Getters, not reactive state: a component reads `status` and `retryAt` inside a `subscribe`
 * listener, as the update check is read. `retryAt` is a time on the store's clock (`now`,
 * `Date.now` by default), so a countdown is the caller's:
 * `Math.max(0, Math.ceil((retryAt - now()) / 1000))` on a timer of its own (a hidden tab's timer
 * fires late, and the figure must not go below 0), printed with the `blockingRetryIn` label. The
 * countdown is never live.
 */

export type ReachabilityStatus = 'online' | 'offline' | 'checking';

export interface ReachabilityOptions {
    /**
     * Asks the server whether it can be reached. Resolving `true` is recovery; `false`, a
     * rejection or a throw are a failed probe. The store waits for one probe at a time. It is
     * handed a signal that aborts when the probe runs out of time (`probeTimeoutMs`) or the store
     * stops: pass it to `fetch`, so a request that will never be read is cancelled. A probe that
     * ignores the signal may still be running when the store calls the next one.
     */
    probe: (signal: AbortSignal) => Promise<boolean>;
    /** The first wait after `lost()`, and the wait again after a recovery; 3000 ms, at least 100. */
    minDelayMs?: number;
    /** The longest wait between two probes, which the doubling stops at; 30000 ms. */
    maxDelayMs?: number;
    /**
     * How long a probe may take before it counts as failed; 10000 ms. A request on a half-open
     * connection or behind a captive portal can hang for minutes, and a store that waited for it
     * would stay `checking` with nothing scheduled. An answer after the limit is ignored. A
     * figure that is not a finite number above 0 takes the default, with a development warning.
     */
    probeTimeoutMs?: number;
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
    /**
     * Probe now, cancelling the scheduled one. Nothing while online, while a probe runs or while
     * stopped.
     */
    retry(): void;
    /**
     * Pause: cancel the scheduled probe and abort one in flight, whose answer is then ignored, and
     * leave no timer running. A check that was running settles to `offline`. Nothing is ended for
     * good: while stopped, `lost()` still records the loss (`offline`, nothing scheduled), and
     * `start()` resumes the probing.
     */
    stop(): void;
    /**
     * Resume after `stop()`: while `offline` with nothing scheduled, schedule the probe after the
     * wait the store had reached. Nothing else in any other state, so calling it on mount is safe.
     */
    start(): void;
    /** Be told after every change of `status` or `retryAt`. Returns the unsubscribe. */
    subscribe(listener: () => void): () => void;
}

const MIN_DELAY_MS = 3000;
const MAX_DELAY_MS = 30_000;
const PROBE_TIMEOUT_MS = 10_000;
/** The shortest wait the store keeps, so a probe that fails at once cannot spin. */
const DELAY_FLOOR_MS = 100;

/** A finite figure, or the default. */
const figure = (value: number | undefined, fallback: number) =>
    value !== undefined && Number.isFinite(value) ? value : fallback;

/** A finite figure above 0, or the default with a development warning when one was given. */
function probeLimit(value: number | undefined): number {
    if (value === undefined) return PROBE_TIMEOUT_MS;
    if (Number.isFinite(value) && value > 0) return value;
    // The guard is `process.env.NODE_ENV`, as the components' development warnings are; it is
    // read only on this path, where a value was given that the store cannot use.
    if (process.env.NODE_ENV !== 'production') {
        console.warn(
            `[brix] createReachability: probeTimeoutMs must be a finite number above 0, ` +
                `got ${String(value)}; the default of ${PROBE_TIMEOUT_MS} ms is used.`,
        );
    }
    return PROBE_TIMEOUT_MS;
}

/**
 * A reachability store. `lost()` from `online` moves to `offline` and schedules a probe after
 * `minDelayMs`; each failed probe doubles the wait, up to `maxDelayMs` (3, 6, 12, 24, 30, 30 s by
 * default); `retry()` probes at once, and a failed retry doubles the wait as a scheduled probe
 * does. A probe that answers `true` moves to `online`, resets the wait to `minDelayMs` and calls
 * `onRecover` once. Nothing is probed while online: the store does not watch a working
 * connection, the application reports the loss. It adds no listener of its own to the page, so
 * `stop()` has nothing more to release than its timer and its probe.
 *
 * Every client that lost the server at the same moment probes on the same schedule; a caller
 * that serves many readers spreads its probe (a random delay inside `probe`).
 *
 * In a component, create the store once (React state, a Vue `setup`) and call `start()` on mount
 * and `stop()` on unmount: StrictMode's second effect then finds the store as the first left it.
 */
export function createReachability(options: ReachabilityOptions): Reachability {
    const { probe, onRecover } = options;
    const now = options.now ?? Date.now;
    const minDelay = Math.max(DELAY_FLOOR_MS, figure(options.minDelayMs, MIN_DELAY_MS));
    const maxDelay = Math.max(minDelay, figure(options.maxDelayMs, MAX_DELAY_MS));
    const probeTimeout = probeLimit(options.probeTimeoutMs);

    let status: ReachabilityStatus = 'online';
    let retryAt: number | null = null;
    let delay = minDelay;
    let timer: ReturnType<typeof setTimeout> | null = null;
    /** The probe in flight: its controller, and the run it belongs to. */
    let running: AbortController | null = null;
    /** Ends the probe in flight's time limit at once: its timer cleared, the race settled. */
    let endLimit: (() => void) | null = null;
    let runs = 0;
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
        if (status === 'checking') return;
        clearTimer();
        status = 'checking';
        retryAt = null;
        const mine = ++runs;
        const controller = new AbortController();
        running = controller;
        notify();

        let limit: ReturnType<typeof setTimeout> | undefined;
        const timedOut = new Promise<false>((resolve) => {
            limit = setTimeout(() => {
                controller.abort();
                resolve(false);
            }, probeTimeout);
            endLimit = () => {
                clearTimeout(limit);
                resolve(false);
            };
        });
        let reached = false;
        try {
            reached = (await Promise.race([probe(controller.signal), timedOut])) === true;
        } catch {
            reached = false;
        }
        clearTimeout(limit);
        // Stopped, or a later run took over: this answer is no longer the store's.
        if (mine !== runs) return;
        running = null;
        endLimit = null;

        if (reached) {
            status = 'online';
            delay = minDelay;
            notify();
            try {
                onRecover?.();
            } catch {
                // The application's error, not the store's: it must not become an unhandled
                // rejection inside the store's own run.
            }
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
            if (status !== 'online') return;
            delay = minDelay;
            if (!stopped) {
                schedule();
                return;
            }
            // Stopped: the loss is kept, and `start()` schedules the probe.
            status = 'offline';
            notify();
        },
        retry() {
            if (status !== 'offline' || stopped) return;
            void run();
        },
        stop() {
            stopped = true;
            const busy = running !== null || timer !== null;
            clearTimer();
            runs++;
            running?.abort();
            running = null;
            // A probe that ignores the abort keeps no limit timer of the store's alive.
            endLimit?.();
            endLimit = null;
            if (status === 'checking') status = 'offline';
            if (!busy && retryAt === null) return;
            retryAt = null;
            notify();
        },
        start() {
            stopped = false;
            if (status !== 'offline' || timer !== null || running !== null) return;
            schedule();
        },
        subscribe(listener) {
            listeners.add(listener);
            return () => {
                listeners.delete(listener);
            };
        },
    };
}

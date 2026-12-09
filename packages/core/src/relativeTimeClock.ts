/**
 * The one timer behind `subscribeRelativeTimeClock`, kept apart from the barrel so that the reset
 * a suite needs is not public API.
 */

interface Subscriber {
    everyMs: number;
    listener: (now: number) => void;
    waitMs?: () => number;
}

const subscribers = new Set<Subscriber>();
let timer: ReturnType<typeof setTimeout> | undefined;
let armedMs = 0;
const MIN_WAIT_MS = 1_000;
let watching = false;

function notify(): void {
    const now = Date.now();
    for (const subscriber of [...subscribers]) {
        if (subscribers.has(subscriber)) subscriber.listener(now);
    }
}

function onVisible(): void {
    if (document.visibilityState !== 'hidden') notify();
}

function arm(): void {
    if (subscribers.size === 0) {
        clearTimeout(timer);
        timer = undefined;
        armedMs = 0;
        if (watching) {
            document.removeEventListener('visibilitychange', onVisible);
            watching = false;
        }
        return;
    }
    if (!watching && typeof document !== 'undefined') {
        document.addEventListener('visibilitychange', onVisible);
        watching = true;
    }
    const every = Math.min(
        ...[...subscribers].map((subscriber) =>
            Math.min(
                subscriber.everyMs,
                subscriber.waitMs ? Math.max(MIN_WAIT_MS, subscriber.waitMs()) : Infinity,
            ),
        ),
    );
    if (timer !== undefined && every === armedMs) return;
    clearTimeout(timer);
    armedMs = every;
    timer = setTimeout(function tick() {
        timer = undefined;
        notify();
        arm();
    }, every);
}

/** Subscribes `listener` at `everyMs`, cut by `waitMs` when given; returns the function that leaves. */
export function joinRelativeTimeClock(
    everyMs: number,
    listener: (now: number) => void,
    waitMs?: () => number,
): () => void {
    const every = Number.isNaN(everyMs) ? 1_000 : Math.min(Math.max(1, everyMs), 2 ** 31 - 1);
    const subscriber: Subscriber = { everyMs: every, listener, waitMs };
    subscribers.add(subscriber);
    arm();
    return () => {
        if (subscribers.delete(subscriber)) arm();
    };
}

/** Drops every subscriber and the timer. For suites; not part of the public API. */
export function resetRelativeTimeClock(): void {
    subscribers.clear();
    arm();
}

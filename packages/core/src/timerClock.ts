/** What a timer chip is doing. The caller owns it. */
export type TimerState = 'idle' | 'running' | 'paused';

/** What {@link timerElapsedMs} reads. */
export interface TimerElapsedInput {
    /** `idle` gives 0, `paused` gives `elapsed`, `running` adds the current span. */
    state: TimerState;
    /** When the current running span began: a `Date` or epoch milliseconds. */
    startedAt?: Date | number | null;
    /** Milliseconds from earlier spans. Missing or non-finite counts as 0. */
    elapsed?: number;
    /** The clock reading, epoch milliseconds. The caller passes `Date.now()`. */
    now: number;
}

function finiteOr(value: number | undefined, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/**
 * The time a timer shows, in milliseconds, derived from timestamps and never from counted ticks,
 * so a tab that slept or a throttled interval cannot make it drift.
 *
 * Running gives `elapsed` plus the span since `startedAt`; paused gives `elapsed`; idle gives 0.
 * A `startedAt` that is missing or not a finite time counts as `now` (an empty span), and one in
 * the future gives an empty span too: the span never subtracts from the time of earlier spans.
 * The result is never negative.
 */
export function timerElapsedMs({ state, startedAt, elapsed, now }: TimerElapsedInput): number {
    if (state === 'idle') {
        return 0;
    }
    const earlier = Math.max(0, finiteOr(elapsed, 0));
    if (state === 'paused') {
        return earlier;
    }
    const start = finiteOr(
        startedAt instanceof Date ? startedAt.getTime() : (startedAt ?? undefined),
        now,
    );
    return earlier + Math.max(0, now - start);
}

const two = (n: number): string => String(n).padStart(2, '0');

/**
 * A duration as the chip draws it: `h:mm:ss` for `seconds`, `h:mm` for `minutes`. Hours have no
 * padding and no cap (`123:04:05`); minutes and seconds have two digits. It always floors, so a
 * clock never shows a second that has not passed. A negative or non-finite value prints as zero.
 */
export function formatTimerElapsed(ms: number, precision: 'seconds' | 'minutes'): string {
    const total = Math.floor(Math.max(0, finiteOr(ms, 0)) / 1000);
    const hours = Math.floor(total / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const head = `${hours}:${two(minutes)}`;
    return precision === 'minutes' ? head : `${head}:${two(total % 60)}`;
}

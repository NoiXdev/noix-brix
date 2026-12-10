import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createReachability } from './reachability';

/** A probe whose answers are queued by the test: each call takes the next one. */
function queuedProbe(...answers: Array<boolean | Error>) {
    return vi.fn(async () => {
        const answer = answers.shift() ?? false;
        if (answer instanceof Error) throw answer;
        return answer;
    });
}

/** Lets the probe's promise settle and the store's continuation run. */
const settle = () => vi.advanceTimersByTimeAsync(0);

describe('createReachability', () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(0);
    });
    afterEach(() => {
        vi.useRealTimers();
    });

    it('starts online, with nothing scheduled', () => {
        const probe = queuedProbe();
        const store = createReachability({ probe });
        expect(store.status).toBe('online');
        expect(store.retryAt).toBeNull();
        expect(probe).not.toHaveBeenCalled();
    });

    it('probes after the minimum delay and doubles to the cap', async () => {
        const probe = queuedProbe(false, false, false, false, false, false);
        const store = createReachability({ probe });
        const waits: number[] = [];

        store.lost();
        expect(store.status).toBe('offline');
        for (let index = 0; index < 6; index++) {
            const wait = store.retryAt! - Date.now();
            waits.push(wait / 1000);
            await vi.advanceTimersByTimeAsync(wait - 1);
            expect(probe).toHaveBeenCalledTimes(index);
            await vi.advanceTimersByTimeAsync(1);
            expect(probe).toHaveBeenCalledTimes(index + 1);
            await settle();
            expect(store.status).toBe('offline');
        }
        expect(waits).toEqual([3, 6, 12, 24, 30, 30]);
    });

    it('takes its own delays and clock', async () => {
        let clock = 1000;
        const probe = queuedProbe(false);
        const store = createReachability({
            probe,
            minDelayMs: 500,
            maxDelayMs: 800,
            now: () => clock,
        });
        store.lost();
        expect(store.retryAt).toBe(1500);
        clock = 1500;
        await vi.advanceTimersByTimeAsync(500);
        expect(probe).toHaveBeenCalledTimes(1);
        await settle();
        expect(store.retryAt).toBe(2300);
    });

    it('reports checking while a probe runs', async () => {
        let answer: (value: boolean) => void = () => {};
        const probe = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
        const store = createReachability({ probe });
        store.lost();
        await vi.advanceTimersByTimeAsync(3000);
        expect(store.status).toBe('checking');
        expect(store.retryAt).toBeNull();
        answer(true);
        await settle();
        expect(store.status).toBe('online');
    });

    it('recovers once and resets', async () => {
        const onRecover = vi.fn();
        const probe = queuedProbe(false, true, false);
        const store = createReachability({ probe, onRecover });

        store.lost();
        await vi.advanceTimersByTimeAsync(3000);
        await settle();
        await vi.advanceTimersByTimeAsync(6000);
        await settle();
        expect(store.status).toBe('online');
        expect(store.retryAt).toBeNull();
        expect(onRecover).toHaveBeenCalledTimes(1);

        // Online, nothing more is probed and nothing is recovered again.
        await vi.advanceTimersByTimeAsync(60_000);
        expect(probe).toHaveBeenCalledTimes(2);
        expect(onRecover).toHaveBeenCalledTimes(1);

        // Lost again, the delay starts over at the minimum.
        store.lost();
        expect(store.retryAt! - Date.now()).toBe(3000);
    });

    it('ignores lost while it is already offline', () => {
        const store = createReachability({ probe: queuedProbe() });
        store.lost();
        const first = store.retryAt;
        vi.advanceTimersByTime(1000);
        store.lost();
        expect(store.retryAt).toBe(first);
    });

    it('retries now without a second probe in flight', async () => {
        let answer: (value: boolean) => void = () => {};
        const probe = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
        const store = createReachability({ probe });

        store.lost();
        store.retry();
        expect(probe).toHaveBeenCalledTimes(1);
        expect(store.status).toBe('checking');
        store.retry();
        // The scheduled probe was cancelled by the retry, so it does not fire either.
        await vi.advanceTimersByTimeAsync(3000);
        expect(probe).toHaveBeenCalledTimes(1);

        answer(false);
        await settle();
        expect(store.status).toBe('offline');
        expect(store.retryAt! - Date.now()).toBe(6000);
    });

    it('does nothing on retry while online', () => {
        const probe = queuedProbe();
        const store = createReachability({ probe });
        store.retry();
        expect(probe).not.toHaveBeenCalled();
        expect(store.status).toBe('online');
    });

    it('counts a throwing probe as failed', async () => {
        const probe = vi
            .fn<() => Promise<boolean>>()
            .mockRejectedValueOnce(new Error('offline'))
            .mockImplementationOnce(() => {
                throw new Error('no network stack');
            });
        const store = createReachability({ probe });
        store.lost();
        await vi.advanceTimersByTimeAsync(3000);
        await settle();
        expect(store.status).toBe('offline');
        expect(store.retryAt! - Date.now()).toBe(6000);
        await vi.advanceTimersByTimeAsync(6000);
        await settle();
        expect(store.status).toBe('offline');
        expect(store.retryAt! - Date.now()).toBe(12_000);
    });

    it('stops', async () => {
        let answer: (value: boolean) => void = () => {};
        const probe = vi.fn(() => new Promise<boolean>((resolve) => (answer = resolve)));
        const onRecover = vi.fn();
        const store = createReachability({ probe, onRecover });

        store.lost();
        store.stop();
        expect(store.retryAt).toBeNull();
        await vi.advanceTimersByTimeAsync(60_000);
        expect(probe).not.toHaveBeenCalled();

        // A probe already in flight when the store stops changes nothing when it answers.
        const second = createReachability({ probe, onRecover });
        second.lost();
        second.retry();
        second.stop();
        answer(true);
        await settle();
        expect(onRecover).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(60_000);
        expect(probe).toHaveBeenCalledTimes(1);
    });

    it('settles a stopped check to offline and ignores its late answer', async () => {
        let answer: (value: boolean) => void = () => {};
        let signal: AbortSignal | undefined;
        const probe = vi.fn((given: AbortSignal) => {
            signal = given;
            return new Promise<boolean>((resolve) => (answer = resolve));
        });
        const store = createReachability({ probe });
        store.lost();
        store.retry();
        store.stop();
        expect(store.status).toBe('offline');
        expect(store.retryAt).toBeNull();
        expect(signal?.aborted).toBe(true);
        answer(true);
        await settle();
        expect(store.status).toBe('offline');
    });

    it('starts again after a stop, which is what StrictMode does to an effect', async () => {
        const probe = queuedProbe(false, true);
        const onRecover = vi.fn();
        // Held in state and driven by an effect: start on mount, stop on cleanup, twice.
        const store = createReachability({ probe, onRecover });
        store.start();
        store.stop();
        store.start();

        store.lost();
        expect(store.status).toBe('offline');
        await vi.advanceTimersByTimeAsync(3000);
        expect(probe).toHaveBeenCalledTimes(1);
        await settle();
        expect(store.retryAt! - Date.now()).toBe(6000);

        // Stopped while offline, nothing runs; started again, the wait it had is scheduled.
        store.stop();
        await vi.advanceTimersByTimeAsync(60_000);
        expect(probe).toHaveBeenCalledTimes(1);
        store.start();
        expect(store.retryAt! - Date.now()).toBe(6000);
        await vi.advanceTimersByTimeAsync(6000);
        await settle();
        expect(store.status).toBe('online');
        expect(onRecover).toHaveBeenCalledTimes(1);
    });

    it('answers lost and retry after a stop', async () => {
        const probe = queuedProbe(false);
        const store = createReachability({ probe });
        store.stop();
        store.lost();
        expect(store.status).toBe('offline');
        expect(store.retryAt! - Date.now()).toBe(3000);
        store.stop();
        store.retry();
        expect(probe).toHaveBeenCalledTimes(1);
        await settle();
        expect(store.status).toBe('offline');
    });

    it('counts a probe that never answers as failed, and hands it a signal that aborts', async () => {
        let signal: AbortSignal | undefined;
        let answer: (value: boolean) => void = () => {};
        const probe = vi.fn((given: AbortSignal) => {
            signal = given;
            return new Promise<boolean>((resolve) => (answer = resolve));
        });
        const store = createReachability({ probe });
        store.lost();
        await vi.advanceTimersByTimeAsync(3000);
        expect(store.status).toBe('checking');
        expect(signal?.aborted).toBe(false);

        await vi.advanceTimersByTimeAsync(9999);
        expect(store.status).toBe('checking');
        await vi.advanceTimersByTimeAsync(1);
        expect(signal?.aborted).toBe(true);
        expect(store.status).toBe('offline');
        expect(store.retryAt! - Date.now()).toBe(6000);

        // The answer that comes after the limit is not the store's any more.
        answer(true);
        await settle();
        expect(store.status).toBe('offline');
    });

    it('takes its own probe limit', async () => {
        const probe = vi.fn(() => new Promise<boolean>(() => {}));
        const store = createReachability({ probe, probeTimeoutMs: 500 });
        store.lost();
        await vi.advanceTimersByTimeAsync(3500);
        expect(store.status).toBe('offline');
    });

    it('keeps going when onRecover throws', async () => {
        const unhandled = vi.fn();
        process.on('unhandledRejection', unhandled);
        const listener = vi.fn();
        const store = createReachability({
            probe: queuedProbe(true),
            onRecover: () => {
                throw new Error('application bug');
            },
        });
        store.subscribe(listener);
        store.lost();
        store.retry();
        await settle();
        // An unhandled rejection is reported once the microtasks have drained.
        for (let turn = 0; turn < 3; turn++) await new Promise((r) => process.nextTick(r));
        process.off('unhandledRejection', unhandled);
        expect(store.status).toBe('online');
        expect(unhandled).not.toHaveBeenCalled();
    });

    it('never waits less than a floor, and takes the defaults for a delay that is no number', async () => {
        const zero = createReachability({ probe: queuedProbe(false, false), minDelayMs: 0 });
        zero.lost();
        expect(zero.retryAt! - Date.now()).toBe(100);
        await vi.advanceTimersByTimeAsync(100);
        await settle();
        expect(zero.retryAt! - Date.now()).toBe(200);

        const odd = createReachability({
            probe: queuedProbe(),
            minDelayMs: Number.NaN,
            maxDelayMs: Number.POSITIVE_INFINITY,
            probeTimeoutMs: Number.NaN,
        });
        odd.lost();
        expect(odd.retryAt! - Date.now()).toBe(3000);
    });

    it('tells its subscribers about every change, until they leave', async () => {
        const store = createReachability({ probe: queuedProbe(true) });
        const listener = vi.fn(() => store.status);
        const leave = store.subscribe(listener);

        store.lost();
        expect(listener).toHaveLastReturnedWith('offline');
        store.retry();
        expect(listener).toHaveLastReturnedWith('checking');
        await settle();
        expect(listener).toHaveLastReturnedWith('online');
        expect(listener).toHaveBeenCalledTimes(3);

        leave();
        store.lost();
        expect(listener).toHaveBeenCalledTimes(3);
    });

    it('keeps telling the others when a subscriber throws', () => {
        const store = createReachability({ probe: queuedProbe() });
        const after = vi.fn();
        store.subscribe(() => {
            throw new Error('listener bug');
        });
        store.subscribe(after);
        expect(() => store.lost()).not.toThrow();
        expect(after).toHaveBeenCalledTimes(1);
    });
});

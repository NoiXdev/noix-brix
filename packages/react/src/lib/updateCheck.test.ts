import { renderHook, act } from '@testing-library/react';
import { StrictMode, useSyncExternalStore } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UPDATE_POLL_MS, createUpdateCheck } from './updateCheck';

const OLD = { version: '1.0.0', commit: 'aaaaaaa' };
const NEW = { version: '1.0.0', commit: 'bbbbbbb' };
const NEWER = { version: '1.0.1', commit: 'ccccccc' };
const EVENT = 'chunk-gone';

const checks: Array<{ stop: () => void }> = [];

function make(options: Parameters<typeof createUpdateCheck>[0]) {
    const check = createUpdateCheck(options);
    checks.push(check);

    return check;
}

describe('createUpdateCheck', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => {
        checks.splice(0).forEach((check) => check.stop());
        vi.useRealTimers();
    });

    it('reports nothing while the deployed build is the running one', async () => {
        const check = make({ build: OLD, fetchVersion: async () => ({ ...OLD }) });

        await check.check();

        expect(check.available).toBe(false);
    });

    it('reports a newer deployed build, by commit or by version alone', async () => {
        const byCommit = make({ build: OLD, fetchVersion: async () => NEW });
        const byVersion = make({
            build: OLD,
            fetchVersion: async () => ({ ...OLD, version: '2.0.0' }),
        });

        await byCommit.check();
        await byVersion.check();

        expect(byCommit.available).toBe(true);
        expect(byVersion.available).toBe(true);
    });

    it('stays quiet about a build the reader waved away', async () => {
        const check = make({ build: OLD, fetchVersion: async () => NEW });
        await check.check();

        check.dismiss();
        await check.check();

        expect(check.available).toBe(false);
    });

    it('reports again when a different build is deployed after a dismissal', async () => {
        let deployed = NEW;
        const check = make({ build: OLD, fetchVersion: async () => deployed });
        await check.check();
        check.dismiss();

        deployed = NEWER;
        await check.check();

        expect(check.available).toBe(true);
    });

    it('reports nothing when the running build is null', async () => {
        const fetchVersion = vi.fn(async () => NEW);
        const check = make({ build: null, fetchVersion });

        check.start();
        await vi.advanceTimersByTimeAsync(UPDATE_POLL_MS * 2);
        document.dispatchEvent(new Event('visibilitychange'));
        await check.check();

        expect(fetchVersion).not.toHaveBeenCalled();
        expect(check.available).toBe(false);
    });

    it('survives a fetch that throws', async () => {
        const check = make({
            build: OLD,
            fetchVersion: async () => {
                throw new Error('offline');
            },
        });

        await expect(check.check()).resolves.toBeUndefined();

        expect(check.available).toBe(false);
    });

    it('survives a fetch that answers null', async () => {
        const check = make({ build: OLD, fetchVersion: async () => null });

        await check.check();

        expect(check.available).toBe(false);
    });

    it('polls on the interval, five minutes by default', async () => {
        const fetchVersion = vi.fn(async () => OLD);
        const check = make({ build: OLD, fetchVersion });

        check.start();
        expect(UPDATE_POLL_MS).toBe(300_000);
        await vi.advanceTimersByTimeAsync(UPDATE_POLL_MS - 1);
        expect(fetchVersion).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        expect(fetchVersion).toHaveBeenCalledTimes(1);
    });

    it('checks again when the tab becomes visible', async () => {
        const fetchVersion = vi.fn(async () => NEW);
        const check = make({ build: OLD, fetchVersion });
        check.start();

        document.dispatchEvent(new Event('visibilitychange'));
        await vi.advanceTimersByTimeAsync(0);

        expect(fetchVersion).toHaveBeenCalledTimes(1);
        expect(check.available).toBe(true);
    });

    it('listens for the chunk-load event only when one is named', () => {
        const named = make({ build: OLD, fetchVersion: async () => OLD, reloadEventName: EVENT });
        const unnamed = make({ build: OLD, fetchVersion: async () => OLD });

        unnamed.start();
        const first = new Event(EVENT, { cancelable: true });
        window.dispatchEvent(first);
        expect(first.defaultPrevented).toBe(false);
        expect(unnamed.available).toBe(false);

        named.start();
        const second = new Event(EVENT, { cancelable: true });
        window.dispatchEvent(second);
        expect(second.defaultPrevented).toBe(true);
        expect(named.available).toBe(true);
        expect(unnamed.available).toBe(false);
    });

    it('stops the interval and both listeners on stop()', async () => {
        const fetchVersion = vi.fn(async () => OLD);
        const check = make({
            build: OLD,
            fetchVersion,
            reloadEventName: EVENT,
        });

        check.start();
        check.stop();
        await vi.advanceTimersByTimeAsync(UPDATE_POLL_MS * 2);
        document.dispatchEvent(new Event('visibilitychange'));
        const event = new Event(EVENT, { cancelable: true });
        window.dispatchEvent(event);

        expect(fetchVersion).not.toHaveBeenCalled();
        expect(event.defaultPrevented).toBe(false);
        expect(check.available).toBe(false);
    });

    it('tells a subscriber when availability changes, and only then', async () => {
        const check = make({ build: OLD, fetchVersion: async () => NEW });
        const listener = vi.fn();
        check.subscribe(listener);

        await check.check();
        expect(listener).toHaveBeenCalledTimes(1);

        // The same answer again is not a change: a ref does not trigger on the value it holds.
        await check.check();
        expect(listener).toHaveBeenCalledTimes(1);

        check.dismiss();
        expect(listener).toHaveBeenCalledTimes(2);
        check.dismiss();
        expect(listener).toHaveBeenCalledTimes(2);
    });

    it('stops telling a subscriber that has unsubscribed', async () => {
        const check = make({ build: OLD, fetchVersion: async () => NEW });
        const listener = vi.fn();
        const unsubscribe = check.subscribe(listener);

        unsubscribe();
        await check.check();

        expect(listener).not.toHaveBeenCalled();
        expect(check.available).toBe(true);
    });

    it('reads available as a plain getter that follows the store', async () => {
        const check = make({ build: OLD, fetchVersion: async () => NEW });
        expect(check.available).toBe(false);

        await check.check();

        expect(check.available).toBe(true);
    });

    it('tells a subscriber about a chunk-load error', () => {
        const check = make({ build: OLD, fetchVersion: async () => OLD, reloadEventName: EVENT });
        const listener = vi.fn();
        check.subscribe(listener);
        check.start();

        window.dispatchEvent(new Event(EVENT, { cancelable: true }));

        expect(listener).toHaveBeenCalledTimes(1);
        expect(check.available).toBe(true);
    });

    it('reads through useSyncExternalStore under StrictMode, through check() and dismiss()', async () => {
        const check = make({ build: OLD, fetchVersion: async () => NEW });
        const { result } = renderHook(
            () => useSyncExternalStore(check.subscribe, () => check.available),
            { wrapper: StrictMode },
        );
        expect(result.current).toBe(false);

        await act(async () => {
            await check.check();
        });
        expect(result.current).toBe(true);

        act(() => check.dismiss());
        expect(result.current).toBe(false);
    });
});

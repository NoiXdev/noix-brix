import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TOAST_CLOCK_MAX_MS, startToastClock, toastClockLength } from './toastClock';
import type { ToastItem } from './toast';
import { TOAST_WARNING_MS } from './toast';

const item = (change: Partial<Pick<ToastItem, 'kind' | 'link' | 'duration'>> = {}) => ({
    kind: 'success' as ToastItem['kind'],
    link: null,
    duration: undefined,
    ...change,
});

describe('toastClockLength', () => {
    it('gives a link-free success the host duration, and nothing without one', () => {
        expect(toastClockLength(item(), 6_000)).toBe(6_000);
        expect(toastClockLength(item(), null)).toBeNull();
    });

    it('gives an error and a success with a link no clock unless the toast names one', () => {
        expect(toastClockLength(item({ kind: 'error' }), 6_000)).toBeNull();
        expect(toastClockLength(item({ link: { to: '/jobs/4417' } }), 6_000)).toBeNull();
        expect(toastClockLength(item({ kind: 'error', duration: 3_000 }), 6_000)).toBe(3_000);
        expect(toastClockLength(item({ link: { to: '/jobs/4417' }, duration: 2_000 }), 6_000)).toBe(
            2_000,
        );
    });

    it('lets a toast keep its own duration when the host has none, and switch it off with null', () => {
        expect(toastClockLength(item({ duration: 1_000 }), null)).toBe(1_000);
        expect(toastClockLength(item({ duration: null }), 6_000)).toBeNull();
    });

    it('never gives a task a clock, whatever it names', () => {
        expect(toastClockLength(item({ kind: 'task' }), 6_000)).toBeNull();
        expect(toastClockLength(item({ kind: 'task', duration: 3_000 }), 6_000)).toBeNull();
    });

    it.each([
        ['Infinity', Number.POSITIVE_INFINITY],
        ['NaN', Number.NaN],
        ['0', 0],
        ['a negative', -1],
    ])('reads %s as no clock, from the toast and from the host', (_name, ms) => {
        expect(toastClockLength(item({ duration: ms }), 6_000)).toBeNull();
        expect(toastClockLength(item(), ms)).toBeNull();
    });

    it('caps a finite duration at the longest delay a timer takes', () => {
        expect(TOAST_CLOCK_MAX_MS).toBe(2 ** 31 - 1);
        expect(toastClockLength(item({ duration: 2 ** 31 }), 6_000)).toBe(TOAST_CLOCK_MAX_MS);
        expect(toastClockLength(item(), 2 ** 31)).toBe(TOAST_CLOCK_MAX_MS);
        expect(toastClockLength(item({ duration: TOAST_CLOCK_MAX_MS }), 6_000)).toBe(
            TOAST_CLOCK_MAX_MS,
        );
    });
});

describe('startToastClock', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('runs at once with no cause and ends once, after its length', () => {
        const onEnd = vi.fn();
        const clock = startToastClock(6_000, onEnd);
        expect(clock.held).toBe(false);

        vi.advanceTimersByTime(5_999);
        expect(onEnd).not.toHaveBeenCalled();
        expect(clock.remaining()).toBe(1);
        expect(clock.elapsed()).toBe(5_999);
        vi.advanceTimersByTime(1);
        expect(onEnd).toHaveBeenCalledTimes(1);
        expect(clock.ended).toBe(true);
        vi.advanceTimersByTime(60_000);
        expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('keeps its remainder across a hold, never the full length again', () => {
        const onEnd = vi.fn();
        const clock = startToastClock(6_000, onEnd);
        vi.advanceTimersByTime(2_000);

        clock.hold('pointer');
        vi.advanceTimersByTime(60_000);
        expect(onEnd).not.toHaveBeenCalled();
        expect(clock.remaining()).toBe(4_000);
        expect(vi.getTimerCount()).toBe(0);

        clock.release('pointer');
        vi.advanceTimersByTime(3_999);
        expect(onEnd).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(onEnd).toHaveBeenCalledTimes(1);
    });

    // Review Focus 2, at the clock: two causes, and only the release of the last one runs it.
    it('runs only when every cause is released, in either order', () => {
        const onEnd = vi.fn();
        const clock = startToastClock(6_000, onEnd);
        vi.advanceTimersByTime(1_000);
        clock.hold('pointer');
        clock.hold('window');

        clock.release('pointer');
        expect(clock.held).toBe(true);
        vi.advanceTimersByTime(60_000);
        clock.hold('pointer');
        clock.release('window');
        vi.advanceTimersByTime(60_000);
        expect(onEnd).not.toHaveBeenCalled();

        clock.release('pointer');
        expect(clock.held).toBe(false);
        vi.advanceTimersByTime(4_999);
        expect(onEnd).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('counts nothing: a cause held twice is released once, and an absent one changes nothing', () => {
        const onEnd = vi.fn();
        const clock = startToastClock(1_000, onEnd);
        clock.hold('focus');
        clock.hold('focus');
        clock.release('pointer');
        expect(clock.held).toBe(true);
        clock.release('focus');
        vi.advanceTimersByTime(1_000);
        expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('starts held by the causes it is given', () => {
        const onEnd = vi.fn();
        const clock = startToastClock(1_000, onEnd, ['window']);
        expect(clock.held).toBe(true);
        expect(vi.getTimerCount()).toBe(0);
        vi.advanceTimersByTime(10_000);
        expect(clock.remaining()).toBe(1_000);

        clock.release('window');
        vi.advanceTimersByTime(1_000);
        expect(onEnd).toHaveBeenCalledTimes(1);
    });

    it('never ends after it is stopped, and a release does not start it again', () => {
        const onEnd = vi.fn();
        const clock = startToastClock(1_000, onEnd);
        clock.hold('pointer');
        clock.stop();
        clock.release('pointer');
        vi.advanceTimersByTime(10_000);
        expect(onEnd).not.toHaveBeenCalled();
        expect(clock.ended).toBe(true);
        expect(vi.getTimerCount()).toBe(0);
    });

    // A wall clock can be stepped back (a time sync, a hand); the monotonic one cannot.
    it('reads elapsed time from the monotonic clock, not the wall clock', () => {
        const clock = startToastClock(6_000, () => {});
        vi.advanceTimersByTime(2_000);
        vi.setSystemTime(Date.now() - 3_600_000);
        clock.hold('pointer');
        expect(clock.remaining()).toBe(4_000);
    });
});

describe('toastClockLength for a warning and a neutral toast', () => {
    it('gives a warning ten seconds of its own, whatever the host says', () => {
        expect(TOAST_WARNING_MS).toBe(10_000);
        expect(toastClockLength(item({ kind: 'warning' }), 6_000)).toBe(TOAST_WARNING_MS);
        expect(toastClockLength(item({ kind: 'warning' }), null)).toBe(TOAST_WARNING_MS);
    });

    it('keeps a warning until closed with null, and takes a duration it names', () => {
        expect(toastClockLength(item({ kind: 'warning', duration: null }), 6_000)).toBeNull();
        expect(toastClockLength(item({ kind: 'warning', duration: 3_000 }), 6_000)).toBe(3_000);
    });

    it('gives a neutral toast the host duration, as a success, and none without one', () => {
        expect(toastClockLength(item({ kind: 'neutral' }), 6_000)).toBe(6_000);
        expect(toastClockLength(item({ kind: 'neutral' }), null)).toBeNull();
        expect(toastClockLength(item({ kind: 'neutral', duration: null }), 6_000)).toBeNull();
        expect(toastClockLength(item({ kind: 'neutral', duration: 2_000 }), null)).toBe(2_000);
    });
});

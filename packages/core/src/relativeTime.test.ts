import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    formatRelativeTime,
    relativeTimeCadenceMs,
    relativeTimeRefreshMs,
    subscribeRelativeTimeClock,
} from './relativeTime';
import { resetRelativeTimeClock } from './relativeTimeClock';

const NOW = Date.UTC(2026, 11, 9, 12, 0, 0);
const MIN = 60_000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const words = (offset: number, extra: Record<string, unknown> = {}) =>
    formatRelativeTime(NOW + offset, { now: NOW, locale: 'en', ...extra });

afterEach(() => {
    resetRelativeTimeClock();
    vi.useRealTimers();
});

describe('formatRelativeTime', () => {
    it('words a past time in units of elapsed time', () => {
        expect(words(-5 * MIN)?.text).toBe('5 min. ago');
        expect(words(-3 * HOUR)?.text).toBe('3 hr. ago');
        expect(words(-DAY)?.text).toBe('yesterday');
        expect(words(-17 * HOUR)?.text).toBe('17 hr. ago');
    });

    it('words a future time', () => {
        expect(words(2 * HOUR)?.text).toBe('in 2 hr.');
        expect(words(DAY)?.text).toBe('tomorrow');
    });

    it('crosses zero through now', () => {
        expect(words(-30_000)?.text).toBe('now');
        expect(words(0)?.text).toBe('now');
        expect(words(30_000)?.text).toBe('now');
        expect(words(-MIN)?.text).toBe('1 min. ago');
        expect(words(MIN)?.text).toBe('in 1 min.');
    });

    it('uses months and years once days run out', () => {
        expect(words(-45 * DAY)?.text).toBe('last mo.');
        expect(words(-100 * DAY)?.text).toBe('3 mo. ago');
        expect(words(-400 * DAY)?.text).toBe('last yr.');
        expect(words(-800 * DAY)?.text).toBe('2 yr. ago');
    });

    it('stays relative for ever without a threshold', () => {
        const result = words(-3 * 365 * DAY);
        expect(result?.text).toBe('3 yr. ago');
        expect(result?.absolute).toBe(false);
    });

    it('switches to the date past absoluteAfter, past and future', () => {
        const limit = 7 * DAY;
        expect(words(-6 * DAY, { absoluteAfter: limit })?.absolute).toBe(false);
        const past = words(-8 * DAY, { absoluteAfter: limit });
        expect(past?.absolute).toBe(true);
        expect(past?.text).toBe('Dec 1, 2026');
        const future = words(8 * DAY, { absoluteAfter: limit, timeZone: 'UTC' });
        expect(future?.absolute).toBe(true);
        expect(future?.text).toBe('Dec 17, 2026');
    });

    it('words in the given locale', () => {
        expect(words(-5 * MIN, { locale: 'de' })?.text).toContain('vor');
    });

    it('prints the exact time in the given time zone', () => {
        const at = Date.UTC(2026, 11, 9, 23, 30);
        const berlin = formatRelativeTime(at, { now: at, locale: 'en', timeZone: 'Europe/Berlin' });
        const utc = formatRelativeTime(at, { now: at, locale: 'en', timeZone: 'UTC' });
        expect(berlin?.exact).toContain('December 10, 2026');
        expect(utc?.exact).toContain('December 9, 2026');
    });

    it('gives the machine value as an ISO string', () => {
        expect(words(0)?.iso).toBe('2026-12-09T12:00:00.000Z');
    });

    it('falls back on an unknown locale or time zone', () => {
        expect(() => words(-MIN, { locale: 'not a locale!!' })).not.toThrow();
        expect(words(-MIN, { locale: 'not a locale!!' })).not.toBeNull();
        const zone = words(-8 * DAY, { timeZone: 'Mars/Olympus', absoluteAfter: DAY });
        expect(zone).not.toBeNull();
        expect(zone?.exact).toContain('2026');
    });

    it('reads a string and a Date', () => {
        expect(formatRelativeTime('2026-12-09T11:55:00Z', { now: NOW, locale: 'en' })?.text).toBe(
            '5 min. ago',
        );
        expect(formatRelativeTime(new Date(NOW - 5 * MIN), { now: NOW, locale: 'en' })?.text).toBe(
            '5 min. ago',
        );
    });

    it('returns null for a value that is not a time', () => {
        expect(formatRelativeTime('soon', { now: NOW })).toBeNull();
        expect(formatRelativeTime(Number.NaN, { now: NOW })).toBeNull();
        expect(formatRelativeTime(new Date('x'), { now: NOW })).toBeNull();
        expect(formatRelativeTime(Infinity, { now: NOW })).toBeNull();
    });
});

describe('relativeTimeRefreshMs', () => {
    it('refreshes every 10 s, then each minute, then each hour', () => {
        expect(relativeTimeRefreshMs(-5_000)).toBe(10_000);
        expect(relativeTimeRefreshMs(5_000)).toBe(10_000);
        expect(relativeTimeRefreshMs(-5 * MIN)).toBe(MIN);
        expect(relativeTimeRefreshMs(-30 * MIN)).toBe(MIN);
        expect(relativeTimeRefreshMs(-3 * HOUR)).toBe(HOUR);
        expect(relativeTimeRefreshMs(-5 * DAY)).toBe(HOUR);
    });

    it('never outwaits the unit on screen when a future time approaches', () => {
        // 61 min ahead reads "in 1 hr."; it reads "in 59 min." one minute later.
        expect(relativeTimeRefreshMs(61 * MIN)).toBe(MIN + 1);
        // 61 s ahead reads "in 1 min."; under a minute it reads "now".
        expect(relativeTimeRefreshMs(61_000)).toBe(1_001);
        // 24 h 30 min ahead reads "tomorrow"; half an hour and a ms later it reads "in 24 hr.".
        expect(relativeTimeRefreshMs(24 * HOUR + 30 * MIN)).toBe(30 * MIN + 1);
    });

    it('never outwaits the unit on screen when a past time crosses a boundary', () => {
        // 59 min 30 s ago reads "59 min. ago"; in 30 s it reads "1 hr. ago".
        expect(relativeTimeRefreshMs(-(59 * MIN + 30_000))).toBe(30_000);
        // 55 s ago reads "now"; in 5 s it reads "1 min. ago".
        expect(relativeTimeRefreshMs(-55_000)).toBe(5_000);
    });

    it('is the text of the next tick: what it waits for has changed by then', () => {
        for (const offset of [
            -(59 * MIN + 30_000),
            -55_000,
            61 * MIN,
            61_000,
            24 * HOUR + 30 * MIN,
        ]) {
            const wait = relativeTimeRefreshMs(offset);
            expect(words(offset - wait)?.text).not.toBe(words(offset)?.text);
        }
    });
});

describe('subscribeRelativeTimeClock', () => {
    it('shares one timer between subscribers', () => {
        vi.useFakeTimers();
        const slow = vi.fn();
        const fast = vi.fn();
        const stopSlow = subscribeRelativeTimeClock(60_000, slow);
        expect(vi.getTimerCount()).toBe(1);
        const stopFast = subscribeRelativeTimeClock(10_000, fast);
        expect(vi.getTimerCount()).toBe(1);

        vi.advanceTimersByTime(10_000);
        expect(fast).toHaveBeenCalledTimes(1);
        expect(slow).toHaveBeenCalledTimes(1);
        expect(fast.mock.calls[0]![0]).toBe(slow.mock.calls[0]![0]);

        stopFast();
        expect(vi.getTimerCount()).toBe(1);
        stopSlow();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('slows down again when the fast subscriber leaves', () => {
        vi.useFakeTimers();
        const slow = vi.fn();
        subscribeRelativeTimeClock(60_000, slow);
        const stopFast = subscribeRelativeTimeClock(10_000, () => {});
        stopFast();
        vi.advanceTimersByTime(59_999);
        expect(slow).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(slow).toHaveBeenCalledTimes(1);
    });

    it('stops calling a listener once it has left, and leaving twice is harmless', () => {
        vi.useFakeTimers();
        const listener = vi.fn();
        const stop = subscribeRelativeTimeClock(1_000, listener);
        stop();
        stop();
        vi.advanceTimersByTime(5_000);
        expect(listener).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
    });

    it('reads again when a hidden tab becomes visible, and leaves the document with the last subscriber', () => {
        vi.useFakeTimers();
        const listener = vi.fn();
        const stop = subscribeRelativeTimeClock(60_000, listener);
        document.dispatchEvent(new Event('visibilitychange'));
        expect(listener).toHaveBeenCalledTimes(1);
        stop();
        document.dispatchEvent(new Event('visibilitychange'));
        expect(listener).toHaveBeenCalledTimes(1);
    });

    it('clamps an every that is not a usable delay', () => {
        vi.useFakeTimers();
        const listener = vi.fn();
        const stop = subscribeRelativeTimeClock(Number.NaN, listener);
        vi.advanceTimersByTime(500);
        expect(listener).not.toHaveBeenCalled();
        stop();
        const stopBig = subscribeRelativeTimeClock(2 ** 40, listener);
        vi.advanceTimersByTime(1000);
        expect(listener).not.toHaveBeenCalled();
        stopBig();
        const stopNeg = subscribeRelativeTimeClock(-5, listener);
        vi.advanceTimersByTime(1);
        expect(listener).toHaveBeenCalledTimes(1);
        stopNeg();
    });

    it('arms for the earliest moment a subscriber says its text changes, never under a second', () => {
        vi.useFakeTimers();
        const listener = vi.fn();
        const stop = subscribeRelativeTimeClock(60_000, listener, () => 5_000);
        vi.advanceTimersByTime(4_999);
        expect(listener).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(listener).toHaveBeenCalledTimes(1);
        stop();
        const quick = vi.fn();
        const stopQuick = subscribeRelativeTimeClock(60_000, quick, () => 20);
        vi.advanceTimersByTime(999);
        expect(quick).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(quick).toHaveBeenCalledTimes(1);
        stopQuick();
    });

    it('asks again after each tick, so the wait follows the clock without a new subscription', () => {
        vi.useFakeTimers();
        const waits = [3_000, 7_000];
        const wait = vi.fn(() => waits.shift() ?? 60_000);
        const listener = vi.fn();
        const stop = subscribeRelativeTimeClock(60_000, listener, wait);
        vi.advanceTimersByTime(3_000);
        expect(listener).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(6_999);
        expect(listener).toHaveBeenCalledTimes(1);
        vi.advanceTimersByTime(1);
        expect(listener).toHaveBeenCalledTimes(2);
        stop();
    });

    it('does not restart the timer for a subscriber that has not changed', () => {
        vi.useFakeTimers();
        const spy = vi.spyOn(globalThis, 'setTimeout');
        const stop = subscribeRelativeTimeClock(
            10_000,
            () => {},
            () => 10_000,
        );
        vi.advanceTimersByTime(10_000);
        // One arm to start and one after the tick, and nothing else.
        expect(spy).toHaveBeenCalledTimes(2);
        stop();
        spy.mockRestore();
    });
});

describe('relativeTimeCadenceMs', () => {
    it('takes only three values, whatever the distance', () => {
        expect(relativeTimeCadenceMs(-5_000)).toBe(10_000);
        expect(relativeTimeCadenceMs(61_000)).toBe(60_000);
        expect(relativeTimeCadenceMs(-310_001)).toBe(60_000);
        expect(relativeTimeCadenceMs(-310_000)).toBe(60_000);
        expect(relativeTimeCadenceMs(-10_801_234)).toBe(3_600_000);
    });
});

import { describe, expect, it } from 'vitest';
import { formatTimerElapsed, timerElapsedMs } from './timerClock';

const NOW = 1_000_000_000_000;

describe('timerElapsedMs', () => {
    it('running adds the span since startedAt to elapsed', () => {
        expect(
            timerElapsedMs({ state: 'running', startedAt: NOW - 5_000, elapsed: 10_000, now: NOW }),
        ).toBe(15_000);
        expect(
            timerElapsedMs({
                state: 'running',
                startedAt: new Date(NOW - 2_000),
                elapsed: 0,
                now: NOW,
            }),
        ).toBe(2_000);
    });

    it('paused shows elapsed', () => {
        expect(
            timerElapsedMs({ state: 'paused', startedAt: NOW - 5_000, elapsed: 10_000, now: NOW }),
        ).toBe(10_000);
    });

    it('idle shows zero', () => {
        expect(
            timerElapsedMs({ state: 'idle', startedAt: NOW - 5_000, elapsed: 10_000, now: NOW }),
        ).toBe(0);
    });

    it('a startedAt in the future clamps to zero', () => {
        expect(
            timerElapsedMs({ state: 'running', startedAt: NOW + 60_000, elapsed: 0, now: NOW }),
        ).toBe(0);
        // The span never subtracts from the time of earlier spans.
        expect(
            timerElapsedMs({ state: 'running', startedAt: NOW + 60_000, elapsed: 4_000, now: NOW }),
        ).toBe(4_000);
        expect(timerElapsedMs({ state: 'paused', elapsed: -5, now: NOW })).toBe(0);
    });

    it('a non-finite startedAt counts as now', () => {
        for (const startedAt of [undefined, Number.NaN, Infinity, new Date(Number.NaN)]) {
            expect(timerElapsedMs({ state: 'running', startedAt, elapsed: 3_000, now: NOW })).toBe(
                3_000,
            );
        }
    });
});

describe('formatTimerElapsed', () => {
    it('formats h:mm:ss and h:mm', () => {
        expect(formatTimerElapsed(5_047_000, 'seconds')).toBe('1:24:07');
        expect(formatTimerElapsed(5_047_000, 'minutes')).toBe('1:24');
        expect(formatTimerElapsed(7_000, 'seconds')).toBe('0:00:07');
        expect(formatTimerElapsed(7_000, 'minutes')).toBe('0:00');
        expect(formatTimerElapsed(0, 'seconds')).toBe('0:00:00');
    });

    it('prints 100 hours and more in full', () => {
        expect(formatTimerElapsed((123 * 3600 + 4 * 60 + 5) * 1000, 'seconds')).toBe('123:04:05');
        expect(formatTimerElapsed((123 * 3600 + 4 * 60 + 5) * 1000, 'minutes')).toBe('123:04');
    });

    it('floors and never rounds up', () => {
        expect(formatTimerElapsed(59_999, 'seconds')).toBe('0:00:59');
        expect(formatTimerElapsed(59_999, 'minutes')).toBe('0:00');
        expect(formatTimerElapsed(3_599_999, 'minutes')).toBe('0:59');
    });

    it('prints zero for a negative or non-finite value', () => {
        expect(formatTimerElapsed(-1_000, 'seconds')).toBe('0:00:00');
        expect(formatTimerElapsed(Number.NaN, 'minutes')).toBe('0:00');
    });
});

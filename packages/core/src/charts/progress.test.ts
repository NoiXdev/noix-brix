import { describe, expect, it } from 'vitest';
import { announceDue, progressPercent, PROGRESS_ANNOUNCE_INTERVAL } from './progress';
import { PROGRESS_BAR_LABELS } from '../labels/progress-bar';

describe('progressPercent', () => {
    it.each([
        [null, undefined, null],
        [undefined, undefined, null],
        [31, 100, 31],
        [9.6, 31, 31],
        [0, 100, 0],
        [-5, 100, 0],
        [150, 100, 100],
        [5, 0, 0],
        [5, -1, 0],
        [Number.NaN, 100, 0],
        [Number.POSITIVE_INFINITY, 100, 0],
        [18, 52, 35],
    ])('reads %s of %s as %s', (value, max, expected) => {
        expect(progressPercent(value, max)).toBe(expected);
    });

    it('takes 100 as max by default', () => {
        expect(progressPercent(42)).toBe(42);
    });
});

describe('announceDue', () => {
    it.each([
        [0, 24, null, 0, null],
        [0, 25, null, 0, 'quarter'],
        [25, 49, 0, 20_000, null],
        [25, 50, 0, 9_999, null],
        [25, 50, 0, 10_000, 'quarter'],
        [25, 80, 0, 10_000, 'quarter'],
        [75, 99, 0, 99_999, null],
        [75, 100, 0, 1, 'done'],
        [100, 100, 0, 99_999, null],
        [50, null, 0, 99_999, null],
    ] as const)('from %s to %s (last at %s, now %s) is %s', (previous, next, lastAt, now, due) => {
        expect(announceDue(previous, next, lastAt, now)).toBe(due);
    });

    it('waits ten seconds between quarters', () => {
        expect(PROGRESS_ANNOUNCE_INTERVAL).toBe(10_000);
    });
});

describe('PROGRESS_BAR_LABELS', () => {
    it('holds the two announcements with their English defaults, frozen', () => {
        expect(PROGRESS_BAR_LABELS).toEqual({
            progressBarAnnounce: '{label}: {readout}',
            progressBarDone: '{label}: done',
        });
        expect(Object.isFrozen(PROGRESS_BAR_LABELS)).toBe(true);
    });
});

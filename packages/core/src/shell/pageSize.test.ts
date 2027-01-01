import { describe, expect, it } from 'vitest';
import { asPageSize, DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, SHOW_ALL_LIMIT } from './pageSize';

describe('pageSize', () => {
    it('exposes the allowed sizes, the default and the show-all limit', () => {
        expect(PAGE_SIZE_OPTIONS).toEqual([10, 15, 20, 25, 30, 40, 50]);
        expect(DEFAULT_PAGE_SIZE).toBe(25);
        expect(SHOW_ALL_LIMIT).toBe(500);
    });

    it('keeps an allowed size', () => {
        expect(asPageSize(40)).toBe(40);
    });

    it('reads an unknown size as the default', () => {
        expect(asPageSize(35)).toBe(25);
    });

    it('accepts a numeric string, since the API may hand one back', () => {
        expect(asPageSize('40')).toBe(40);
    });

    it('reads a missing value as the default', () => {
        expect(asPageSize(undefined)).toBe(25);
        expect(asPageSize(null)).toBe(25);
    });

    it('never treats "all" (500) as a stored size', () => {
        expect(asPageSize(500)).toBe(25);
    });

    it('reads a blank string as the default', () => {
        expect(asPageSize('')).toBe(25);
        expect(asPageSize('  ')).toBe(25);
    });

    it('does not accept a size that only looks like an allowed one', () => {
        expect(asPageSize('40px')).toBe(25);
        expect(asPageSize(40.5)).toBe(25);
        expect(asPageSize(Number.NaN)).toBe(25);
    });
});

import { describe, expect, it } from 'vitest';
import { leadingIndexes, meterShares, readMeter } from './meter';
import { segmentShares } from './segmentShares';

describe('meterShares', () => {
    it('meterShares without outOf is segmentShares', () => {
        expect(meterShares([41, 27, 15, 4])).toEqual([471, 310, 173, 46]);
        expect(meterShares([41, 27, 15, 4])).toEqual(segmentShares([41, 27, 15, 4]));
        expect(meterShares([0, 0, 0])).toEqual([0, 0, 0]);
        expect(meterShares([])).toEqual([]);
    });

    it('meterShares with outOf takes each value on its own', () => {
        expect(meterShares([52, 38, 17, 6], 64)).toEqual([813, 594, 266, 94]);
        expect(meterShares([14], 40)).toEqual([350]);
        expect(meterShares([44], 40)).toEqual([1100]);
        expect(meterShares([20], 20)).toEqual([1000]);
    });

    it('meterShares never writes 0 for a value above 0', () => {
        expect(meterShares([1], 400)).toEqual([3]);
        expect(meterShares([1], 100000)).toEqual([1]);
        expect(meterShares([0], 12)).toEqual([0]);
    });

    it('meterShares reads a negative or non-finite value as 0', () => {
        expect(meterShares([-3, NaN, Infinity], 10)).toEqual([0, 0, 0]);
    });

    it('meterShares writes no share for an outOf of 0 or below', () => {
        expect(meterShares([5], 0)).toEqual([null]);
        expect(meterShares([5], -1)).toEqual([null]);
        expect(meterShares([5], NaN)).toEqual([null]);
    });
});

describe('leadingIndexes', () => {
    it('leadingIndexes', () => {
        expect(leadingIndexes([41, 27, 15, 4])).toEqual([0]);
        expect(leadingIndexes([12, 12, 5])).toEqual([0, 1]);
        expect(leadingIndexes([0, 0, 0])).toEqual([]);
        expect(leadingIndexes([NaN, 3, -9])).toEqual([1]);
        expect(leadingIndexes([])).toEqual([]);
    });
});

describe('readMeter', () => {
    it('readMeter writes the value and the share in the locale', () => {
        expect(readMeter({ value: 14, max: 40, share: 350, locale: 'en' })).toEqual({
            value: 14,
            max: 40,
            now: 14,
            rangeMax: 40,
            width: 35,
            drawn: true,
            valueText: '14',
            shareText: '35%',
        });
        const german = readMeter({ value: 1234.5, max: 5000, share: 247, locale: 'de' });
        expect(german.valueText).toBe(new Intl.NumberFormat('de').format(1234.5));
        expect(german.valueText).toBe('1.234,5');
        expect(german.shareText).toBe(
            new Intl.NumberFormat('de', { style: 'percent', maximumFractionDigits: 1 }).format(
                0.247,
            ),
        );
        expect(german.shareText?.startsWith('24,7')).toBe(true);
    });

    it('readMeter clamps now and caps the width above the maximum', () => {
        const reading = readMeter({ value: 44, max: 40, share: 1100, unit: 'h', locale: 'en' });
        expect(reading.now).toBe(40);
        expect(reading.width).toBe(100);
        expect(reading.valueText).toBe('44\u00a0h');
        expect(reading.shareText).toBe('110%');
    });

    it('readMeter at 0 draws nothing', () => {
        const reading = readMeter({ value: 0, max: 12, share: 0, locale: 'en' });
        expect(reading.drawn).toBe(false);
        expect(reading.width).toBe(0);
        expect(reading.shareText).toBe('0%');
    });

    it('readMeter with a maximum of 0 writes no share', () => {
        expect(readMeter({ value: 5, max: 0, share: null, locale: 'en' })).toEqual({
            value: 5,
            max: 0,
            now: 0,
            rangeMax: 1,
            width: 0,
            drawn: false,
            valueText: '5',
            shareText: null,
        });
    });

    it("readMeter takes the caller's format and keeps the unit after it", () => {
        const formatted = readMeter({
            value: 14,
            max: 40,
            share: 350,
            format: (value) => `${value} of 40`,
            locale: 'en',
        });
        expect(formatted.valueText).toBe('14 of 40');
        const unit = readMeter({ value: 3.2, max: 5, share: 640, unit: 'GB', locale: 'en' });
        expect(unit.valueText).toBe('3.2\u00a0GB');
    });

    it('readMeter makes one value format per locale and still follows the locale', () => {
        const Real = Intl.NumberFormat;
        let made = 0;
        class Counting extends Real {
            constructor(...args: ConstructorParameters<typeof Real>) {
                super(...args);
                made += 1;
            }
        }
        Intl.NumberFormat = Counting as typeof Intl.NumberFormat;
        try {
            for (let at = 0; at < 5; at += 1) {
                readMeter({ value: at, max: 10, share: null, locale: 'fr-CA' });
            }
            expect(made).toBe(1);
        } finally {
            Intl.NumberFormat = Real;
        }
        expect(readMeter({ value: 1234.5, max: 1, share: null, locale: 'de' }).valueText).toBe(
            '1.234,5',
        );
        expect(readMeter({ value: 1234.5, max: 1, share: null, locale: 'en' }).valueText).toBe(
            '1,234.5',
        );
    });

    it('readMeter reads a negative or non-finite value as 0', () => {
        for (const value of [-3, NaN]) {
            const reading = readMeter({ value, max: 10, share: 0, locale: 'en' });
            expect(reading.value).toBe(0);
            expect(reading.valueText).toBe('0');
        }
    });
});

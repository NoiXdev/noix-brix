import { describe, expect, it } from 'vitest';
import {
    SLIDER_MAX_TICKS,
    sliderBoundsCovered,
    sliderDrawnValues,
    sliderPosition,
    sliderRangeRequest,
    sliderRangeText,
    sliderTicks,
    placeRangeThumb,
    sliderCaptionPlace,
    sliderPlaces,
    writeSliderNumber,
    parseSliderNumber,
    snapSliderValue,
    sliderFieldChars,
} from '../index';

describe('sliderDrawnValues', () => {
    it('clamps one value into the bounds', () => {
        expect(sliderDrawnValues(120, 0, 100)).toEqual([100]);
        expect(sliderDrawnValues(-4, 0, 100)).toEqual([0]);
        expect(sliderDrawnValues(30, 0, 100)).toEqual([30]);
    });

    it('clamps a range and puts its ends in order', () => {
        expect(sliderDrawnValues([40, 10], 0, 100)).toEqual([10, 40]);
        expect(sliderDrawnValues([-5, 140], 0, 100)).toEqual([0, 100]);
    });

    it('draws a value that is not a number at the lower bound', () => {
        expect(sliderDrawnValues(Number.NaN, 10, 20)).toEqual([10]);
    });
});

describe('sliderPosition', () => {
    it('is the share of the way from min to max, clamped', () => {
        expect(sliderPosition(1, 1, 24)).toBe(0);
        expect(sliderPosition(24, 1, 24)).toBe(1);
        expect(sliderPosition(30, 0, 100)).toBeCloseTo(0.3);
        expect(sliderPosition(130, 0, 100)).toBe(1);
        expect(sliderPosition(5, 5, 5)).toBe(0);
    });
});

describe('sliderTicks', () => {
    it('gives every stop, ends included', () => {
        expect(sliderTicks(0, 50, 5)).toEqual([0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50]);
    });

    it('gives none above the most stops ticks can show apart', () => {
        expect(SLIDER_MAX_TICKS).toBe(21);
        expect(sliderTicks(0, 20, 1)).toHaveLength(21);
        expect(sliderTicks(0, 21, 1)).toEqual([]);
    });

    it('keeps decimal steps exact and gives none for a step that is not positive', () => {
        expect(sliderTicks(0, 0.5, 0.1)).toEqual([0, 0.1, 0.2, 0.3, 0.4, 0.5]);
        expect(sliderTicks(0, 10, 0)).toEqual([]);
        expect(sliderTicks(10, 0, 1)).toEqual([]);
    });
});

describe('sliderRangeText', () => {
    it('writes one unit after an en dash with spaces', () => {
        expect(sliderRangeText('10 days', '40 days')).toBe('10 – 40 days');
        expect(sliderRangeText('10 MB', '500 MB')).toBe('10 – 500 MB');
        expect(sliderRangeText('30 days', '30 days')).toBe('30 – 30 days');
        expect(sliderRangeText('1 000 MB', '2 000 MB')).toBe('1 000 – 2 000 MB');
    });

    it('keeps both texts whole where they share no unit', () => {
        expect(sliderRangeText('1 month', '24 months')).toBe('1 month – 24 months');
        expect(sliderRangeText('$10', '$40')).toBe('$10 – $40');
        expect(sliderRangeText('10', '40')).toBe('10 – 40');
    });
});

describe('placeRangeThumb', () => {
    it('moves a thumb up to the other and never past it', () => {
        expect(placeRangeThumb([10, 40], 0, 25)).toEqual([25, 40]);
        expect(placeRangeThumb([10, 40], 0, 55)).toEqual([40, 40]);
        expect(placeRangeThumb([10, 40], 1, 5)).toEqual([10, 10]);
        expect(placeRangeThumb([10, 40], 1, 60)).toEqual([10, 60]);
    });
});

describe('sliderRangeRequest', () => {
    it('reads the moved thumb from the sorted values the engine asks for', () => {
        // The engine moved the first thumb to 25.
        expect(sliderRangeRequest([10, 40], [25, 40], undefined)).toEqual({ index: 0, value: 25 });
        // It moved the first past the second and sorted: [40, 55].
        expect(sliderRangeRequest([10, 40], [40, 55], undefined)).toEqual({ index: 0, value: 55 });
        expect(sliderRangeRequest([10, 40], [10, 60], undefined)).toEqual({ index: 1, value: 60 });
        expect(sliderRangeRequest([10, 40], [5, 10], undefined)).toEqual({ index: 1, value: 5 });
    });

    it('takes the held thumb once a gesture holds one', () => {
        expect(sliderRangeRequest([40, 40], [40, 55], 0)).toEqual({ index: 0, value: 55 });
        expect(sliderRangeRequest([40, 40], [30, 40], 1)).toEqual({ index: 1, value: 30 });
    });

    it('gives the met pair to the thumb the pointer travels toward', () => {
        expect(sliderRangeRequest([30, 30], [30, 35], undefined)).toEqual({ index: 1, value: 35 });
        expect(sliderRangeRequest([30, 30], [25, 30], undefined)).toEqual({ index: 0, value: 25 });
    });

    it('reads nothing where nothing moved', () => {
        expect(sliderRangeRequest([10, 40], [10, 40], undefined)).toBeUndefined();
        expect(sliderRangeRequest([10, 40], [10, 40], 0)).toBeUndefined();
    });
});

describe('sliderBoundsCovered', () => {
    const start = { left: 0, right: 40 };
    const end = { left: 260, right: 300 };

    it('names the end labels a caption would cover, with a gap between', () => {
        expect(sliderBoundsCovered({ left: 100, right: 200 }, start, end, 12)).toEqual({
            start: false,
            end: false,
        });
        expect(sliderBoundsCovered({ left: 45, right: 140 }, start, end, 12)).toEqual({
            start: true,
            end: false,
        });
        expect(sliderBoundsCovered({ left: 200, right: 255 }, start, end, 12)).toEqual({
            start: false,
            end: true,
        });
    });

    it('covers nothing with no caption, and ignores a label that is not there', () => {
        expect(sliderBoundsCovered(undefined, start, end, 12)).toEqual({
            start: false,
            end: false,
        });
        expect(sliderBoundsCovered({ left: 10, right: 50 }, undefined, end, 12)).toEqual({
            start: false,
            end: false,
        });
    });

    it('covers nothing where nothing has been laid out', () => {
        const none = { left: 0, right: 0 };
        expect(sliderBoundsCovered(none, none, none, 12)).toEqual({ start: false, end: false });
    });
});

describe('sliderCaptionPlace', () => {
    const row = { left: 100, right: 400 };

    it('centres a caption that fits under its marker', () => {
        expect(sliderCaptionPlace(250, 80, row, false)).toEqual({
            align: 'center',
            span: { left: 210, right: 290 },
        });
    });

    it("holds a caption to the row's start or end where centring would spill past it", () => {
        expect(sliderCaptionPlace(108, 90, row, false)).toEqual({
            align: 'start',
            span: { left: 100, right: 190 },
        });
        expect(sliderCaptionPlace(392, 90, row, false)).toEqual({
            align: 'end',
            span: { left: 310, right: 400 },
        });
    });

    it('names the sides logically in a right-to-left row', () => {
        expect(sliderCaptionPlace(108, 90, row, true).align).toBe('end');
        expect(sliderCaptionPlace(392, 90, row, true).align).toBe('start');
    });

    it('centres where nothing has been laid out', () => {
        expect(sliderCaptionPlace(0, 0, { left: 0, right: 0 }, false).align).toBe('center');
    });
});

describe('the number field', () => {
    it('writes as many digits as the minimum or the step has', () => {
        expect(sliderPlaces(2, 0.5)).toBe(1);
        expect(sliderPlaces(0, 0.05)).toBe(2);
        expect(sliderPlaces(0.25, 1)).toBe(2);
        expect(sliderPlaces(0, 50)).toBe(0);
    });

    it("writes a value in the page's language, ungrouped and without trailing zeros", () => {
        expect(writeSliderNumber(4, 'en', 1)).toBe('4');
        expect(writeSliderNumber(6.5, 'en', 1)).toBe('6.5');
        expect(writeSliderNumber(6.5, 'de', 1)).toBe('6,5');
        expect(writeSliderNumber(3000, 'en', 0)).toBe('3000');
        expect(writeSliderNumber(0.75, 'fr', 2)).toBe('0,75');
    });

    it("reads a number in the page's language", () => {
        expect(parseSliderNumber('6.5', 'en')).toBe(6.5);
        expect(parseSliderNumber(' 6,5 ', 'de')).toBe(6.5);
        expect(parseSliderNumber('6.', 'en')).toBe(6);
        expect(parseSliderNumber(',5', 'de')).toBe(0.5);
        expect(parseSliderNumber('-2', 'en')).toBe(-2);
        expect(parseSliderNumber('\u22122', 'en')).toBe(-2);
        expect(parseSliderNumber('12', 'en')).toBe(12);
    });

    it('refuses a text that is not a number', () => {
        for (const text of ['', '  ', '6.5 bar', 'abc', '-', '.', '1e3', '6,5', '1,000', '6.5.1']) {
            expect(parseSliderNumber(text, 'en')).toBeNull();
        }
        // The other separator is a group separator in German, so it is refused too.
        expect(parseSliderNumber('6.5', 'de')).toBeNull();
    });

    it('reads back every value it writes, in every page language', () => {
        const locales = ['de', 'en', 'fr', 'nl', 'pl', 'ro', 'sv', 'de-CH', 'ar', 'ar-EG', 'fa'];
        const values = [0, 4, 6.5, -6.5, -0.25, 3000, 12.75];
        for (const locale of locales) {
            for (const value of values) {
                const text = writeSliderNumber(value, locale, 2);
                expect(parseSliderNumber(text, locale), `${locale} ${text}`).toBe(value);
            }
        }
    });

    it("reads the page language's own digits and direction marks, and Latin digits there too", () => {
        expect(parseSliderNumber('\u0666\u066b\u0665', 'ar-EG')).toBe(6.5);
        expect(parseSliderNumber('\u061c-\u0666', 'ar-EG')).toBe(-6);
        expect(parseSliderNumber('\u200e\u2212\u06f6\u066b\u06f5', 'fa')).toBe(-6.5);
        expect(parseSliderNumber('\u200e-6.5', 'ar')).toBe(-6.5);
        expect(parseSliderNumber('6\u066b5', 'ar-EG')).toBe(6.5);
    });

    it('snaps to the nearest step from the minimum and clamps', () => {
        expect(snapSliderValue(6.3, 2, 8, 0.5)).toBe(6.5);
        expect(snapSliderValue(6.2, 2, 8, 0.5)).toBe(6);
        expect(snapSliderValue(12, 2, 8, 0.5)).toBe(8);
        expect(snapSliderValue(-1, 2, 8, 0.5)).toBe(2);
        expect(snapSliderValue(0.1 + 0.2, 0, 1, 0.05)).toBe(0.3);
        // A step that does not land on the maximum never takes a value past it.
        expect(snapSliderValue(9.9, 0, 10, 3)).toBe(9);
        expect(snapSliderValue(10, 0, 10, 3)).toBe(10);
    });

    it('sizes the field for the longest number the slider can take', () => {
        expect(sliderFieldChars(2, 8, 0.5)).toBe(3);
        expect(sliderFieldChars(0, 3000, 50)).toBe(4);
        expect(sliderFieldChars(0, 1, 0.05)).toBe(4);
        expect(sliderFieldChars(-40, 10, 1)).toBe(3);
    });
});

import { describe, expect, it } from 'vitest';
import {
    chartListKey,
    chartValueScale,
    fitLabel,
    minusSign,
    labelWidth,
    mirrorBox,
    mirrorText,
    ringAround,
    roundStep,
    wrapLabel,
} from './barChartScale';

describe('roundStep', () => {
    it('rounds up to 1, 2, 2.5 or 5 times a power of ten', () => {
        expect(roundStep(0.8)).toBe(1);
        expect(roundStep(1)).toBe(1);
        expect(roundStep(1.3)).toBe(2);
        expect(roundStep(2.2)).toBe(2.5);
        expect(roundStep(3)).toBe(5);
        expect(roundStep(7)).toBe(10);
        expect(roundStep(23)).toBe(25);
        expect(roundStep(0.03)).toBe(0.05);
    });

    it('reads a step that is not a finite number above 0 as 1', () => {
        expect(roundStep(0)).toBe(1);
        expect(roundStep(-3)).toBe(1);
        expect(roundStep(Number.NaN)).toBe(1);
    });
});

describe('chartValueScale', () => {
    it('holds 0 and puts its ends on a round step', () => {
        expect(chartValueScale(0.4, 5.4)).toEqual({ min: 0, max: 6, step: 2, ticks: [0, 2, 4, 6] });
        expect(chartValueScale(-30, 245)).toEqual({
            min: -100,
            max: 300,
            step: 100,
            ticks: [-100, 0, 100, 200, 300],
        });
    });

    it('keeps a whole step for counts, and gives an empty range one step', () => {
        expect(chartValueScale(0, 3, 4, true).step).toBe(1);
        expect(chartValueScale(0, 0).ticks).toEqual([0, 0.25, 0.5, 0.75, 1]);
    });

    it('leaves 0 out when asked to, keeping its ends on a step', () => {
        expect(chartValueScale(9.5, 14, 4, false, false)).toEqual({
            min: 8,
            max: 14,
            step: 2,
            ticks: [8, 10, 12, 14],
        });
    });

    it('writes its ticks as the decimals they are meant to be', () => {
        expect(chartValueScale(0, 0.7).ticks).toEqual([0, 0.2, 0.4, 0.6, 0.8]);
    });
});

describe('minusSign', () => {
    it('writes a minus sign for the hyphen a locale formats a negative with', () => {
        expect(minusSign('-50')).toBe('\u221250');
        expect(minusSign('-€50')).toBe('\u2212€50');
        expect(minusSign('50-')).toBe('50\u2212');
        expect(minusSign('E-bike 2')).toBe('E-bike 2');
        expect(minusSign('1,250')).toBe('1,250');
    });
});

describe('labels and mirroring', () => {
    it('estimates a width from the length and wraps at spaces into two lines', () => {
        expect(labelWidth('Brakes', 10)).toBe(36);
        expect(wrapLabel('Loyalty discount', 60)).toEqual(['Loyalty', 'discount']);
        expect(wrapLabel('Due on pick-up today', 40)).toEqual(['Due on', 'pick-up today']);
        expect(wrapLabel('Parts', 200)).toEqual(['Parts']);
    });

    it('keeps a label to one line of its width, cutting it short with an ellipsis', () => {
        expect(fitLabel('Brakes', 36, 10)).toBe('Brakes');
        // 72 / 7.2 fits ten characters: nine and the ellipsis.
        expect(fitLabel('E-bike service with battery check', 72, 12)).toBe('E-bike se\u2026');
        // 50 / 7.2 fits six: five and the ellipsis, the space before it trimmed.
        expect(fitLabel('Wheel and tyre', 50, 12)).toBe('Wheel\u2026');
        expect(fitLabel('Tune-up', 1, 12)).toBe('\u2026');
    });

    it('cuts between whole characters, never inside an accent, a flag or a joined emoji', () => {
        // 'e' with a combining acute is one character: 36 / 7.2 keeps four and the ellipsis.
        expect(fitLabel('Cafe\u0301 racer tune', 36, 12)).toBe('Cafe\u0301\u2026');
        const family = '\u{1F468}\u200D\u{1F469}\u200D\u{1F467}';
        // An emoji is a whole size wide: 32 at 12px keeps two of them (24) and the ellipsis.
        expect(fitLabel(`${family}${family}${family}`, 32, 12)).toBe(`${family}${family}\u2026`);
        const flag = '\u{1F1E9}\u{1F1EA}';
        expect(fitLabel(`${flag} Chainring`, 24, 12)).toBe(`${flag}\u2026`);
    });

    it('takes a wide glyph at the whole size, so a CJK name is cut where it would overflow', () => {
        // A Chinese name for a bicycle service, six wide glyphs: at 12px are 72px: they fit 72 and are cut at 60.
        expect(fitLabel('\u81EA\u884C\u8F66\u4FDD\u517B\u670D', 72, 12)).toBe(
            '\u81EA\u884C\u8F66\u4FDD\u517B\u670D',
        );
        expect(fitLabel('\u81EA\u884C\u8F66\u4FDD\u517B\u670D', 60, 12)).toBe(
            '\u81EA\u884C\u8F66\u4FDD\u2026',
        );
    });

    it('isolates a cut right-to-left name, so its ellipsis is at its reading end', () => {
        // A Hebrew name for a brake repair, which reads right to left.
        const name = '\u05EA\u05D9\u05E7\u05D5\u05DF \u05D1\u05DC\u05DE\u05D9\u05DD';
        expect(fitLabel(name, 36, 12)).toBe('\u2067\u05EA\u05D9\u05E7\u05D5\u2026\u2069');
        // An uncut one, and a cut name that starts left to right, are left as they are.
        expect(fitLabel(name, 200, 12)).toBe(name);
        expect(fitLabel(`Job ${name}`, 36, 12)).toBe('Job\u2026');
    });

    it('mirrors a box and a text round the middle, turning the anchor over', () => {
        expect(mirrorBox({ x: 10, y: 1, width: 20, height: 5 }, 100, true).x).toBe(70);
        expect(mirrorBox({ x: 10, y: 1, width: 20, height: 5 }, 100, false).x).toBe(10);
        expect(mirrorText({ x: 0, y: 3, anchor: 'start' }, 100, true)).toEqual({
            x: 100,
            y: 3,
            anchor: 'end',
        });
        expect(ringAround({ x: 10, y: 10, width: 4, height: 6 }, 2, 3)).toEqual({
            x: 8,
            y: 8,
            width: 8,
            height: 10,
            radius: 3,
        });
    });
});

describe('chartListKey', () => {
    it('moves along the inline axis in the reading direction, clamping', () => {
        expect(chartListKey({ key: 'ArrowRight' }, 1, 4, 'inline')).toEqual({
            kind: 'move',
            index: 2,
        });
        expect(chartListKey({ key: 'ArrowLeft' }, 1, 4, 'inline')).toEqual({
            kind: 'move',
            index: 0,
        });
        expect(chartListKey({ key: 'ArrowLeft' }, 1, 4, 'inline', true)).toEqual({
            kind: 'move',
            index: 2,
        });
        expect(chartListKey({ key: 'ArrowRight' }, 3, 4, 'inline')).toEqual({
            kind: 'move',
            index: 3,
        });
    });

    it('leaves the other axis to the page', () => {
        expect(chartListKey({ key: 'ArrowDown' }, 1, 4, 'inline')).toBeNull();
        expect(chartListKey({ key: 'ArrowRight' }, 1, 4, 'block')).toBeNull();
        expect(chartListKey({ key: 'ArrowDown' }, 1, 4, 'block')).toEqual({
            kind: 'move',
            index: 2,
        });
        expect(chartListKey({ key: 'ArrowUp' }, 1, 4, 'block', true)).toEqual({
            kind: 'move',
            index: 0,
        });
    });

    it("keeps chartMarkKey's ends, Escape, presses and modifiers", () => {
        expect(chartListKey({ key: 'End' }, 0, 4, 'inline')).toEqual({ kind: 'move', index: 3 });
        expect(chartListKey({ key: 'Escape' }, 2, 4, 'block')).toEqual({ kind: 'release' });
        expect(chartListKey({ key: 'Enter', repeat: true }, 2, 4, 'block')).toEqual({
            kind: 'held',
        });
        expect(chartListKey({ key: 'ArrowRight', altKey: true }, 1, 4, 'inline')).toBeNull();
    });
});

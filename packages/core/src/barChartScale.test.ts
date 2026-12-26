import { describe, expect, it } from 'vitest';
import {
    chartListKey,
    chartValueScale,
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

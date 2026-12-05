import { describe, expect, it } from 'vitest';
import {
    asQuarter,
    centredRect,
    clampRect,
    fitRectToRatio,
    mirrorRect,
    resolveSelection,
    type CropSelection,
} from './cropVariant';

describe('cropVariant', () => {
    it('keeps the centre and the height when the ratio changes', () => {
        // 1000×750 inside 1600×1000, moved to 3:2 → 1125×750, same centre, same height
        expect(fitRectToRatio({ x: 0.075, y: 0.15, width: 0.625, height: 0.75 }, 1.5, 1.6)).toEqual(
            {
                x: 0.0359375,
                y: 0.15,
                width: 0.703125,
                height: 0.75,
            },
        );
    });

    it('scales a box down instead of letting it leave the image', () => {
        expect(fitRectToRatio({ x: 0.25, y: 0, width: 0.5, height: 1 }, 3.2, 1.6)).toEqual({
            x: 0,
            y: 0.25,
            width: 1,
            height: 0.5,
        });
    });

    it('leaves a free rectangle alone', () => {
        const rect = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 };
        expect(fitRectToRatio(rect, null, 1.6)).toEqual(rect);
    });

    it('centres the largest box of a ratio', () => {
        expect(centredRect(1, 1.6)).toEqual({ x: 0.1875, y: 0, width: 0.625, height: 1 });
        expect(centredRect(null, 1.6)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    });

    it('pulls a rectangle back inside the image', () => {
        expect(clampRect({ x: -0.2, y: 0.5, width: 1.4, height: 0.8 })).toEqual({
            x: 0,
            y: 0.2,
            width: 1,
            height: 0.8,
        });
    });

    it('mirrors a rectangle across the vertical centre', () => {
        expect(mirrorRect({ x: 0.1, y: 0.2, width: 0.3, height: 0.4 })).toEqual({
            x: 0.6,
            y: 0.2,
            width: 0.3,
            height: 0.4,
        });
    });

    it('accepts only quarter turns', () => {
        expect(asQuarter(90)).toBe(90);
        expect(asQuarter(180)).toBe(180);
        expect(asQuarter(270)).toBe(270);
        expect(asQuarter(45)).toBe(0);
        expect(asQuarter('90')).toBe(0);
    });

    it('falls back to an auto rectangle when the stored ratio is gone', () => {
        const variant = {
            name: 'hero',
            label: 'Hero',
            ratios: [{ name: 'wide', label: '21:9', value: 21 / 9 }],
            selection: {
                ratio: 'gone',
                rect: { x: 0, y: 0, width: 1, height: 1 },
                rotate: 0 as const,
                flip: false,
                auto: false,
            },
        };
        const resolved = resolveSelection(variant, 1.6);
        expect(resolved).toMatchObject({ ratio: 'wide', rotate: 0, flip: false, auto: true });
        expect(resolved.rect.x).toBeCloseTo(0, 9);
        expect(resolved.rect.y).toBeCloseTo(0.1571428571, 9);
        expect(resolved.rect.width).toBeCloseTo(1, 9);
        expect(resolved.rect.height).toBeCloseTo(0.6857142857, 9);
    });

    it('treats a variant with no allowed ratios as free', () => {
        const variant = { name: 'any', label: 'Any', ratios: [] };
        expect(resolveSelection(variant, 1.6)).toEqual({
            ratio: '',
            rect: { x: 0, y: 0, width: 1, height: 1 },
            rotate: 0,
            flip: false,
            auto: true,
        });
    });

    it('re-fits a stored fixed-ratio rectangle to the frame it is resolved at', () => {
        const variant = {
            name: 'avatar',
            label: 'Avatar',
            ratios: [{ name: 'square', label: '1:1', value: 1 }],
            selection: {
                // a 1:1 box drawn at frameAspect 1.6
                ratio: 'square',
                rect: { x: 0.1875, y: 0, width: 0.625, height: 1 },
                rotate: 0 as const,
                flip: false,
                auto: false,
            },
        };
        // the same selection on a portrait frame: the largest square is full width, 0.8 high
        const resolved = resolveSelection(variant, 0.8);
        expect(resolved.rect).toEqual({ x: 0, y: 0.1, width: 1, height: 0.8 });
        expect(resolved.auto).toBe(false);
        // and unchanged where it was drawn
        expect(resolveSelection(variant, 1.6).rect).toEqual(variant.selection.rect);
    });

    it('returns a new object for a free rectangle', () => {
        const rect = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 };
        expect(fitRectToRatio(rect, null, 1.6)).not.toBe(rect);
    });

    it('clamps a stored rectangle that falls outside the image', () => {
        const variant = {
            name: 'detail',
            label: 'Detail',
            ratios: [{ name: 'free', label: 'Free', value: null }],
            selection: {
                ratio: 'free',
                rect: { x: -0.2, y: 0.5, width: 1.4, height: 0.8 },
                rotate: 0 as const,
                flip: false,
                auto: false,
            },
        };
        expect(resolveSelection(variant, 1.6).rect).toEqual({
            x: 0,
            y: 0.2,
            width: 1,
            height: 0.8,
        });
        expect(resolveSelection(variant, 1.6).auto).toBe(false);
    });

    // `(ratio / 0) * height` is Infinity, `1 / Infinity` is 0, and the product is NaN — a
    // rectangle nothing downstream rejects, which would reach a style as `NaNpx`.
    it('leaves a rectangle alone rather than returning NaN for a frame with no size', () => {
        const rect = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 };

        expect(fitRectToRatio(rect, 1.5, 0)).toEqual(rect);
        expect(centredRect(1.5, 0)).toEqual({ x: 0, y: 0, width: 1, height: 1 });
    });

    // What a consumer hands back is JSON, so every stored field is `unknown` at runtime whatever
    // its type says. An `auto` that is neither true nor false counted as neither framed nor
    // pending, and the tile drew the mark that says somebody framed it.
    it('reads a stored flag that is not a boolean as false', () => {
        const variant = {
            name: 'detail',
            label: 'Detail',
            ratios: [{ name: 'square', label: '1:1', value: 1 }],
            selection: {
                ratio: 'square',
                rect: { x: 0.1875, y: 0, width: 0.625, height: 1 },
                rotate: 0 as const,
                flip: 'yes',
                auto: undefined,
            } as unknown as CropSelection,
        };

        const resolved = resolveSelection(variant, 1.6);

        expect(resolved.auto).toBe(false);
        expect(resolved.flip).toBe(false);
    });
});

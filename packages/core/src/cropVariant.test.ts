import { describe, expect, it } from 'vitest';
import {
    asQuarter,
    centredRect,
    clampRect,
    fitRectToRatio,
    mirrorRect,
    parseAspectRatio,
    resolveSelection,
    toPixelRect,
    type CropRect,
    type CropSelection,
    type Quarter,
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

describe('toPixelRect', () => {
    // An original 4000 wide and 3000 tall. After a quarter turn the displayed frame is 3000 wide
    // by 4000 tall, so a fraction of it is a fraction of the other edge of the original.
    const natural = { width: 4000, height: 3000 };

    it('maps a rectangle to pixels without a turn', () => {
        expect(
            toPixelRect({ x: 0.25, y: 0.1, width: 0.5, height: 0.5 }, 0, false, natural),
        ).toEqual({
            x: 1000,
            y: 300,
            width: 2000,
            height: 1500,
            naturalWidth: 4000,
            naturalHeight: 3000,
            rotate: 0,
            flip: false,
        });
    });

    // THE FIGURES FOLLOW THE DIALOG. `ImageCropDialog`'s restore (`buildSelections`, through
    // `layOnOrientation`) lays the mirror on before the turn and cropperjs post-multiplies, so
    // the picture's matrix is S^flip · R_rotate: the original is turned clockwise (CSS degrees on
    // a y-down screen) and the TURNED frame is then mirrored. Undoing that is: mirror back in
    // the displayed frame, then turn back. Each figure below is worked by hand from that rule;
    // the next case checks every one of them against the matrix itself.
    //
    // The rectangle is (0.1, 0.2, 0.3 x 0.4) of the displayed frame throughout.
    const box: CropRect = { x: 0.1, y: 0.2, width: 0.3, height: 0.4 };
    const worked: [Quarter, boolean, { x: number; y: number; width: number; height: number }][] = [
        // 0: 4000 x 3000 frame; x 0.1-0.4 of 4000, y 0.2-0.6 of 3000.
        [0, false, { x: 400, y: 600, width: 1200, height: 1200 }],
        // 0, mirrored: x becomes 1 - 0.1 - 0.3 = 0.6, so 0.6-0.9 of 4000.
        [0, true, { x: 2400, y: 600, width: 1200, height: 1200 }],
        // 90: the frame is 3000 x 4000. A displayed (X, Y) came from the original's (u, v) =
        // (Y, 1 - X) in fractions, so u is 0.2-0.6 of 4000 and v is 1 - 0.4 .. 1 - 0.1 of 3000.
        [90, false, { x: 800, y: 1800, width: 1600, height: 900 }],
        // 90, mirrored: X is 0.6-0.9 first, so v is 0.1-0.4 of 3000.
        [90, true, { x: 800, y: 300, width: 1600, height: 900 }],
        // 180: (u, v) = (1 - X, 1 - Y); u 0.6-0.9 of 4000, v 0.4-0.8 of 3000.
        [180, false, { x: 2400, y: 1200, width: 1200, height: 1200 }],
        // 180, mirrored: X is 0.6-0.9 first, so u is 0.1-0.4 of 4000.
        [180, true, { x: 400, y: 1200, width: 1200, height: 1200 }],
        // 270: (u, v) = (1 - Y, X); u 0.4-0.8 of 4000, v 0.1-0.4 of 3000.
        [270, false, { x: 1600, y: 300, width: 1600, height: 900 }],
        // 270, mirrored: X is 0.6-0.9 first, so v is 0.6-0.9 of 3000.
        [270, true, { x: 1600, y: 1800, width: 1600, height: 900 }],
    ];

    it.each(worked)(
        'maps a rectangle back through a quarter turn of %i and a mirror (%s)',
        (rotate, flip, expected) => {
            expect(toPixelRect(box, rotate, flip, natural)).toEqual({
                ...expected,
                naturalWidth: 4000,
                naturalHeight: 3000,
                rotate,
                flip,
            });
        },
    );

    it('keeps the two figures of the plan for a quarter turn and a mirror', () => {
        expect(
            toPixelRect({ x: 0, y: 0, width: 0.5, height: 0.5 }, 90, false, natural),
        ).toMatchObject({
            x: 0,
            y: 1500,
            width: 2000,
            height: 1500,
        });
        expect(
            toPixelRect({ x: 0, y: 0, width: 0.5, height: 0.5 }, 0, true, natural),
        ).toMatchObject({
            x: 2000,
            y: 0,
            width: 2000,
            height: 1500,
        });
    });

    // The dialog's own composition, with cropperjs's rotation operand `[cos, sin, -sin, cos]` and
    // its post-multiplication: the mirror operand first, then the turn, as `layOnOrientation` calls
    // them. The pixel rectangle's corners are pushed through that matrix and read as fractions of
    // the turned and mirrored picture's own bounds, which must give back the displayed rectangle.
    it('agrees with the matrix the dialog lays on the picture, in every quarter and mirror', () => {
        const multiply = (m: number[], n: number[]): number[] => [
            m[0]! * n[0]! + m[2]! * n[1]!,
            m[1]! * n[0]! + m[3]! * n[1]!,
            m[0]! * n[2]! + m[2]! * n[3]!,
            m[1]! * n[2]! + m[3]! * n[3]!,
        ];
        for (const [rotate, flip] of worked) {
            const radian = (rotate * Math.PI) / 180;
            const turn = [Math.cos(radian), Math.sin(radian), -Math.sin(radian), Math.cos(radian)];
            const m = multiply(flip ? [-1, 0, 0, 1] : [1, 0, 0, 1], turn);
            const apply = ([u, v]: [number, number]): [number, number] => [
                m[0]! * u + m[2]! * v,
                m[1]! * u + m[3]! * v,
            ];
            const bounds = (points: [number, number][]) => {
                const xs = points.map(([x]) => x);
                const ys = points.map(([, y]) => y);
                return {
                    left: Math.min(...xs),
                    top: Math.min(...ys),
                    right: Math.max(...xs),
                    bottom: Math.max(...ys),
                };
            };
            const corners = (x: number, y: number, w: number, h: number): [number, number][] => [
                [x, y],
                [x + w, y],
                [x, y + h],
                [x + w, y + h],
            ];
            const pixel = toPixelRect(box, rotate, flip, natural);
            const frame = bounds(corners(0, 0, natural.width, natural.height).map(apply));
            const shown = bounds(corners(pixel.x, pixel.y, pixel.width, pixel.height).map(apply));
            const fw = frame.right - frame.left;
            const fh = frame.bottom - frame.top;
            const read = {
                x: (shown.left - frame.left) / fw,
                y: (shown.top - frame.top) / fh,
                width: (shown.right - shown.left) / fw,
                height: (shown.bottom - shown.top) / fh,
            };
            for (const edge of ['x', 'y', 'width', 'height'] as const)
                expect(read[edge], `${rotate} ${flip} ${edge}`).toBeCloseTo(box[edge], 9);
        }
    });

    it('rounds edges and keeps the box inside the image', () => {
        expect(
            toPixelRect({ x: 0.99999, y: 0, width: 0.00002, height: 1 }, 0, false, natural),
        ).toMatchObject({ x: 3999, width: 1 });
        // Each edge is rounded, not the size: 0.33333-0.66667 of 4000 is 1333.32-2666.68.
        expect(
            toPixelRect({ x: 0.33333, y: 0, width: 0.33334, height: 1 }, 0, false, natural),
        ).toMatchObject({ x: 1333, width: 1334 });
        // A rectangle reaching past an edge is cut at the image.
        expect(
            toPixelRect({ x: -0.1, y: 0.5, width: 1.3, height: 0.6 }, 0, false, natural),
        ).toMatchObject({
            x: 0,
            y: 1500,
            width: 4000,
            height: 1500,
        });
        // Nothing is narrower than one pixel, at the far edge as anywhere else.
        expect(toPixelRect({ x: 0, y: 1, width: 0, height: 0 }, 0, false, natural)).toMatchObject({
            y: 2999,
            width: 1,
            height: 1,
        });
    });
});

describe('parseAspectRatio', () => {
    it('reads a ratio as w:h', () => {
        expect(parseAspectRatio('16:9')).toBeCloseTo(16 / 9);
        expect(parseAspectRatio(' 4 : 3 ')).toBeCloseTo(4 / 3);
        expect(parseAspectRatio('1.5:1')).toBe(1.5);
        expect(parseAspectRatio(1.5)).toBe(1.5);
        expect(parseAspectRatio(undefined)).toBeUndefined();
        for (const v of [
            '16/9',
            '0:1',
            '1:0',
            'wide',
            '',
            ':',
            '4:3:2',
            -1,
            0,
            Number.NaN,
            Infinity,
        ])
            expect(parseAspectRatio(v), String(v)).toBeUndefined();
    });

    it('reads only decimal numbers, not what Number() also reads', () => {
        for (const v of ['0x10:9', '1e1:1', 'Infinity:1', '16:0b1', '+4:3', '4.:3', '.5:1'])
            expect(parseAspectRatio(v), v).toBeUndefined();
    });
});

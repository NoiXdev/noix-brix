import { describe, expect, it } from 'vitest';
import { contrastRatio } from '../src/contrast';
import { oklabOf, perceptualDistance, simulate, type Vision } from '../src/perceptual';

const VISIONS: Vision[] = ['normal', 'deuteranopia', 'protanopia', 'tritanopia'];

describe('oklabOf', () => {
    // The instrument's own calibration: brix declares these, so a correct conversion
    // returns the declared lightness and a chroma of zero.
    it('round-trips a declared oklch to its own lightness and chroma', () => {
        for (const [declared, L] of [
            ['oklch(0.922 0 0)', 0.922],
            ['oklch(0.556 0 0)', 0.556],
            ['oklch(1 0 0)', 1],
        ] as const) {
            const o = oklabOf(declared);
            expect(o.L).toBeCloseTo(L, 3);
            expect(Math.hypot(o.a, o.b)).toBeCloseTo(0, 3);
        }
    });

    // The greys above constrain only row sums of Ottosson's matrices. These two are chromatic
    // and in different quadrants. Their expected values are an identity, not a measurement:
    // for oklch(L C H) the OKLab coordinates are a = C cos(H), b = C sin(H), so they come from
    // the polar identity and not from running this code.
    it('round-trips a declared chromatic oklch to its own a and b', () => {
        for (const [declared, L, a, b] of [
            ['oklch(0.7 0.1 30)', 0.7, 0.0866, 0.05],
            ['oklch(0.55 0.15 250)', 0.55, -0.0513, -0.141],
        ] as const) {
            const o = oklabOf(declared);
            expect(o.L).toBeCloseTo(L, 3);
            expect(o.a).toBeCloseTo(a, 3);
            expect(o.b).toBeCloseTo(b, 3);
        }
    });

    // One of two refusals, and they are separate paths with separate messages. This one says
    // WHY — a translucent colour has no position in a perceptual space at all — and that is
    // the sentence a caller holding an `oklch(… / 10%)` role needs. Both are read, because a
    // message nothing reads is a message that drifts.
    it('refuses a translucent colour, saying it has no perceptual position of its own', () => {
        expect(() => oklabOf('oklch(1 0 0 / 10%)')).toThrow(
            /is translucent, and a translucent colour has no perceptual position of its own/,
        );
        expect(() => oklabOf('oklch(1 0 0 / 10%)')).toThrow(/wash\(\) first/);
    });
});

describe('simulate', () => {
    // Nothing else in this suite would catch a mistyped coefficient: every other case asserts
    // a relation (this collapses, that survives), which a wrong matrix can still satisfy.
    // These are measured values for a pure red — but a pure red is linear (1, 0, 0), so six of
    // each matrix's nine coefficients multiply zero here and several output channels clamp
    // besides. A digit changed in deuteranopia's 0.860646, protanopia's -0.204868 or
    // tritanopia's 1.255528 leaves this case green, which is why the second one exists. It
    // stays because it says most clearly what each deficiency does to a red.
    it('applies the published matrices, pinned on a pure red', () => {
        for (const [vision, L, a, b] of [
            ['deuteranopia', 0.6512, -0.0234, 0.1333],
            ['protanopia', 0.484, -0.0164, 0.0991],
            // Tritanopia barely moves red (normal vision reads L 0.6280, a 0.2249, b 0.1258)
            // because it is a blue-yellow deficiency. That near-identity is the correct result
            // and is itself worth pinning.
            ['tritanopia', 0.6283, 0.2262, 0.1222],
        ] as const) {
            const o = simulate('#ff0000', vision);
            expect(o.L).toBeCloseTo(L, 3);
            expect(o.a).toBeCloseTo(a, 3);
            expect(o.b).toBeCloseTo(b, 3);
        }
    });

    // A pure red feeds only the first column of each matrix, and most of its output channels
    // clamp, so the case above leaves the other two columns free to be mistyped. These
    // colours keep every simulated channel inside 0..1, so that between them the two cases
    // redden on a +0.01 change to twenty-six of the twenty-seven coefficients — not all
    // twenty-seven. The one survivor is tritanopia's -0.076749, its green column, and the case
    // is deliberately not grown to reach it. The values were computed apart from this module,
    // in a second implementation of the same published matrices.
    it('pins the remaining columns on colours that do not clamp', () => {
        for (const [colour, vision, L, a, b] of [
            ['#c8641e', 'deuteranopia', 0.6248, -0.021, 0.1198],
            ['#c8641e', 'protanopia', 0.5492, -0.0179, 0.1075],
            ['#c8641e', 'tritanopia', 0.6182, 0.1663, 0.0614],
            ['#3c78b4', 'deuteranopia', 0.5489, -0.0144, -0.1118],
            ['#3c78b4', 'protanopia', 0.5861, -0.0109, -0.0975],
            // A blue-leaning violet, so that tritanopia's blue column carries real weight.
            ['#a070d0', 'tritanopia', 0.63, 0.0371, -0.0221],
        ] as const) {
            const o = simulate(colour, vision);
            expect(o.L).toBeCloseTo(L, 3);
            expect(o.a).toBeCloseTo(a, 3);
            expect(o.b).toBeCloseTo(b, 3);
        }
    });

    // The second refusal, on its own path and with its own shorter message. `'normal'` never
    // reaches it: that branch delegates to `oklabOf`, whose message says more. So the two are
    // distinguished here by what they say, which is the only thing that would catch one of
    // them being deleted as a duplicate of the other.
    it('refuses a translucent colour on its own path, and leaves normal vision to oklabOf', () => {
        for (const vision of ['deuteranopia', 'protanopia', 'tritanopia'] as const) {
            expect(() => simulate('oklch(1 0 0 / 10%)', vision)).toThrow(
                /is translucent: composite it over its surface with wash\(\) first/,
            );
        }
        expect(() => simulate('oklch(1 0 0 / 10%)', 'normal')).toThrow(
            /no perceptual position of its own/,
        );
    });
});

describe('perceptualDistance', () => {
    it('is zero for a colour against itself, in every vision', () => {
        for (const vision of VISIONS) {
            expect(perceptualDistance('#00707f', '#00707f', vision)).toBe(0);
        }
    });

    it('reads a teal and a violet of equal luminance as plainly different', () => {
        // noix light's --primary and --brand-alt: 1.05 in contrast, which is a luminance
        // measure and says nothing about hue.
        expect(contrastRatio('#00707f', '#5a4fcf')).toBeLessThan(1.1);
        expect(perceptualDistance('#00707f', '#5a4fcf')).toBeGreaterThan(0.15);
    });

    it('collapses a red and a green under deuteranopia that normal vision tells apart', () => {
        const pair = ['#047041', '#8b2f2f'] as const;
        expect(perceptualDistance(...pair)).toBeGreaterThan(0.1);
        expect(perceptualDistance(...pair, 'deuteranopia')).toBeLessThan(
            perceptualDistance(...pair),
        );
    });

    it('leaves a lightness difference standing under every dichromacy', () => {
        // The reason the palette rule is lightness plus hue and not hue alone.
        for (const vision of ['deuteranopia', 'protanopia', 'tritanopia'] as const) {
            expect(perceptualDistance('oklch(0.3 0 0)', 'oklch(0.7 0 0)', vision)).toBeGreaterThan(
                0.3,
            );
        }
    });
});

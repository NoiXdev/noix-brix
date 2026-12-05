import { describe, expect, it } from 'vitest';
import { canvasColor } from '../src/canvasColor';
import { wash } from '../src/contrast';

describe('canvasColor', () => {
    it('hands an opaque role over as hex', () => {
        expect(canvasColor('oklch(0.922 0 0)', '#ffffff')).toBe('#e5e5e5');
    });

    // The mistake this pins: wash computes `share = mix * top.alpha`, so passing the
    // alpha as the mix thins the wash by its own square — a 10% border would land at 1%.
    it('composites a translucent role over the ground, spending the alpha once', () => {
        expect(canvasColor('oklch(1 0 0 / 10%)', '#000000')).toBe(
            wash('oklch(1 0 0 / 10%)', '#000000', 1),
        );
        expect(canvasColor('oklch(1 0 0 / 10%)', '#000000')).not.toBe(
            wash('oklch(1 0 0 / 10%)', '#000000', 0.1),
        );
    });

    it('refuses a colour sRGB cannot show rather than clamping it', () => {
        expect(() => canvasColor('oklch(0.65 0.13 216)', '#ffffff')).toThrow(/sRGB gamut/);
    });

    it('refuses a translucent ground, because what is behind it is not knowable', () => {
        expect(() => canvasColor('oklch(1 0 0 / 10%)', 'oklch(1 0 0 / 50%)')).toThrow(
            /translucent/,
        );
    });

    // Not "names the role": this function is handed a value, never a role name, so neither the
    // title nor the message could do that. What the message names is the empty value and what
    // it implies about the theme.
    it('refuses an empty value, saying the active theme declares no such role', () => {
        expect(() => canvasColor('', '#ffffff')).toThrow(/empty/);
        expect(() => canvasColor('', '#ffffff')).toThrow(/not declared by the active theme/);
    });
});

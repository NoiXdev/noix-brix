import { formatHex, parseColor, wash } from './contrast';

/**
 * The colour a `<canvas>` paints with, read out of a role's declared value.
 *
 * A canvas cannot take a colour from CSS, so the value has to be handed over as a string,
 * and chart.js's parser rejects every `oklab()` and `oklch()` form. It answers `undefined`
 * and throws nothing, so a canvas silently keeps its previous fill. This function is the
 * one place that turns a declared role into a string the canvas accepts, and it refuses
 * rather than hands over something that would draw the wrong colour.
 *
 * An opaque role comes back as `#rrggbb`. A translucent role is composited over the
 * opaque `ground` it is drawn on, with `wash(declared, ground, 1)`. The mix is `1` on
 * purpose: `wash` already multiplies the mix by the layer's own alpha, so passing the alpha
 * as the mix would spend it twice and thin a 10% border down to 1%.
 *
 * An empty `declared` is refused before parsing. `getComputedStyle` answers an empty string
 * for a role no theme declares, and the message `parseColor` gives for `''` names which
 * colour syntaxes are supported, not which role was missing.
 *
 * `ground` IS ONLY LOOKED AT ON THE TRANSLUCENT PATH. An opaque `declared` returns before the
 * ground is read, so a malformed, empty or itself-translucent ground passes unnoticed for
 * every opaque role and is refused the moment one translucent role is handed over — the same
 * call site, failing on a different theme or mode. A caller that wants the ground checked for
 * its own sake has to check it itself; this function refuses what it uses.
 */
export function canvasColor(declared: string, ground: string): string {
    if (declared.trim() === '') {
        throw new Error(
            'cannot paint a canvas: the declared value is empty, so the role it was read for ' +
                'is not declared by the active theme',
        );
    }
    const color = parseColor(declared);
    if (color.alpha === 1) {
        return formatHex(color);
    }
    return wash(declared, ground, 1);
}

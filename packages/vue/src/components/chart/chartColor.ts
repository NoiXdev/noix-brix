import { canvasColor } from '@noix-dev/brix-tokens/canvasColor';

/**
 * The five categorical series roles, in the order a multi-series chart takes them. The token
 * contract declares and gates exactly these (contrast against the card, distance under three
 * simulated dichromacies), so a sixth series has no role to default to.
 */
export const SERIES_ROLES = [
    '--series-1',
    '--series-2',
    '--series-3',
    '--series-4',
    '--series-5',
] as const;

/**
 * A custom property's value, read off `root` as the string the stylesheet declared.
 * `getComputedStyle` answers an empty string for a property nothing declares.
 */
function declaredValue(variable: string, root: Element): string {
    return getComputedStyle(root).getPropertyValue(variable).trim();
}

/**
 * The colour a chart's `<canvas>` paints with, for the role `variable` names.
 *
 * A canvas cannot take a colour from CSS, so the role is read out of the stylesheet and
 * handed over as a string, and most of this repository's roles are declared in `oklch`,
 * which chart.js cannot parse (it answers `undefined`, throws nothing, and the canvas keeps
 * its previous fill). `canvasColor` is the step that turns the declared value into a hex;
 * `ground` names the opaque role a translucent colour is composited over, because a canvas
 * has no backdrop to blend with.
 *
 * It refuses, and does not fall back. A role is authored, not runtime data, so an empty
 * value means no theme declares it, or the stylesheet has not applied yet. Either is the
 * same failure on every render, which is better seen on the first one than painted over
 * with a guess that looks plausible.
 */
export function readRoleColor(
    variable: string,
    ground: string,
    root: Element = document.documentElement,
): string {
    const declared = declaredValue(variable, root);
    if (declared === '') {
        throw new Error(
            `cannot paint a chart: ${variable} is empty, so no active theme declares it ` +
                'or the stylesheet has not applied yet',
        );
    }
    const groundValue = declaredValue(ground, root);
    if (groundValue === '') {
        throw new Error(
            `cannot paint a chart: its ground ${ground} is empty, so no active theme declares it ` +
                'or the stylesheet has not applied yet',
        );
    }
    return canvasColor(declared, groundValue);
}

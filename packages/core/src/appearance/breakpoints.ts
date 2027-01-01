/**
 * The viewport widths, in CSS pixels, at which a layout may change: Tailwind's default
 * breakpoints, the ones a `md:` variant in this package's class strings means. Held once here so
 * that every family that asks "is this narrow" asks the same question. Frozen.
 */
export const BREAKPOINTS: Readonly<{ sm: 640; md: 768; lg: 1024; xl: 1280; '2xl': 1536 }> =
    Object.freeze({ sm: 640, md: 768, lg: 1024, xl: 1280, '2xl': 1536 } as const);

/** One of the names in `BREAKPOINTS`. */
export type BreakpointName = keyof typeof BREAKPOINTS;

const NAMES = Object.keys(BREAKPOINTS) as BreakpointName[];

/**
 * The media query for a breakpoint name or a query of its own. A name gives `(min-width: <px>px)`,
 * mobile first like a Tailwind `md:` variant, so `breakpointQuery('md')` matches a tablet and
 * wider. A string that starts with `(` is a media query and is returned as given. Anything else
 * throws a `TypeError` naming the accepted names, because a misspelt name would otherwise query
 * nothing and answer `false` for ever. Touches neither `window` nor `document`.
 */
export function breakpointQuery(target: BreakpointName | string): string {
    if (typeof target === 'string' && target.startsWith('(')) return target;
    if ((NAMES as string[]).includes(target)) {
        return `(min-width: ${BREAKPOINTS[target as BreakpointName]}px)`;
    }
    throw new TypeError(
        `breakpointQuery: "${String(target)}" is not a breakpoint; use one of ${NAMES.join(', ')}, ` +
            'or a media query in parentheses',
    );
}

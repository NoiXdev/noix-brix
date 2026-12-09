import type { SVGProps } from 'react';

/**
 * The caret both the navigation group and the data table's expand caret draw: one chevron
 * outline on a 24 by 24 grid, pointing `down` or `right`. Private to the package: it is in no
 * barrel and no `exports` entry, so the glyph can change shape in one place without being API.
 *
 * It owns the geometry (the box, the stroke colour and cap, the path) and hides itself from
 * assistive technology. Everything else is the caller's and lands on the `svg`: size, stroke
 * width, `data-slot`, the turn. A caller that wants a different weight says so.
 */
export function CaretGlyph({
    direction,
    ...rest
}: SVGProps<SVGSVGElement> & {
    /** Which way the chevron points before any turn the caller gives it. */
    direction: 'down' | 'right';
}) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            aria-hidden="true"
            {...rest}
        >
            <path d={direction === 'down' ? 'm6 9 6 6 6-6' : 'm9 18 6-6-6-6'} />
        </svg>
    );
}

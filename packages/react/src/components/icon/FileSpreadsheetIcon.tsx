import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A page with a folded corner and a grid, the glyph of a spreadsheet.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 *
 * Its grid is the tightest drawing of the set: at 16px its lines stand about 3px apart. Draw
 * it at 20px or more where the grid has to be made out.
 */
export function FileSpreadsheetIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            {...rest}
            className={cn('size-4', className)}
        >
            <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
            <path d="M14 2v4a2 2 0 0 0 2 2h4" />
            <path d="M7.5 11h9v8h-9Z" />
            <path d="M7.5 15h9" />
            <path d="M12 11v8" />
        </svg>
    );
}

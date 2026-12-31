import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A drive with a closed front and two lights, the glyph of a place that stores files.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 */
export function DriveIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M5.4 6.2A2 2 0 0 1 7.2 5h9.6a2 2 0 0 1 1.8 1.2L22 13v4a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-4Z" />
            <path d="M2 13h20" />
            <path d="M6 16h.01" />
            <path d="M10 16h.01" />
        </svg>
    );
}

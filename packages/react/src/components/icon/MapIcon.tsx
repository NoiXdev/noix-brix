import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A folded paper map in three panels, the glyph of an open-the-map action.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 */
export function MapIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M9 4 3 6v14l6-2 6 2 6-2V4l-6 2-6-2z" />
            <path d="M9 4v14M15 6v14" />
        </svg>
    );
}

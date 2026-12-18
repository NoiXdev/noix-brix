import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A square in a circle, the glyph of stopping a task that is under way.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 */
export function CircleStopIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <circle cx="12" cy="12" r="9" />
            <rect x="9" y="9" width="6" height="6" rx="1" />
        </svg>
    );
}

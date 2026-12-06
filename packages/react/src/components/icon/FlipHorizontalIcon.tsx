import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * Two arrowheads pointing away from a vertical axis, the glyph of a left-to-right mirror.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 */
export function FlipHorizontalIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M12 3v18" />
            <path d="m16 7 5 5-5 5" />
            <path d="m8 7-5 5 5 5" />
        </svg>
    );
}

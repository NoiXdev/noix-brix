import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A circle holding a stem and a dot, the glyph beside a message that informs.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 */
export function InfoIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <circle cx="12" cy="12" r="10" />
            <path d="M12 16v-4" />
            <path d="M12 8h.01" />
        </svg>
    );
}

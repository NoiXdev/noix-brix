import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A drive with a person in front, the glyph of a drive several people share.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 */
export function SharedDriveIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M10.5 18H4a2 2 0 0 1-2-2v-4l3.4-6.8A2 2 0 0 1 7.2 4h9.6a2 2 0 0 1 1.8 1.2L20 8" />
            <path d="M2 12h10.5" />
            <path d="M6 15h.01" />
            <circle cx="18" cy="14" r="2.5" />
            <path d="M14 22a4 4 0 0 1 8 0" />
        </svg>
    );
}

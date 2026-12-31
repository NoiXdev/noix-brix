import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A page with a folded corner and a zip, the glyph of an archive.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 */
export function FileArchiveIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M10 6h.01" />
            <path d="M10 10h.01" />
            <path d="M8.5 14h3v4h-3Z" />
        </svg>
    );
}

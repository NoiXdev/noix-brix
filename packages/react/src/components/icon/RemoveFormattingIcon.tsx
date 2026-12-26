import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A letter T struck through, the glyph of clearing text formatting.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 */
export function RemoveFormattingIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M4 7V4h16v3" />
            <path d="M5 20h6" />
            <path d="M13 4 8 20" />
            <path d="m15 15 5 5" />
            <path d="m20 15-5 5" />
        </svg>
    );
}

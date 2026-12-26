import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A slanted letter I, the glyph of italic text.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 */
export function ItalicIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M15 5h-5" />
            <path d="M14 19H9" />
            <path d="M14.5 5 10 19" />
        </svg>
    );
}

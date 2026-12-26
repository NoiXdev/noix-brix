import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * Three lines with numbers, the glyph of a numbered list.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 */
export function ListOrderedIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M10 6h10M10 12h10M10 18h10" />
            <path d="M4 5.5 5.5 4.6V9" />
            <path d="M3.4 14.2c.1-.8.8-1.3 1.6-1.2.7.1 1.2.7 1.1 1.4-.1.9-2.3 1.8-2.7 3.4h2.9" />
        </svg>
    );
}

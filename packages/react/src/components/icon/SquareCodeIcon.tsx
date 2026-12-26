import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * Two angle brackets in a square, the glyph of a code block.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 */
export function SquareCodeIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="m10 9-3 3 3 3" />
            <path d="m14 15 3-3-3-3" />
            <rect x="3" y="3" width="18" height="18" rx="2" />
        </svg>
    );
}

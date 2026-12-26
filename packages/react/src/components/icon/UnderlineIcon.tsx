import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A letter U over a line, the glyph of underlined text.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 */
export function UnderlineIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M7 4v6a5 5 0 0 0 10 0V4" />
            <path d="M6 20h12" />
        </svg>
    );
}

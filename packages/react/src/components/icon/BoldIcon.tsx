import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A heavy letter B, the glyph of bold text.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 *
 * Deviation from the shared contract: `strokeWidth` is 2.4, not 2. A bold glyph drawn at the shared
 * weight is hardly heavier than its neighbours in a 16px toolbar; 2.4 is the weight the approved
 * design (docs/design/slice-e.html) uses. Still only a default.
 */
export function BoldIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
    return (
        <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            focusable="false"
            {...rest}
            className={cn('size-4', className)}
        >
            <path d="M7 5h6a3.5 3.5 0 0 1 0 7H7z" />
            <path d="M7 12h7a3.5 3.5 0 0 1 0 7H7z" />
        </svg>
    );
}

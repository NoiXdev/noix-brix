import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A letter H with a 6, the glyph of a sixth-level heading.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 */
export function Heading6Icon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M4 12h8" />
            <path d="M4 18V6" />
            <path d="M12 18V6" />
            <circle cx="19" cy="16" r="2" />
            <path d="M20 10c-2 2-3 3.5-3 6" />
        </svg>
    );
}

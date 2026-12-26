import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * Three lines with bullets, the glyph of a bulleted list.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 *
 * Deviation from the shared contract: the three bullets are filled (`fill="currentColor"`,
 * no stroke), because a stroked 3px dot reads as a ring at 16px. The lines keep the 2px stroke.
 */
export function ListIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M9 6h11M9 12h11M9 18h11" />
            <circle cx="4.5" cy="6" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="12" r="1.5" fill="currentColor" stroke="none" />
            <circle cx="4.5" cy="18" r="1.5" fill="currentColor" stroke="none" />
        </svg>
    );
}

import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A chevron pointing right, the glyph of going on or to the next item.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 *
 * Drawn by `date-picker/CalendarPanel.vue` as the default of its `next-icon` slot.
 */
export function ChevronRightIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="m9 18 6-6-6-6" />
        </svg>
    );
}

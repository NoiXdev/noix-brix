import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A chevron pointing left, the glyph of going back or to the previous item.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 *
 * Drawn by `date-picker/CalendarPanel.vue` as the default of its `prev-icon` slot.
 */
export function ChevronLeftIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="m15 18-6-6 6-6" />
        </svg>
    );
}

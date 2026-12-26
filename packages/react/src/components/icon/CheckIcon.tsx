import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A tick, the glyph of something done or chosen.
 *
 * Every attribute below is a DEFAULT. The caller's props are spread last on purpose, so a caller's
 * `strokeWidth={3}` replaces the 2 rather than being silently dropped; written first, it is dropped
 * with no error. `className` is the one prop that is merged rather than replaced, by `cn`, so
 * `size-3` beats the `size-4`.
 */
export function CheckIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="m5 12 5 5 9-10" />
        </svg>
    );
}

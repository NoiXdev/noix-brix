import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * Two chevrons, one up and one down, the glyph of a trigger that opens a list of choices.
 *
 * See `CheckIcon` for why the caller's props are spread last.
 */
export function ChevronsUpDownIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="m7 15 5 5 5-5" />
            <path d="m7 9 5-5 5 5" />
        </svg>
    );
}

import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * An open circle, the glyph of something under way; the caller turns it (`animate-spin`).
 *
 * See `CheckIcon` for why the caller's props are spread last.
 */
export function LoaderCircleIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M21 12a9 9 0 1 1-6.219-8.56" />
        </svg>
    );
}

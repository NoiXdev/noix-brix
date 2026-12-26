import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * An arrow pointing down onto a line, the glyph of a jump to the end.
 *
 * Every attribute below is a DEFAULT; see the contract in `index.ts`. The caller's props are spread
 * last so they win, and `className` is merged through `cn`.
 */
export function ArrowDownToLineIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M12 17V3" />
            <path d="m6 11 6 6 6-6" />
            <path d="M19 21H5" />
        </svg>
    );
}

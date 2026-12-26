import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * An envelope with a dot, the glyph of marking a message unread.
 *
 * Every attribute below is a DEFAULT: the caller's props are spread last, so a caller's
 * `strokeWidth` replaces the 2, and `className` is merged through `cn` so `size-3` beats the
 * `size-4`. Drawn inline because the package ships no icon set (ADR 0013).
 *
 * Deviation from the shared contract: the dot is filled (`fill="currentColor"`, no stroke),
 * because it is the unread mark and has to read as a solid point. The envelope keeps the 2px stroke.
 */
export function MailDotIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <rect x="3" y="6" width="15" height="12" rx="2" />
            <path d="m3 8 7.5 5L18 8" />
            <circle cx="19.5" cy="5.5" r="2.5" fill="currentColor" stroke="none" />
        </svg>
    );
}

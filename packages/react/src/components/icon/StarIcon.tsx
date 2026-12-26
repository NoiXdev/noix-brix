import type { SVGProps } from 'react';
import { cn } from '../../lib/cn';

/**
 * A five-pointed star, drawn as an outline, the glyph of a rating or a favourite.
 *
 * A caller fills it with `fill="currentColor"`, which is how the rating tells a given star from one
 * not yet given by shape as well as by colour. See `CheckIcon` for why the caller's props are
 * spread last.
 */
export function StarIcon({ className, ...rest }: SVGProps<SVGSVGElement>) {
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
            <path d="M12.00 3.50 L14.59 9.44 L21.04 10.06 L16.18 14.36 L17.58 20.69 L12.00 17.40 L6.42 20.69 L7.82 14.36 L2.96 10.06 L9.41 9.44 Z" />
        </svg>
    );
}

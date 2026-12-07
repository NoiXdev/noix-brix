import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { badgeVariants, type BadgeVariants } from './index';

export type BadgeProps = Omit<ComponentProps<'span'>, 'color'> & {
    /** The colour of the badge; `neutral` when not given. */
    tone?: BadgeVariants['tone'];
};

/** A small rounded label for a status or a count, coloured by its tone. */
export function Badge({ tone = 'neutral', className, children, ...rest }: BadgeProps) {
    return (
        <span
            {...rest}
            data-slot="badge"
            data-tone={tone}
            className={cn(badgeVariants({ tone }), className)}
        >
            {children}
        </span>
    );
}

import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { badgeVariants, type BadgeVariants } from './index';

export type BadgeProps = Omit<ComponentProps<'span'>, 'color'> & {
    tone?: BadgeVariants['tone'];
};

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

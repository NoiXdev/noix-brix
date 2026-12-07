import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type SectionTitleProps = ComponentProps<'div'>;

/** The heading of a section. */
export function SectionTitle({ className, children, ...rest }: SectionTitleProps) {
    return (
        <div
            {...rest}
            data-slot="section-title"
            className={cn('font-heading text-base leading-snug font-medium', className)}
        >
            {children}
        </div>
    );
}

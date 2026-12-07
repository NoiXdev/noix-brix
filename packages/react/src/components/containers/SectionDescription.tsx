import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type SectionDescriptionProps = ComponentProps<'div'>;

/** A line of muted text under a section's title. */
export function SectionDescription({ className, children, ...rest }: SectionDescriptionProps) {
    return (
        <div
            {...rest}
            data-slot="section-description"
            className={cn('text-muted-foreground text-sm', className)}
        >
            {children}
        </div>
    );
}

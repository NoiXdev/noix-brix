import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type SectionContentProps = ComponentProps<'div'>;

/** The region under a section's header that the application fills. */
export function SectionContent({ className, children, ...rest }: SectionContentProps) {
    return (
        <div {...rest} data-slot="section-content" className={cn('px-4', className)}>
            {children}
        </div>
    );
}

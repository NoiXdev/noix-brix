import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type SectionActionProps = ComponentProps<'div'>;

/** A control placed at the end of a section's header, beside the title. */
export function SectionAction({ className, children, ...rest }: SectionActionProps) {
    return (
        <div
            {...rest}
            data-slot="section-action"
            className={cn(
                'col-start-2 row-span-2 row-start-1 self-start justify-self-end',
                className,
            )}
        >
            {children}
        </div>
    );
}

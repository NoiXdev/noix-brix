import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type SectionActionProps = ComponentProps<'div'>;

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

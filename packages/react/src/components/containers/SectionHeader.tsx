import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';

export type SectionHeaderProps = ComponentProps<'div'>;

/**
 * The top of a section, holding its title, description and action above a divider. It must be a
 * direct child of `Section` for the accent bar to draw.
 */
export function SectionHeader({ className, children, ...rest }: SectionHeaderProps) {
    return (
        <div
            {...rest}
            data-slot="section-header"
            className={cn(
                'border-border gap-1 border-b p-4 relative grid auto-rows-min items-start has-data-[slot=section-action]:grid-cols-[1fr_auto] has-data-[slot=section-description]:grid-rows-[auto_auto] [[data-slot=section][data-brix-accent]>&]:before:bg-accent-base [[data-slot=section][data-brix-accent]>&]:before:absolute [[data-slot=section][data-brix-accent]>&]:before:inset-y-0 [[data-slot=section][data-brix-accent]>&]:before:left-0 [[data-slot=section][data-brix-accent]>&]:before:w-[3px]',
                className,
            )}
        >
            {children}
        </div>
    );
}

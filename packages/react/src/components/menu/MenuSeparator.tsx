import type { ComponentPropsWithRef } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { withoutChildState, withoutState } from './menuContext';

export type MenuSeparatorProps = ComponentPropsWithRef<typeof MenuPrimitive.Separator>;

/** What the library writes, which a consumer's prop or `asChild` child must not replace. */
const SEPARATOR_STATE = ['role', 'aria-orientation'] as const;

/**
 * A hairline between two groups of rows. It is not a row: the library gives it
 * `role="separator"` and the arrow keys step over it.
 *
 * `--border` is decoration here (1.2 to 1.5 against the panel, never a boundary a reader
 * depends on): the groups are named by their rows' own text. It runs to the panel's edge
 * (`-mx-1` cancels the panel's `p-1`) the way `SelectSeparator` does.
 */
export function MenuSeparator({ className, asChild, children, ...consumer }: MenuSeparatorProps) {
    const rest = withoutState(consumer, SEPARATOR_STATE);

    return (
        <MenuPrimitive.Separator
            {...rest}
            asChild={asChild}
            data-slot="menu-separator"
            className={cn('bg-border -mx-1 my-1 h-px', className)}
        >
            {withoutChildState(asChild, children, SEPARATOR_STATE)}
        </MenuPrimitive.Separator>
    );
}

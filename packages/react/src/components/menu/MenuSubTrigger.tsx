import { useContext, type ComponentPropsWithRef, type ReactNode } from 'react';
import { DropdownMenu as MenuPrimitive } from 'radix-ui';
import { cn } from '../../lib/cn';
import { ChevronRightIcon } from '../icon';
import { menuItemLayoutClass, menuRowClass } from './menuClasses';
import { ownId, ROW_STATE, SubTriggerId, useClaim, withoutState } from './menuContext';

export type MenuSubTriggerProps = Omit<
    ComponentPropsWithRef<typeof MenuPrimitive.SubTrigger>,
    'asChild'
> & {
    /** The glyph pointing at the sub-panel. Defaults to the package's own chevron. */
    indicatorIcon?: ReactNode;
};

/** What the engine writes on a sub-menu's trigger. */
const SUB_TRIGGER_STATE = [
    ...ROW_STATE,
    'aria-haspopup',
    'aria-expanded',
    'aria-controls',
    'data-state',
] as const;

/**
 * The row that opens a sub-menu, first inside a `MenuSub`. It looks like a `MenuItem` and the
 * arrow keys treat it as one, but it chooses nothing: Enter, Space and ArrowRight open the
 * sub-panel and move the focus into it, and ArrowLeft inside that panel closes it and comes back
 * here. A press opens it too, and so does resting the pointer on it for a tenth of a second.
 * `disabled` fades it and opens nothing.
 *
 * The glyph pointing at the sub-panel is `indicatorIcon`, which defaults to the package's own
 * chevron. The row's layout is `MenuItem`'s (label and glyph at either end, no wrapping) and a
 * `className` replaces it the same way. An `id` of your own is kept, and the sub-panel stays
 * named by it.
 *
 * The pointer is given 300ms to cross from this row to the sub-panel before hovering another row
 * closes it. The Vue row takes that figure as `graceDuration`; the library this package is built
 * on fixes it at the same 300ms and offers no prop, so there is none here.
 */
export function MenuSubTrigger({
    className,
    indicatorIcon,
    children,
    id,
    ...consumer
}: MenuSubTriggerProps) {
    const ids = useContext(SubTriggerId);
    const own = ownId(id);
    useClaim(ids?.claim, own);
    const rest = withoutState(consumer, SUB_TRIGGER_STATE);

    return (
        <MenuPrimitive.SubTrigger
            {...rest}
            {...(own === undefined ? {} : { id: own })}
            data-slot="menu-sub-trigger"
            className={cn(menuRowClass, menuItemLayoutClass, className)}
        >
            {children}
            {indicatorIcon ?? <ChevronRightIcon />}
        </MenuPrimitive.SubTrigger>
    );
}

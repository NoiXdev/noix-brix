import type { ComponentProps } from 'react';
import { formatLabel, isNavCount, NAV_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { MenuIcon } from '../icon';
import { navMenuButtonClass, navMenuDotClass } from './navClasses';

export type NavMenuButtonProps = Omit<ComponentProps<'button'>, 'children' | 'type'> & {
    /** What waits in the menu. Above 0 the button carries a dot and says the number. */
    waiting?: number;
};

/**
 * The top bar's menu button, which opens a `NavSidebar` drawer: a ghost icon button with the menu
 * glyph. It owns no open state: pass `aria-expanded` and `onClick` yourself, as for any button;
 * props and the `ref` land on the button.
 *
 * `waiting` is what waits in the menu: the column's `onWaitingChange` with the object door, or,
 * because a shut markup drawer cannot report, the consumer's own sum (core's `navCountTotal` over
 * their data). Above 0 the button draws an 8px `--destructive` dot on a 2px `--background` ring,
 * which is `aria-hidden`, and says the number in words at the end of its accessible NAME, "Menu, 3
 * waiting": a consumer's `aria-label`, else "Menu" (`navMenu`), then the waiting words
 * (`navMenuWaiting`), so neither replaces the other. The name rather than a description, because a
 * phone's screen reader always reads a name. A consumer's `aria-describedby` passes through as it
 * is, and the button keeps its own `data-slot`. The Vue button does the same. A value of 0 or
 * less, or one that is not a finite number, draws no dot and adds nothing to the name.
 */
export function NavMenuButton({
    waiting,
    className,
    'aria-label': ownLabel,
    ...rest
}: NavMenuButtonProps) {
    const labels = useFamilyLabels(NAV_LABELS);
    const shown = isNavCount(waiting);
    const base = ownLabel?.trim() ? ownLabel : labels.navMenu;
    const name = shown
        ? `${base}, ${formatLabel(labels.navMenuWaiting, { count: waiting })}`
        : base;
    return (
        <Button
            {...rest}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={name}
            className={cn(navMenuButtonClass, className)}
        >
            <MenuIcon />
            {shown ? <span aria-hidden="true" className={navMenuDotClass} /> : null}
        </Button>
    );
}

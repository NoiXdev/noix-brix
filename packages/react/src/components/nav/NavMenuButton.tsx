import { useId } from 'react';
import type { ComponentProps } from 'react';
import { formatLabel, isNavCount } from '@noix-dev/brix-core';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { MenuIcon } from '../icon';
import { navMenuButtonClass, navMenuDotClass } from './navClasses';

export type NavMenuButtonProps = Omit<ComponentProps<'button'>, 'children'> & {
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
 * which is `aria-hidden`, and says the number in words as its accessible DESCRIPTION, "3 waiting"
 * (`navMenuWaiting`), from a hidden element its `aria-describedby` names. The NAME is a consumer's
 * `aria-label`, else "Menu" (`navMenu`), so neither replaces the other: a consumer's
 * `aria-describedby` is kept and the waiting words follow it. The Vue button does the same. A value
 * of 0 or less, or one that is not a finite number, draws no dot and describes nothing.
 */
export function NavMenuButton({
    waiting,
    className,
    'aria-label': ownLabel,
    'aria-describedby': ownDescribedBy,
    ...rest
}: NavMenuButtonProps) {
    const labels = useUiLabels();
    const descriptionId = useId();
    const shown = isNavCount(waiting);
    const describedBy =
        [ownDescribedBy?.trim() ?? '', shown ? descriptionId : ''].filter(Boolean).join(' ') ||
        undefined;
    return (
        <Button
            {...rest}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={ownLabel?.trim() ? ownLabel : labels.navMenu}
            aria-describedby={describedBy}
            className={cn(navMenuButtonClass, className)}
        >
            <MenuIcon />
            {shown ? <span aria-hidden="true" className={navMenuDotClass} /> : null}
            {shown ? (
                <span id={descriptionId} hidden>
                    {formatLabel(labels.navMenuWaiting, { count: waiting })}
                </span>
            ) : null}
        </Button>
    );
}

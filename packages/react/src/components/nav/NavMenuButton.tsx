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
 * `waiting` is what waits in the menu (the column's `onWaitingChange`, or core's
 * `navCountTotal`). Above 0 the button draws an 8px `--destructive` dot on a 2px `--background`
 * ring, which is `aria-hidden`, and its name says the number in words: "Menu, 3 waiting"
 * (`navMenuWaiting`); otherwise it is named "Menu" (`navMenu`). A value of 0 or less, or one that
 * is not a finite number, draws no dot.
 */
export function NavMenuButton({ waiting, className, ...rest }: NavMenuButtonProps) {
    const labels = useUiLabels();
    const shown = isNavCount(waiting);
    return (
        <Button
            {...rest}
            type="button"
            variant="ghost"
            size="icon"
            aria-label={
                shown ? formatLabel(labels.navMenuWaiting, { count: waiting }) : labels.navMenu
            }
            className={cn(navMenuButtonClass, className)}
        >
            <MenuIcon />
            {shown ? <span aria-hidden="true" className={navMenuDotClass} /> : null}
        </Button>
    );
}

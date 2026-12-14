import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { SETTINGS_BLOCK } from './settingsClasses';

export type SettingsBlockProps = ComponentProps<'div'>;

/**
 * Free content inside a `SettingsCard`, for what is not a setting: a note, an empty state, a short
 * explanation. It takes a settings row's padding and its `--border` rule, and the first thing in
 * the card takes no rule, as a first row does. It sets no type: a note in it is the caller's (12.5px
 * in `--muted-foreground` reads as the card's description does), and an `EmptyState` in it keeps
 * its own padding.
 *
 * The other props and `className` land on the block.
 */
export function SettingsBlock({ className, children, ...rest }: SettingsBlockProps) {
    return (
        <div {...rest} data-slot="settings-block" className={cn(SETTINGS_BLOCK, className)}>
            {children}
        </div>
    );
}

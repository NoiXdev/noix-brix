import { ariaShortcut, shortcutKeys } from '@noix-dev/brix-core';
import type { ComponentPropsWithRef, ElementType } from 'react';
import { Button } from '../button';
import { Keycap } from '../keycap';
import { Tooltip } from '../tooltip';

/**
 * The button itself. The tooltip adds its own id to the `aria-describedby` of its trigger while it
 * is open; the button leaves that out, because the tooltip repeats the button's name.
 */
function Tool(
    given: ComponentPropsWithRef<'button'> & { size: 'icon-sm' | 'sm'; disabledReason?: string },
) {
    const rest = { ...given };
    delete rest['aria-describedby'];
    return <Button {...rest} type="button" variant="ghost" />;
}

/**
 * One button of the rich editor's toolbar, private to the family: the ghost button, named by
 * `label`, with a tooltip that shows that name on hover and on keyboard focus, and beside it the
 * keys that do the same in the text. The keys are said through `aria-keyshortcuts`. A button with a
 * `disabledReason` shows the reason instead. A natively disabled one takes no pointer and no focus,
 * so its tooltip never opens.
 */
export function RichEditorTool({
    label,
    shortcut,
    trigger: Trigger,
    size = 'icon-sm',
    ...rest
}: Omit<ComponentPropsWithRef<'button'>, 'aria-label'> & {
    label: string;
    /** The editor's own shortcut for it, as `shortcutKeys` reads it; only once the editor runs. */
    shortcut?: string;
    /** The menu's trigger, where the button opens a menu. Handed in, so that this draws no menu. */
    trigger?: ElementType;
    size?: 'icon-sm' | 'sm';
    disabledReason?: string;
}) {
    const tool = (
        <Tool
            {...rest}
            size={size}
            aria-label={label}
            aria-keyshortcuts={shortcut === undefined ? undefined : ariaShortcut(shortcut)}
        />
    );
    return (
        <Tooltip
            disabled={rest.disabledReason !== undefined}
            trigger={Trigger === undefined ? tool : <Trigger asChild>{tool}</Trigger>}
            content={
                <span className="inline-flex items-center gap-2">
                    {label}
                    {shortcut === undefined ? null : <Keycap keys={shortcutKeys(shortcut)} />}
                </span>
            }
        />
    );
}

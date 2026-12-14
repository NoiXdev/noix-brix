import type { ComponentProps } from 'react';
import { cn } from '../../lib/cn';
import { SETTINGS_LIST, SETTINGS_LIST_ROWS, SETTINGS_LIST_TRAY } from './settingsClasses';
import { SettingsListVariantContext } from './settingsListContext';

export type SettingsListProps = ComponentProps<'ul'> & {
    /** `rows` draws full-width items under rules; `tray` draws them on a tray. */
    variant?: 'rows' | 'tray';
};

/**
 * A list of things a setting holds (devices, keys, addresses), drawn inside a `SettingsCard` under
 * the row it belongs to. Its items are `SettingsListItem`s.
 *
 * `variant="rows"` (the default) draws each item as a full-width row with a settings row's padding
 * and rule, its glyph in a tile; `tray` draws the items inside the card's padding on a 40%
 * `--muted` tray, with no rule between them and a bare glyph.
 *
 * The caller names the list: `aria-label`, or `aria-labelledby` pointing at its row's label, so
 * the count of its items is announced under that name. It carries `role="list"`, because a
 * browser is known to drop the list role of a list drawn with `list-style: none` (not verified
 * here). Buttons a caller puts in a `tray` item sit on the tray's wash, and that pairing is the
 * caller's to check. The other props and `className` land on the `ul`.
 */
export function SettingsList({
    variant = 'rows',
    className,
    children,
    ...rest
}: SettingsListProps) {
    return (
        <ul
            {...rest}
            role="list"
            data-slot="settings-list"
            data-variant={variant}
            className={cn(
                SETTINGS_LIST,
                variant === 'tray' ? SETTINGS_LIST_TRAY : SETTINGS_LIST_ROWS,
                className,
            )}
        >
            <SettingsListVariantContext value={variant}>{children}</SettingsListVariantContext>
        </ul>
    );
}

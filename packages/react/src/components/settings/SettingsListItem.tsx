import { useContext, type ComponentProps, type ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import {
    SETTINGS_ITEM_ACTIONS,
    SETTINGS_ITEM_ACTIONS_PAST_GLYPH,
    SETTINGS_ITEM_ACTIONS_PAST_TILE,
    SETTINGS_ITEM_ACTIONS_UNDER_MENU,
    SETTINGS_ITEM_ICON_ROWS,
    SETTINGS_ITEM_ICON_TRAY,
    SETTINGS_ITEM_MENU,
    SETTINGS_ITEM_META,
    SETTINGS_ITEM_ROWS,
    SETTINGS_ITEM_TEXT,
    SETTINGS_ITEM_TITLE,
    SETTINGS_ITEM_TRAY,
} from './settingsClasses';
import { SettingsListVariantContext } from './settingsListContext';

export type SettingsListItemProps = Omit<ComponentProps<'li'>, 'title'> & {
    /** The item's name. */
    title: ReactNode;
    /** A muted line under the title. */
    meta?: ReactNode;
    /** The glyph: an icon. */
    icon?: ReactNode;
    /** The caller's buttons. */
    actions?: ReactNode;
    /** One menu trigger, kept at the end of the first line. */
    menu?: ReactNode;
};

/**
 * One item of a `SettingsList`: a glyph, a title, a muted meta line, and the caller's actions or a
 * menu. It draws as its list says (`rows` outside one). The title wraps rather than truncating,
 * because what tells two items apart is as often at the end of a name as at the start.
 *
 * `actions` holds buttons (`outline`, `sm`): below `sm` they go under the text, indented to it.
 * `menu` holds one menu trigger (a `Dropdown`, a kebab) and stays at the end of the first line at
 * every width; with both given, below `sm` the actions are drawn after the menu, so the visual
 * order differs from the focus order there. An action whose name has to say which item it acts on
 * (a kebab, "More for Workshop laptop") is the caller's to name. The icon's container is hidden
 * from assistive technology, so a glyph is decoration: what it would say belongs in the title or
 * the meta line.
 *
 * Nothing here is focusable and nothing listens: the controls are the caller's. The other props
 * and `className` land on the `li`.
 */
export function SettingsListItem({
    title,
    meta,
    icon,
    actions,
    menu,
    className,
    ...rest
}: SettingsListItemProps) {
    const tray = useContext(SettingsListVariantContext) === 'tray';
    const hasIcon = hasContent(icon);
    const hasMenu = hasContent(menu);
    return (
        <li
            {...rest}
            data-slot="settings-list-item"
            className={cn(tray ? SETTINGS_ITEM_TRAY : SETTINGS_ITEM_ROWS, className)}
        >
            {hasIcon ? (
                <span
                    data-slot="settings-list-item-icon"
                    aria-hidden="true"
                    className={tray ? SETTINGS_ITEM_ICON_TRAY : SETTINGS_ITEM_ICON_ROWS}
                >
                    {icon}
                </span>
            ) : null}
            <div className={SETTINGS_ITEM_TEXT}>
                <div data-slot="settings-list-item-title" className={SETTINGS_ITEM_TITLE}>
                    {title}
                </div>
                {hasContent(meta) ? (
                    <div data-slot="settings-list-item-meta" className={SETTINGS_ITEM_META}>
                        {meta}
                    </div>
                ) : null}
            </div>
            {hasContent(actions) ? (
                <div
                    data-slot="settings-list-item-actions"
                    className={cn(
                        SETTINGS_ITEM_ACTIONS,
                        hasIcon &&
                            (tray
                                ? SETTINGS_ITEM_ACTIONS_PAST_GLYPH
                                : SETTINGS_ITEM_ACTIONS_PAST_TILE),
                        hasMenu && SETTINGS_ITEM_ACTIONS_UNDER_MENU,
                    )}
                >
                    {actions}
                </div>
            ) : null}
            {hasMenu ? (
                <div data-slot="settings-list-item-menu" className={SETTINGS_ITEM_MENU}>
                    {menu}
                </div>
            ) : null}
        </li>
    );
}

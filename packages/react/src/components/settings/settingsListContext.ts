import { createContext } from 'react';

/** What a `SettingsList` draws its items as. */
export type SettingsListVariant = 'rows' | 'tray';

/**
 * The variant a `SettingsList` hands its items. Private to the family: an item outside a list
 * reads the default and draws `rows`.
 */
export const SettingsListVariantContext = createContext<SettingsListVariant>('rows');

import type { InjectionKey, Ref } from 'vue';

/** What a `SettingsList` draws its items as. */
export type SettingsListVariant = 'rows' | 'tray';

/**
 * The variant a `SettingsList` hands its items. Private to the family: an item outside a list
 * injects nothing and draws `rows`.
 */
export const SETTINGS_LIST_VARIANT: InjectionKey<Readonly<Ref<SettingsListVariant>>> =
    Symbol('settings-list-variant');

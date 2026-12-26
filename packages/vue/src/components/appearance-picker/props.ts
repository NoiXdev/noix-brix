// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.
import type { AppearanceAlign, AppearanceChange, AppearanceGroupName, AppearanceLayout } from '.';
import type { PageDensity, TableDensity, ThemePreference } from '@noix-dev/brix-core';
import type { HTMLAttributes } from 'vue';

export interface AppearancePickerProps {
    /** The theme names on offer, in order. A name is a `data-brix-theme` value. */
    themes: string[];
    /**
     * A display name per theme, keyed by the name as `themes` lists it. A theme with no
     * entry, or an entry that is empty once trimmed, shows its name capitalised; a key
     * that names no listed theme is ignored. Only what is drawn changes, never the value
     * stored, written or emitted.
     */
    themeLabels?: Record<string, string>;
    /** Prefix of the four storage keys, as handed to `initAppearance`. */
    storagePrefix: string;
    /**
     * `rows` draws every group in place; `popover` puts them in a panel behind one trigger
     * button; `segment` draws the first group alone at its container's full width.
     */
    layout?: AppearanceLayout;
    /**
     * Draws the group's title as a heading above the `segment` layout, which then names
     * the group. Ignored by the other layouts.
     */
    heading?: boolean;
    /**
     * Which edge of the trigger the `popover` panel lines up with. `end` is what a
     * trigger at the right-hand end of a header wants; the default keeps every
     * existing mounting exactly where it is. Ignored by the `rows` layout.
     */
    align?: AppearanceAlign;
    /** The named theme, as `v-model:theme`. Given (not `null`), the group is controlled. */
    theme?: string | null;
    /** The colour mode, as `v-model:mode`. Given (not `null`), the group is controlled. */
    mode?: ThemePreference | null;
    /** The table density, as `v-model:table-density`. Given (not `null`), it is controlled. */
    tableDensity?: TableDensity | null;
    /** The page density, as `v-model:page-density`. Given (not `null`), it is controlled. */
    pageDensity?: PageDensity | null;
    /**
     * Saves an uncontrolled pick after it has been applied. A rejected promise, or a
     * throw, rolls the latest pick of that group back and emits `persist-error`.
     */
    persist?: (change: AppearanceChange) => void | Promise<void>;
    /** Disables every option; the popover's trigger still opens the panel. */
    disabled?: boolean;
    /** Why the picker is disabled: a note atop the panel or the rows, which each group names. */
    disabledReason?: string;
    /** The groups drawn, in the picker's own order whatever the array's. All four by default. */
    groups?: AppearanceGroupName[];
    /** Draws the popover panel teleported to the body, through `PopoverPanel`. */
    portal?: boolean;
    class?: HTMLAttributes['class'];
}

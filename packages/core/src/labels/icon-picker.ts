// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';
import { noMatches } from './common';

// Declared first, so its values are typed `string` rather than their literal wording.
const iconPicker = {
    noMatches,
    iconPickerChoose: 'Choose a symbol',
    iconPickerSearch: 'Search symbols',
    iconPickerCurrent: 'Currently chosen',
    iconPickerNone: 'No symbol',
    iconPickerUse: 'Use {symbol}',
    iconPickerGroupSport: 'Sport',
    iconPickerGroupEvents: 'Events',
    iconPickerGroupPlaces: 'Places',
    iconPickerGroupOffice: 'Office',
    iconPickerGroupPeople: 'People',
    iconPickerGroupAwards: 'Awards',
    iconPickerGroupCulture: 'Culture',
    iconPickerGroupFood: 'Food',
    iconPickerGroupNature: 'Nature',
    iconPickerGroupSymbols: 'Symbols',
} satisfies Partial<UiLabels>;

/** The labels the icon picker family reads, with their English defaults. */
export const ICON_PICKER_LABELS = Object.freeze(iconPicker);

/** The icon picker family's labels. */
export type IconPickerLabels = typeof ICON_PICKER_LABELS;

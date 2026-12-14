// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const appearancePicker = {
    appearanceTitle: 'Appearance',
    appearanceOpen: 'Appearance settings: {theme}',
    appearanceTheme: 'Theme',
    appearanceThemeText: 'The colour palette used across the whole application.',
    appearanceMode: 'Mode',
    appearanceModeText: 'Follow the system setting, or pin light or dark.',
    appearanceModeLight: 'Light',
    appearanceModeDark: 'Dark',
    appearanceModeSystem: 'System',
    appearanceDensity: 'Density',
    appearanceTableDensity: 'Table density',
    appearanceTableDensityText: 'How much room each table row takes.',
    appearancePageDensity: 'Page density',
    appearancePageDensityText: 'How tightly record and form pages are packed.',
    appearanceDensityTables: 'Tables',
    appearanceDensityPages: 'Pages',
    appearanceDensityComfortable: 'Comfortable',
    appearanceDensityNormal: 'Normal',
    appearanceDensityCompact: 'Compact',
    appearanceDensityDense: 'Dense',
} satisfies Partial<UiLabels>;

/** The labels the appearance picker family reads, with their English defaults. */
export const APPEARANCE_PICKER_LABELS = Object.freeze(appearancePicker);

/** The appearance picker family's labels. */
export type AppearancePickerLabels = typeof APPEARANCE_PICKER_LABELS;

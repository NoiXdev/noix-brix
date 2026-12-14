// Type-only on purpose: a family's module graph must not reach the module that holds the whole
// table of defaults.
import type { UiLabels } from '../labels';

// Declared first, so its values are typed `string` rather than their literal wording.
const timeZoneSelect = {
    timeZoneDevice: 'On this device',
    timeZoneSearch: 'Search a city or an offset',
    timeZoneNow: 'currently {offset}',
    timeZonePlaceholder: 'Choose a time zone',
    timeZoneRegionAfrica: 'Africa',
    timeZoneRegionAmerica: 'America',
    timeZoneRegionAntarctica: 'Antarctica',
    timeZoneRegionArctic: 'Arctic',
    timeZoneRegionAsia: 'Asia',
    timeZoneRegionAtlantic: 'Atlantic',
    timeZoneRegionAustralia: 'Australia',
    timeZoneRegionEurope: 'Europe',
    timeZoneRegionIndian: 'Indian Ocean',
    timeZoneRegionPacific: 'Pacific',
    timeZoneRegionOther: 'Other',
} satisfies Partial<UiLabels>;

/** The labels the time zone select family reads, with their English defaults. */
export const TIME_ZONE_SELECT_LABELS = Object.freeze(timeZoneSelect);

/** The time zone select family's labels. */
export type TimeZoneSelectLabels = typeof TIME_ZONE_SELECT_LABELS;

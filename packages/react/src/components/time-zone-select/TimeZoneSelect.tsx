import {
    allTimeZones,
    deviceTimeZone,
    formatLabel,
    matchTimeZone,
    timeZoneLocale,
    timeZoneOptions,
} from '@noix-dev/brix-core';
import type { TimeZoneOption, UiLabels } from '@noix-dev/brix-core';
import { useMemo, useState } from 'react';
import { useUiLabels } from '../../labels';
import { useControllableState } from '../../lib/useControllableState';
import { SearchSelect, type SearchSelectProps } from '../search-select/SearchSelect';
import type { SearchSelectOption } from '../search-select/types';

export type TimeZoneSelectProps = Omit<
    SearchSelectProps,
    | 'value'
    | 'defaultValue'
    | 'onValueChange'
    | 'options'
    | 'onCreate'
    | 'onSearch'
    | 'selectedLabel'
    | 'selectedUnavailable'
    | 'unavailableLabel'
    | 'hintInTrigger'
    | 'renderMark'
    | 'searchOnOpen'
    | 'searchPlaceholder'
    | 'emptyText'
    | 'loading'
    | 'creatable'
    | 'serverFilter'
    | 'placeholder'
> & {
    /** The zone id, or `null` for none. `null` is a controlled, empty field. */
    value?: string | null;
    /** The zone the field starts on while it keeps its own. */
    defaultValue?: string | null;
    /** The chosen zone id, or `null` when the field is cleared. */
    onValueChange?: (zone: string | null) => void;
    /** The zone ids on offer, in place of every zone the runtime knows. */
    zones?: readonly string[];
    /** The language the zones' generic names are in; the document's `lang` without it. */
    locale?: string;
    /** The instant the offsets are read at; without it, the moment the list opens. */
    now?: Date;
    /** The trigger's text while no zone is chosen; the contract's `timeZonePlaceholder`. */
    placeholder?: string;
};

/** The heading key of each group. */
const HEADINGS: Record<TimeZoneOption['region'], keyof UiLabels> = {
    device: 'timeZoneDevice',
    africa: 'timeZoneRegionAfrica',
    america: 'timeZoneRegionAmerica',
    antarctica: 'timeZoneRegionAntarctica',
    arctic: 'timeZoneRegionArctic',
    asia: 'timeZoneRegionAsia',
    atlantic: 'timeZoneRegionAtlantic',
    australia: 'timeZoneRegionAustralia',
    europe: 'timeZoneRegionEurope',
    indian: 'timeZoneRegionIndian',
    pacific: 'timeZoneRegionPacific',
    other: 'timeZoneRegionOther',
};

/**
 * A time zone field: `SearchSelect` with every zone the runtime knows, grouped by region, each
 * named by its city, described by its generic name in the reader's language and carrying its
 * offset now ("UTC+01:00", a true minus sign west of Greenwich). The zone the device runs in heads
 * the list under "On this device" and is not repeated under its region. The value is the zone id
 * (`'Europe/Berlin'`), which is what a server stores; the trigger shows the city and the offset.
 *
 * THE ZONES are `Intl.supportedValuesOf('timeZone')`, or `['UTC']` where the runtime has no such
 * list; `zones` replaces them. An id `Intl` refuses is left out. Nothing here is a table of
 * offsets: each is read from `Intl` for `now`, or for the moment the list opens without it, so
 * summer time is in it.
 *
 * SEARCH matches the city, the id, the generic name and the offset written several ways (`+2`,
 * `+02`, `UTC+2`, `UTC+02:00`, `-5` with either minus), through core's `matchTimeZone`.
 *
 * A STORED ZONE THE LIST DOES NOT HOLD is shown as it is stored, marked unavailable, and is never
 * replaced: nothing is reported until the reader picks.
 *
 * THE LANGUAGE of the generic names is `locale`, else the document's `lang`, else the runtime's.
 * The words around them come from the labels contract (`timeZoneDevice`, `timeZoneSearch`,
 * `timeZoneNow`, `timeZonePlaceholder` and the `timeZoneRegion…` headings).
 *
 * Other props (`id`, `disabled`, `clearable`, `aria-*`, handlers, `ref`) land on the trigger, as on
 * `SearchSelect`.
 */
export function TimeZoneSelect({
    value,
    defaultValue,
    onValueChange,
    zones,
    locale,
    now,
    placeholder,
    ...rest
}: TimeZoneSelectProps) {
    const labels = useUiLabels();
    const [model, setModel] = useControllableState<string | null>({
        value,
        defaultValue: defaultValue ?? null,
        onChange: onValueChange,
    });
    // The instant read while no `now` is given: set again each time the list opens.
    const [opened, setOpened] = useState(() => new Date());
    const [term, setTerm] = useState('');

    const at = now ?? opened;
    const all = useMemo(
        () =>
            timeZoneOptions({
                zones: zones ?? allTimeZones(),
                locale: timeZoneLocale(locale),
                at,
                device: deviceTimeZone(),
            }),
        [zones, locale, at],
    );
    const options: SearchSelectOption[] = all
        .filter((zone) => matchTimeZone(zone, term))
        .map((zone) => ({
            value: zone.id,
            label: zone.city,
            description: zone.genericName || undefined,
            hint: zone.offset,
            hintLabel: formatLabel(labels.timeZoneNow, { offset: zone.offset }),
            group: labels[HEADINGS[zone.region]] as string,
        }));
    const chosen = all.find((zone) => zone.id === model);
    const unavailable = model !== null && chosen === undefined;

    return (
        <SearchSelect
            {...rest}
            value={model}
            onValueChange={(next) => setModel(next as string | null)}
            options={options}
            placeholder={placeholder ?? labels.timeZonePlaceholder}
            searchPlaceholder={labels.timeZoneSearch}
            selectedLabel={unavailable ? (model ?? undefined) : chosen?.city}
            selectedUnavailable={unavailable}
            hintInTrigger
            serverFilter
            searchOnOpen
            onSearch={(text) => {
                // The list opening searches for nothing: that is when the offsets are read again.
                if (text === '') setOpened(new Date());
                setTerm(text);
            }}
        />
    );
}

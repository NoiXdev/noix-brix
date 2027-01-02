import {
    TIME_ZONE_SELECT_LABELS,
    allTimeZones,
    deviceTimeZone,
    formatLabel,
    listedTimeZone,
    matchTimeZone,
    resolveDateLocale,
    sameTimeZone,
    timeZoneOptions,
} from '@noix-dev/brix-core';
import type { TimeZoneOption, TimeZoneSelectLabels } from '@noix-dev/brix-core';
import { useMemo, useState } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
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
    // The compact size is the search select's alone for now, as the Vue field draws it.
    | 'size'
    | 'renderMark'
    | 'searchOnOpen'
    | 'searchPlaceholder'
    | 'emptyText'
    | 'loading'
    | 'creatable'
    | 'noneOption'
    | 'createOnEmpty'
    | 'hideCreateOnExactMatch'
    | 'createLabel'
    | 'actions'
    | 'serverFilter'
    | 'debounce'
    | 'moreText'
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
    /**
     * The language the zones' generic names are in; without it the provided one, else the
     * document's `lang`.
     */
    locale?: string;
    /** The instant the offsets are read at; without it, the moment the list opens. */
    now?: Date;
    /** The trigger's text while no zone is chosen; the contract's `timeZonePlaceholder`. */
    placeholder?: string;
};

/** The heading key of each group. */
const HEADINGS: Record<TimeZoneOption['region'], keyof TimeZoneSelectLabels> = {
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
 * THE ZONES are `Intl.supportedValuesOf('timeZone')`, with `UTC` where that list has none, or
 * `['UTC']` where the runtime has no such list; `zones` replaces them. An id `Intl` refuses is
 * left out. Nothing here is a table of offsets: each is read from `Intl` for `now` (an unreadable
 * `now` is now), or for the moment the list opens without it, so summer time is in it. A closed
 * field reads only the chosen zone; the whole list is built when it first opens, once per hour.
 *
 * ONE ZONE, TWO SPELLINGS. A stored id the list spells another way (`Asia/Kolkata` where the
 * runtime lists `Asia/Calcutta`) is that row, chosen, and is never rewritten by reading it; a new
 * choice reports the id as listed. `''` is no zone.
 *
 * SEARCH matches the city, the id, the generic name and the offset written several ways (`+2`,
 * `+02`, `UTC+2`, `UTC+02:00`, `-5` with either minus), through core's `matchTimeZone`.
 *
 * A STORED ZONE THE LIST DOES NOT HOLD is shown as it is stored, marked unavailable, and is never
 * replaced: nothing is reported until the reader picks.
 *
 * THE LANGUAGE of the generic names is the date families' (`locale`, else the provided language,
 * else the document's `lang`, resolved as a date field resolves it, German for one `Intl`
 * refuses), spec 9.2.
 * The words around them come from the labels contract (`timeZoneDevice`, `timeZoneSearch`,
 * `timeZoneNow`, `timeZonePlaceholder` and the `timeZoneRegion…` headings).
 *
 * Other props (`id`, `disabled`, `clearable`, `aria-*`, handlers, `ref`, the three icons,
 * `onOpenChange`) go to `SearchSelect`, as there.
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
    const labels = useFamilyLabels(TIME_ZONE_SELECT_LABELS);
    const provided = useUiLanguage();
    const [model, setModel] = useControllableState<string | null>({
        value,
        defaultValue: defaultValue ?? null,
        onChange: onValueChange,
    });
    // The zone the device runs in, read once.
    const [device] = useState(deviceTimeZone);
    // The instant read while no `now` is given: set again each time the list opens.
    const [opened, setOpened] = useState(() => new Date());
    const [open, setOpen] = useState(false);
    // The whole list is built on the first opening, and kept (core keeps it per hour).
    const [wanted, setWanted] = useState(false);
    const [term, setTerm] = useState('');

    // The date families' rule, written out: this family is in the barrel and the date-picker
    // directory is behind a door, so nothing of that directory may be imported here.
    // The day a date defaults provider carries a locale, `dateDefaults` has to move out of the
    // door directory so that this family can read it too (spec 9.2); until then the two agree.
    const lang = resolveDateLocale(
        locale ??
            (provided || (typeof document !== 'undefined' ? document.documentElement.lang : '')),
    );
    const list = zones ?? allTimeZones();
    const at = now !== undefined && !Number.isNaN(now.getTime()) ? now : opened;
    // The stored zone, `''` read as none, and as the list spells it.
    const stored = model === '' ? null : model;
    const listed = stored === null ? null : listedTimeZone(list, stored);

    const all = wanted ? timeZoneOptions({ zones: list, locale: lang, at, device }) : null;
    const chosen =
        listed === null
            ? undefined
            : (all ?? timeZoneOptions({ zones: [listed], locale: lang, at, device })).find(
                  (zone) => zone.id === listed,
              );
    const unavailable = stored !== null && chosen === undefined;

    const options = useMemo<SearchSelectOption[]>(() => {
        const toOption = (zone: TimeZoneOption): SearchSelectOption => ({
            value: zone.id,
            label: zone.city,
            description: zone.genericName || undefined,
            hint: zone.offset,
            hintLabel: formatLabel(labels.timeZoneNow, { offset: zone.offset }),
            group: labels[HEADINGS[zone.region]],
        });
        // While the list is shut only the chosen zone is drawn: it is all the trigger reads.
        if (!open || all === null) {
            return chosen === undefined ? [] : [toOption(chosen)];
        }
        return all.filter((zone) => matchTimeZone(zone, term)).map(toOption);
    }, [open, all, chosen, term, labels]);

    return (
        <SearchSelect
            {...rest}
            value={listed ?? stored}
            onValueChange={(next) => {
                // The stored zone chosen again, under whichever spelling, changes nothing.
                if (next !== null && sameTimeZone(String(next), stored)) return;
                setModel(next as string | null);
            }}
            options={options}
            placeholder={placeholder ?? labels.timeZonePlaceholder}
            searchPlaceholder={labels.timeZoneSearch}
            selectedLabel={unavailable ? (stored ?? undefined) : chosen?.city}
            selectedUnavailable={unavailable}
            hintInTrigger
            serverFilter
            searchOnOpen
            onSearch={setTerm}
            onOpenChange={(next) => {
                setOpen(next);
                setTerm('');
                if (next) {
                    // The list opening is when the offsets are read again.
                    setOpened(new Date());
                    setWanted(true);
                }
                rest.onOpenChange?.(next);
            }}
        />
    );
}

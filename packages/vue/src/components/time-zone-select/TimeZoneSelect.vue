<script setup lang="ts">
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
import { computed, ref } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { usePageLanguage } from '../../lib/pageLanguage';
import SearchSelect from '../search-select/SearchSelect.vue';
import type { SearchSelectOption } from '../search-select/types';
import type { ElementPassThrough } from '../../lib/passThrough';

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
 * choice emits the id as listed. `''` is no zone.
 *
 * SEARCH matches the city, the id, the generic name and the offset written several ways (`+2`,
 * `+02`, `UTC+2`, `UTC+02:00`, `-5` with either minus), through core's `matchTimeZone`.
 *
 * A STORED ZONE THE LIST DOES NOT HOLD is shown as it is stored, marked unavailable, and is never
 * replaced: nothing is emitted until the reader picks.
 *
 * THE LANGUAGE of the generic names is the date families' (`locale`, else the provided language,
 * else the document's `lang` once mounted, resolved as a date field resolves it, German for one
 * `Intl` refuses), spec 9.2.
 * The words around them come from the labels contract (`timeZoneDevice`, `timeZoneSearch`,
 * `timeZoneNow`, `timeZonePlaceholder` and the `timeZoneRegion…` headings).
 *
 * Attributes (`id`, `name`, `aria-*`, listeners) land on the trigger, as on `SearchSelect`, and the
 * `chevron-icon`, `search-icon` and `clear-icon` slots are its.
 *
 * `size` is not one of its props: a `size="sm"` attribute falls through to `SearchSelect`, which
 * then draws its compact trigger, but it is not typed or promised here, as the React field's props
 * leave it out. The compact size reaches this field in a slice of its own.
 */

const props = withDefaults(
    defineProps<
        {
            /** The zone id, or `null` for none. */
            modelValue?: string | null;
            /** The zone ids on offer, in place of every zone the runtime knows. */
            zones?: readonly string[];
            /**
             * The language of the zones' generic names; without it the provided one, else the
             * document's `lang`.
             */
            locale?: string;
            /** The instant the offsets are read at; without it, the moment the list opens. */
            now?: Date;
            /** The trigger's text while no zone is chosen; the contract's `timeZonePlaceholder`. */
            placeholder?: string;
            /** Greys the field out; the list does not open. */
            disabled?: boolean;
            /** Shows a button that clears the zone. */
            clearable?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        modelValue: null,
        zones: undefined,
        locale: undefined,
        now: undefined,
        placeholder: undefined,
        disabled: false,
        clearable: true,
    },
);

const emit = defineEmits<{
    /** The chosen zone id, or `null` when the field is cleared. */
    (e: 'update:modelValue', value: string | null): void;
}>();

const slots = defineSlots<{
    /** The arrow at the trigger's end. */
    'chevron-icon'?: () => unknown;
    /** The glyph beside the search field. */
    'search-icon'?: () => unknown;
    /** The glyph on the clear button. */
    'clear-icon'?: () => unknown;
}>();

const labels = useFamilyLabels(TIME_ZONE_SELECT_LABELS);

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

/** The zone the device runs in, read once. */
const device = deviceTimeZone();
// The date families' rule, written out: this family is in the barrel and the date-picker
// directory is behind a door, so nothing of that directory may be imported here.
// The day a date defaults provider carries a locale, `dateDefaults` has to move out of the door
// directory so that this family can read it too (spec 9.2); until then the two rules agree.
// The page's language is the provided one, else the document's once the select has mounted.
const pageLanguage = usePageLanguage();
const locale = computed(() => resolveDateLocale(props.locale ?? pageLanguage.value));
const zones = computed(() => props.zones ?? allTimeZones());

/** The stored zone, `''` read as none. */
const value = computed(() => (props.modelValue === '' ? null : props.modelValue));
/** The stored zone as the list spells it. */
const listed = computed(() =>
    value.value === null ? null : listedTimeZone(zones.value, value.value),
);

/** The instant read while no `now` is given: set again each time the list opens. */
const opened = ref(new Date());
const at = computed(() =>
    props.now !== undefined && !Number.isNaN(props.now.getTime()) ? props.now : opened.value,
);
const open = ref(false);
/** The whole list is built on the first opening, and kept (core keeps it per hour). */
const wanted = ref(false);
const term = ref('');

const all = computed(() =>
    wanted.value
        ? timeZoneOptions({ zones: zones.value, locale: locale.value, at: at.value, device })
        : null,
);

const chosen = computed(() => {
    const id = listed.value;
    if (id === null) {
        return undefined;
    }
    const from =
        all.value ?? timeZoneOptions({ zones: [id], locale: locale.value, at: at.value, device });
    return from.find((zone) => zone.id === id);
});
const unavailable = computed(() => value.value !== null && chosen.value === undefined);

function toOption(zone: TimeZoneOption): SearchSelectOption {
    return {
        value: zone.id,
        label: zone.city,
        description: zone.genericName || undefined,
        hint: zone.offset,
        hintLabel: formatLabel(labels.value.timeZoneNow, { offset: zone.offset }),
        group: labels.value[HEADINGS[zone.region]],
    };
}

/** While the list is shut only the chosen zone is drawn: it is all the trigger reads. */
const options = computed<SearchSelectOption[]>(() => {
    if (!open.value || all.value === null) {
        return chosen.value === undefined ? [] : [toOption(chosen.value)];
    }
    return all.value.filter((zone) => matchTimeZone(zone, term.value)).map(toOption);
});

function onOpen(next: boolean): void {
    open.value = next;
    term.value = '';
    if (next) {
        // The list opening is when the offsets are read again.
        opened.value = new Date();
        wanted.value = true;
    }
}

function onSearch(text: string): void {
    term.value = text;
}

function onPick(next: string | number | null): void {
    // The stored zone chosen again, under whichever spelling, changes nothing.
    if (next !== null && sameTimeZone(String(next), value.value)) {
        return;
    }
    emit('update:modelValue', next as string | null);
}
</script>

<template>
    <SearchSelect
        :model-value="listed ?? value"
        :options="options"
        :placeholder="props.placeholder ?? labels.timeZonePlaceholder"
        :search-placeholder="labels.timeZoneSearch"
        :selected-label="unavailable ? (value ?? undefined) : chosen?.city"
        :selected-unavailable="unavailable"
        :disabled="props.disabled"
        :clearable="props.clearable"
        hint-in-trigger
        server-filter
        search-on-open
        @search="onSearch"
        @update:open="onOpen"
        @update:model-value="onPick"
    >
        <template v-if="slots['chevron-icon']" #chevron-icon><slot name="chevron-icon" /></template>
        <template v-if="slots['search-icon']" #search-icon><slot name="search-icon" /></template>
        <template v-if="slots['clear-icon']" #clear-icon><slot name="clear-icon" /></template>
    </SearchSelect>
</template>

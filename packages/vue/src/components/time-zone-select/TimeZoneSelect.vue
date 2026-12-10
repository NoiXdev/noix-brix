<script setup lang="ts">
import {
    allTimeZones,
    deviceTimeZone,
    formatLabel,
    matchTimeZone,
    timeZoneLocale,
    timeZoneOptions,
} from '@noix-dev/brix-core';
import type { TimeZoneOption, UiLabels } from '@noix-dev/brix-core';
import { computed, ref } from 'vue';
import { useUiLabels } from '../../labels';
import SearchSelect from '../search-select/SearchSelect.vue';
import type { SearchSelectOption } from '../search-select/types';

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
 * replaced: nothing is emitted until the reader picks.
 *
 * THE LANGUAGE of the generic names is `locale`, else the document's `lang`, else the runtime's.
 * The words around them come from the labels contract (`timeZoneDevice`, `timeZoneSearch`,
 * `timeZoneNow`, `timeZonePlaceholder` and the `timeZoneRegion…` headings).
 *
 * Attributes (`id`, `name`, `aria-*`, listeners) land on the trigger, as on `SearchSelect`.
 */

const props = withDefaults(
    defineProps<{
        /** The zone id, or `null` for none. */
        modelValue?: string | null;
        /** The zone ids on offer, in place of every zone the runtime knows. */
        zones?: readonly string[];
        /** The language the zones' generic names are in; the document's `lang` without it. */
        locale?: string;
        /** The instant the offsets are read at; without it, the moment the list opens. */
        now?: Date;
        /** The trigger's text while no zone is chosen; the contract's `timeZonePlaceholder`. */
        placeholder?: string;
        /** Greys the field out; the list does not open. */
        disabled?: boolean;
        /** Shows a button that clears the zone. */
        clearable?: boolean;
    }>(),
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

const labels = useUiLabels();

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

/** The instant read while no `now` is given: set again each time the list opens. */
const opened = ref(new Date());
const term = ref('');

const all = computed(() =>
    timeZoneOptions({
        zones: props.zones ?? allTimeZones(),
        locale: timeZoneLocale(props.locale),
        at: props.now ?? opened.value,
        device: deviceTimeZone(),
    }),
);

const options = computed<SearchSelectOption[]>(() =>
    all.value
        .filter((zone) => matchTimeZone(zone, term.value))
        .map((zone) => ({
            value: zone.id,
            label: zone.city,
            description: zone.genericName || undefined,
            hint: zone.offset,
            hintLabel: formatLabel(labels.value.timeZoneNow, { offset: zone.offset }),
            group: labels.value[HEADINGS[zone.region]] as string,
        })),
);

const chosen = computed(() => all.value.find((zone) => zone.id === props.modelValue));
const unavailable = computed(() => props.modelValue !== null && chosen.value === undefined);

function onSearch(text: string): void {
    // The list opening searches for nothing: that is when the offsets are read again.
    if (text === '') {
        opened.value = new Date();
    }
    term.value = text;
}
</script>

<template>
    <SearchSelect
        :model-value="props.modelValue"
        :options="options"
        :placeholder="props.placeholder ?? labels.timeZonePlaceholder"
        :search-placeholder="labels.timeZoneSearch"
        :selected-label="unavailable ? (props.modelValue ?? undefined) : chosen?.city"
        :selected-unavailable="unavailable"
        :disabled="props.disabled"
        :clearable="props.clearable"
        hint-in-trigger
        server-filter
        search-on-open
        @search="onSearch"
        @update:model-value="(value) => emit('update:modelValue', value as string | null)"
    />
</template>

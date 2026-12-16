<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
    formatRelativeTime,
    relativeTimeCadenceMs,
    relativeTimeRefreshMs,
    subscribeRelativeTimeClock,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import type { ElementPassThrough } from '../../lib/passThrough';
import { Tooltip } from '../tooltip';

/**
 * A moment worded against the clock ("5 min. ago", "yesterday", "in 2 hr.") in a `<time>`
 * element that keeps itself current. Its ink is the surrounding text's: it draws no colour of its
 * own. Hovering or focusing it shows the exact time in a tooltip, which is the element's
 * **description** (`aria-describedby`, only while the tooltip is open): the visible text is its
 * content and the exact time comes after it, so a screen reader reads the same two things in the
 * same order a sighted reader sees them.
 *
 * THE WORDING IS THE RUNTIME'S (`Intl.RelativeTimeFormat`, short style), so the label catalogue
 * gains nothing and every language the browser knows is covered. Under a day the units are
 * elapsed time, truncated toward zero: under a minute "now", then minutes and hours. From a full
 * day on the count is of calendar days in `timeZone`, so a calendar word is true ("yesterday" is
 * the day before today there, and 26 hours back across two midnights is "2 days ago"); months of
 * 30 days and years of 365 are always numbers ("1 mo. ago", never "last mo."). With no
 * `absoluteAfter` the text stays relative for ever ("3 yr. ago"); with one, a moment that far away
 * in either direction is drawn as its date (`absoluteFormat`, date only by default) instead. The
 * tooltip's text is `exactFormat` (a long date and a short time by default) in `timeZone`.
 *
 * IT TICKS ON ONE CLOCK for the whole document, shared with every other instance and with the
 * React package: each instance asks for a refresh every 10 s while it is under a minute away,
 * every minute under an hour, and every hour beyond, cut short to the moment its text next changes
 * (a count rolling over, a unit changing, midnight in `timeZone`, `absoluteAfter` reached), and
 * the shared timer is armed for the earliest of every instance's and stops when nothing is
 * subscribed. A new `datetime` is measured against the clock at once. Give `now` and the instance
 * subscribes to nothing and uses it as is: for a test, a fixture, or a caller who owns the clock.
 * A change of text is never announced: there is no `aria-live` and no role.
 *
 * `focusable` (default on) makes the element a tab stop with the focus ring, because the exact
 * time is otherwise reachable by pointer alone. Turn it off where the row already opens the
 * record, as in a table: a tab stop per cell would be a tab stop too many, and the exact time
 * stays on hover.
 *
 * A `datetime` that is not a time prints the string given (nothing, for a value that is not a
 * string) with no `datetime`, no tab stop and no tooltip. `class`, `style` and every other
 * attribute land on the `<time>`, and `class` replaces what it collides with.
 */
defineOptions({ inheritAttrs: false });
const props = withDefaults(
    defineProps<
        {
            /** The moment to word. A value that does not parse to a time is printed as it is. */
            datetime: Date | number | string;
            /**
             * The moment to measure from. Given, it is used as is and the instance starts no clock;
             * left out, the shared clock supplies it.
             */
            now?: Date | number | string;
            /**
             * BCP 47 tag. Left out: the provided language, else the document's `lang`, else the
             * runtime's.
             */
            locale?: string;
            /** IANA zone for the exact and absolute text and the day count. Default: the runtime's. */
            timeZone?: string;
            /** Milliseconds of distance, either direction, from which the date is drawn instead. */
            absoluteAfter?: number;
            /** Options for the absolute date. Default: the medium date style, no time. */
            absoluteFormat?: Intl.DateTimeFormatOptions;
            /** Options for the exact time in the tooltip. Default: long date, short time. */
            exactFormat?: Intl.DateTimeFormatOptions;
            /** Whether the element is a tab stop. Turn it off where a row already opens the record. */
            focusable?: boolean;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'tabindex'>
    >(),
    { focusable: true },
);

const BASE = 'rounded-[3px]';
const FOCUS =
    'outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const ticked = ref(Date.now());
const toMs = (value: Date | number | string): number =>
    value instanceof Date ? value.getTime() : new Date(value).getTime();
// A `now` that is not a time is no `now`: the shared clock supplies it.
const given = computed(() => props.now !== undefined && Number.isFinite(toMs(props.now)));
const nowMs = computed(() => (given.value ? toMs(props.now!) : ticked.value));
// The provided language, else the document's once the time has mounted, else the runtime's.
const locale = useLanguageOrRuntime(() => props.locale);
const result = computed(() =>
    formatRelativeTime(props.datetime, {
        now: nowMs.value,
        locale: locale.value,
        timeZone: props.timeZone,
        absoluteAfter: props.absoluteAfter,
        absoluteFormat: props.absoluteFormat,
        exactFormat: props.exactFormat,
    }),
);
const at = computed(() => (result.value === null ? null : Date.parse(result.value.iso)));
// Keyed on the steady rate (three values), never on the wait: a wait that follows the clock would
// replace the subscription at every read.
const cadence = computed(() =>
    given.value || at.value === null ? null : relativeTimeCadenceMs(at.value - nowMs.value),
);

// A given `now` has just gone: the state is as old as the mount or the last tick.
watch(given, (now, was) => {
    if (was && !now) ticked.value = Date.now();
});

// The moment shown has changed: measure it against the clock, not against the last tick, which
// can be an hour old. Keyed on the moment alone, which moves only with the prop, so the read
// cannot start a loop; `sync` so the render that shows the new moment already has the new time.
watch(
    at,
    (moment) => {
        if (!given.value && moment !== null) ticked.value = Date.now();
    },
    { flush: 'sync' },
);

// One subscription per cadence and moment: replaced when the distance crosses a minute or an hour,
// and left when the instance unmounts or is given a `now`. The clock asks for the wait itself.
watch(
    [cadence, at],
    ([every, moment], _before, onCleanup) => {
        if (every === null || moment === null) return;
        onCleanup(
            subscribeRelativeTimeClock(
                every,
                (next) => (ticked.value = next),
                () => {
                    const present = Date.now();
                    return relativeTimeRefreshMs(moment - present, {
                        now: present,
                        timeZone: props.timeZone,
                        absoluteAfter: props.absoluteAfter,
                    });
                },
            ),
        );
    },
    { immediate: true },
);

const fallback = computed(() => (typeof props.datetime === 'string' ? props.datetime : ''));
/** The attributes the caller gave, without `class`, which goes through `cn`. */
const passed = (attrs: Record<string, unknown>): Record<string, unknown> => {
    const rest = { ...attrs };
    delete rest.class;
    return rest;
};
</script>

<template>
    <Tooltip :disabled="result === null">
        <template #trigger>
            <time
                v-bind="passed($attrs)"
                data-slot="relative-time"
                :datetime="result?.iso"
                :data-absolute="result?.absolute ? '' : undefined"
                :tabindex="focusable && result !== null ? 0 : undefined"
                :class="cn(BASE, focusable && result !== null && FOCUS, $attrs.class as string)"
                >{{ result ? result.text : fallback }}</time
            >
        </template>
        <template #content>{{ result?.exact }}</template>
    </Tooltip>
</template>

<script setup lang="ts">
import { formatLabel, timelineDayHeading, timelineDays } from '@noix-dev/brix-core';
import { computed, nextTick, ref, useAttrs, useId, useSlots, watch } from 'vue';
import { useUiLabels } from '../../labels';
import { type ClassValue, cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { EmptyState, Skeleton, SkeletonGroup } from '../empty-state';
import { ClockIcon } from '../icon';
import TimelineEntry from './TimelineEntry.vue';
import {
    TIMELINE_DAY,
    TIMELINE_ENTRY,
    TIMELINE_ITEM,
    TIMELINE_ITEM_COMPACT,
    TIMELINE_LIST,
    TIMELINE_MORE,
    TIMELINE_RAIL,
    TIMELINE_RAIL_COMPACT,
    TIMELINE_SKELETON_LINES,
    TIMELINE_SKELETON_MARKER,
    TIMELINE_SR_ONLY,
} from './timelineClasses';
import type { TimelineDensity, TimelineItem } from './timelineItem';

/**
 * A vertical list of what happened to a record, in the order the caller gives: per entry a marker
 * in a tone (a glyph, an avatar or a dot), the actor, the action with the caller's links, a state
 * change, the time, and an optional body.
 *
 * ORDER IS THE CALLER'S. The family never sorts. Grouped by day (the default), it walks the items
 * in the given order and opens a new group wherever an entry's calendar day in `timeZone` differs
 * from the entry before it, so equal timestamps and an unsorted feed are drawn as given, and a day
 * the feed returns to is drawn as a second group (core's `timelineDays`). Each group is a heading
 * ("Today", "Yesterday", else the long date with the year outside the current year) and an `ol`
 * named by it; each entry is an `li`. With `groupByDay` off, and always at compact density, there
 * is one `ol`, named by `label`.
 *
 * PAGING IS THE CALLER'S. `hasMore` draws "Load older activity" after the last list; a press emits
 * `load-more`, and `loadingMore` marks the button disabled and busy while the list keeps what it
 * has. When the entries grow after a press, a polite status line (always in the DOM) says how many
 * arrived and the focus stays on the button; if the button left with the last page, the focus
 * moves to the first new entry's first focusable part (its time), else to the root. Nothing else
 * is announced: arriving data the reader did not ask for is the caller's to announce.
 *
 * `loading` draws three skeleton entries in the timeline's shape instead of the items; no items
 * and not loading draws the `empty` slot, by default the empty state with the label contract's
 * words. "Today" and the times are measured against `now`, or the moment the timeline was set up.
 * Nothing is promised for a server render.
 *
 * Every colour is a gated pairing: the tones are the badge's, the text is `--foreground` and
 * `--muted-foreground`, a link `--primary-on-wash`, the body the copy field's 40% wash; the rail is
 * `--border`, and the compact dots are `indicators` entries against the page and a card.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const slots = useSlots();
const labels = useUiLabels();

const props = withDefaults(
    defineProps<{
        /** The entries, in the order they are drawn. */
        items: TimelineItem[];
        /** `compact` draws one line per entry with a dot, no body and no day headings. */
        density?: TimelineDensity;
        /** Whether runs of one calendar day are drawn under a heading each. */
        groupByDay?: boolean;
        /** The element a day heading is drawn as. */
        dayHeadingAs?: 'div' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        /** The name of the one list drawn when there are no day headings. */
        label?: string;
        /** IANA zone the days are taken and the times worded in. Default: the runtime's. */
        timeZone?: string;
        /** BCP 47 tag for the headings and the times. Default: the runtime's. */
        locale?: string;
        /** The moment "today" and the times are measured from. Default: the shared clock. */
        now?: Date | number | string;
        /** Whether older entries exist: draws "Load older activity". */
        hasMore?: boolean;
        /** Whether older entries are on their way: the button is disabled and busy. */
        loadingMore?: boolean;
        /** The button's words, in place of the label contract's. */
        loadMoreLabel?: string;
        /** Draws three skeleton entries instead of the items. */
        loading?: boolean;
    }>(),
    {
        density: 'comfortable',
        groupByDay: true,
        dayHeadingAs: 'h3',
        label: undefined,
        timeZone: undefined,
        locale: undefined,
        now: undefined,
        hasMore: false,
        loadingMore: false,
        loadMoreLabel: undefined,
        loading: false,
    },
);

const emit = defineEmits<{
    /** The reader pressed "Load older activity". */
    'load-more': [];
}>();

defineSlots<{
    /** An entry's glyph in its marker, at 14px. */
    icon?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces an entry's plain `text`. */
    action?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces an entry's plain `body`. */
    body?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces the empty state drawn when there are no items. */
    empty?: () => unknown;
}>();

const uid = useId();
const root = ref<HTMLElement | null>(null);
const more = ref<{ $el: HTMLElement } | null>(null);
const setupNow = Date.now();

const compact = computed(() => props.density === 'compact');
const grouped = computed(() => props.groupByDay && !compact.value);
const nowMs = computed(() => {
    if (props.now === undefined) return setupNow;
    const ms = props.now instanceof Date ? props.now.getTime() : new Date(props.now).getTime();
    return Number.isFinite(ms) ? ms : setupNow;
});
/** The lists to draw: one per day run under its heading, or one named by `label`. */
const lists = computed(() =>
    grouped.value
        ? days.value
        : [{ id: `${uid}-list`, heading: null as string | null, items: props.items }],
);
const days = computed(() =>
    timelineDays(props.items, { timeZone: props.timeZone }).map((day, index) => ({
        id: `${uid}-day-${index}`,
        heading: timelineDayHeading(day.day, {
            now: nowMs.value,
            timeZone: props.timeZone,
            locale: props.locale,
            labels: {
                today: labels.value.timelineToday,
                yesterday: labels.value.timelineYesterday,
            },
        }),
        items: day.items,
    })),
);
const buttonText = computed(() =>
    props.loadMoreLabel?.trim() ? props.loadMoreLabel : labels.value.timelineLoadMore,
);
const emptySlot = () => hasContent(slots.empty);

const status = ref('');
/** The entry count when the reader asked for more; `null` while nothing was asked for. */
let askedAt: number | null = null;

const button = () => more.value?.$el ?? null;
/** Whether the button held the focus when it was pressed. */
let buttonHeldFocus = false;

function loadMore() {
    askedAt = props.items.length;
    buttonHeldFocus = button() !== null && document.activeElement === button();
    emit('load-more');
}

watch(
    () => props.items.length,
    async (count) => {
        if (askedAt === null || count <= askedAt) return;
        const first = askedAt;
        askedAt = null;
        status.value = formatLabel(labels.value.timelineMoreLoaded, { count: count - first });
        await nextTick();
        const el = button();
        const active = document.activeElement;
        // On the button still, or dropped by the render that disabled or removed it. Anywhere
        // else, the reader moved on while the page loaded, and the focus stays where they put it.
        const kept = el !== null && active === el;
        const dropped =
            buttonHeldFocus &&
            (active === null || active === document.body || active === root.value);
        buttonHeldFocus = false;
        if (!kept && !dropped) return;
        if (el) {
            if (document.activeElement !== el) el.focus();
            return;
        }
        const entry = root.value?.querySelectorAll('[data-slot="timeline-item"]')[first];
        const target = entry?.querySelector<HTMLElement>(
            'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])',
        );
        (target ?? root.value)?.focus();
    },
    { flush: 'post' },
);
</script>

<template>
    <div
        ref="root"
        v-bind="{ ...attrs, class: undefined }"
        data-slot="timeline"
        :data-density="props.density"
        tabindex="-1"
        :class="cn(attrs.class as ClassValue) || undefined"
    >
        <SkeletonGroup v-if="props.loading">
            <ol data-slot="timeline-list" :class="TIMELINE_LIST" aria-busy="true">
                <li v-for="n in 3" :key="n" data-slot="timeline-item" :class="TIMELINE_ITEM">
                    <span v-if="n < 3" aria-hidden="true" :class="TIMELINE_RAIL" />
                    <div :class="TIMELINE_ENTRY">
                        <Skeleton shape="circle" :class="TIMELINE_SKELETON_MARKER" />
                        <div :class="TIMELINE_SKELETON_LINES">
                            <Skeleton :width="n === 2 ? '55%' : '70%'" />
                            <Skeleton v-if="n !== 2" width="40%" />
                        </div>
                    </div>
                </li>
            </ol>
        </SkeletonGroup>
        <template v-else-if="props.items.length === 0">
            <slot v-if="emptySlot()" name="empty" />
            <EmptyState
                v-else
                :title="labels.timelineEmptyTitle"
                :description="labels.timelineEmptyText"
                ><template #icon><ClockIcon /></template
            ></EmptyState>
        </template>
        <template v-for="day in lists" v-else :key="day.id">
            <component
                :is="props.dayHeadingAs"
                v-if="day.heading !== null"
                :id="day.id"
                data-slot="timeline-day"
                :class="TIMELINE_DAY"
                >{{ day.heading }}</component
            >
            <ol
                data-slot="timeline-list"
                :aria-labelledby="day.heading !== null ? day.id : undefined"
                :aria-label="day.heading === null ? props.label : undefined"
                :class="TIMELINE_LIST"
            >
                <li
                    v-for="(item, index) in day.items"
                    :key="item.id"
                    data-slot="timeline-item"
                    :class="compact ? TIMELINE_ITEM_COMPACT : TIMELINE_ITEM"
                >
                    <span
                        v-if="index < day.items.length - 1"
                        aria-hidden="true"
                        :class="compact ? TIMELINE_RAIL_COMPACT : TIMELINE_RAIL"
                    />
                    <TimelineEntry
                        :item="item"
                        :density="props.density"
                        :time-zone="props.timeZone"
                        :locale="props.locale"
                        :now="props.now"
                        :grouped="day.heading !== null"
                    >
                        <template v-if="slots.icon" #icon="scope"
                            ><slot name="icon" v-bind="scope"
                        /></template>
                        <template v-if="slots.action" #action="scope"
                            ><slot name="action" v-bind="scope"
                        /></template>
                        <template v-if="slots.body" #body="scope"
                            ><slot name="body" v-bind="scope"
                        /></template>
                    </TimelineEntry>
                </li>
            </ol>
        </template>
        <div
            v-if="props.hasMore && !props.loading"
            data-slot="timeline-more"
            :class="TIMELINE_MORE"
        >
            <Button
                ref="more"
                variant="outline"
                size="sm"
                :disabled="props.loadingMore"
                :aria-busy="props.loadingMore ? 'true' : undefined"
                @click="loadMore"
                >{{ buttonText }}</Button
            >
        </div>
        <span role="status" data-slot="timeline-status" :class="TIMELINE_SR_ONLY">{{
            status
        }}</span>
    </div>
</template>

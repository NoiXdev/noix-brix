<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    TIMELINE_LABELS,
    formatLabel,
    timelineDayHeading,
    timelineDays,
} from '@noix-dev/brix-core';
import { computed, nextTick, ref, useAttrs, useId, useSlots, watch } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { type ClassValue, cn } from '../../lib/cn';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { EmptyState, Skeleton, SkeletonGroup } from '../empty-state';
import { ClockIcon } from '../icon';
import TimelineRow, { type TimelineForward } from './TimelineRow.vue';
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
import {
    timelineChildCount,
    timelinePlaceAt,
    type TimelineDensity,
    type TimelineGroupToggle,
    type TimelineItem,
} from './timelineItem';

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
 * PAGING IS THE CALLER'S. `hasMore` draws "Load older activity" after the last list, a button of
 * `type="button"` so that it never submits a form the timeline is in; a press emits `load-more`,
 * and `loadingMore` marks the button disabled and busy while the list keeps what it has. Older
 * entries are expected at the END of `items`. A press clears the polite status line (always in the
 * DOM), and when the entries grow after it the line says how many arrived, so every load is
 * announced, a second one of the same size too; the focus stays on the button, and if the button
 * left with the last page it moves to the first new entry's first focusable part (its time), else
 * to the root. A press whose load ends (`loadingMore` back to false) with no new entry is
 * forgotten. Nothing else is announced: arriving data the reader did not ask for is the caller's
 * to announce. An entry whose `at` is not an instant is drawn in a list with no heading, named by
 * `label`.
 *
 * LOCALE. The headings, the times and the words follow one rule: the `locale` prop, else the
 * provided language (`createUiLanguage`), else the document's `lang` once mounted, else the
 * runtime's. The words ("Today", "Load older activity") are the label
 * contract's, which the application gives in its own language.
 *
 * RE-RENDERING. An entry is drawn again only when its own inputs change (its item, the density,
 * `timeZone`, `locale`, `now`, whether it is under a heading, which slots are passed); a busy flip
 * or an appended page leaves the entries already drawn alone. Pass `now` as a value that keeps
 * its identity (a number or a string), not a new `Date` on every render.
 *
 * GROUPS. An item with `children` (or a `childCount` while none are loaded) is a group: its own
 * line is the summary, and a toggle under it shows and hides the children as compact dot rows.
 * Groups start shut, or open where the item says `defaultOpen`; `v-model:open-groups` holds the
 * ids of the open ones instead, and then `defaultOpen` is not read. Every press emits
 * `group-toggle` with the item and its new state, so an application can load the children when a
 * group opens (`childCount` draws the toggle with none loaded, `childrenLoading` the skeleton
 * rows). Shut children are not mounted. A group with no `at` is placed under the day of its
 * earliest child and shows its children's span. See `TimelineEntry` for the rest.
 *
 * ACTIONS. The `actions` slot is drawn at the end of every entry, a group and its children too,
 * with `{ item, group }` (`group` for a child). It is not `action`, which replaces the words of
 * what happened. An empty slot draws nothing.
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
const labels = useFamilyLabels(TIMELINE_LABELS);
// The provided language, else the document's once the timeline has mounted, else the runtime's.
const locale = useLanguageOrRuntime(() => props.locale);

const props = withDefaults(
    defineProps<
        {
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
            /**
             * BCP 47 tag for the headings and the times. Default: the provided language, else the
             * document's `lang`, else the runtime's.
             */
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
            /** The ids of the open groups (`v-model:open-groups`). Left out, the timeline holds them. */
            openGroups?: Array<string | number>;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'tabindex'>
    >(),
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
        openGroups: undefined,
    },
);

const emit = defineEmits<{
    /** The reader pressed "Load older activity". */
    'load-more': [];
    /** The ids of the open groups after a toggle. */
    'update:openGroups': [ids: Array<string | number>];
    /** A group's toggle was pressed: the group and whether it is open now. */
    'group-toggle': [payload: TimelineGroupToggle];
}>();

defineSlots<{
    /** An entry's glyph in its marker, at 14px. */
    icon?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces an entry's plain `text`. */
    action?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces an entry's plain `body`. */
    body?: (scope: { item: TimelineItem }) => unknown;
    /** At the end of every entry; `group` is the group of a child. */
    actions?: (scope: { item: TimelineItem; group?: TimelineItem }) => unknown;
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
/**
 * The lists to draw: one per day run under its heading, or one named by `label`. A run of entries
 * whose `at` is not an instant has no day, so it has no heading either and is named by `label`.
 */
const lists = computed(() =>
    grouped.value
        ? days.value
        : [{ id: `${uid}-list`, heading: null as string | null, items: props.items }],
);
const days = computed(() =>
    timelineDays(
        props.items.map((item) => ({ at: timelinePlaceAt(item), item })),
        { timeZone: props.timeZone },
    ).map((day, index) => ({
        id: `${uid}-day-${index}`,
        heading: (day.day === ''
            ? null
            : timelineDayHeading(day.day, {
                  now: nowMs.value,
                  timeZone: props.timeZone,
                  locale: locale.value,
                  labels: {
                      today: labels.value.timelineToday,
                      yesterday: labels.value.timelineYesterday,
                  },
              })) as string | null,
        items: day.items.map((placed) => placed.item),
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
    status.value = '';
    buttonHeldFocus = button() !== null && document.activeElement === button();
    emit('load-more');
}

// A load that ended with nothing new: forget the press, so that a later entry the application adds
// on its own is neither announced nor given the focus.
watch(
    () => props.loadingMore,
    (busy, was) => {
        if (was && !busy && askedAt !== null && props.items.length <= askedAt) {
            askedAt = null;
            buttonHeldFocus = false;
        }
    },
    { flush: 'post' },
);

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

/** The groups the reader opened or shut, while the caller holds no `openGroups`. */
const own = ref(new Map<string | number, boolean>());
/** Whether a group is open: the caller's ids, else the reader's presses, else `defaultOpen`. */
const openOf = (item: TimelineItem): boolean =>
    props.openGroups !== undefined
        ? props.openGroups.includes(item.id)
        : (own.value.get(item.id) ?? item.defaultOpen ?? false);

function toggleGroup(payload: TimelineGroupToggle) {
    const { item, open } = payload;
    const ids =
        props.openGroups !== undefined
            ? props.openGroups.filter((id) => id !== item.id)
            : props.items
                  .filter((entry) => entry.id !== item.id && timelineChildCount(entry) > 0)
                  .filter(openOf)
                  .map((entry) => entry.id);
    if (props.openGroups === undefined) own.value.set(item.id, open);
    emit('update:openGroups', open ? [...ids, item.id] : ids);
    emit('group-toggle', payload);
}

/** Which of the four entry slots the caller passes; a change draws every entry again. */
const slotKey = () =>
    `${slots.icon ? 'i' : ''}${slots.action ? 'a' : ''}${slots.body ? 'b' : ''}${slots.actions ? 'x' : ''}`;
const forward: TimelineForward = {
    icon: (scope) => slots.icon?.(scope),
    action: (scope) => slots.action?.(scope),
    body: (scope) => slots.body?.(scope),
    actions: (scope) => slots.actions?.(scope),
    toggle: toggleGroup,
};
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
                    v-for="(entry, index) in day.items"
                    :key="entry.id"
                    data-slot="timeline-item"
                    :class="compact ? TIMELINE_ITEM_COMPACT : TIMELINE_ITEM"
                >
                    <span
                        v-if="index < day.items.length - 1"
                        aria-hidden="true"
                        :class="compact ? TIMELINE_RAIL_COMPACT : TIMELINE_RAIL"
                    />
                    <TimelineRow
                        :item="entry"
                        :density="props.density"
                        :time-zone="props.timeZone"
                        :locale="props.locale"
                        :now="props.now"
                        :grouped="day.heading !== null"
                        :open="openOf(entry)"
                        :slot-key="slotKey()"
                        :forward="forward"
                    />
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
                type="button"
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

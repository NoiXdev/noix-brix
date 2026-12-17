<script lang="ts">
import type { InjectionKey } from 'vue';
import type { CLOCK_TIME, DATED_TIME, TimelineItem as Item } from './timelineItem';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** The ids of the groups' lists, across every entry. */
let groupIds = 0;

/**
 * Private: how a group times its children. A group provides it; an entry that is one of that
 * group's children reads its time format from it, and every other entry is given `null`.
 */
const CHILD_TIME: InjectionKey<(item: Item) => typeof CLOCK_TIME | typeof DATED_TIME | null> =
    Symbol('timeline child time');
</script>

<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { TIMELINE_LABELS } from '@noix-dev/brix-core';
import {
    computed,
    h,
    inject,
    nextTick,
    provide,
    ref,
    useAttrs,
    useSlots,
    watch,
    watchEffect,
    type Slot,
} from 'vue';
import TimelineEntry from './TimelineEntry.vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { type ClassValue, cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { Badge } from '../badge';
import { Skeleton, SkeletonGroup } from '../empty-state';
import { ArrowRightIcon, ChevronDownIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import { RelativeTime } from '../relative-time';
import {
    TIMELINE_ACTION,
    TIMELINE_ACTIONS,
    TIMELINE_ACTIONS_COMPACT,
    TIMELINE_ACTOR,
    TIMELINE_ARROW,
    TIMELINE_AVATAR,
    TIMELINE_BODY,
    TIMELINE_CHEVRON_SHUT,
    TIMELINE_CHILD,
    TIMELINE_CHILD_SKELETON,
    TIMELINE_CHILDREN,
    TIMELINE_CONTENT,
    TIMELINE_DOT_COMPACT,
    TIMELINE_LINE,
    TIMELINE_LINE_COMPACT,
    TIMELINE_MARKER,
    TIMELINE_MARKER_AVATAR,
    TIMELINE_MARKER_COMPACT,
    TIMELINE_MARKER_DOT,
    TIMELINE_SR_ONLY,
    TIMELINE_TIME,
    TIMELINE_TOGGLE,
    TIMELINE_TOGGLE_COMPACT,
    TIMELINE_TRANSITION,
    timelineEntryClass,
} from './timelineClasses';
import {
    GROUPED_TIME,
    timelineChildCount,
    timelineChildTime,
    timelineSpanTime,
    timelineSpan,
    timelineSpanIsOne,
    timelineTone,
    timelineToneName,
    type TimelineDensity,
    type TimelineGroupToggle,
    type TimelineItem,
} from './timelineItem';

/**
 * One entry of a timeline, drawn as a `div`: the marker, then a line of actor, action, state
 * change and time, then the body. `Timeline` draws one inside each of its list items; it is
 * exported so that a caller can draw a single entry somewhere else, a thread between two
 * messages for one.
 *
 * THE MARKER is decoration and hidden from assistive technology: the event is read from the
 * action's words, never from the glyph. It is a 28px circle in the entry's tone (the badge's
 * classes: a 10% wash of the role under its on-wash ink, `--foreground` on `--muted` for
 * `neutral`, or a consumer's `{ wash, ink }` drawn the same way) holding the `icon` slot's glyph,
 * or a round `RecordAvatar` when the item has `avatar`, or the tone's 6px dot when it has neither.
 * At `compact` density it is the tone's 8px dot alone, in a 16px column.
 *
 * THE TIME is a `RelativeTime`, so it is a tab stop whose tooltip gives the exact time. With
 * `grouped` (a day heading above names the day) it turns into the clock time after an hour;
 * without, and at compact density, it keeps the relative wording's own defaults. Two times are
 * always absolute, whatever the distance: a group's span, two clock times when both ends fall on
 * one calendar day in `timeZone` and the date and time on each end when they do not (one time
 * when the ends are equal); and the time of a group's child, its clock time, with the date when
 * it falls on another calendar day than the group's first child. That rule is the child row's
 * only: a compact entry outside a group keeps the relative wording. The `datetime` and the
 * tooltip's exact time are the same in every case.
 *
 * A state change reads "Waiting for parts to Ready": two badges with a hidden arrow and the
 * change diff's hidden "to" between them, or at compact density the two names as text.
 *
 * A GROUP is an item with `children`, or with a `childCount` while none are loaded. Under its text
 * it draws a toggle, a real button that says how many entries it holds ("Show entries: 4") and
 * names the children's list while that list is drawn; at compact density the group stays one
 * line, and the toggle at its end carries the count. Open, the children are an `ul` of compact
 * dot rows indented under the text, each a `TimelineEntry` at compact density; shut, they are
 * not mounted at all. One level only: a child's own `children` is ignored, with a warning in
 * development. Open with none loaded and `childrenLoading`, it draws skeleton rows. A group with
 * no `at` of its own shows the span of its children, earliest to latest. `open` holds the state;
 * left out, the entry holds it, starting from the item's `defaultOpen`. Every press emits
 * `group-toggle` with the item and the new state. Shutting a group while the focus is inside its
 * children puts the focus on the toggle.
 *
 * THE `actions` SLOT is drawn at the end of the entry, on a group and on each of its children
 * (`{ item, group }`, the group for a child). It is not the `action` slot, which replaces the
 * action's words. An empty slot draws nothing, not even its wrapper.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const slots = useSlots();
const labels = useFamilyLabels(TIMELINE_LABELS);

const props = withDefaults(
    defineProps<
        {
            /** The entry to draw. */
            item: TimelineItem;
            /** `compact` draws one line with a dot and no body. */
            density?: TimelineDensity;
            /** IANA zone the time is worded and its tooltip written in. Default: the runtime's. */
            timeZone?: string;
            /**
             * BCP 47 tag for the time. Default: the provided language, else the document's `lang`,
             * else the runtime's.
             */
            locale?: string;
            /** The moment the time is measured from. Left out, the shared clock supplies it. */
            now?: Date | number | string;
            /** Whether a day heading names the entry's day, which turns the time into the clock time. */
            grouped?: boolean;
            /** Whether a group is open. Left out, the entry holds it, from the item's `defaultOpen`. */
            open?: boolean;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        density: 'comfortable',
        timeZone: undefined,
        locale: undefined,
        now: undefined,
        grouped: false,
        open: undefined,
    },
);

const emit = defineEmits<{
    /** A group's toggle was pressed: the item and whether it is open now. */
    'group-toggle': [payload: TimelineGroupToggle];
}>();

defineSlots<{
    /** The marker's glyph, at 14px. Not drawn at compact density or for an item with `avatar`. */
    icon?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces the action's plain `text`: links to records are the caller's markup here. */
    action?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces the plain `body`. Not drawn at compact density. */
    body?: (scope: { item: TimelineItem }) => unknown;
    /** At the end of the entry, and of each child of a group, which is `group` there. */
    actions?: (scope: { item: TimelineItem; group?: TimelineItem }) => unknown;
}>();

const compact = computed(() => props.density === 'compact');
const tone = computed(() => timelineTone(props.item.tone));
const toneName = computed(() => timelineToneName(props.item.tone));
const fromTone = computed(() => props.item.transition?.from.tone ?? 'neutral');
const toTone = computed(() => props.item.transition?.to.tone ?? 'neutral');
// A group's child draws its clock time (dated on another day than the first child's); every other
// entry keeps the rule above, a compact one outside a group included.
const childTime = inject(CHILD_TIME, null);
const timeProps = computed(
    () => childTime?.(props.item) ?? (props.grouped && !compact.value ? GROUPED_TIME : {}),
);

// Slot presence is read per render: `useSlots()` is not reactive.
const filled = (slot: Slot | undefined): boolean =>
    slot !== undefined && hasContent(() => slot({ item: props.item }));
const iconSlot = () => filled(slots.icon as Slot | undefined);
const actionSlot = () => filled(slots.action as Slot | undefined);
const bodySlot = () => filled(slots.body as Slot | undefined);
const hasBody = () => !compact.value && (bodySlot() || Boolean(props.item.body?.trim()));

/** Calls the `actions` slot; a group calls it for a child with the group in the scope. */
const actionsOf = (scope: { item: TimelineItem; group?: TimelineItem }) =>
    (slots.actions as Slot | undefined)?.(scope);
const actionsSlot = () => filled(slots.actions as Slot | undefined);

const count = computed(() => timelineChildCount(props.item));
const isGroup = computed(() => count.value > 0);
const ownOpen = ref(props.item.defaultOpen ?? false);
const isOpen = computed(() => isGroup.value && (props.open ?? ownOpen.value));
const children = computed(() => (isGroup.value ? (props.item.children ?? []) : []));
const loadingChildren = computed(
    () => isOpen.value && children.value.length === 0 && Boolean(props.item.childrenLoading),
);
const listShown = computed(
    () => isOpen.value && (children.value.length > 0 || loadingChildren.value),
);
provide(CHILD_TIME, (item) =>
    children.value.some((child) => child.id === item.id)
        ? timelineChildTime(props.item, item, props.timeZone)
        : null,
);
/** A span's two ends are always absolute: clock times on one day, else dated. */
const spanTime = computed(() => (span.value ? timelineSpanTime(span.value, props.timeZone) : {}));
const span = computed(() =>
    props.item.at === undefined && isGroup.value ? timelineSpan(props.item) : null,
);
/**
 * The id the toggle names its list by, taken the first time a group draws one. A counter rather
 * than `useId()`, which would move every generated id after it in an entry that is not a group.
 */
let ownListId: string | undefined;
const listId = (): string => (ownListId ??= `brix-timeline-group-${(groupIds += 1)}`);
const toggleText = computed(() => {
    const one = count.value === 1;
    const words = isOpen.value
        ? one
            ? labels.value.timelineHideEntriesOne
            : labels.value.timelineHideEntries
        : one
          ? labels.value.timelineShowEntriesOne
          : labels.value.timelineShowEntries;
    return words.replaceAll('{count}', String(count.value));
});

/** How many cells follow the text: a compact group's toggle, then the actions. */
const ends = () => (compact.value && isGroup.value ? 1 : 0) + (actionsSlot() ? 1 : 0);

// One level only. Said once per entry, in development: a feed that keeps the shape keeps it.
let warned = false;
watchEffect(() => {
    if (warned || process.env.NODE_ENV === 'production') return;
    if (children.value.some((child) => timelineChildCount(child) > 0)) {
        warned = true;
        console.warn(
            'Warning: a `Timeline` group holds a child with `children` or `childCount`.\n\n' +
                'Groups are one level deep: the child is drawn without its own children.',
        );
    }
});

/** A child as the child row draws it: with no children of its own, whatever the item says. */
const flat = (child: TimelineItem): TimelineItem =>
    timelineChildCount(child) > 0
        ? { ...child, children: undefined, childCount: undefined }
        : child;

/**
 * A list of none or one, for a part only a group or the actions draw. A `v-for` over it, not a
 * `v-if`: a `v-if` that draws nothing leaves a comment behind, and an entry with no group and no
 * actions keeps its markup byte for byte as it was before either existed.
 */
const when = (draw: boolean): number[] => (draw ? [0] : []);

/**
 * A child's row: the compact entry, handed the slots as functions so that an empty slot is seen as
 * empty there too, and called with the child as given rather than the copy the row draws.
 */
const childEntry = (child: TimelineItem) =>
    h(
        TimelineEntry,
        {
            item: flat(child),
            density: 'compact',
            timeZone: props.timeZone,
            locale: props.locale,
            now: props.now,
        },
        {
            ...(slots.action ? { action: () => (slots.action as Slot)({ item: child }) } : {}),
            ...(slots.actions
                ? { actions: () => actionsOf({ item: child, group: props.item }) }
                : {}),
        },
    );

// Function refs: a string ref inside a `v-for` collects an array.
let toggleEl: HTMLElement | null = null;
let listEl: HTMLElement | null = null;
const setToggle = (el: unknown) => {
    toggleEl = el instanceof HTMLElement ? el : null;
};
const setList = (el: unknown) => {
    listEl = el instanceof HTMLElement ? el : null;
};

function toggle() {
    const open = !isOpen.value;
    if (props.open === undefined) ownOpen.value = open;
    emit('group-toggle', { item: props.item, open });
}

// Shutting the group around the focus would drop it on the page: put it on the toggle instead.
watch(
    isOpen,
    (open, was) => {
        if (!was || open) return;
        if (!listEl || !listEl.contains(document.activeElement)) return;
        void nextTick(() => toggleEl?.focus());
    },
    { flush: 'pre' },
);
</script>

<template>
    <div
        v-bind="{ ...attrs, class: undefined }"
        data-slot="timeline-entry"
        :data-density="props.density"
        :data-tone="toneName"
        :class="cn(timelineEntryClass(compact, ends()), attrs.class as ClassValue)"
    >
        <span
            v-if="compact"
            data-slot="timeline-marker"
            aria-hidden="true"
            :class="TIMELINE_MARKER_COMPACT"
            ><span :class="cn(TIMELINE_DOT_COMPACT, tone.dot)" :style="tone.style"
        /></span>
        <span
            v-else-if="props.item.avatar"
            data-slot="timeline-marker"
            aria-hidden="true"
            :class="TIMELINE_MARKER_AVATAR"
            ><RecordAvatar
                shape="round"
                :initials="props.item.avatar.initials"
                :src="props.item.avatar.src"
                :class="TIMELINE_AVATAR"
        /></span>
        <span
            v-else
            data-slot="timeline-marker"
            aria-hidden="true"
            :class="cn(TIMELINE_MARKER, tone.classes)"
            :style="tone.style"
            ><slot v-if="iconSlot()" name="icon" :item="props.item" /><span
                v-else
                :class="cn(TIMELINE_MARKER_DOT, tone.dot)"
        /></span>
        <div :class="TIMELINE_CONTENT">
            <div :class="compact ? TIMELINE_LINE_COMPACT : TIMELINE_LINE">
                <span v-if="props.item.actor" data-slot="timeline-actor" :class="TIMELINE_ACTOR">{{
                    props.item.actor
                }}</span>{{ ' '
                }}<span
                    v-if="actionSlot() || props.item.text"
                    data-slot="timeline-action"
                    :class="TIMELINE_ACTION"
                    ><slot v-if="actionSlot()" name="action" :item="props.item" /><template
                        v-else
                        >{{ props.item.text }}</template
                    ></span
                ><template v-if="props.item.transition"
                    >{{ ' '
                    }}<span v-if="compact" data-slot="timeline-transition"
                        >{{ props.item.transition.from.label }}<span aria-hidden="true"> → </span
                        ><span :class="TIMELINE_SR_ONLY"> {{ labels.changeTo }} </span
                        >{{ props.item.transition.to.label }}</span
                    ><span v-else data-slot="timeline-transition" :class="TIMELINE_TRANSITION"
                        ><Badge :tone="fromTone">{{ props.item.transition.from.label }}</Badge
                        ><ArrowRightIcon :class="TIMELINE_ARROW" /><span
                            :class="TIMELINE_SR_ONLY"
                            >{{ ` ${labels.changeTo} ` }}</span
                        ><Badge :tone="toTone">{{ props.item.transition.to.label }}</Badge></span
                    ></template
                >{{ ' '
                }}<span
                    v-if="!span && props.item.at !== undefined"
                    data-slot="timeline-time"
                    :class="TIMELINE_TIME"
                    ><RelativeTime
                        :datetime="props.item.at"
                        :now="props.now"
                        :locale="props.locale"
                        :time-zone="props.timeZone"
                        v-bind="timeProps"
                /></span>
                <span v-else-if="span" data-slot="timeline-time" :class="TIMELINE_TIME"
                    ><RelativeTime
                        :datetime="span.first"
                        :now="props.now"
                        :locale="props.locale"
                        :time-zone="props.timeZone"
                        v-bind="spanTime" /><template v-if="!timelineSpanIsOne(span)"
                        ><span aria-hidden="true"> – </span
                        ><span :class="TIMELINE_SR_ONLY">{{ ` ${labels.changeTo} ` }}</span
                        ><RelativeTime
                            :datetime="span.last"
                            :now="props.now"
                            :locale="props.locale"
                            :time-zone="props.timeZone"
                            v-bind="spanTime" /></template
                ></span>
            </div>
            <div v-if="hasBody()" data-slot="timeline-body" :class="TIMELINE_BODY">
                <slot v-if="bodySlot()" name="body" :item="props.item" /><template v-else>{{
                    props.item.body
                }}</template>
            </div>
            <template v-for="n in when(isGroup && !compact)" :key="n">
                <button
                    :ref="setToggle"
                    type="button"
                    data-slot="timeline-toggle"
                    :aria-expanded="isOpen ? 'true' : 'false'"
                    :aria-controls="listShown ? listId() : undefined"
                    :class="TIMELINE_TOGGLE"
                    @click="toggle"
                >
                    <ChevronDownIcon :class="isOpen ? undefined : TIMELINE_CHEVRON_SHUT" />{{
                        toggleText
                    }}
                </button>
            </template>
            <template v-for="n in when(listShown)" :key="n">
                <SkeletonGroup v-if="loadingChildren">
                    <ul
                        :id="listId()"
                        :ref="setList"
                        data-slot="timeline-children"
                        aria-busy="true"
                        :class="TIMELINE_CHILDREN"
                    >
                        <li :class="TIMELINE_CHILD_SKELETON"><Skeleton width="60%" /></li>
                        <li :class="TIMELINE_CHILD_SKELETON"><Skeleton width="45%" /></li>
                    </ul>
                </SkeletonGroup>
                <ul
                    v-else
                    :id="listId()"
                    :ref="setList"
                    data-slot="timeline-children"
                    :class="TIMELINE_CHILDREN"
                >
                    <li
                        v-for="child in children"
                        :key="child.id"
                        data-slot="timeline-child"
                        :class="TIMELINE_CHILD"
                    >
                        <component :is="childEntry(child)" />
                    </li>
                </ul>
            </template>
        </div>
        <template v-for="n in when(isGroup && compact)" :key="n">
            <button
                :ref="setToggle"
                type="button"
                data-slot="timeline-toggle"
                :aria-expanded="isOpen ? 'true' : 'false'"
                :aria-controls="listShown ? listId() : undefined"
                :aria-label="toggleText"
                :class="TIMELINE_TOGGLE_COMPACT"
                @click="toggle"
            >
                {{ count }}<ChevronDownIcon :class="isOpen ? undefined : TIMELINE_CHEVRON_SHUT" />
            </button>
        </template>
        <template v-for="n in when(actionsSlot())" :key="n">
            <div
                data-slot="timeline-actions"
                :class="compact ? TIMELINE_ACTIONS_COMPACT : TIMELINE_ACTIONS"
            >
                <component :is="() => actionsOf({ item: props.item })" />
            </div>
        </template>
    </div>
</template>

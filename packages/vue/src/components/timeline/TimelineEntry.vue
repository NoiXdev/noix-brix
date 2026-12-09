<script setup lang="ts">
import { computed, useAttrs, useSlots, type Slot } from 'vue';
import { useUiLabels } from '../../labels';
import { type ClassValue, cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { Badge } from '../badge';
import { ArrowRightIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import { RelativeTime } from '../relative-time';
import {
    TIMELINE_ACTION,
    TIMELINE_ACTOR,
    TIMELINE_ARROW,
    TIMELINE_AVATAR,
    TIMELINE_BODY,
    TIMELINE_CONTENT,
    TIMELINE_DOT_COMPACT,
    TIMELINE_ENTRY,
    TIMELINE_ENTRY_COMPACT,
    TIMELINE_LINE,
    TIMELINE_LINE_COMPACT,
    TIMELINE_MARKER,
    TIMELINE_MARKER_AVATAR,
    TIMELINE_MARKER_COMPACT,
    TIMELINE_MARKER_DOT,
    TIMELINE_SR_ONLY,
    TIMELINE_TIME,
    TIMELINE_TRANSITION,
} from './timelineClasses';
import {
    GROUPED_TIME,
    timelineTone,
    timelineToneName,
    type TimelineDensity,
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
 * without, and at compact density, it keeps the relative wording's own defaults.
 *
 * A state change reads "Waiting for parts to Ready": two badges with a hidden arrow and the
 * change diff's hidden "to" between them, or at compact density the two names as text.
 */
defineOptions({ inheritAttrs: false });
const attrs = useAttrs();
const slots = useSlots();
const labels = useUiLabels();

const props = withDefaults(
    defineProps<{
        /** The entry to draw. */
        item: TimelineItem;
        /** `compact` draws one line with a dot and no body. */
        density?: TimelineDensity;
        /** IANA zone the time is worded and its tooltip written in. Default: the runtime's. */
        timeZone?: string;
        /** BCP 47 tag for the time. Default: the document's `lang`, else the runtime's. */
        locale?: string;
        /** The moment the time is measured from. Left out, the shared clock supplies it. */
        now?: Date | number | string;
        /** Whether a day heading names the entry's day, which turns the time into the clock time. */
        grouped?: boolean;
    }>(),
    {
        density: 'comfortable',
        timeZone: undefined,
        locale: undefined,
        now: undefined,
        grouped: false,
    },
);

defineSlots<{
    /** The marker's glyph, at 14px. Not drawn at compact density or for an item with `avatar`. */
    icon?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces the action's plain `text`: links to records are the caller's markup here. */
    action?: (scope: { item: TimelineItem }) => unknown;
    /** Replaces the plain `body`. Not drawn at compact density. */
    body?: (scope: { item: TimelineItem }) => unknown;
}>();

const compact = computed(() => props.density === 'compact');
const tone = computed(() => timelineTone(props.item.tone));
const toneName = computed(() => timelineToneName(props.item.tone));
const fromTone = computed(() => props.item.transition?.from.tone ?? 'neutral');
const toTone = computed(() => props.item.transition?.to.tone ?? 'neutral');
const timeProps = computed(() => (props.grouped && !compact.value ? GROUPED_TIME : {}));

// Slot presence is read per render: `useSlots()` is not reactive.
const filled = (slot: Slot | undefined): boolean =>
    slot !== undefined && hasContent(() => slot({ item: props.item }));
const iconSlot = () => filled(slots.icon as Slot | undefined);
const actionSlot = () => filled(slots.action as Slot | undefined);
const bodySlot = () => filled(slots.body as Slot | undefined);
const hasBody = () => !compact.value && (bodySlot() || Boolean(props.item.body?.trim()));
</script>

<template>
    <div
        v-bind="{ ...attrs, class: undefined }"
        data-slot="timeline-entry"
        :data-density="props.density"
        :data-tone="toneName"
        :class="cn(compact ? TIMELINE_ENTRY_COMPACT : TIMELINE_ENTRY, attrs.class as ClassValue)"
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
                }}<span data-slot="timeline-time" :class="TIMELINE_TIME"
                    ><RelativeTime
                        :datetime="props.item.at"
                        :now="props.now"
                        :locale="props.locale"
                        :time-zone="props.timeZone"
                        v-bind="timeProps"
                /></span>
            </div>
            <div v-if="hasBody()" data-slot="timeline-body" :class="TIMELINE_BODY">
                <slot v-if="bodySlot()" name="body" :item="props.item" /><template v-else>{{
                    props.item.body
                }}</template>
            </div>
        </div>
    </div>
</template>

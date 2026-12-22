<script setup lang="ts">
import { computed, type FunctionalComponent, type VNodeChild } from 'vue';
import { cn } from '../../lib/cn';
import { useAnchorDoor } from '../../lib/routerLink';
import type { CalendarEvent, CalendarEventScope, CalendarViewName } from './calendarEvent';
import {
    CALENDAR_BAR,
    CALENDAR_BAR_FOLLOW,
    CALENDAR_BAR_FROM,
    CALENDAR_BAR_JOIN_AFTER,
    CALENDAR_BAR_JOIN_BEFORE,
    CALENDAR_BAR_ON,
    CALENDAR_BAR_TENTATIVE,
    CALENDAR_BAR_TITLE,
    CALENDAR_BLOCK,
    CALENDAR_BLOCK_DETAIL,
    CALENDAR_BLOCK_EDITABLE,
    CALENDAR_BLOCK_GHOST,
    CALENDAR_BLOCK_NOTE,
    CALENDAR_BLOCK_OPEN,
    CALENDAR_BLOCK_TIME,
    CALENDAR_BLOCK_TITLE,
    CALENDAR_CANCELLED,
    CALENDAR_DOT,
    CALENDAR_DOT_TENTATIVE,
    CALENDAR_EDGE,
    CALENDAR_GRIP,
    CALENDAR_GRIP_BAR,
    CALENDAR_LABEL,
    CALENDAR_LIFTED,
    CALENDAR_ROW,
    CALENDAR_ROW_DETAIL,
    CALENDAR_ROW_THREE,
    CALENDAR_ROW_TWO,
    CALENDAR_TENTATIVE,
    CALENDAR_TIME,
    CALENDAR_TITLE_MEDIUM,
    blockLines as linesOfBlock,
    leadWidth,
    ownsStyle,
    tentativeDotInk,
    toneParts,
} from './calendarClasses';

/**
 * One event as the month and the week draw it: a timed row, a day's piece of a bar, or a block of
 * the week's hours. Private. A bar's lead piece draws the title across the pieces it joins; the
 * later ones carry no text and keep their own name. Every prop is a plain value, the caller's own
 * event object or the calendar's stable `content` function, so a change to another event leaves
 * this one as it is and Vue does not draw it again. `content` draws in place of the title, inside
 * the title's own element; on three lines (a row's `lanes` 3, a block's `blockLines` 3) the title
 * and "time · detail" are the component's, and `content` fills the third line, with `area: 'note'`
 * in its scope. With `href` the event is a link through the application's link door
 * (an in-app path), else a plain anchor, with the button's attributes and classes; it emits no
 * `open`, Enter follows it and Space does not.
 */
const props = withDefaults(
    defineProps<{
        kind: 'timed' | 'bar' | 'block';
        event: CalendarEvent;
        /** The view the event is drawn in, for `content`'s scope. */
        view?: CalendarViewName;
        /** The day the piece is drawn on, for `content`'s scope. */
        day?: string;
        /** The caller's `event-content`, drawn in place of the title. */
        content?: (scope: CalendarEventScope) => VNodeChild;
        /** The event's address from `eventHref`; the event is a link when it is given. */
        href?: string;
        /** The accessible name: time, title and status. */
        name: string;
        /** The time printed in a row (the start, or start and end on two lines) or a block (start and end). */
        time?: string;
        /** The lanes a month row takes: 2 draws the time range and the detail on a second line, 3 a third line `content` fills. */
        lanes?: 1 | 2 | 3;
        /** A block's lines: 3 draws the title at weight 500, "time · detail" and a third line `content` fills, as far as the block's height holds. */
        blockLines?: 1 | 2 | 3;
        tabindex: number;
        /** The row of the day cell, 0 first. */
        row?: number;
        /** The grid row the first event row takes: 2 under a month cell's number, 1 in the week. */
        rowBase?: number;
        starts?: boolean;
        ends?: boolean;
        joinsBefore?: boolean;
        joinsAfter?: boolean;
        /** The piece carries the title. */
        lead?: boolean;
        /** How many pieces the lead piece's title is drawn across, this one first. */
        reach?: number;
        /** A bar draws its title; `false` where the week's run-on layer draws it instead. */
        titled?: boolean;
        /** A block's place, in pixels and in shares of the day column. */
        top?: number;
        height?: number;
        column?: number;
        columns?: number;
        /** A block that can be moved and resized: it draws the grip and asks for `press`. */
        editable?: boolean;
        /** The block a pointer drag left behind. */
        ghost?: boolean;
        /** The editable block pressed or focused last, which shows its grip. */
        active?: boolean;
        /** The block the keyboard carries: lifted, and drawn across its whole column. */
        lifted?: boolean;
        /** The id of the instructions an editable block is described by. */
        describedBy?: string;
    }>(),
    {
        view: 'month',
        day: '',
        content: undefined,
        href: undefined,
        time: '',
        lanes: 1,
        blockLines: 1,
        row: 0,
        rowBase: 2,
        starts: true,
        ends: true,
        joinsBefore: false,
        joinsAfter: false,
        lead: true,
        reach: 1,
        titled: true,
        top: 0,
        height: 0,
        column: 0,
        columns: 1,
        editable: false,
        ghost: false,
        active: false,
        lifted: false,
        describedBy: undefined,
    },
);

const emit = defineEmits<{
    /** The reader pressed the event. */
    open: [event: CalendarEvent];
    /** A pointer went down on an editable block: `resize` when it went down on the grip. */
    press: [event: PointerEvent, resize: boolean];
    /** An editable block was pressed or focused. */
    activate: [];
}>();

const tone = computed(() => toneParts(props.event.tone));

// Read here, in each event's own setup: a door built by the calendar would be a new prop on every
// render and draw every event again.
const anchorDoor = useAnchorDoor();
const link = computed(() => (props.href === undefined ? null : anchorDoor(props.href)));
/** A link's destination and its own listener, or the button's type and its press. */
const own = computed(() =>
    link.value === null
        ? { type: 'button', onClick: () => emit('open', props.event) }
        : { ...link.value.bind, ...link.value.on },
);

const scope = computed<CalendarEventScope>(() => ({
    event: props.event,
    view: props.view,
    day: props.day,
    kind: props.kind,
}));

/** Draws the caller's content for a scope; a component of its own, so the button's render stays one. */
const Content: FunctionalComponent<{
    draw: (scope: CalendarEventScope) => VNodeChild;
    scope: CalendarEventScope;
}> = (given) => given.draw(given.scope);
Content.props = ['draw', 'scope'];

/** The content's scope on a third line: the note area, which the content fills under the title. */
const noteScope = computed<CalendarEventScope>(() => ({ ...scope.value, area: 'note' }));
/** A row or a block drawn on three lines. */
const three = computed(() =>
    props.kind === 'timed' ? props.lanes === 3 : props.kind === 'block' && props.blockLines === 3,
);

/** A two-line row's second line: the time range and the detail. */
const secondLine = computed(() =>
    [props.time, props.event.detail]
        .filter((part) => part !== undefined && part !== '')
        .join(' · '),
);
/** A block's whole lines, and whether it draws its time and its detail. */
const hasDetail = computed(() => props.event.detail !== undefined && props.event.detail !== '');
const lines = computed(() => linesOfBlock(props.height));
const showTime = computed(() => !hasDetail.value || lines.value >= 2);
const showDetail = computed(() => hasDetail.value && lines.value >= 3);

const tentative = computed(() => props.event.state === 'tentative');
const cancelled = computed(() => props.event.state === 'cancelled');
const classes = computed(() => {
    if (props.kind === 'timed') {
        return cn(
            CALENDAR_ROW,
            props.lanes !== 1 && CALENDAR_ROW_TWO,
            props.lanes === 3 && CALENDAR_ROW_THREE,
        );
    }
    const base = props.kind === 'bar' ? CALENDAR_BAR : CALENDAR_BLOCK;
    // The order matters: the tentative look after the wash drops it, and the start edge after the
    // tentative look keeps its 3px width over the bare `border`.
    return cn(
        base,
        tone.value.wash,
        tentative.value && (props.kind === 'bar' ? CALENDAR_BAR_TENTATIVE : CALENDAR_TENTATIVE),
        props.starts && CALENDAR_EDGE,
        props.kind === 'bar' && !props.starts && CALENDAR_BAR_FROM,
        props.kind === 'bar' && !props.ends && CALENDAR_BAR_ON,
        props.kind === 'bar' && props.joinsBefore && CALENDAR_BAR_JOIN_BEFORE,
        props.kind === 'bar' && props.joinsAfter && CALENDAR_BAR_JOIN_AFTER,
        props.kind === 'bar' && !props.lead && CALENDAR_BAR_FOLLOW,
        props.editable && CALENDAR_BLOCK_EDITABLE,
        props.editable && props.active && CALENDAR_BLOCK_OPEN,
        props.ghost && CALENDAR_BLOCK_GHOST,
        props.lifted && CALENDAR_LIFTED,
    );
});

/** A press on an editable block: the grip's when it went down inside it. */
function onPointerdown(event: PointerEvent): void {
    if (!props.editable) return;
    emit('activate');
    const grip =
        event.target instanceof Element &&
        event.target.closest('[data-slot="calendar-view-grip"]') !== null;
    emit('press', event, grip);
}

function onFocusin(): void {
    if (props.editable) emit('activate');
}

const boxStyle = computed(() => {
    const own = props.kind === 'timed' ? {} : tone.value.style;
    if (props.kind === 'block') {
        const share = `(100% - 6px) / ${props.columns}`;
        return {
            ...own,
            top: `${props.top}px`,
            height: `${props.height}px`,
            insetInlineStart: `calc(3px + ${share} * ${props.column})`,
            width: `calc(${share})`,
        };
    }
    const row = props.row + props.rowBase;
    return { ...own, gridRow: props.lanes === 1 ? String(row) : `${row} / span ${props.lanes}` };
});

function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && event.repeat) {
        // Held down, Enter would open the event again and again.
        event.preventDefault();
        return;
    }
    if (event.key === 'Escape' && !event.repeat) {
        const day = (event.currentTarget as HTMLElement).closest<HTMLElement>(
            '[data-slot="calendar-view-day"]',
        );
        if (day) {
            event.preventDefault();
            day.focus();
        }
    }
}
</script>

<template>
    <component
        :is="link?.is ?? 'button'"
        v-bind="own"
        data-slot="calendar-view-event"
        :data-kind="kind"
        :data-lines="three ? '3' : kind === 'timed' && lanes === 2 ? '2' : undefined"
        :data-tone="tone.name"
        :data-state="event.state"
        :data-editable="editable ? '' : undefined"
        :data-active="editable && active ? '' : undefined"
        :data-ghost="ghost ? '' : undefined"
        :data-lifted="lifted ? '' : undefined"
        :data-event="String(event.id)"
        :aria-label="name"
        :aria-describedby="describedBy"
        :tabindex="tabindex"
        :class="classes"
        :style="boxStyle"
        @keydown="onKeydown"
        @pointerdown="onPointerdown"
        @focusin="onFocusin"
    >
        <template v-if="kind === 'timed'">
            <span
                :class="
                    cn(
                        CALENDAR_DOT,
                        tone.dot,
                        tentative && CALENDAR_DOT_TENTATIVE,
                        tentative && tentativeDotInk(tone.name),
                    )
                "
                :style="ownsStyle(tone.name) ? tone.style : undefined"
            />
            <template v-if="lanes === 3">
                <span
                    :class="
                        cn(CALENDAR_LABEL, CALENDAR_TITLE_MEDIUM, cancelled && CALENDAR_CANCELLED)
                    "
                    >{{ event.title }}</span
                >
                <span :class="CALENDAR_ROW_DETAIL">{{ secondLine }}</span>
                <span v-if="content" :class="CALENDAR_ROW_DETAIL"
                    ><Content :draw="content" :scope="noteScope"
                /></span>
            </template>
            <template v-else-if="lanes === 2">
                <span :class="cn(CALENDAR_LABEL, cancelled && CALENDAR_CANCELLED)"
                    ><Content v-if="content" :draw="content" :scope="scope" /><template v-else>{{
                        event.title
                    }}</template></span
                >
                <span :class="CALENDAR_ROW_DETAIL">{{ secondLine }}</span>
            </template>
            <template v-else>
                <span :class="CALENDAR_TIME">{{ time }}</span>
                <span :class="cn(CALENDAR_LABEL, cancelled && CALENDAR_CANCELLED)"
                    ><Content v-if="content" :draw="content" :scope="scope" /><template v-else>{{
                        event.title
                    }}</template></span
                >
            </template>
        </template>
        <span
            v-else-if="kind === 'bar'"
            :class="cn(CALENDAR_LABEL, CALENDAR_BAR_TITLE, cancelled && CALENDAR_CANCELLED)"
            :style="lead && titled ? leadWidth(reach) : undefined"
            ><template v-if="lead && titled"
                ><Content v-if="content" :draw="content" :scope="scope" /><template v-else>{{
                    event.title
                }}</template></template
            ></span
        >
        <template v-else-if="three">
            <span
                :class="
                    cn(CALENDAR_BLOCK_TITLE, CALENDAR_TITLE_MEDIUM, cancelled && CALENDAR_CANCELLED)
                "
                >{{ event.title }}</span
            >
            <span
                v-if="lines >= 2"
                :class="cn(CALENDAR_BLOCK_TIME, cancelled && CALENDAR_CANCELLED)"
                >{{ secondLine }}</span
            >
            <span v-if="content && lines >= 3" :class="CALENDAR_BLOCK_NOTE"
                ><Content :draw="content" :scope="noteScope"
            /></span>
            <span
                v-if="editable"
                aria-hidden="true"
                data-slot="calendar-view-grip"
                :class="CALENDAR_GRIP"
                ><span :class="CALENDAR_GRIP_BAR"
            /></span>
        </template>
        <template v-else>
            <span :class="cn(CALENDAR_BLOCK_TITLE, cancelled && CALENDAR_CANCELLED)"
                ><Content v-if="content" :draw="content" :scope="scope" /><template v-else>{{
                    event.title
                }}</template></span
            >
            <span
                v-if="showTime"
                :class="cn(CALENDAR_BLOCK_TIME, cancelled && CALENDAR_CANCELLED)"
                >{{ time }}</span
            >
            <span
                v-if="showDetail"
                :class="CALENDAR_BLOCK_DETAIL"
                :style="{ '--brix-block-lines': String(lines - 2) }"
                >{{ event.detail }}</span
            >
            <span
                v-if="editable"
                aria-hidden="true"
                data-slot="calendar-view-grip"
                :class="CALENDAR_GRIP"
                ><span :class="CALENDAR_GRIP_BAR"
            /></span>
        </template>
    </component>
</template>

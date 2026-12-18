<script setup lang="ts">
import { computed, type FunctionalComponent, type VNodeChild } from 'vue';
import { cn } from '../../lib/cn';
import type { CalendarEvent, CalendarEventScope, CalendarViewName } from './calendarEvent';
import {
    CALENDAR_BAR,
    CALENDAR_BAR_FOLLOW,
    CALENDAR_BAR_FROM,
    CALENDAR_BAR_JOIN_AFTER,
    CALENDAR_BAR_JOIN_BEFORE,
    CALENDAR_BAR_ON,
    CALENDAR_BAR_TITLE,
    CALENDAR_BLOCK,
    CALENDAR_BLOCK_TIME,
    CALENDAR_BLOCK_TITLE,
    CALENDAR_DOT,
    CALENDAR_EDGE,
    CALENDAR_LABEL,
    CALENDAR_ROW,
    CALENDAR_TIME,
    leadWidth,
    toneParts,
} from './calendarClasses';

/**
 * One event as the month and the week draw it: a timed row, a day's piece of a bar, or a block of
 * the week's hours. Private. A bar's lead piece draws the title across the pieces it joins; the
 * later ones carry no text and keep their own name. Every prop is a plain value, the caller's own
 * event object or the calendar's stable `content` function, so a change to another event leaves
 * this one as it is and Vue does not draw it again. `content` draws in place of the title, inside
 * the title's own element.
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
        /** The accessible name: time, title and status. */
        name: string;
        /** The time printed in a row (the start) or a block (start and end). */
        time?: string;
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
    }>(),
    {
        view: 'month',
        day: '',
        content: undefined,
        time: '',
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
    },
);

const emit = defineEmits<{
    /** The reader pressed the event. */
    open: [event: CalendarEvent];
}>();

const tone = computed(() => toneParts(props.event.tone));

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

const classes = computed(() => {
    if (props.kind === 'timed') return CALENDAR_ROW;
    const base = props.kind === 'bar' ? CALENDAR_BAR : CALENDAR_BLOCK;
    return cn(
        base,
        tone.value.wash,
        props.starts && CALENDAR_EDGE,
        props.kind === 'bar' && !props.starts && CALENDAR_BAR_FROM,
        props.kind === 'bar' && !props.ends && CALENDAR_BAR_ON,
        props.kind === 'bar' && props.joinsBefore && CALENDAR_BAR_JOIN_BEFORE,
        props.kind === 'bar' && props.joinsAfter && CALENDAR_BAR_JOIN_AFTER,
        props.kind === 'bar' && !props.lead && CALENDAR_BAR_FOLLOW,
    );
});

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
    return { ...own, gridRow: String(props.row + props.rowBase) };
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
    <button
        type="button"
        data-slot="calendar-view-event"
        :data-kind="kind"
        :data-tone="tone.name"
        :data-event="String(event.id)"
        :aria-label="name"
        :tabindex="tabindex"
        :class="classes"
        :style="boxStyle"
        @click="emit('open', event)"
        @keydown="onKeydown"
    >
        <template v-if="kind === 'timed'">
            <span
                :class="cn(CALENDAR_DOT, tone.dot)"
                :style="tone.name === 'custom' ? tone.style : undefined"
            />
            <span :class="CALENDAR_TIME">{{ time }}</span>
            <span :class="CALENDAR_LABEL"
                ><Content v-if="content" :draw="content" :scope="scope" /><template v-else>{{
                    event.title
                }}</template></span
            >
        </template>
        <span
            v-else-if="kind === 'bar'"
            :class="cn(CALENDAR_LABEL, CALENDAR_BAR_TITLE)"
            :style="lead && titled ? leadWidth(reach) : undefined"
            ><template v-if="lead && titled"
                ><Content v-if="content" :draw="content" :scope="scope" /><template v-else>{{
                    event.title
                }}</template></template
            ></span
        >
        <template v-else>
            <span :class="CALENDAR_BLOCK_TITLE"
                ><Content v-if="content" :draw="content" :scope="scope" /><template v-else>{{
                    event.title
                }}</template></span
            >
            <span :class="CALENDAR_BLOCK_TIME">{{ time }}</span>
        </template>
    </button>
</template>

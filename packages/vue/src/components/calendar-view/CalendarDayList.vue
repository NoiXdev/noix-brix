<script setup lang="ts">
import type { FunctionalComponent, VNodeChild } from 'vue';
import { cn } from '../../lib/cn';
import { useAnchorDoor } from '../../lib/routerLink';
import { Badge } from '../badge';
import { EmptyState } from '../empty-state';
import type {
    CalendarDayListRow,
    CalendarEvent,
    CalendarEventScope,
    CalendarViewName,
} from './calendarEvent';
import {
    CALENDAR_AGENDA_DAY,
    CALENDAR_AGENDA_DAY_HEADED,
    CALENDAR_AGENDA_DOT,
    CALENDAR_AGENDA_LIST,
    CALENDAR_AGENDA_TIME,
    CALENDAR_DAY_LIST,
    CALENDAR_DAY_LIST_HEADING,
    CALENDAR_DAY_ROW,
    CALENDAR_DAY_ROW_DOT,
    CALENDAR_DAY_ROW_STATUS,
    CALENDAR_DAY_ROW_TIME,
    CALENDAR_DAY_ROW_TITLE,
    CALENDAR_HEADING_HEADER,
} from './calendarClasses';

type Heading = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/**
 * Private. The compact presentation's list of the chosen day: a heading with the day's name (and
 * the Today badge on today), then one two-line button per event's part of the day, its dot, its
 * title (or the caller's `content`) over its time and the `event-status` slot at its end, inside
 * the button; or the empty state, under the same heading. A press, Enter or Space opens the event
 * (`open`). A row with `href` is a link through the application's link door instead, with the
 * button's attributes and classes, and opens nothing. A held Enter acts once, and Escape returns
 * to the strip's chosen day.
 *
 * @slot event-status { event: CalendarEvent } - The end of a row, inside its button.
 * @slot day-header - The calendar's day header, a line of its own beneath the heading, drawn with
 *     `headerId`.
 */
const props = defineProps<{
    /** The chosen day, 'YYYY-MM-DD'. */
    day: string;
    /** The caller's view, for `content`'s scope. */
    view: CalendarViewName;
    /** The caller's `event-content`, drawn in place of a row's title. */
    content?: (scope: CalendarEventScope) => VNodeChild;
    /** The day's name: "Thursday 10 December". */
    heading: string;
    /** The day is today: the heading carries the Today badge. */
    today: boolean;
    todayLabel: string;
    /** The heading's level, and the empty state's title's, one below it. */
    headingAs: Heading;
    emptyTitleAs: Heading;
    /** The day's rows, in list order. */
    rows: CalendarDayListRow[];
    emptyTitle: string;
    emptyText: string;
    /** The id of the heading's day-header box; the box is drawn only when it is given. */
    headerId?: string;
    /** The header drew something: the heading is described by it. */
    headerDescribed?: boolean;
}>();

const emit = defineEmits<{
    /** A row was pressed, or Enter or Space on it: the caller's own event. */
    open: [event: CalendarEvent];
}>();

const anchorDoor = useAnchorDoor();
/** A row's link and its own listener, or the button's type and its press. */
function own(row: CalendarDayListRow) {
    if (row.href === undefined) {
        return { is: 'button', bind: { type: 'button', onClick: () => emit('open', row.event) } };
    }
    const link = anchorDoor(row.href);
    return { is: link.is, bind: { ...link.bind, ...link.on } };
}

/** Draws the caller's content for a scope; a component of its own, so the row's render stays one. */
const Content: FunctionalComponent<{
    draw: (scope: CalendarEventScope) => VNodeChild;
    scope: CalendarEventScope;
}> = (given) => given.draw(given.scope);
Content.props = ['draw', 'scope'];

defineSlots<{
    'event-status'?: (scope: { event: CalendarEvent }) => unknown;
    'day-header'?: () => unknown;
}>();

function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && event.repeat) {
        // Held down, Enter would open the event again and again.
        event.preventDefault();
        return;
    }
    if (event.key === 'Escape' && !event.repeat) {
        const chosen = (event.currentTarget as HTMLElement)
            .closest('[data-slot="calendar-view"]')
            ?.querySelector<HTMLElement>(
                '[data-slot="calendar-view-strip-day"][aria-pressed="true"]',
            );
        if (chosen) {
            event.preventDefault();
            chosen.focus();
        }
    }
}
</script>

<template>
    <div data-slot="calendar-view-day-list" :data-day="day" :class="CALENDAR_DAY_LIST">
        <component
            :is="headingAs"
            :class="
                cn(
                    CALENDAR_AGENDA_DAY,
                    CALENDAR_DAY_LIST_HEADING,
                    headerId !== undefined && headerDescribed && CALENDAR_AGENDA_DAY_HEADED,
                )
            "
            :aria-describedby="headerId !== undefined && headerDescribed ? headerId : undefined"
            >{{ heading }}<Badge v-if="today" tone="neutral">{{ todayLabel }}</Badge></component
        >
        <div
            v-if="headerId !== undefined"
            :id="headerId"
            data-slot="calendar-view-day-header"
            data-kind="heading"
            aria-hidden="true"
            :class="cn(CALENDAR_HEADING_HEADER, CALENDAR_DAY_LIST_HEADING)"
        >
            <slot name="day-header" />
        </div>
        <EmptyState
            v-if="rows.length === 0"
            :title="emptyTitle"
            :title-as="emptyTitleAs"
            :description="emptyText"
        />
        <ol v-else :class="CALENDAR_AGENDA_LIST">
            <li v-for="row in rows" :key="row.key">
                <component
                    :is="own(row).is"
                    v-bind="own(row).bind"
                    data-slot="calendar-view-event"
                    data-kind="day"
                    :data-tone="row.tone"
                    :data-event="String(row.event.id)"
                    :aria-label="row.name"
                    :class="CALENDAR_DAY_ROW"
                    @keydown="onKeydown"
                >
                    <span
                        :class="cn(CALENDAR_AGENDA_DOT, CALENDAR_DAY_ROW_DOT, row.dot)"
                        :style="row.style"
                    />
                    <span :class="CALENDAR_DAY_ROW_TITLE"
                        ><Content
                            v-if="content"
                            :draw="content"
                            :scope="{ event: row.event, view: props.view, day, kind: 'day' }"
                        /><template v-else>{{ row.event.title }}</template></span
                    >
                    <span :class="cn(CALENDAR_AGENDA_TIME, CALENDAR_DAY_ROW_TIME)">{{
                        row.detail ? `${row.time} · ${row.detail}` : row.time
                    }}</span>
                    <span v-if="$slots['event-status']" :class="CALENDAR_DAY_ROW_STATUS"
                        ><slot name="event-status" :event="row.event"
                    /></span>
                </component>
            </li>
        </ol>
    </div>
</template>

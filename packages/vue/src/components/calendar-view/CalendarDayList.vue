<script setup lang="ts">
import { cn } from '../../lib/cn';
import { Badge } from '../badge';
import { EmptyState } from '../empty-state';
import type { CalendarDayListRow, CalendarEvent } from './calendarEvent';
import {
    CALENDAR_AGENDA_DAY,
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
} from './calendarClasses';

type Heading = 'h2' | 'h3' | 'h4' | 'h5' | 'h6';

/**
 * Private. The compact presentation's list of the chosen day: a heading with the day's name (and
 * the Today badge on today), then one two-line button per event's part of the day, its dot, its
 * title over its time and the `event-status` slot at its end, inside the button; or the empty
 * state, under the same heading. A press, Enter or Space opens the event (`open`); a held Enter
 * acts once, and Escape returns to the strip's chosen day.
 *
 * @slot event-status { event: CalendarEvent } - The end of a row, inside its button.
 */
defineProps<{
    /** The chosen day, 'YYYY-MM-DD'. */
    day: string;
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
}>();

const emit = defineEmits<{
    /** A row was pressed, or Enter or Space on it: the caller's own event. */
    open: [event: CalendarEvent];
}>();

defineSlots<{
    'event-status'?: (scope: { event: CalendarEvent }) => unknown;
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
        <component :is="headingAs" :class="cn(CALENDAR_AGENDA_DAY, CALENDAR_DAY_LIST_HEADING)"
            >{{ heading }}<Badge v-if="today" tone="neutral">{{ todayLabel }}</Badge></component
        >
        <EmptyState
            v-if="rows.length === 0"
            :title="emptyTitle"
            :title-as="emptyTitleAs"
            :description="emptyText"
        />
        <ol v-else :class="CALENDAR_AGENDA_LIST">
            <li v-for="row in rows" :key="row.key">
                <button
                    type="button"
                    data-slot="calendar-view-event"
                    data-kind="day"
                    :data-tone="row.tone"
                    :data-event="String(row.event.id)"
                    :aria-label="row.name"
                    :class="CALENDAR_DAY_ROW"
                    @click="emit('open', row.event)"
                    @keydown="onKeydown"
                >
                    <span
                        :class="cn(CALENDAR_AGENDA_DOT, CALENDAR_DAY_ROW_DOT, row.dot)"
                        :style="row.style"
                    />
                    <span :class="CALENDAR_DAY_ROW_TITLE">{{ row.event.title }}</span>
                    <span :class="cn(CALENDAR_AGENDA_TIME, CALENDAR_DAY_ROW_TIME)">{{
                        row.time
                    }}</span>
                    <span v-if="$slots['event-status']" :class="CALENDAR_DAY_ROW_STATUS"
                        ><slot name="event-status" :event="row.event"
                    /></span>
                </button>
            </li>
        </ol>
    </div>
</template>

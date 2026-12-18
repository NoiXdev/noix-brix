<script setup lang="ts">
import { calendarGridKey } from '@noix-dev/brix-core';
import { computed, nextTick, ref, useTemplateRef, watch } from 'vue';
import { cn } from '../../lib/cn';
import type { CalendarStripDay } from './calendarEvent';
import {
    CALENDAR_STRIP,
    CALENDAR_STRIP_DAY,
    CALENDAR_STRIP_DOT,
    CALENDAR_STRIP_DOTS,
    CALENDAR_STRIP_NUMBER,
    CALENDAR_STRIP_NUMBER_CHOSEN,
    CALENDAR_STRIP_NUMBER_CHOSEN_TODAY,
    CALENDAR_STRIP_WEEKDAY,
    CALENDAR_TODAY_RING,
} from './calendarClasses';

/**
 * Private. The compact presentation's week strip: seven `aria-pressed` buttons in one group named
 * by the week, in one roving tab stop (the chosen day, or the day the arrows last focused while it
 * is in the week). Each day draws its weekday, its number (the chosen day's filled, today's ringed,
 * a chosen today's ring drawn as an outline outside the fill) and up to three dots, all hidden from
 * assistive technology: the day's name says them. ArrowLeft and ArrowRight move in the reading
 * direction and stop at the week's ends, Home and End go to them, a press, Enter or Space chooses
 * the day (`choose`), PageUp and PageDown ask for the week before or after (`page`), and focus
 * follows to the chosen day once the new week is drawn. Up, Down and a modified arrow, Home or End
 * are the browser's.
 */
const props = defineProps<{
    /** The group's name: the week's title. */
    label: string;
    /** The week's seven days. */
    days: CalendarStripDay[];
}>();

const emit = defineEmits<{
    /** A day was pressed, or Enter or Space on it. */
    choose: [day: string];
    /** PageUp (-1) or PageDown (1): the week before or after. */
    page: [n: -1 | 1];
}>();

const root = useTemplateRef<HTMLElement>('root');
/** The day the arrows last focused; the chosen day takes the stop back after a choice or a turn. */
const focused = ref<string | null>(null);
const stop = computed(() => {
    const own = focused.value;
    if (own !== null && props.days.some((d) => d.day === own)) return own;
    return props.days.find((d) => d.chosen)?.day ?? props.days[0]?.day;
});

function pressed(): HTMLElement | null {
    return (
        root.value?.querySelector<HTMLElement>(
            '[data-slot="calendar-view-strip-day"][aria-pressed="true"]',
        ) ?? null
    );
}

// A new week: the chosen day is the stop again, and focus inside the strip follows it there.
watch(
    () => props.days[0]?.day,
    () => {
        focused.value = null;
        void nextTick(() => {
            const holder = document.activeElement;
            if (holder && root.value?.contains(holder)) pressed()?.focus();
        });
    },
);

function choose(day: string): void {
    focused.value = null;
    emit('choose', day);
}

/** The weekday (0 is Sunday) the strip's first day falls on, the week start of its keys. */
function weekStartOf(day: string): number {
    return new Date(`${day}T00:00:00Z`).getUTCDay();
}

function onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement;
    if (target.getAttribute('data-slot') !== 'calendar-view-strip-day') return;
    if (event.key === 'PageUp' || event.key === 'PageDown') {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        event.preventDefault();
        emit('page', event.key === 'PageUp' ? -1 : 1);
        return;
    }
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const first = props.days[0]?.day;
    const last = props.days.at(-1)?.day;
    if (first === undefined || last === undefined) return;
    const spot = calendarGridKey(
        event,
        { kind: 'day', day: target.getAttribute('data-day')! },
        {
            weekStart: weekStartOf(first),
            rtl: target.closest('[dir]')?.getAttribute('dir') === 'rtl',
            min: first,
            max: last,
        },
    );
    if (spot?.kind !== 'day') return;
    event.preventDefault();
    focused.value = spot.day;
    root.value
        ?.querySelector<HTMLElement>(
            `[data-slot="calendar-view-strip-day"][data-day="${spot.day}"]`,
        )
        ?.focus();
}
</script>

<template>
    <div
        ref="root"
        role="group"
        data-slot="calendar-view-strip"
        :aria-label="label"
        :class="CALENDAR_STRIP"
        @keydown="onKeydown"
    >
        <button
            v-for="(item, col) in days"
            :key="col"
            type="button"
            data-slot="calendar-view-strip-day"
            :data-day="item.day"
            :data-today="item.today ? '' : undefined"
            :aria-pressed="item.chosen ? 'true' : 'false'"
            :aria-current="item.today ? 'date' : undefined"
            :aria-label="item.name"
            :tabindex="item.day === stop ? 0 : -1"
            :class="CALENDAR_STRIP_DAY"
            @click="choose(item.day)"
        >
            <span aria-hidden="true" :class="CALENDAR_STRIP_WEEKDAY">{{ item.weekday }}</span>
            <span
                aria-hidden="true"
                :class="
                    cn(
                        CALENDAR_STRIP_NUMBER,
                        item.chosen && CALENDAR_STRIP_NUMBER_CHOSEN,
                        item.today && !item.chosen && CALENDAR_TODAY_RING,
                        item.today && item.chosen && CALENDAR_STRIP_NUMBER_CHOSEN_TODAY,
                    )
                "
                >{{ item.number }}</span
            >
            <span aria-hidden="true" :class="CALENDAR_STRIP_DOTS">
                <span
                    v-for="dot in item.dots"
                    :key="dot.key"
                    data-slot="calendar-view-strip-dot"
                    :class="cn(CALENDAR_STRIP_DOT, dot.dot)"
                    :style="dot.style"
                />
            </span>
        </button>
    </div>
</template>

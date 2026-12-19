<script setup lang="ts">
import { CALENDAR_MARK, CALENDAR_MARK_TIME } from './calendarClasses';

/**
 * A range of empty time being marked for a new event, in its day column: the range in bold over
 * "New event". Hidden from assistive technology; the caller hears the range from `range-select`.
 * Private to the family.
 */
defineProps<{
    /** The range, as a block prints its time. */
    time: string;
    /** The words under it. */
    label: string;
    /** The mark's place in its column, in pixels. */
    top: number;
    height: number;
}>();
</script>

<template>
    <div
        aria-hidden="true"
        data-slot="calendar-view-mark"
        :class="CALENDAR_MARK"
        :style="{ top: `${top}px`, height: `${height}px` }"
    >
        <b :class="CALENDAR_MARK_TIME">{{ time }}</b>
        {{ label }}
    </div>
</template>

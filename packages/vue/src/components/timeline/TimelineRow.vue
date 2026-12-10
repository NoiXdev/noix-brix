<script setup lang="ts">
import { h } from 'vue';
import TimelineEntry from './TimelineEntry.vue';
import type { TimelineDensity, TimelineItem } from './timelineItem';

/** What an entry's slots are called with. */
export type TimelineEntryScope = { item: TimelineItem };

/** The three entry slots, as functions that read the timeline's own slots when called. */
export type TimelineForward = Record<
    'icon' | 'action' | 'body',
    (scope: TimelineEntryScope) => unknown
>;

/**
 * Private: one entry of `Timeline`, drawn again only when its props change. Forwarding the slots
 * in a template makes them dynamic, which draws every entry again on any render of the timeline;
 * here the slots are the timeline's stable `forward` functions, and `slotKey` (which of `i`, `a`
 * and `b` the caller passes) is the one prop that changes when a slot appears or goes.
 */
const props = defineProps<{
    /** The entry to draw. */
    item: TimelineItem;
    /** The timeline's density. */
    density: TimelineDensity;
    /** The timeline's zone. */
    timeZone?: string;
    /** The timeline's locale. */
    locale?: string;
    /** The timeline's `now`. */
    now?: Date | number | string;
    /** Whether a day heading names the entry's day. */
    grouped: boolean;
    /** Which slots the caller passes: `i`, `a` and `b`. */
    slotKey: string;
    /** The timeline's slot functions, one object for the timeline's life. */
    forward: TimelineForward;
}>();

const entry = () =>
    h(
        TimelineEntry,
        {
            item: props.item,
            density: props.density,
            timeZone: props.timeZone,
            locale: props.locale,
            now: props.now,
            grouped: props.grouped,
        },
        {
            ...(props.slotKey.includes('i') ? { icon: props.forward.icon } : {}),
            ...(props.slotKey.includes('a') ? { action: props.forward.action } : {}),
            ...(props.slotKey.includes('b') ? { body: props.forward.body } : {}),
        },
    );
</script>

<template>
    <component :is="entry()" />
</template>

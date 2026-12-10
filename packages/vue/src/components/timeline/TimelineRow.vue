<script setup lang="ts">
import { h } from 'vue';
import TimelineEntry from './TimelineEntry.vue';
import type { TimelineDensity, TimelineGroupToggle, TimelineItem } from './timelineItem';

/** What an entry's slots are called with; `group` only for the child of a group. */
export type TimelineEntryScope = { item: TimelineItem; group?: TimelineItem };

/**
 * The four entry slots, as functions that read the timeline's own slots when called, and the
 * timeline's handler for a group's toggle.
 */
export type TimelineForward = Record<
    'icon' | 'action' | 'body' | 'actions',
    (scope: TimelineEntryScope) => unknown
> & { toggle: (payload: TimelineGroupToggle) => void };

/**
 * Private: one entry of `Timeline`, drawn again only when its props change. Forwarding the slots
 * in a template makes them dynamic, which draws every entry again on any render of the timeline;
 * here the slots are the timeline's stable `forward` functions, and `slotKey` (which of `i`, `a`,
 * `b` and `x` the caller passes) is the one prop that changes when a slot appears or goes.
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
    /** Whether the entry, if it is a group, is open. */
    open: boolean;
    /** Which slots the caller passes: `i`, `a`, `b` and `x` (the actions). */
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
            open: props.open,
            onGroupToggle: props.forward.toggle,
        },
        {
            ...(props.slotKey.includes('i') ? { icon: props.forward.icon } : {}),
            ...(props.slotKey.includes('a') ? { action: props.forward.action } : {}),
            ...(props.slotKey.includes('b') ? { body: props.forward.body } : {}),
            ...(props.slotKey.includes('x') ? { actions: props.forward.actions } : {}),
        },
    );
</script>

<template>
    <component :is="entry()" />
</template>

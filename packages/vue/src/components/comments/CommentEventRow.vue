<script setup lang="ts">
import { cn } from '../../lib/cn';
import { stateToneClasses } from '../badge';
import type { CommentEvent } from './commentNode';

/**
 * One event in a thread, drawn as a row: the timeline's 24px tone marker centred in the avatar's
 * 34px column, the actor at weight 600, the text, and the time at the row's end as a message's.
 * One line at 12.5px that wraps when it must. Private: `CommentThread` draws it for an event when
 * its `event` slot is not given.
 *
 * **The marker is a tone, not a state.** `tone` is the one tone vocabulary (`neutral` when not
 * given): the tone's 10% wash under its on-wash ink, `--foreground` on `--muted` for `neutral`,
 * each a gated pair over a card. The marker is `aria-hidden`; the text says what happened.
 *
 * **There is nothing to do with an event**: it has no tab stop and no answers, and no role until the
 * thread's `entryLabel` names it.
 *
 * @slot icon - - What the marker draws; a 6px dot when not given.
 */
const props = defineProps<{
    /** The event to draw. */
    event: CommentEvent;
    /** Makes the row an `article` with this accessible name; `''` or nothing leaves it plain. */
    label?: string;
}>();

/** A message's timestamp classes, restated (`CommentMessage`'s `TIME_CLASS`). */
const TIME_CLASS = 'text-muted-foreground ms-auto text-[11px] whitespace-nowrap';
</script>

<template>
    <div
        data-slot="comment-event"
        :role="props.label ? 'article' : undefined"
        :aria-label="props.label || undefined"
        class="flex items-center gap-3"
    >
        <span
            data-slot="comment-event-marker"
            aria-hidden="true"
            class="grid w-[34px] shrink-0 place-items-center"
        >
            <span
                :class="
                    cn(
                        'grid size-6 place-items-center rounded-full [&_svg]:size-[13px]',
                        stateToneClasses[props.event.tone ?? 'neutral'],
                    )
                "
            >
                <slot name="icon"><span class="size-1.5 rounded-full bg-current" /></slot>
            </span>
        </span>
        <span
            data-slot="comment-event-text"
            class="text-foreground flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[12.5px]"
        >
            <span v-if="props.event.actor !== undefined" class="font-semibold">{{
                props.event.actor
            }}</span>
            <span>{{ props.event.text }}</span>
        </span>
        <time
            v-if="props.event.timestamp !== undefined && props.event.datetime !== undefined"
            :datetime="props.event.datetime"
            :class="TIME_CLASS"
            >{{ props.event.timestamp }}</time
        >
        <span v-else-if="props.event.timestamp !== undefined" :class="TIME_CLASS">{{
            props.event.timestamp
        }}</span>
    </div>
</template>

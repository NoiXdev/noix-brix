<script setup lang="ts">
import { COMMENTS_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed } from 'vue';
import { cn } from '../../lib/cn';
import { SegmentedChoice, type SegmentedOption } from '../segmented-choice';
import CommentEventRow from './CommentEventRow.vue';
import CommentMessage from './CommentMessage.vue';
import { levelByKey, type CommentLevel } from './commentLevels';
import {
    isCommentEvent,
    type CommentEvent,
    type CommentNode,
    type CommentThreadEntry,
} from './commentNode';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * A conversation: comments in order, one level of answers under each, and — where there is more
 * than one level to choose between — a filter above them.
 *
 * **It draws no card and no head.** No border, no radius, no background, no title, no count. The
 * approved record puts the thread head out of scope, and the implementation this replaces carries
 * a `flat` prop for exactly this reason: a thread that draws its own surface inside a container
 * that already names the section reads as a pile of boxes. A consumer that wants a surface wraps
 * it in `Card`, which is one line.
 *
 * **The filter hides top-level comments only.** An answer is never hidden away from the comment it
 * answers, because an exchange with one half missing reads as though it never happened. Whether a
 * reader may see a body at all is the backend's business, not this family's.
 *
 * **It owns no loading, no paging and no read state** (ADR 0017). Comments already given stay on
 * screen while more are fetched — a consumer that polls would otherwise throw away the reader's
 * place every time — and the status line says so above them. Where a filter is also matching
 * nothing, the line still reads "loading": while a fetch is in flight it is not yet true that
 * nothing matches, so that is the honest answer and not a wording bug.
 *
 * **EVENTS SIT BETWEEN THE COMMENTS.** An entry with `kind: 'event'` is drawn in its place as an
 * event row: a tone marker in the avatar's column, the actor, the text and the time, with no
 * answers and no tab stop. An answer that is an event is skipped. The level filter leaves events
 * alone unless `filterEvents` is set, and the status line still talks about comments: an event
 * shown beside "No comments yet" does not change the words.
 *
 * @slot event { event: CommentEvent } - Replaces an event's whole item, for a state change drawn
 * with badges, say.
 * @slot event-icon { event: CommentEvent } - What an event's marker draws; a dot when not given.
 * @slot meta { comment: CommentNode; answer: boolean } - Passed to each comment's `meta` slot,
 * with the comment and whether it is an answer.
 * @slot body { comment: CommentNode; answer: boolean } - Replaces each comment's rendered body,
 * with the comment and whether it is an answer.
 * @slot actions { comment: CommentNode; answer: boolean } - A row of actions under each comment,
 * with the comment and whether it is an answer.
 * @slot attachments { comment: CommentNode; answer: boolean } - Passed to each comment's
 * `attachments` slot, between its body and its actions, with the comment and whether it is an
 * answer.
 */
const props = withDefaults(
    defineProps<
        {
            /**
             * The top-level comments in order, each carrying its answers, with any events between
             * them where they happened.
             */
            comments: readonly CommentThreadEntry[];
            /**
             * The level filter hides an event whose `levelKey` names a declared level, like a
             * top-level comment. Off: every event is shown whatever the filter.
             */
            filterEvents?: boolean;
            /** The levels a comment's `levelKey` is resolved against. */
            levels?: readonly CommentLevel[];
            /**
             * The filter's value: a level key, or `''` for all of them. Controlled — the thread
             * emits `update:filterLevel` and draws what it is then given.
             */
            filterLevel?: string;
            /** `card` for a reading surface, `row` for a dense list; `card` when not given. */
            density?: 'card' | 'row';
            /** The caller is fetching: a status line says so above the comments already given. */
            loading?: boolean;
            /** The status line while loading; the contract's `commentsLoading` when not given. */
            loadingLabel?: string;
            /**
             * Shown when there are no comments at all; the contract's `commentsEmpty` when not given.
             */
            emptyLabel?: string;
            /**
             * Shown when the filter hides every comment; the contract's `commentsEmptyFiltered` when
             * not given.
             */
            emptyFilteredLabel?: string;
            /**
             * The filter's option for every level; the contract's `commentsAllLevels` when not given.
             */
            allLevelsLabel?: string;
            /** The filter's accessible name; the contract's `commentsFilterName` when not given. */
            filterLabel?: string;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    { density: 'card', filterLevel: '', filterEvents: false },
);

const emit = defineEmits<{
    /** The filter the reader chose: a level key, or `''` for all levels. */
    (e: 'update:filterLevel', value: string): void;
}>();

const labels = useFamilyLabels(COMMENTS_LABELS);

/**
 * One option fewer than two is a control that cannot be used: a radio group offering "all levels"
 * and the single level it has says nothing a reader could act on (Review Focus 2).
 */
const showFilter = computed(() => (props.levels?.length ?? 0) > 1);

/**
 * "All levels" plus one option per level. `''` is the sentinel for "all" and is therefore
 * **reserved**: a level declaring it is left out rather than drawn as a second option with the
 * same value, which produced two `aria-checked="true"` radios in one group and emitted "all" when
 * the level was chosen.
 */
const filterOptions = computed<SegmentedOption[]>(() => [
    { value: '', label: props.allLevelsLabel ?? labels.value.commentsAllLevels },
    ...(props.levels ?? [])
        .filter((level) => level.key !== '')
        .map((level) => ({ value: level.key, label: level.label })),
]);

/**
 * The filter actually in force, which is not always the one the consumer passed.
 *
 * **A filter hides nothing it cannot offer to unhide.** Two predicates:
 *
 * 1. Only a **declared** level key filters. A key absent from `levels` means "all", the same rule
 *    the marker follows — a key the consumer no longer declares is not a level. Without this a
 *    stale key empties the thread at every level count.
 * 2. A filter applies only where its **control is drawn**. Below two levels there is no control,
 *    so a non-empty `filterLevel` would hide comments with no way for the reader to clear it:
 *    "No comments at this level" and nothing to press. The wording is not a mitigation for that.
 *
 * The cost is stated plainly: a one-level consumer driving `filterLevel` from a control of its
 * own gets no filtering here. That is visible at once, because nothing is hidden.
 */
const activeFilter = computed(() =>
    showFilter.value && levelByKey(props.levels ?? [], props.filterLevel) !== undefined
        ? props.filterLevel
        : '',
);

/**
 * Top-level comments only, and events. A comment's answers travel with it, whatever level each
 * answer carries. An event is hidden only with `filterEvents`, and only when its key names a
 * declared level: a key nobody can choose hides nothing.
 */
const shown = computed(() => {
    const filter = activeFilter.value;
    if (filter === '') {
        return props.comments;
    }
    return props.comments.filter((entry) => {
        if (!isCommentEvent(entry)) {
            return entry.levelKey === filter;
        }
        return (
            !props.filterEvents ||
            levelByKey(props.levels ?? [], entry.levelKey) === undefined ||
            entry.levelKey === filter
        );
    });
});

/** The comments among the entries, which the status line counts. */
const commentCount = (entries: readonly CommentThreadEntry[]): number =>
    entries.filter((entry) => !isCommentEvent(entry)).length;

/** An answer that is an event has nowhere to go: it is skipped. */
const answersOf = (comment: CommentNode): CommentNode[] =>
    (comment.answers ?? []).filter((answer) => !isCommentEvent(answer as CommentThreadEntry));

/**
 * One row per entry shown, a comment or an event, keyed by its kind and its id: the two usually
 * come from two tables with their own counters, so comment 5 and event 5 is the normal case.
 */
const rows = computed(() =>
    shown.value.map((entry): { key: string; comment?: CommentNode; event?: CommentEvent } =>
        isCommentEvent(entry)
            ? { key: `event-${entry.id}`, event: entry }
            : { key: `comment-${entry.id}`, comment: entry },
    ),
);

/**
 * Loading first, then "none at all", then "none at this level". The middle one is the honest
 * reading when there is nothing to filter: a reader told their filter is hiding things, when the
 * conversation is simply empty, goes looking for a filter to clear.
 */
const state = computed<'loading' | 'empty' | 'filtered' | 'ready'>(() => {
    if (props.loading === true) {
        return 'loading';
    }
    if (commentCount(shown.value) > 0) {
        return 'ready';
    }
    return commentCount(props.comments) === 0 ? 'empty' : 'filtered';
});

const statusText = computed(() => {
    if (state.value === 'loading') {
        return props.loadingLabel ?? labels.value.commentsLoading;
    }
    if (state.value === 'empty') {
        return props.emptyLabel ?? labels.value.commentsEmpty;
    }
    return state.value === 'filtered'
        ? (props.emptyFilteredLabel ?? labels.value.commentsEmptyFiltered)
        : '';
});

const levelFor = (comment: CommentNode): CommentLevel | undefined =>
    levelByKey(props.levels ?? [], comment.levelKey);

const gap = computed(() => (props.density === 'row' ? 'gap-2.5' : 'gap-3.5'));
</script>

<template>
    <div
        data-testid="comment-thread"
        data-slot="comment-thread"
        :class="cn('grid gap-3', props.class)"
    >
        <SegmentedChoice
            v-if="showFilter"
            data-testid="comment-filter"
            class="justify-self-start"
            :model-value="activeFilter"
            :options="filterOptions"
            :group-label="props.filterLabel ?? labels.commentsFilterName"
            testid-prefix="comment-filter"
            @update:model-value="emit('update:filterLevel', $event)"
        />

        <ul v-if="shown.length > 0" data-slot="comment-thread-list" :class="cn('grid', gap)">
            <template v-for="{ key, comment, event } in rows" :key="key">
                <li v-if="event !== undefined" data-slot="comment-thread-event">
                    <slot name="event" :event="event">
                        <CommentEventRow :event="event">
                            <template v-if="$slots['event-icon']" #icon>
                                <slot name="event-icon" :event="event" />
                            </template>
                        </CommentEventRow>
                    </slot>
                </li>
                <li v-else-if="comment !== undefined">
                    <CommentMessage
                        :author="comment.author"
                        :initials="comment.initials"
                        :avatar-src="comment.avatarSrc"
                        :body="comment.body"
                        :timestamp="comment.timestamp"
                        :datetime="comment.datetime"
                        :role="comment.role"
                        :role-tone="comment.roleTone"
                        :unread="comment.unread"
                        :level="levelFor(comment)"
                        :levels="props.levels"
                        :density="props.density"
                        :answer="false"
                    >
                        <!--
                        Each forwarding template is conditional on the consumer having given that
                        slot. `CommentMessage` asks `$slots.body` to decide between a slotted body
                        and the rendered one, and asks `$slots.actions` before drawing a row at
                        all — an unconditional template here is always truthy there, so it would
                        silently drop every rendered body and leave an empty row under each
                        message.
                    -->
                        <template v-if="$slots.meta" #meta>
                            <slot name="meta" :comment="comment" :answer="false" />
                        </template>
                        <template v-if="$slots.body" #body>
                            <slot name="body" :comment="comment" :answer="false" />
                        </template>
                        <template v-if="$slots.attachments" #attachments>
                            <slot name="attachments" :comment="comment" :answer="false" />
                        </template>
                        <template v-if="$slots.actions" #actions>
                            <slot name="actions" :comment="comment" :answer="false" />
                        </template>

                        <template v-if="answersOf(comment).length > 0" #answers>
                            <li v-for="answer in answersOf(comment)" :key="answer.id">
                                <!--
                                One level, and the nesting is structural rather than a depth
                                counter: an answer's own `answers` have nowhere to go here, so a
                                second level cannot appear by accident.
                            -->
                                <CommentMessage
                                    :author="answer.author"
                                    :initials="answer.initials"
                                    :avatar-src="answer.avatarSrc"
                                    :body="answer.body"
                                    :timestamp="answer.timestamp"
                                    :datetime="answer.datetime"
                                    :role="answer.role"
                                    :role-tone="answer.roleTone"
                                    :unread="answer.unread"
                                    :level="levelFor(answer)"
                                    :levels="props.levels"
                                    :density="props.density"
                                    :answer="true"
                                >
                                    <template v-if="$slots.meta" #meta>
                                        <slot name="meta" :comment="answer" :answer="true" />
                                    </template>
                                    <template v-if="$slots.body" #body>
                                        <slot name="body" :comment="answer" :answer="true" />
                                    </template>
                                    <template v-if="$slots.attachments" #attachments>
                                        <slot name="attachments" :comment="answer" :answer="true" />
                                    </template>
                                    <template v-if="$slots.actions" #actions>
                                        <slot name="actions" :comment="answer" :answer="true" />
                                    </template>
                                </CommentMessage>
                            </li>
                        </template>
                    </CommentMessage>
                </li>
            </template>
        </ul>

        <!--
            ONE `role="status"` node that stays put, carrying `data-state`, hidden from sight
            when there is nothing to say. `NotificationList` — the nearest sibling, with the same
            four states — does exactly this, and its docblock records the reason: what a screen
            reader reliably gets is the TEXT CHANGING while the node stays where it is, not the
            insertion of a new node. A `v-else` line is the insertion case, in a family whose
            three empty states exist to tell a reader their filter is hiding something.
        -->
        <p
            role="status"
            data-slot="comment-thread-empty"
            :data-state="state"
            :class="
                state === 'ready'
                    ? 'sr-only'
                    : 'text-muted-foreground py-6 text-center text-[12.5px]'
            "
        >
            {{ statusText }}
        </p>
    </div>
</template>

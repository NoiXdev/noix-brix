import { COMMENTS_LABELS } from '@noix-dev/brix-core';
import type { ComponentProps, LiHTMLAttributes, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { SegmentedChoice, type SegmentedOption } from '../segmented-choice';
import { CommentEventRow } from './CommentEventRow';
import { CommentMessage } from './CommentMessage';
import { levelByKey, type CommentLevel } from './commentLevels';
import {
    isCommentEvent,
    type CommentEntryContext,
    type CommentEvent,
    type CommentNode,
    type CommentThreadEntry,
} from './commentNode';

/**
 * The attributes an entry's `li` takes: everything that can be written on it, its handlers
 * included, but no content.
 */
export type CommentEntryAttributes = Omit<
    LiHTMLAttributes<HTMLLIElement>,
    'children' | 'dangerouslySetInnerHTML'
> & { [key: `data-${string}`]: unknown };

export type CommentThreadProps = Omit<ComponentProps<'div'>, 'children' | 'defaultValue'> & {
    /**
     * The top-level comments in order, each carrying its answers, with any events between them
     * where they happened.
     */
    comments: readonly CommentThreadEntry[];
    /**
     * The level filter hides an event whose `levelKey` names a declared level, like a top-level
     * comment. Off: every event is shown whatever the filter.
     */
    filterEvents?: boolean;
    /**
     * Attributes for an entry's `li`, called for every comment, answer and event drawn: an `id` to
     * jump to, a class for a highlight, `data-*`, `aria-*`. The thread's own
     * `data-slot` on an event's item wins over one given here.
     */
    entryAttributes?: (context: CommentEntryContext) => CommentEntryAttributes | undefined;
    /**
     * Names an entry, which makes its message (or its event row) an `article` with that accessible
     * name: "Comment by Mara", "Internal note by Tom". An entry it returns nothing for stays as it
     * is, and so does an event drawn by `event`, whose markup is the caller's.
     */
    entryLabel?: (context: CommentEntryContext) => string | undefined;
    /** Replaces an event's whole item, for a state change drawn with badges, say. */
    event?: (context: { event: CommentEvent }) => ReactNode;
    /** What an event's marker draws; a dot when not given. */
    renderEventIcon?: (event: CommentEvent) => ReactNode;
    /** The levels a comment's `levelKey` is resolved against. */
    levels?: readonly CommentLevel[];
    /**
     * The filter's value: a level key, or `''` for all of them. Give it and the caller owns it;
     * leave it out and the thread keeps its own.
     */
    filterLevel?: string;
    /** The filter the reader chose: a level key, or `''` for all levels. */
    onFilterLevelChange?: (value: string) => void;
    /** The filter the thread starts on while it keeps its own; `''` when not given. */
    defaultFilterLevel?: string;
    /** `card` for a reading surface, `row` for a dense list; `card` when not given. */
    density?: 'card' | 'row';
    /** The caller is fetching: a status line says so above the comments already given. */
    loading?: boolean;
    /** The status line while loading; the contract's `commentsLoading` when not given. */
    loadingLabel?: string;
    /**
     * Shown when the thread was given nothing, neither a comment nor an event; the contract's
     * `commentsEmpty` when not given.
     */
    emptyLabel?: string;
    /**
     * Shown when the filter hides every comment, or every event of a thread without comments; the
     * contract's `commentsEmptyFiltered` when not given.
     */
    emptyFilteredLabel?: string;
    /** The filter's option for every level; the contract's `commentsAllLevels` when not given. */
    allLevelsLabel?: string;
    /** The filter's accessible name; the contract's `commentsFilterName` when not given. */
    filterLabel?: string;
    /**
     * Drawn beside each comment's author, with the comment and whether it is an answer. Handed to
     * each message's `meta`.
     */
    meta?: (context: { comment: CommentNode; answer: boolean }) => ReactNode;
    /**
     * Replaces each comment's rendered body, with the comment and whether it is an answer.
     * Handed to each message's `bodySlot`.
     */
    bodySlot?: (context: { comment: CommentNode; answer: boolean }) => ReactNode;
    /**
     * A row of actions under each comment, with the comment and whether it is an answer. Handed
     * to each message's `actions`.
     */
    actions?: (context: { comment: CommentNode; answer: boolean }) => ReactNode;
    /**
     * A row between each comment's body and its actions, with the comment and whether it is an
     * answer. Handed to each message's `attachments`.
     */
    attachments?: (context: { comment: CommentNode; answer: boolean }) => ReactNode;
};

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
 * alone unless `filterEvents` is set.
 *
 * **The status line says "No comments yet" only for a thread that was given nothing.** Events alone
 * are something to read, so the line says nothing beside them. It says that nothing matches while
 * the filter hides every comment, whatever events are still shown, and while it hides every event
 * of a thread that holds no comment.
 *
 * **An entry can be named and reached.** `entryAttributes` puts attributes on each entry's `li`, an
 * answer's and an event's included, and `entryLabel` makes the message inside it an `article`. The
 * `li` keeps its role, so the list still counts its entries, and carries no class of the thread's, so
 * a caller's highlight has nothing to win against. A comment's `li` holds its answers too.
 *
 * The render props `meta`, `bodySlot`, `attachments` and `actions` are the Vue family's scoped
 * slots (`bodySlot` is the `body` slot, renamed because `body` is the HTML string). Each is handed
 * on only when it is given, so a thread with no `bodySlot` leaves every rendered body in place. One
 * returning nothing for a comment opts that comment out: it keeps its rendered body, or draws no
 * actions row, where a Vue scoped slot that renders nothing still draws an empty one.
 *
 * Attributes and `className` land on the root.
 */
export function CommentThread({
    comments,
    levels,
    filterLevel,
    onFilterLevelChange,
    defaultFilterLevel,
    density = 'card',
    loading,
    loadingLabel,
    emptyLabel,
    emptyFilteredLabel,
    allLevelsLabel,
    filterLabel,
    filterEvents = false,
    entryAttributes,
    entryLabel,
    event: eventSlot,
    renderEventIcon,
    meta,
    bodySlot,
    actions,
    attachments,
    className,
    ...rest
}: CommentThreadProps) {
    const labels = useFamilyLabels(COMMENTS_LABELS);
    const [filter, setFilter] = useControllableState<string>({
        value: filterLevel,
        defaultValue: defaultFilterLevel ?? '',
        onChange: onFilterLevelChange,
    });

    /**
     * One option fewer than two is a control that cannot be used: a radio group offering "all
     * levels" and the single level it has says nothing a reader could act on (Review Focus 2).
     */
    const showFilter = (levels?.length ?? 0) > 1;

    /**
     * "All levels" plus one option per level. `''` is the sentinel for "all" and is therefore
     * **reserved**: a level declaring it is left out rather than drawn as a second option with
     * the same value, which produced two `aria-checked="true"` radios in one group and emitted
     * "all" when the level was chosen.
     */
    const filterOptions: SegmentedOption[] = [
        { value: '', label: allLevelsLabel ?? labels.commentsAllLevels },
        ...(levels ?? [])
            .filter((level) => level.key !== '')
            .map((level) => ({ value: level.key, label: level.label })),
    ];

    /**
     * The filter actually in force, which is not always the one the consumer passed.
     *
     * **A filter hides nothing it cannot offer to unhide.** Two predicates:
     *
     * 1. Only a **declared** level key filters. A key absent from `levels` means "all", the same
     *    rule the marker follows — a key the consumer no longer declares is not a level. Without
     *    this a stale key empties the thread at every level count.
     * 2. A filter applies only where its **control is drawn**. Below two levels there is no
     *    control, so a non-empty `filterLevel` would hide comments with no way for the reader to
     *    clear it: "No comments at this level" and nothing to press. The wording is not a
     *    mitigation for that.
     *
     * The cost is stated plainly: a one-level consumer driving `filterLevel` from a control of its
     * own gets no filtering here. That is visible at once, because nothing is hidden.
     */
    const activeFilter = showFilter && levelByKey(levels ?? [], filter) !== undefined ? filter : '';

    /**
     * Top-level comments only, and events. A comment's answers travel with it, whatever level
     * each carries. An event is hidden only with `filterEvents`, and only when its key names a
     * declared level: a key nobody can choose hides nothing.
     */
    const shown =
        activeFilter === ''
            ? comments
            : comments.filter((entry) =>
                  isCommentEvent(entry)
                      ? !filterEvents ||
                        levelByKey(levels ?? [], entry.levelKey) === undefined ||
                        entry.levelKey === activeFilter
                      : entry.levelKey === activeFilter,
              );

    /** The comments among the entries, which the status line counts. */
    const commentCount = (entries: readonly CommentThreadEntry[]): number =>
        entries.filter((entry) => !isCommentEvent(entry)).length;

    const held = commentCount(comments) > 0 ? commentCount(shown) : shown.length;
    /**
     * Loading first, then "none at all", then "none at this level". The middle one is the honest
     * reading when there is nothing to filter: a reader told their filter is hiding things, when
     * the conversation is simply empty, goes looking for a filter to clear. A thread that holds
     * events and no comment is ready while it shows one.
     */
    const state: 'loading' | 'empty' | 'filtered' | 'ready' =
        loading === true
            ? 'loading'
            : comments.length === 0
              ? 'empty'
              : held > 0
                ? 'ready'
                : 'filtered';

    const statusText =
        state === 'loading'
            ? (loadingLabel ?? labels.commentsLoading)
            : state === 'empty'
              ? (emptyLabel ?? labels.commentsEmpty)
              : state === 'filtered'
                ? (emptyFilteredLabel ?? labels.commentsEmptyFiltered)
                : '';

    const levelFor = (comment: CommentNode): CommentLevel | undefined =>
        levelByKey(levels ?? [], comment.levelKey);

    const gap = density === 'row' ? 'gap-2.5' : 'gap-3.5';

    /** One message, with each render prop handed on only when the consumer gave it. */
    const message = (comment: CommentNode, answer: boolean, answers?: ReactNode) => (
        <CommentMessage
            author={comment.author}
            initials={comment.initials}
            avatarSrc={comment.avatarSrc}
            body={comment.body}
            timestamp={comment.timestamp}
            datetime={comment.datetime}
            role={comment.role}
            roleTone={comment.roleTone}
            unread={comment.unread}
            level={levelFor(comment)}
            levels={levels}
            density={density}
            answer={answer}
            label={entryLabel?.({ entry: comment, answer })}
            meta={meta ? meta({ comment, answer }) : undefined}
            bodySlot={bodySlot ? bodySlot({ comment, answer }) : undefined}
            attachments={attachments ? attachments({ comment, answer }) : undefined}
            actions={actions ? actions({ comment, answer }) : undefined}
            answers={answers}
        />
    );

    return (
        <div
            data-testid="comment-thread"
            {...rest}
            data-slot="comment-thread"
            className={cn('grid gap-3', className)}
        >
            {showFilter ? (
                <SegmentedChoice
                    data-testid="comment-filter"
                    className="justify-self-start"
                    value={activeFilter}
                    options={filterOptions}
                    groupLabel={filterLabel ?? labels.commentsFilterName}
                    testidPrefix="comment-filter"
                    onValueChange={setFilter}
                />
            ) : null}

            {shown.length > 0 ? (
                <ul data-slot="comment-thread-list" className={cn('grid', gap)}>
                    {shown.map((entry) => {
                        if (isCommentEvent(entry)) {
                            return (
                                // Keyed by kind and id: comment 5 and event 5 come from two
                                // tables with their own counters, which is the normal case.
                                <li
                                    {...entryAttributes?.({ entry, answer: false })}
                                    key={`event-${entry.id}`}
                                    data-slot="comment-thread-event"
                                >
                                    {eventSlot ? (
                                        eventSlot({ event: entry })
                                    ) : (
                                        <CommentEventRow
                                            event={entry}
                                            label={entryLabel?.({ entry, answer: false })}
                                            icon={
                                                renderEventIcon ? renderEventIcon(entry) : undefined
                                            }
                                        />
                                    )}
                                </li>
                            );
                        }
                        // An answer that is an event has nowhere to go: it is skipped.
                        const answers = (entry.answers ?? []).filter(
                            (answer) => !isCommentEvent(answer as CommentThreadEntry),
                        );
                        return (
                            <li
                                {...entryAttributes?.({ entry, answer: false })}
                                key={`comment-${entry.id}`}
                            >
                                {message(
                                    entry,
                                    false,
                                    answers.length > 0
                                        ? // One level, and the nesting is structural rather than
                                          // a depth counter: an answer's own `answers` have
                                          // nowhere to go here, so a second level cannot appear
                                          // by accident.
                                          answers.map((answer) => (
                                              <li
                                                  {...entryAttributes?.({
                                                      entry: answer,
                                                      answer: true,
                                                  })}
                                                  key={answer.id}
                                              >
                                                  {message(answer, true)}
                                              </li>
                                          ))
                                        : undefined,
                                )}
                            </li>
                        );
                    })}
                </ul>
            ) : null}

            {/* ONE `role="status"` node that stays put, carrying `data-state`, hidden from sight
                when there is nothing to say. `NotificationList` — the nearest sibling, with the
                same four states — does exactly this: what a screen reader reliably gets is the
                TEXT CHANGING while the node stays where it is, not the insertion of a new node. */}
            <p
                role="status"
                data-slot="comment-thread-empty"
                data-state={state}
                className={
                    state === 'ready'
                        ? 'sr-only'
                        : 'text-muted-foreground py-6 text-center text-[12.5px]'
                }
            >
                {statusText}
            </p>
        </div>
    );
}

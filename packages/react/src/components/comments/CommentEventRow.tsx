import type { ReactNode } from 'react';
import { cn } from '../../lib/cn';
import { stateToneClasses } from '../badge';
import type { CommentEvent } from './commentNode';

type CommentEventRowProps = {
    /** The event to draw. */
    event: CommentEvent;
    /** What the marker draws; a 6px dot when not given. The Vue family's `icon` slot. */
    icon?: ReactNode;
    /** Makes the row an `article` with this accessible name; `''` or nothing leaves it plain. */
    label?: string;
};

/** A message's timestamp classes, restated (`CommentMessage`'s `TIME_CLASS`). */
const TIME_CLASS = 'text-muted-foreground ms-auto text-[11px] whitespace-nowrap';

/**
 * One event in a thread, drawn as a row: the timeline's 24px tone marker centred in the avatar's
 * 34px column, the actor at weight 600, the text, and the time at the row's end as a message's.
 * One line at 12.5px that wraps when it must. Private: `CommentThread` draws it for an event when
 * its `event` render prop is not given.
 *
 * **The marker is a tone, not a state.** `tone` is the one tone vocabulary (`neutral` when not
 * given): the tone's 10% wash under its on-wash ink, `--foreground` on `--muted` for `neutral`,
 * each a gated pair over a card. The marker is `aria-hidden`; the text says what happened.
 *
 * **There is nothing to do with an event**: it has no tab stop and no answers, and no role until the
 * thread's `entryLabel` names it.
 */
export function CommentEventRow({ event, icon, label }: CommentEventRowProps) {
    return (
        <div
            data-slot="comment-event"
            role={label ? 'article' : undefined}
            aria-label={label || undefined}
            className="flex items-center gap-3"
        >
            <span
                data-slot="comment-event-marker"
                aria-hidden="true"
                className="grid w-[34px] shrink-0 place-items-center"
            >
                <span
                    className={cn(
                        'grid size-6 place-items-center rounded-full [&_svg]:size-[13px]',
                        stateToneClasses[event.tone ?? 'neutral'],
                    )}
                >
                    {icon ?? <span className="size-1.5 rounded-full bg-current" />}
                </span>
            </span>
            <span
                data-slot="comment-event-text"
                className="text-foreground flex min-w-0 flex-1 flex-wrap items-baseline gap-x-1.5 gap-y-0.5 text-[12.5px]"
            >
                {event.actor !== undefined ? (
                    <span className="font-semibold">{event.actor}</span>
                ) : null}
                <span>{event.text}</span>
            </span>
            {event.timestamp !== undefined && event.datetime !== undefined ? (
                <time dateTime={event.datetime} className={TIME_CLASS}>
                    {event.timestamp}
                </time>
            ) : event.timestamp !== undefined ? (
                <span className={TIME_CLASS}>{event.timestamp}</span>
            ) : null}
        </div>
    );
}

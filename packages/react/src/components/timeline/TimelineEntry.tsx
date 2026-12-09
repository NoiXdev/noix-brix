import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { Badge } from '../badge';
import { ArrowRightIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import { RelativeTime } from '../relative-time';
import {
    TIMELINE_ACTION,
    TIMELINE_ACTOR,
    TIMELINE_ARROW,
    TIMELINE_AVATAR,
    TIMELINE_BODY,
    TIMELINE_CONTENT,
    TIMELINE_DOT_COMPACT,
    TIMELINE_ENTRY,
    TIMELINE_ENTRY_COMPACT,
    TIMELINE_LINE,
    TIMELINE_LINE_COMPACT,
    TIMELINE_MARKER,
    TIMELINE_MARKER_AVATAR,
    TIMELINE_MARKER_COMPACT,
    TIMELINE_MARKER_DOT,
    TIMELINE_SR_ONLY,
    TIMELINE_TIME,
    TIMELINE_TRANSITION,
} from './timelineClasses';
import {
    GROUPED_TIME,
    timelineTone,
    timelineToneName,
    type TimelineDensity,
    type TimelineItem,
} from './timelineItem';

/** What an entry's render props are called with. */
export interface TimelineSlotContext {
    item: TimelineItem;
}

/** The three regions an entry takes from the caller, as render functions. */
export interface TimelineEntrySlots {
    /** The marker's glyph, at 14px. Not drawn at compact density or for an item with `avatar`. */
    icon?: (context: TimelineSlotContext) => ReactNode;
    /** Replaces the action's plain `text`: links to records are the caller's markup here. */
    action?: (context: TimelineSlotContext) => ReactNode;
    /** Replaces the plain `body`. Not drawn at compact density. */
    body?: (context: TimelineSlotContext) => ReactNode;
}

export type TimelineEntryProps = Omit<ComponentPropsWithRef<'div'>, 'children'> &
    TimelineEntrySlots & {
        /** The entry to draw. */
        item: TimelineItem;
        /** `compact` draws one line with a dot and no body. */
        density?: TimelineDensity;
        /** IANA zone the time is worded and its tooltip written in. Default: the runtime's. */
        timeZone?: string;
        /** BCP 47 tag for the time. Default: the document's `lang`, else the runtime's. */
        locale?: string;
        /** The moment the time is measured from. Left out, the shared clock supplies it. */
        now?: Date | number | string;
        /** Whether a day heading names the entry's day, which turns the time into the clock time. */
        grouped?: boolean;
    };

/**
 * One entry of a timeline, drawn as a `div`: the marker, then a line of actor, action, state
 * change and time, then the body. `Timeline` draws one inside each of its list items; it is
 * exported so that a caller can draw a single entry somewhere else, a thread between two
 * messages for one.
 *
 * THE MARKER is decoration and hidden from assistive technology: the event is read from the
 * action's words, never from the glyph. It is a 28px circle in the entry's tone (the badge's
 * classes: a 10% wash of the role under its on-wash ink, `--foreground` on `--muted` for
 * `neutral`, or a consumer's `{ wash, ink }` drawn the same way) holding the `icon` render
 * prop's glyph, or a round `RecordAvatar` when the item has `avatar`, or the tone's 6px dot when
 * it has neither. At `compact` density it is the tone's 8px dot alone, in a 16px column.
 *
 * THE TIME is a `RelativeTime`, so it is a tab stop whose tooltip gives the exact time. With
 * `grouped` (a day heading above names the day) it turns into the clock time after an hour;
 * without, and at compact density, it keeps the relative wording's own defaults.
 *
 * A state change reads "Waiting for parts to Ready": two badges with a hidden arrow and the
 * change diff's hidden "to" between them, or at compact density the two names as text.
 */
export function TimelineEntry({
    item,
    density = 'comfortable',
    timeZone,
    locale,
    now,
    grouped = false,
    icon,
    action,
    body,
    className,
    ...rest
}: TimelineEntryProps) {
    const labels = useUiLabels();
    const compact = density === 'compact';
    const tone = timelineTone(item.tone);
    const timeProps = grouped && !compact ? GROUPED_TIME : {};

    const glyph = icon?.({ item });
    const acted = action?.({ item });
    const detail = body?.({ item });
    const hasGlyph = hasContent(glyph);
    const hasAction = hasContent(acted);
    const hasDetail = hasContent(detail);
    const drawBody = !compact && (hasDetail || Boolean(item.body?.trim()));
    const change = item.transition;

    let marker: ReactNode;
    if (compact) {
        marker = (
            <span
                data-slot="timeline-marker"
                aria-hidden="true"
                className={TIMELINE_MARKER_COMPACT}
            >
                <span className={cn(TIMELINE_DOT_COMPACT, tone.dot)} style={tone.style} />
            </span>
        );
    } else if (item.avatar) {
        marker = (
            <span data-slot="timeline-marker" aria-hidden="true" className={TIMELINE_MARKER_AVATAR}>
                <RecordAvatar
                    shape="round"
                    initials={item.avatar.initials}
                    src={item.avatar.src}
                    className={TIMELINE_AVATAR}
                />
            </span>
        );
    } else {
        marker = (
            <span
                data-slot="timeline-marker"
                aria-hidden="true"
                className={cn(TIMELINE_MARKER, tone.classes)}
                style={tone.style}
            >
                {hasGlyph ? glyph : <span className={cn(TIMELINE_MARKER_DOT, tone.dot)} />}
            </span>
        );
    }

    return (
        <div
            {...rest}
            data-slot="timeline-entry"
            data-density={density}
            data-tone={timelineToneName(item.tone)}
            className={cn(compact ? TIMELINE_ENTRY_COMPACT : TIMELINE_ENTRY, className)}
        >
            {marker}
            <div className={TIMELINE_CONTENT}>
                <div className={compact ? TIMELINE_LINE_COMPACT : TIMELINE_LINE}>
                    {item.actor ? (
                        <span data-slot="timeline-actor" className={TIMELINE_ACTOR}>
                            {item.actor}
                        </span>
                    ) : null}{' '}
                    {hasAction || item.text ? (
                        <span data-slot="timeline-action" className={TIMELINE_ACTION}>
                            {hasAction ? acted : item.text}
                        </span>
                    ) : null}
                    {change ? (
                        <>
                            {' '}
                            {compact ? (
                                <span data-slot="timeline-transition">
                                    {change.from.label}
                                    <span aria-hidden="true"> → </span>
                                    <span className={TIMELINE_SR_ONLY}> {labels.changeTo} </span>
                                    {change.to.label}
                                </span>
                            ) : (
                                <span
                                    data-slot="timeline-transition"
                                    className={TIMELINE_TRANSITION}
                                >
                                    <Badge tone={change.from.tone ?? 'neutral'}>
                                        {change.from.label}
                                    </Badge>
                                    <ArrowRightIcon className={TIMELINE_ARROW} />
                                    <span
                                        className={TIMELINE_SR_ONLY}
                                    >{` ${labels.changeTo} `}</span>
                                    <Badge tone={change.to.tone ?? 'neutral'}>
                                        {change.to.label}
                                    </Badge>
                                </span>
                            )}
                        </>
                    ) : null}{' '}
                    <span data-slot="timeline-time" className={TIMELINE_TIME}>
                        <RelativeTime
                            datetime={item.at}
                            now={now}
                            locale={locale}
                            timeZone={timeZone}
                            {...timeProps}
                        />
                    </span>
                </div>
                {drawBody ? (
                    <div data-slot="timeline-body" className={TIMELINE_BODY}>
                        {hasDetail ? detail : item.body}
                    </div>
                ) : null}
            </div>
        </div>
    );
}

import { TIMELINE_LABELS } from '@noix-dev/brix-core';
import {
    createContext,
    useCallback,
    useContext,
    useEffect,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { Badge } from '../badge';
import { Skeleton, SkeletonGroup } from '../empty-state';
import { ArrowRightIcon, ChevronDownIcon } from '../icon';
import { RecordAvatar } from '../record-avatar';
import { RelativeTime } from '../relative-time';
import {
    TIMELINE_ACTION,
    TIMELINE_ACTIONS,
    TIMELINE_ACTIONS_COMPACT,
    TIMELINE_ACTOR,
    TIMELINE_ARROW,
    TIMELINE_AVATAR,
    TIMELINE_BODY,
    TIMELINE_CHEVRON_SHUT,
    TIMELINE_CHILD,
    TIMELINE_CHILD_SKELETON,
    TIMELINE_CHILDREN,
    TIMELINE_CONTENT,
    TIMELINE_DOT_COMPACT,
    TIMELINE_LINE,
    TIMELINE_LINE_COMPACT,
    TIMELINE_MARKER,
    TIMELINE_MARKER_AVATAR,
    TIMELINE_MARKER_COMPACT,
    TIMELINE_MARKER_DOT,
    TIMELINE_SR_ONLY,
    TIMELINE_TIME,
    TIMELINE_TOGGLE,
    TIMELINE_TOGGLE_COMPACT,
    TIMELINE_TRANSITION,
    timelineEntryClass,
} from './timelineClasses';
import {
    GROUPED_TIME,
    timelineChildCount,
    timelineChildTime,
    timelineSpanTime,
    type CLOCK_TIME,
    type DATED_TIME,
    timelineSpan,
    timelineSpanIsOne,
    timelineTone,
    timelineToneName,
    type TimelineDensity,
    type TimelineGroupToggle,
    type TimelineItem,
} from './timelineItem';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/** What an entry's render props are called with. */
export interface TimelineSlotContext {
    item: TimelineItem;
}

/** What the `actions` render prop is called with: `group` is the group of a child. */
export interface TimelineActionsContext {
    item: TimelineItem;
    group?: TimelineItem;
}

/** The three regions an entry takes from the caller, as render functions. */
export interface TimelineEntrySlots {
    /** The marker's glyph, at 14px. Not drawn at compact density or for an item with `avatar`. */
    icon?: (context: TimelineSlotContext) => ReactNode;
    /** Replaces the action's plain `text`: links to records are the caller's markup here. */
    action?: (context: TimelineSlotContext) => ReactNode;
    /** Replaces the plain `body`. Not drawn at compact density. */
    body?: (context: TimelineSlotContext) => ReactNode;
    /** At the end of the entry, and of each child of a group, which is `group` there. */
    actions?: (context: TimelineActionsContext) => ReactNode;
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
        /** Whether a group is open. Left out, the entry holds it, from the item's `defaultOpen`. */
        open?: boolean;
        /** A group's toggle was pressed: the item and whether it is open now. */
        onGroupToggle?: (payload: TimelineGroupToggle) => void;
    };

/**
 * The ids a group's toggle names its list by. A counter rather than `useId()`, which would move
 * every generated id after it in an entry that is not a group. Nothing is promised for a server
 * render, so no hydration has to agree with it.
 */
let groupIds = 0;

/**
 * Private: the time format of a group's child, which the group gives each child row. `null`, the
 * default, everywhere else, so an entry outside a group keeps its own rule.
 */
const ChildTime = createContext<typeof CLOCK_TIME | typeof DATED_TIME | null>(null);

/** A child as its row draws it: with no children of its own, whatever the item says. */
const flat = (child: TimelineItem): TimelineItem =>
    timelineChildCount(child) > 0
        ? { ...child, children: undefined, childCount: undefined }
        : child;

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
 * without, and at compact density, it keeps the relative wording's own defaults. Two times are
 * always absolute, whatever the distance: a group's span, two clock times when both ends fall on
 * one calendar day in `timeZone` and the date and time on each end when they do not (one time
 * when the ends are equal); and the time of a group's child, its clock time, with the date when
 * it falls on another calendar day than the group's first child. That rule is the child row's
 * only: a compact entry outside a group keeps the relative wording. The `datetime` and the
 * tooltip's exact time are the same in every case.
 *
 * A state change reads "Waiting for parts to Ready": two badges with a hidden arrow and the
 * change diff's hidden "to" between them, or at compact density the two names as text.
 *
 * A GROUP is an item with `children`, or with a `childCount` while none are loaded. Under its text
 * it draws a toggle, a real button that says how many entries it holds ("Show entries: 4") and
 * names the children's list while that list is drawn; at compact density the group stays one
 * line, and the toggle at its end carries the count. Open, the children are an `ul` of compact
 * dot rows indented under the text, each a `TimelineEntry` at compact density; shut, they are
 * not mounted at all. One level only: a child's own `children` is ignored, with a warning in
 * development. Open with none loaded and `childrenLoading`, it draws skeleton rows. A group with
 * no `at` of its own shows the span of its children, earliest to latest. `open` holds the state;
 * left out, the entry holds it, starting from the item's `defaultOpen`. Every press calls
 * `onGroupToggle` with the item and the new state. Shutting a group while the focus is inside its
 * children puts the focus on the toggle.
 *
 * THE `actions` RENDER PROP is drawn at the end of the entry, on a group and on each of its
 * children (`{ item, group }`, the group for a child). It is not `action`, which replaces the
 * action's words. One that returns nothing draws nothing, not even its wrapper.
 */
export function TimelineEntry({
    item,
    density = 'comfortable',
    timeZone,
    locale,
    now,
    grouped = false,
    open,
    onGroupToggle,
    icon,
    action,
    body,
    actions,
    className,
    ...rest
}: TimelineEntryProps) {
    const labels = useFamilyLabels(TIMELINE_LABELS);
    const compact = density === 'compact';
    const tone = timelineTone(item.tone);
    // A group's child draws its clock time (dated on another day than the first child's); every
    // other entry keeps the rule above, a compact one outside a group included.
    const childTime = useContext(ChildTime);
    const timeProps = childTime ?? (grouped && !compact ? GROUPED_TIME : {});

    const glyph = icon?.({ item });
    const acted = action?.({ item });
    const detail = body?.({ item });
    const hasGlyph = hasContent(glyph);
    const hasAction = hasContent(acted);
    const hasDetail = hasContent(detail);
    const drawBody = !compact && (hasDetail || Boolean(item.body?.trim()));
    const change = item.transition;

    const count = timelineChildCount(item);
    const isGroup = count > 0;
    const [ownOpen, setOwnOpen] = useState(item.defaultOpen ?? false);
    const isOpen = isGroup && (open ?? ownOpen);
    const children = isGroup ? (item.children ?? []) : [];
    const loadingChildren = isOpen && children.length === 0 && Boolean(item.childrenLoading);
    const listShown = isOpen && (children.length > 0 || loadingChildren);
    const span = item.at === undefined && isGroup ? timelineSpan(item) : null;
    const [listId] = useState(() => `brix-timeline-group-${(groupIds += 1)}`);
    const tail = actions?.({ item });
    const hasActions = hasContent(tail);
    const one = count === 1;
    const toggleText = (
        isOpen
            ? one
                ? labels.timelineHideEntriesOne
                : labels.timelineHideEntries
            : one
              ? labels.timelineShowEntriesOne
              : labels.timelineShowEntries
    ).replaceAll('{count}', String(count));

    // One level only. Said once per entry, in development: a feed that keeps the shape keeps it.
    const warned = useRef(false);
    const deep = children.some((child) => timelineChildCount(child) > 0);
    useEffect(() => {
        if (!deep || warned.current || process.env.NODE_ENV === 'production') return;
        warned.current = true;
        console.warn(
            'Warning: a `Timeline` group holds a child with `children` or `childCount`.\n\n' +
                'Groups are one level deep: the child is drawn without its own children.',
        );
    }, [deep]);

    // Shutting the group around the focus would drop it on the page: the list's ref cleanup runs
    // before the list leaves the document, so it can still see where the focus is.
    const toggleRef = useRef<HTMLButtonElement | null>(null);
    const refocus = useRef(false);
    const listRef = useCallback((node: HTMLUListElement | null) => {
        if (!node) return;
        return () => {
            if (node.contains(document.activeElement)) refocus.current = true;
        };
    }, []);
    useLayoutEffect(() => {
        if (!refocus.current) return;
        refocus.current = false;
        if (!isOpen) toggleRef.current?.focus();
    }, [isOpen]);

    const press = () => {
        const next = !isOpen;
        if (open === undefined) setOwnOpen(next);
        onGroupToggle?.({ item, open: next });
    };

    const ends = (compact && isGroup ? 1 : 0) + (hasActions ? 1 : 0);

    /** A span's two ends are always absolute: clock times on one day, else dated. */
    const spanTime = span ? timelineSpanTime(span, timeZone) : {};
    const timeOf = (at: Date | number | string, format: object) => (
        <RelativeTime datetime={at} now={now} locale={locale} timeZone={timeZone} {...format} />
    );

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
            className={cn(timelineEntryClass(compact, ends), className)}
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
                    {span ? (
                        <span data-slot="timeline-time" className={TIMELINE_TIME}>
                            {timeOf(span.first, spanTime)}
                            {timelineSpanIsOne(span) ? null : (
                                <>
                                    <span aria-hidden="true"> – </span>
                                    <span
                                        className={TIMELINE_SR_ONLY}
                                    >{` ${labels.changeTo} `}</span>
                                    {timeOf(span.last, spanTime)}
                                </>
                            )}
                        </span>
                    ) : item.at !== undefined ? (
                        <span data-slot="timeline-time" className={TIMELINE_TIME}>
                            {timeOf(item.at, timeProps)}
                        </span>
                    ) : null}
                </div>
                {drawBody ? (
                    <div data-slot="timeline-body" className={TIMELINE_BODY}>
                        {hasDetail ? detail : item.body}
                    </div>
                ) : null}
                {isGroup && !compact ? (
                    <button
                        ref={toggleRef}
                        type="button"
                        data-slot="timeline-toggle"
                        aria-expanded={isOpen ? 'true' : 'false'}
                        aria-controls={listShown ? listId : undefined}
                        className={TIMELINE_TOGGLE}
                        onClick={press}
                    >
                        <ChevronDownIcon className={isOpen ? undefined : TIMELINE_CHEVRON_SHUT} />
                        {toggleText}
                    </button>
                ) : null}
                {listShown && loadingChildren ? (
                    <SkeletonGroup>
                        <ul
                            id={listId}
                            ref={listRef}
                            data-slot="timeline-children"
                            aria-busy="true"
                            className={TIMELINE_CHILDREN}
                        >
                            <li className={TIMELINE_CHILD_SKELETON}>
                                <Skeleton width="60%" />
                            </li>
                            <li className={TIMELINE_CHILD_SKELETON}>
                                <Skeleton width="45%" />
                            </li>
                        </ul>
                    </SkeletonGroup>
                ) : listShown ? (
                    <ul
                        id={listId}
                        ref={listRef}
                        data-slot="timeline-children"
                        className={TIMELINE_CHILDREN}
                    >
                        {children.map((child) => (
                            <li
                                key={child.id}
                                data-slot="timeline-child"
                                className={TIMELINE_CHILD}
                            >
                                <ChildTime value={timelineChildTime(item, child, timeZone)}>
                                    <TimelineEntry
                                        item={flat(child)}
                                        density="compact"
                                        timeZone={timeZone}
                                        locale={locale}
                                        now={now}
                                        action={action ? () => action({ item: child }) : undefined}
                                        actions={
                                            actions
                                                ? () => actions({ item: child, group: item })
                                                : undefined
                                        }
                                    />
                                </ChildTime>
                            </li>
                        ))}
                    </ul>
                ) : null}
            </div>
            {isGroup && compact ? (
                <button
                    ref={toggleRef}
                    type="button"
                    data-slot="timeline-toggle"
                    aria-expanded={isOpen ? 'true' : 'false'}
                    aria-controls={listShown ? listId : undefined}
                    aria-label={toggleText}
                    className={TIMELINE_TOGGLE_COMPACT}
                    onClick={press}
                >
                    {count}
                    <ChevronDownIcon className={isOpen ? undefined : TIMELINE_CHEVRON_SHUT} />
                </button>
            ) : null}
            {hasActions ? (
                <div
                    data-slot="timeline-actions"
                    className={compact ? TIMELINE_ACTIONS_COMPACT : TIMELINE_ACTIONS}
                >
                    {tail}
                </div>
            ) : null}
        </div>
    );
}

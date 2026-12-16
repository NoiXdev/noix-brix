import {
    TIMELINE_LABELS,
    formatLabel,
    timelineDayHeading,
    timelineDays,
} from '@noix-dev/brix-core';
import {
    Fragment,
    memo,
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
} from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import { Button } from '../button';
import { EmptyState, Skeleton, SkeletonGroup } from '../empty-state';
import { ClockIcon } from '../icon';
import { TimelineEntry, type TimelineEntrySlots } from './TimelineEntry';
import {
    TIMELINE_DAY,
    TIMELINE_ENTRY,
    TIMELINE_ITEM,
    TIMELINE_ITEM_COMPACT,
    TIMELINE_LIST,
    TIMELINE_MORE,
    TIMELINE_RAIL,
    TIMELINE_RAIL_COMPACT,
    TIMELINE_SKELETON_LINES,
    TIMELINE_SKELETON_MARKER,
    TIMELINE_SR_ONLY,
} from './timelineClasses';
import {
    timelineChildCount,
    timelinePlaceAt,
    type TimelineDensity,
    type TimelineGroupToggle,
    type TimelineItem,
} from './timelineItem';

export type TimelineProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'tabIndex'> &
    TimelineEntrySlots & {
        /** The entries, in the order they are drawn. */
        items: TimelineItem[];
        /** `compact` draws one line per entry with a dot, no body and no day headings. */
        density?: TimelineDensity;
        /** Whether runs of one calendar day are drawn under a heading each. */
        groupByDay?: boolean;
        /** The element a day heading is drawn as. */
        dayHeadingAs?: 'div' | 'h2' | 'h3' | 'h4' | 'h5' | 'h6';
        /** The name of the one list drawn when there are no day headings. */
        label?: string;
        /** IANA zone the days are taken and the times worded in. Default: the runtime's. */
        timeZone?: string;
        /**
         * BCP 47 tag for the headings and the times. Default: the provided language, else the
         * document's `lang`, else the runtime's.
         */
        locale?: string;
        /** The moment "today" and the times are measured from. Default: the shared clock. */
        now?: Date | number | string;
        /** Whether older entries exist: draws "Load older activity". */
        hasMore?: boolean;
        /** Whether older entries are on their way: the button is disabled and busy. */
        loadingMore?: boolean;
        /** The button's words, in place of the label contract's. */
        loadMoreLabel?: string;
        /** Draws three skeleton entries instead of the items. */
        loading?: boolean;
        /** The reader pressed "Load older activity". */
        onLoadMore?: () => void;
        /** Replaces the empty state drawn when there are no items. */
        empty?: ReactNode;
        /** The ids of the open groups. Given, the caller holds them and `defaultOpen` is not read. */
        openGroups?: Array<string | number>;
        /** The ids of the groups open at first, while the caller holds none. */
        defaultOpenGroups?: Array<string | number>;
        /** Called with the ids of the open groups after every toggle. */
        onOpenGroupsChange?: (ids: Array<string | number>) => void;
        /** A group's toggle was pressed: the group and whether it is open now. */
        onGroupToggle?: (payload: TimelineGroupToggle) => void;
    };

/**
 * The entry, drawn again only when one of its props changes, so that a busy flip or an appended
 * page leaves the entries already drawn alone.
 */
const MemoEntry = memo(TimelineEntry);

const FOCUSABLE =
    'a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])';

/**
 * A vertical list of what happened to a record, in the order the caller gives: per entry a marker
 * in a tone (a glyph, an avatar or a dot), the actor, the action with the caller's links, a state
 * change, the time, and an optional body.
 *
 * ORDER IS THE CALLER'S. The family never sorts. Grouped by day (the default), it walks the items
 * in the given order and opens a new group wherever an entry's calendar day in `timeZone` differs
 * from the entry before it, so equal timestamps and an unsorted feed are drawn as given, and a day
 * the feed returns to is drawn as a second group (core's `timelineDays`). Each group is a heading
 * ("Today", "Yesterday", else the long date with the year outside the current year) and an `ol`
 * named by it; each entry is an `li`. With `groupByDay` off, and always at compact density, there
 * is one `ol`, named by `label`.
 *
 * PAGING IS THE CALLER'S. `hasMore` draws "Load older activity" after the last list, a button of
 * `type="button"` so that it never submits a form the timeline is in; a press calls `onLoadMore`,
 * and `loadingMore` marks the button disabled and busy while the list keeps what it has. Older
 * entries are expected at the END of `items`. A press clears the polite status line (always in the
 * DOM), and when the entries grow after it the line says how many arrived, so every load is
 * announced, a second one of the same size too; the focus stays on the button, and if the button
 * left with the last page it moves to the first new entry's first focusable part (its time), else
 * to the root. A press whose load ends (`loadingMore` back to false) with no new entry is
 * forgotten. Nothing else is announced: arriving data the reader did not ask for is the caller's
 * to announce. An entry whose `at` is not an instant is drawn in a list with no heading, named by
 * `label`.
 *
 * LOCALE. The headings, the times and the words follow one rule: the `locale` prop, else the
 * language a `UiLanguageProvider` gives, else the document's `lang`, else the runtime's. The
 * words ("Today", "Load older activity") are the label contract's, which the application gives
 * in its own language.
 *
 * RE-RENDERING. An entry is drawn again only when its own props change (its item, the density,
 * `timeZone`, `locale`, `now`, whether it is under a heading, whether it is open, and `icon`,
 * `action`, `body` and `actions` by identity); a busy flip or an appended page leaves the entries already drawn alone. For a long
 * feed, keep the render props stable (`useCallback`, or functions defined outside the component)
 * and pass `now` as a number or a string, not a new `Date` on every render.
 *
 * GROUPS. An item with `children` (or a `childCount` while none are loaded) is a group: its own
 * line is the summary, and a toggle under it shows and hides the children as compact dot rows.
 * Groups start shut, or open where `defaultOpenGroups` names them or the item says
 * `defaultOpen`; `openGroups` with `onOpenGroupsChange` holds the ids of the open ones instead,
 * and then neither default is read. Every press calls `onGroupToggle` with the item and its new
 * state, so an application can load the children when a group opens (`childCount` draws the
 * toggle with none loaded, `childrenLoading` the skeleton rows). Shut children are not mounted.
 * A group with no `at` is placed under the day of its earliest child and shows its children's
 * span. See `TimelineEntry` for the rest.
 *
 * ACTIONS. The `actions` render prop is drawn at the end of every entry, a group and its children
 * too, with `{ item, group }` (`group` for a child). It is not `action`, which replaces the words
 * of what happened. One that returns nothing draws nothing.
 *
 * `loading` draws three skeleton entries in the timeline's shape instead of the items; no items
 * and not loading draws `empty`, by default the empty state with the label contract's words.
 * "Today" and the times are measured against `now`, or the moment the timeline was first drawn.
 * Nothing is promised for a server render.
 *
 * Every colour is a gated pairing: the tones are the badge's, the text is `--foreground` and
 * `--muted-foreground`, a link `--primary-on-wash`, the body the copy field's 40% wash; the rail is
 * `--border`, and the compact dots are `indicators` entries against the page and a card.
 */
export function Timeline({
    items,
    density = 'comfortable',
    groupByDay = true,
    dayHeadingAs = 'h3',
    label,
    timeZone,
    locale,
    now,
    hasMore = false,
    loadingMore = false,
    loadMoreLabel,
    loading = false,
    onLoadMore,
    empty,
    openGroups,
    defaultOpenGroups,
    onOpenGroupsChange,
    onGroupToggle,
    icon,
    action,
    body,
    actions,
    className,
    ref,
    ...rest
}: TimelineProps) {
    const labels = useFamilyLabels(TIMELINE_LABELS);
    const provided = useUiLanguage();
    const uid = useId();
    const rootRef = useRef<HTMLDivElement | null>(null);
    const buttonRef = useRef<HTMLButtonElement | null>(null);
    const [firstNow] = useState(() => Date.now());
    const [status, setStatus] = useState('');
    /** The entry count when the reader asked for more; `null` while nothing was asked for. */
    const askedAt = useRef<number | null>(null);
    /** Whether the button held the focus when it was pressed. */
    const heldFocus = useRef(false);

    const compact = density === 'compact';
    const grouped = groupByDay && !compact;
    const givenMs =
        now === undefined
            ? Number.NaN
            : now instanceof Date
              ? now.getTime()
              : new Date(now).getTime();
    const nowMs = Number.isFinite(givenMs) ? givenMs : firstNow;
    const buttonText = loadMoreLabel?.trim() ? loadMoreLabel : labels.timelineLoadMore;

    const count = items.length;
    useLayoutEffect(() => {
        const first = askedAt.current;
        if (first === null || count <= first) return;
        askedAt.current = null;
        setStatus(formatLabel(labels.timelineMoreLoaded, { count: count - first }));
        const el = buttonRef.current;
        const active = document.activeElement;
        // On the button still, or dropped by the render that disabled or removed it. Anywhere
        // else, the reader moved on while the page loaded, and the focus stays where they put it.
        const kept = el !== null && active === el;
        const dropped =
            heldFocus.current &&
            (active === null || active === document.body || active === rootRef.current);
        heldFocus.current = false;
        if (!kept && !dropped) return;
        if (el) {
            if (document.activeElement !== el) el.focus();
            return;
        }
        const entry = rootRef.current?.querySelectorAll('[data-slot="timeline-item"]')[first];
        const target = entry?.querySelector<HTMLElement>(FOCUSABLE);
        (target ?? rootRef.current)?.focus();
    }, [count, labels.timelineMoreLoaded]);

    // A load that ended with nothing new: forget the press, so that a later entry the application
    // adds on its own is neither announced nor given the focus.
    const wasBusy = useRef(loadingMore);
    useLayoutEffect(() => {
        const was = wasBusy.current;
        wasBusy.current = loadingMore;
        if (was && !loadingMore && askedAt.current !== null && count <= askedAt.current) {
            askedAt.current = null;
            heldFocus.current = false;
        }
    }, [loadingMore, count]);

    const press = () => {
        askedAt.current = items.length;
        setStatus('');
        heldFocus.current =
            buttonRef.current !== null && document.activeElement === buttonRef.current;
        onLoadMore?.();
    };

    /** The groups the reader opened or shut, while the caller holds no `openGroups`. */
    const [own, setOwn] = useState<ReadonlyMap<string | number, boolean>>(() => new Map());
    const [firstOpen] = useState(defaultOpenGroups);
    const openOf = (item: TimelineItem): boolean =>
        openGroups !== undefined
            ? openGroups.includes(item.id)
            : (own.get(item.id) ?? (firstOpen?.includes(item.id) || item.defaultOpen) ?? false);

    // Read at call time, so the toggle handed to every entry stays one function.
    const latest = useRef({ items, openGroups, openOf, onOpenGroupsChange, onGroupToggle });
    useEffect(() => {
        latest.current = { items, openGroups, openOf, onOpenGroupsChange, onGroupToggle };
    });
    const toggleGroup = useCallback((payload: TimelineGroupToggle) => {
        const { item, open } = payload;
        const now = latest.current;
        const ids =
            now.openGroups !== undefined
                ? now.openGroups.filter((id) => id !== item.id)
                : now.items
                      .filter((entry) => entry.id !== item.id && timelineChildCount(entry) > 0)
                      .filter(now.openOf)
                      .map((entry) => entry.id);
        if (now.openGroups === undefined) {
            setOwn((map) => new Map(map).set(item.id, open));
        }
        now.onOpenGroupsChange?.(open ? [...ids, item.id] : ids);
        now.onGroupToggle?.(payload);
    }, []);

    const setRoot = (node: HTMLDivElement | null) => {
        rootRef.current = node;
        if (typeof ref === 'function') ref(node);
        else if (ref) ref.current = node;
    };

    let content: ReactNode;
    if (loading) {
        content = (
            <SkeletonGroup>
                <ol data-slot="timeline-list" className={TIMELINE_LIST} aria-busy="true">
                    {[1, 2, 3].map((n) => (
                        <li key={n} data-slot="timeline-item" className={TIMELINE_ITEM}>
                            {n < 3 ? <span aria-hidden="true" className={TIMELINE_RAIL} /> : null}
                            <div className={TIMELINE_ENTRY}>
                                <Skeleton shape="circle" className={TIMELINE_SKELETON_MARKER} />
                                <div className={TIMELINE_SKELETON_LINES}>
                                    <Skeleton width={n === 2 ? '55%' : '70%'} />
                                    {n !== 2 ? <Skeleton width="40%" /> : null}
                                </div>
                            </div>
                        </li>
                    ))}
                </ol>
            </SkeletonGroup>
        );
    } else if (items.length === 0) {
        content = hasContent(empty) ? (
            empty
        ) : (
            <EmptyState
                title={labels.timelineEmptyTitle}
                description={labels.timelineEmptyText}
                icon={<ClockIcon />}
            />
        );
    } else {
        /**
         * The lists to draw: one per day run under its heading, or one named by `label`. A run of
         * entries whose `at` is not an instant has no day, so it has no heading either.
         */
        const lists = grouped
            ? timelineDays(
                  items.map((item) => ({ at: timelinePlaceAt(item), item })),
                  { timeZone },
              ).map((day, index) => ({
                  id: `${uid}-day-${index}`,
                  heading:
                      day.day === ''
                          ? null
                          : timelineDayHeading(day.day, {
                                now: nowMs,
                                timeZone,
                                locale: locale || provided || undefined,
                                labels: {
                                    today: labels.timelineToday,
                                    yesterday: labels.timelineYesterday,
                                },
                            }),
                  items: day.items.map((placed) => placed.item),
              }))
            : [{ id: `${uid}-list`, heading: null as string | null, items }];
        const Heading = dayHeadingAs;
        content = lists.map((day) => (
            <Fragment key={day.id}>
                {day.heading !== null ? (
                    <Heading id={day.id} data-slot="timeline-day" className={TIMELINE_DAY}>
                        {day.heading}
                    </Heading>
                ) : null}
                <ol
                    data-slot="timeline-list"
                    aria-labelledby={day.heading !== null ? day.id : undefined}
                    aria-label={day.heading === null ? label : undefined}
                    className={TIMELINE_LIST}
                >
                    {day.items.map((item, index) => (
                        <li
                            key={item.id}
                            data-slot="timeline-item"
                            className={compact ? TIMELINE_ITEM_COMPACT : TIMELINE_ITEM}
                        >
                            {index < day.items.length - 1 ? (
                                <span
                                    aria-hidden="true"
                                    className={compact ? TIMELINE_RAIL_COMPACT : TIMELINE_RAIL}
                                />
                            ) : null}
                            <MemoEntry
                                item={item}
                                density={density}
                                timeZone={timeZone}
                                locale={locale}
                                now={now}
                                grouped={day.heading !== null}
                                open={openOf(item)}
                                onGroupToggle={toggleGroup}
                                icon={icon}
                                action={action}
                                body={body}
                                actions={actions}
                            />
                        </li>
                    ))}
                </ol>
            </Fragment>
        ));
    }

    return (
        <div
            {...rest}
            ref={setRoot}
            data-slot="timeline"
            data-density={density}
            tabIndex={-1}
            className={cn(className) || undefined}
        >
            {content}
            {hasMore && !loading ? (
                <div data-slot="timeline-more" className={TIMELINE_MORE}>
                    <Button
                        ref={buttonRef}
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={loadingMore}
                        aria-busy={loadingMore ? 'true' : undefined}
                        onClick={press}
                    >
                        {buttonText}
                    </Button>
                </div>
            ) : null}
            <span role="status" data-slot="timeline-status" className={TIMELINE_SR_ONLY}>
                {status}
            </span>
        </div>
    );
}

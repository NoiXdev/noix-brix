import { formatLabel, NOTIFICATION_LIST_LABELS } from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useRef } from 'react';
import type { ComponentPropsWithRef, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { hasContent, nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { Badge } from '../badge';
import { BellIcon, CheckIcon, ChevronDownIcon, MailDotIcon, XIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import type { Notification, NotificationFilter } from './notifications';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type NotificationListProps = Omit<
    ComponentPropsWithRef<'button'>,
    'children' | 'onChange'
> & {
    /** The notifications to list, in order; the unread count on the trigger is taken from them. */
    items: Notification[];
    /**
     * The chips. The family owns the row and the pressed state; the consumer owns the
     * meaning.
     */
    filters: NotificationFilter[];
    /** The key of the chip drawn as pressed; none is pressed when it matches no chip. */
    activeFilter: string;
    // A prop with no default because the two sources this family replaced chose different caps.

    /**
     * How high the trigger's count may read: above it the count reads `cap+`. Without it the count
     * reads in full.
     */
    cap?: number;
    /**
     * The unread count, where the application knows more than the `items` it handed over (a
     * server's total). Without it, or `null`, the count is the unread items among `items`.
     */
    unreadCount?: number | null;
    /** The caller is fetching: the panel says so in place of the list. */
    loading?: boolean;
    /** Replaces the trigger's whole accessible name for this instance. */
    label?: string;
    /** The mark-all button's text; the contract's wording when not given. */
    readAllLabel?: string;
    /** The accessible name of a row's mark-read button; the contract's wording when not given. */
    readOneLabel?: string;
    /** Shown when there is nothing to list; the contract's wording when not given. */
    emptyLabel?: string;
    /** Shown while `loading`; the contract's wording when not given. */
    loadingLabel?: string;
    /** A read row draws a button that marks it unread again, in the place of mark-read. */
    unreadable?: boolean;
    /** Every row draws a button after its actions that dismisses it. */
    dismissible?: boolean;
    /** Loading failed: the status line says so, and "Try again" follows it for an `onRetry`. */
    error?: boolean;
    /** The error line's text; the contract's wording when not given. */
    errorLabel?: string;
    /** The retry button's text; the contract's wording when not given. */
    retryLabel?: string;
    /** "Try again" was pressed, after the error line. The button is drawn only when this is given. */
    onRetry?: () => void;
    /** The ids of the `expandable` rows that are open. Give it and the caller owns it. */
    expanded?: string[];
    /** The open rows while the list keeps its own state. */
    defaultExpanded?: string[];
    /** The open rows' model: called with the new list of ids as a row opens or shuts. */
    onExpandedChange?: (expanded: string[]) => void;
    /** Takes the mark-all button away, so `headAction` can stand in its place. */
    hideReadAll?: boolean;
    /** Names `after`: it is then a section under a small heading with this text. */
    afterLabel?: string;
    /**
     * Something unread elsewhere: a non-empty text draws a dot on the bell and joins the bell's
     * accessible name after the count's part.
     */
    marker?: string;
    /** Whether the panel is open. Give it and the caller owns it; leave it out and the panel keeps its own. */
    open?: boolean;
    /** Whether the panel starts open while it keeps its own state. */
    defaultOpen?: boolean;
    /** The panel's model: called with `true` or `false` as the panel opens or closes. */
    onOpenChange?: (open: boolean) => void;
    /** A ROW was opened: called with the item's id. Not the panel's open state, see `onOpenChange`. */
    onOpen?: (id: string) => void;
    /** A row was marked read, by opening it while unread or by its own button. */
    onRead?: (id: string) => void;
    /** A read row was marked unread by its own button (with `unreadable`). */
    onUnread?: (id: string) => void;
    /** A row's dismiss button was pressed (with `dismissible`): the consumer removes it. */
    onDismiss?: (id: string) => void;
    /** The mark-all button was pressed. */
    onReadAll?: () => void;
    /** A chip was pressed: called with its key. */
    onFilter?: (key: string) => void;
    /** What a row shows. Without it a row draws nothing visible, and development warns. */
    row?: (state: { item: Notification }) => ReactNode;
    /** The bell glyph. Anything that draws nothing draws the package's own bell. */
    bell?: ReactNode;
    /** The mark-one-read glyph. Falls back as `bell` does. */
    check?: ReactNode;
    /** The mark-one-unread glyph, an envelope with a dot by default. Falls back as `bell` does. */
    unread?: ReactNode;
    /** The dismiss glyph, a cross by default. Falls back as `bell` does. */
    dismiss?: ReactNode;
    /** After the foot line's sentence: a way to every notification, such as a "See all" link. */
    seeAll?: ReactNode;
    /** The region under an open `expandable` row: the caller's content, not a button. */
    details?: (state: { item: Notification }) => ReactNode;
    /** The glyph after an `expandable` row's content, a chevron by default. Falls back as `bell` does. */
    chevron?: ReactNode;
    /** The end of the panel, under a rule, after the foot line, in every state. */
    after?: ReactNode;
    /** The head's own action, after the mark-all button. The family gives it no look. */
    headAction?: ReactNode;
};

/**
 * The look of a row's action buttons: mark read, mark unread and dismiss. With `unreadable` the two
 * marks are ONE button that changes with the row, so focus stays on it while `readAt` flips.
 */
const ROW_ACTION_CLASS =
    'text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset';

/** The mark-all button's look, drawn in the head or beside the head's own action. */
const READ_ALL_CLASS =
    'text-primary hover:bg-accent focus-visible:ring-ring rounded-md px-2 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset';

/** No row is open: one array, so an uncontrolled list starts from the same value every render. */
const NONE: string[] = [];

/** `props` without any key whose value is `undefined`, so such a key erases nothing written before it. */
function defined<T extends object>(props: T): T {
    return Object.fromEntries(
        Object.entries(props).filter(([, value]) => value !== undefined),
    ) as T;
}

/**
 * The notification bell and the panel it opens: a trigger carrying an unread count, a row of
 * filter chips, the rows, a status line, a mark-one-read affordance and a mark-all. Items arrive
 * as a prop; opening, reading, reading all and filtering leave as callbacks. Nothing polls,
 * nothing subscribes, nothing knows an endpoint. The panel IS the published `PopoverPanel`, so
 * its dismissal and portal are that shell's.
 *
 * TWO EVENTS ARE CALLED "OPEN" AND THEY ARE NOT THE SAME. `onOpen(id)` is a ROW being opened,
 * the Vue family's `open` event. The panel's own state is the named model `open`, `defaultOpen`
 * and `onOpenChange`, the Vue family's `v-model:open`.
 *
 * - **Unread is one nullable field** (`Notification.readAt`, `null` for unread), not a flag beside
 *   a timestamp. Exactly `null` is unread: an item with no `readAt` at all reads as read, as it
 *   does in the Vue family.
 * - **Marking read is a consequence of opening.** One gesture on an unread row calls `onOpen` and
 *   then `onRead`, and does not wait for the mark; a row that is already read calls `onOpen`
 *   alone, so a consumer is never asked to mark a row twice. A small button on an unread row
 *   marks it read without opening it, and is described by that row's own open control.
 * - **The family owns the chips, not the filtering.** It draws `filters`, presses the one whose
 *   key is `activeFilter` (`aria-pressed`; none when the key matches no chip), and calls
 *   `onFilter` with the key chosen. It never filters `items`.
 * - **The trigger's count is the unread items among the `items` it is given**, unless
 *   `unreadCount` is given. A consumer that loads a page of rows, or whose filter leaves unread
 *   rows out of `items`, knows a count the list cannot see: `unreadCount` is that count, and it is
 *   then the trigger's number, its `cap` and the count in its name. `null` reads as not given, a
 *   negative value as 0, a fractional one is floored, and a value that is not a finite number
 *   (`NaN`, either infinity) reads as 0 with a development warning.
 * - **`onReadAll` is not gated on that count.** It is an instruction the consumer fulfils
 *   against its own full data, so the button is enabled with no items, with nothing unread and
 *   under a filter that shows only read rows.
 * - **A row can be marked unread, and dismissed, and the list only calls back.** With
 *   `unreadable` a read row draws "Mark as unread" where an unread row draws "Mark as read", one
 *   button that changes with the row, so focus stays on it while the consumer flips `readAt`; it
 *   calls `onUnread`. With `dismissible` every row draws a dismiss button after it, which calls
 *   `onDismiss`. Both are the row's action column and are described by that row's open control;
 *   neither changes `items`, which is the consumer's to change.
 * - **Focus follows a row that leaves.** When the row that holds focus leaves `items`, by a dismiss
 *   or by any other change of the data, focus moves to the next remaining row's open button, else
 *   the previous one's, else the panel itself. The row is remembered as focus enters it, because
 *   by the time React has committed the change the focused button is already gone, and forgotten
 *   as focus leaves the rows: for another element, or for nothing (the page) while the row is
 *   still drawn; the window losing focus forgets nothing, because the row keeps it.
 * - **It can say that loading failed.** With `error` the one status line reads
 *   `notificationsError` in `--destructive`, and a "Try again" button (`notificationsRetry`) follows
 *   it when `onRetry` is given. Only the line's text changes, as for loading; `loading` beside
 *   `error` reads as loading, rows already given stay, and the foot line is not drawn.
 *   When "Try again" holds focus as it goes (a press that sets `loading`, or the error clearing),
 *   focus moves to the panel; focus that is elsewhere is not moved.
 * - **A row can open in place.** A row whose item is `expandable` is a disclosure: its button
 *   carries `aria-expanded`, draws a chevron after the row's content (`chevron`), and a press opens
 *   or shuts the region under it, drawn from `details`, instead of calling `onOpen`. The open ids
 *   are the model `expanded`, `defaultExpanded` and `onExpandedChange`; opening an unread row calls
 *   `onRead`, shutting calls nothing, and an id that names no expandable row is ignored. While the
 *   region is drawn the button's `aria-controls` names it, and the region is named by the button.
 * - **The panel can end with a section of the caller's** (`after`), under a rule, after the foot
 *   line, in every state. With `afterLabel` it is a `section` named by a small heading; without, a
 *   plain block.
 * - **The head can carry the caller's own action** (`headAction`), after the mark-all button;
 *   `hideReadAll` takes that button away, so the action can stand in its place. The family gives
 *   the action no look.
 * - **The bell can carry a marker** (`marker`): a non-empty text draws a `--primary` dot ringed
 *   in the page's colour at the bell's bottom left corner, diagonally opposite the count, and the
 *   text, trimmed, joins the trigger's accessible name after the count's part (after `label`). What
 *   the dot means is the caller's, so the text is too, and there is no label key for it.
 * - **There is no grouping**: one flat list, in the order given.
 * - **It has a loading state.** One `role="status"` element carries the loading label, then the
 *   empty label or the number of rows, and only its TEXT changes, so a screen reader hears the
 *   change while the panel stays open. It is shown only when loading or empty and is visually
 *   hidden otherwise. Rows already given stay while it loads.
 * - **`cap` has no default**: without it the count reads in full, and with it an unread count
 *   above `cap` reads `cap+`.
 * - **The foot line says how many more are unread.** When `unreadCount` is larger than the
 *   unread rows listed and at least one is listed, the panel ends with "Showing the latest unread: 8
 *   of 30." (`notificationsShowing`; `notificationsShowingOne` for one row), not live, and the
 *   `seeAll` content after it, such as a link to every notification. Without `unreadCount`, or
 *   with no unread row listed, there is no foot. It assumes `items` is the latest-first window of
 *   the unread: under a filter that narrows the list, "latest" is the page's claim to keep true.
 * - **The panel fits a phone.** Below the `sm` breakpoint it is the viewport less 8px a side and
 *   no taller than the room the engine reports, and it keeps 8px from each screen edge
 *   (`collisionPadding`), on every bell (owner decision O15).
 * - **`row` is how a row gets its content**, as `row({ item })`. `Notification` carries only `id`
 *   and `readAt`; without `row` a row draws nothing visible and development warns, once per
 *   time the list goes from having a `row` (or no items) to lacking one, under `<StrictMode>`
 *   too. The guard is
 *   `process.env.NODE_ENV`, like `Dialog`'s name check.
 * - `bell`, `check`, `unread` and `dismiss` are node props with drawn defaults (decision 0013): anything that draws
 *   nothing (`undefined`, `null`, booleans, an empty or whitespace-only string, an empty
 *   fragment) draws the default; `0` is content.
 *
 * COPY comes from the label contract (`notificationsName`, `notificationsNameUnread`,
 * `notificationsReadAll`, `notificationsReadOne`, `notificationsUnreadOne`,
 * `notificationsDismissOne`, `notificationsEmpty`, `notificationsLoading`, `notificationsCount`,
 * `notificationsError`, `notificationsRetry`). `label`, `readAllLabel`, `readOneLabel`,
 * `emptyLabel`, `loadingLabel`, `errorLabel` and `retryLabel` override ONE instance over the registry value; `label` replaces the trigger's whole accessible
 * name, count included.
 *
 * THE KEYBOARD is the shell's and the engine's, probed against the Vue family: the first focus
 * lands on the first chip; the arrow keys are left alone; Tab and Shift+Tab are not closing keys
 * (Tab on the last control wraps to the first, Shift+Tab on the first wraps to the last, both
 * cancelled, and the panel stays open); Escape closes the panel with focus back on the bell and
 * stops there, so inside a `Dialog` it takes one Escape for the panel and a second for the dialog.
 * This family adds no key handling of its own, as the Vue family adds none.
 *
 * ATTRIBUTES go to the trigger: `id`, `data-*`, `aria-*`, `style`, handlers and the ref land on
 * the bell button, and `className` merges with its own through `cn`. The panel is not reachable
 * by `className`; the family draws its own. `type`, `data-slot` and `aria-label` are the
 * family's and a consumer value for them is ignored (the name is set by `label`), where the Vue
 * family lets a consumer `type` or `data-slot` win on its bell (its template binds the consumer's
 * attributes after those two) and keeps only its `aria-label`. A consumer prop
 * given as `undefined` erases nothing. A consumer's `onClick` runs before the shell's own, and its
 * `preventDefault()` keeps the panel shut (ADR 0023).
 *
 * THE SHELL KEEPS ITS OWN STATE ATTRIBUTES: it takes `aria-expanded`, `aria-controls` and
 * `data-state` off the trigger, so a consumer value for one of those three never reaches it,
 * as in the Vue shell.
 *
 * KEYS. A row's React key is its id prefixed `n:` and a chip's its key prefixed `f:`, so a
 * consumer id can never collide with another list's key or with an index. The `data-testid`
 * values carry the raw id and key, as the Vue family's do.
 *
 * FOCUS RING ON THE PRESSED CHIP. The chip's ring is inset (the panel is `p-0`, so an outset
 * ring would clip at the panel's edge) and an inset ring is drawn ON the chip's fill. On the
 * pressed chip the fill is `--primary`, and `--ring` is the same colour as `--primary` in five of
 * the six theme and mode pairs, so the pressed chip names `focus-visible:ring-primary-foreground`,
 * the pair this system gates at 4.5 for the chip's own label (see `CLAUDE.md`, "The first kind").
 * A chip that is current is where focus lands first, so it is the one that must show it.
 */
export function NotificationList({
    items,
    filters,
    activeFilter,
    cap,
    unreadCount,
    loading = false,
    label,
    readAllLabel,
    readOneLabel,
    emptyLabel,
    loadingLabel,
    unreadable = false,
    dismissible = false,
    error = false,
    errorLabel,
    retryLabel,
    onRetry,
    expanded: expandedProp,
    defaultExpanded,
    onExpandedChange,
    hideReadAll = false,
    afterLabel,
    marker,
    open,
    defaultOpen,
    onOpenChange,
    onOpen,
    onRead,
    onUnread,
    onDismiss,
    onReadAll,
    onFilter,
    row,
    bell,
    check,
    unread: unreadGlyph,
    dismiss: dismissGlyph,
    seeAll,
    details,
    chevron,
    after,
    headAction,
    className,
    ...consumer
}: NotificationListProps) {
    const rest = defined(consumer);
    const labels = useFamilyLabels(NOTIFICATION_LIST_LABELS);
    const uid = useId();

    // The unread items among `items`, or the application's own count when it gives one.
    const given = unreadCount ?? undefined;
    const badCount = given !== undefined && !Number.isFinite(given);
    const unread =
        given === undefined
            ? items.filter((item) => item.readAt === null).length
            : badCount
              ? 0
              : Math.max(0, Math.floor(given));
    useEffect(() => {
        if (badCount && process.env.NODE_ENV !== 'production') {
            console.warn(
                'Warning: `NotificationList` was given an `unreadCount` that is not a finite number; it reads as 0.',
            );
        }
    }, [badCount]);
    const shown = cap !== undefined && unread > cap ? `${cap}+` : String(unread);

    // The marker's text when it is one: an empty or blank text draws nothing.
    const markerText = marker !== undefined && marker.trim() !== '' ? marker.trim() : undefined;
    const baseName =
        label ??
        (unread > 0
            ? formatLabel(labels.notificationsNameUnread, { count: unread })
            : labels.notificationsName);
    const name = markerText === undefined ? baseName : `${baseName}, ${markerText}`;

    // The foot line, when the application's `unreadCount` is larger than the unread rows listed.
    // Not live: it is read with the panel.
    const listedUnread = items.filter((item) => item.readAt === null).length;
    const foot =
        unreadCount !== undefined &&
        unreadCount !== null &&
        !loading &&
        !error &&
        listedUnread > 0 &&
        unread > listedUnread
            ? formatLabel(
                  listedUnread === 1 ? labels.notificationsShowingOne : labels.notificationsShowing,
                  { shown: listedUnread, total: unread },
              )
            : undefined;
    const readAllText = readAllLabel ?? labels.notificationsReadAll;
    const readOneText = readOneLabel ?? labels.notificationsReadOne;
    const unreadOneText = labels.notificationsUnreadOne;
    const dismissOneText = labels.notificationsDismissOne;

    const state: 'loading' | 'error' | 'empty' | 'ready' = loading
        ? 'loading'
        : error
          ? 'error'
          : items.length === 0
            ? 'empty'
            : 'ready';

    const statusText =
        state === 'loading'
            ? (loadingLabel ?? labels.notificationsLoading)
            : state === 'error'
              ? (errorLabel ?? labels.notificationsError)
              : state === 'empty'
                ? (emptyLabel ?? labels.notificationsEmpty)
                : formatLabel(labels.notificationsCount, { count: items.length });

    // By position, never by the consumer's id: an id may hold whitespace, which would split an
    // `aria-describedby` token list, and two ids can differ only by it.
    const openId = (index: number): string => `${uid}-open-${index}`;
    const detailsId = (index: number): string => `${uid}-details-${index}`;
    const afterId = `${uid}-after`;
    // Named by its heading, the section after the list is a `section`; without one, a block.
    const AfterTag = afterLabel ? 'section' : 'div';

    const [expanded, setExpanded] = useControllableState<string[]>({
        value: expandedProp,
        defaultValue: defaultExpanded ?? NONE,
        onChange: onExpandedChange,
    });
    // Whether a row opens in place and is open now; an id that names no such row is ignored.
    const isOpen = (item: Notification): boolean =>
        item.expandable === true && expanded.includes(item.id);

    const rowMissing = row === undefined && items.length > 0;
    // Set once warned and cleared once a row is back, so StrictMode's second run of the mount
    // effect does not warn twice; the Vue family's watch warns once.
    const warned = useRef(false);
    useEffect(() => {
        if (!rowMissing) warned.current = false;
        if (rowMissing && !warned.current && process.env.NODE_ENV !== 'production') {
            warned.current = true;
            console.warn(
                'Warning: `NotificationList` draws nothing for a row without a `row` prop, ' +
                    'because a notification carries only an id and a read time. ' +
                    'Give it a `row` prop.',
            );
        }
    }, [rowMissing]);

    // FOCUS WHEN A ROW LEAVES. The row that holds focus is remembered as focus enters it and
    // forgotten as focus moves out of the rows; once a change of `items` has dropped it and taken
    // its focused button along, focus goes to the nearest remaining row, else to the panel.
    const list = useRef<HTMLUListElement>(null);
    const shell = useRef<HTMLElement | null>(null);
    const focusedRow = useRef<string | null>(null);
    const shownIds = useRef<string[]>([]);
    useLayoutEffect(() => {
        const before = shownIds.current;
        const ids = items.map((item) => item.id);
        shownIds.current = ids;
        const left = focusedRow.current;
        if (left === null || ids.includes(left)) return;
        focusedRow.current = null;
        const active = document.activeElement;
        if (active !== null && active !== document.body && active.isConnected) return;
        const index = before.indexOf(left);
        if (index < 0) return;
        const kept = new Set(ids);
        const target =
            before.slice(index + 1).find((id) => kept.has(id)) ??
            before
                .slice(0, index)
                .reverse()
                .find((id) => kept.has(id));
        const at = target === undefined ? -1 : ids.indexOf(target);
        const button = list.current?.children[at]?.querySelector('button');
        (button ?? shell.current)?.focus();
    }, [items]);

    // FOCUS WHEN THE RETRY BUTTON LEAVES. A press usually sets `loading`, which takes the button
    // away with focus on it; focus then goes to the panel, as it does when the last row leaves. The
    // button is remembered as focus enters it and forgotten as focus leaves it while it is drawn.
    const retryHeld = useRef(false);
    useLayoutEffect(() => {
        if (state === 'error' || !retryHeld.current) return;
        retryHeld.current = false;
        const active = document.activeElement;
        if (active !== null && active !== document.body && active.isConnected) return;
        shell.current?.focus();
    }, [state]);

    // An `expandable` row opens or shuts in place; any other row is opened.
    function pressRow(item: Notification): void {
        if (item.expandable !== true) {
            openRow(item);
            return;
        }
        if (isOpen(item)) {
            setExpanded(expanded.filter((id) => id !== item.id));
            return;
        }
        setExpanded([...expanded, item.id]);
        if (item.readAt === null) {
            onRead?.(item.id);
        }
    }

    function openRow(item: Notification): void {
        onOpen?.(item.id);
        if (item.readAt === null) {
            onRead?.(item.id);
        }
    }

    const readAll = (
        <button
            type="button"
            data-testid="notification-read-all"
            className={READ_ALL_CLASS}
            onClick={() => onReadAll?.()}
        >
            {readAllText}
        </button>
    );

    return (
        <PopoverPanel
            open={open}
            defaultOpen={defaultOpen}
            onOpenChange={onOpenChange}
            align="end"
            collisionPadding={8}
            className="w-96 p-0 max-sm:w-[calc(100vw-16px)] max-sm:max-h-(--reka-popover-content-available-height)"
            trigger={
                <button
                    {...rest}
                    type="button"
                    data-slot="notification-list-trigger"
                    aria-label={name}
                    className={cn(
                        'text-foreground hover:bg-accent focus-visible:ring-ring relative inline-flex size-9 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                        className,
                    )}
                >
                    {nodeOr(bell, <BellIcon className="size-5" />)}
                    {unread > 0 ? (
                        <Badge
                            tone="teal"
                            className="absolute -top-1 -right-1 min-w-5 justify-center px-1"
                        >
                            {shown}
                        </Badge>
                    ) : null}
                    {markerText !== undefined ? (
                        <span
                            aria-hidden="true"
                            data-slot="notification-list-marker"
                            className="bg-primary ring-background absolute bottom-0.75 left-0.75 size-2 rounded-full ring-2"
                        />
                    ) : null}
                </button>
            }
            panel={
                <>
                    <div className="flex items-center justify-between gap-2 border-b border-border p-2">
                        <div className="flex flex-wrap gap-1">
                            {filters.map((filter) => (
                                <button
                                    key={`f:${filter.key}`}
                                    type="button"
                                    data-slot="notification-chip"
                                    data-testid={`notification-filter-${filter.key}`}
                                    aria-pressed={activeFilter === filter.key ? 'true' : 'false'}
                                    className={cn(
                                        'hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset',
                                        activeFilter === filter.key &&
                                            'bg-primary text-primary-foreground border-primary focus-visible:ring-primary-foreground font-semibold hover:bg-primary',
                                    )}
                                    onClick={() => onFilter?.(filter.key)}
                                >
                                    {filter.label}
                                    {filter.count !== undefined ? (
                                        <span
                                            data-slot="notification-chip-count"
                                            className="tabular-nums"
                                        >
                                            {filter.count}
                                        </span>
                                    ) : null}
                                </button>
                            ))}
                        </div>
                        {hasContent(headAction) ? (
                            <div className="flex flex-wrap items-center justify-end gap-1">
                                {hideReadAll ? null : readAll}
                                {headAction}
                            </div>
                        ) : hideReadAll ? null : (
                            readAll
                        )}
                    </div>

                    <p
                        role="status"
                        data-testid="notification-status"
                        data-state={state}
                        className={
                            state === 'ready'
                                ? 'sr-only'
                                : state === 'error'
                                  ? 'text-destructive px-3 py-5 text-center text-sm'
                                  : 'text-muted-foreground px-3 py-5 text-center text-sm'
                        }
                    >
                        {statusText}
                        {state === 'error' && onRetry !== undefined ? (
                            <button
                                type="button"
                                data-slot="notification-retry"
                                data-testid="notification-retry"
                                className="text-primary focus-visible:ring-ring ms-1 rounded-sm px-0.5 font-semibold underline-offset-[3px] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-inset"
                                onClick={() => onRetry()}
                                onFocus={(event) => {
                                    retryHeld.current = true;
                                    shell.current = event.currentTarget.closest<HTMLElement>(
                                        '[data-slot="popover-panel"]',
                                    );
                                }}
                                onBlur={(event) => {
                                    // Left for another element, or for the page while still drawn;
                                    // not the window losing focus, where the button keeps it.
                                    if (
                                        event.relatedTarget !== null ||
                                        (event.target.isConnected &&
                                            document.activeElement !== event.target)
                                    ) {
                                        retryHeld.current = false;
                                    }
                                }}
                            >
                                {retryLabel ?? labels.notificationsRetry}
                            </button>
                        ) : null}
                    </p>

                    {items.length > 0 ? (
                        <ul
                            ref={list}
                            className="m-0 list-none p-0"
                            onFocus={(event) => {
                                shell.current = event.currentTarget.closest<HTMLElement>(
                                    '[data-slot="popover-panel"]',
                                );
                            }}
                            onBlur={(event) => {
                                const next = event.relatedTarget;
                                // Focus left for nothing (the page) while its element is still
                                // drawn; not the window losing focus, where the element keeps it.
                                const toPage =
                                    next === null &&
                                    event.target.isConnected &&
                                    document.activeElement !== event.target;
                                if (
                                    (next instanceof Node && !event.currentTarget.contains(next)) ||
                                    toPage
                                ) {
                                    focusedRow.current = null;
                                }
                            }}
                        >
                            {items.map((item, index) => (
                                <li
                                    key={`n:${item.id}`}
                                    data-slot="notification-row"
                                    data-unread={item.readAt === null ? 'true' : 'false'}
                                    className={cn(
                                        'border-border flex items-stretch border-b last:border-b-0',
                                        item.expandable === true && 'flex-wrap',
                                    )}
                                    onFocus={() => {
                                        focusedRow.current = item.id;
                                    }}
                                >
                                    <button
                                        id={openId(index)}
                                        type="button"
                                        data-testid={`notification-open-${item.id}`}
                                        aria-expanded={
                                            item.expandable === true
                                                ? isOpen(item)
                                                    ? 'true'
                                                    : 'false'
                                                : undefined
                                        }
                                        aria-controls={isOpen(item) ? detailsId(index) : undefined}
                                        className="hover:bg-accent focus-visible:ring-ring flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset"
                                        onClick={() => pressRow(item)}
                                    >
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'mt-1.5 size-2 shrink-0 rounded-full',
                                                item.readAt === null
                                                    ? 'bg-primary'
                                                    : 'bg-transparent',
                                            )}
                                        />
                                        <span className="min-w-0 flex-1">{row?.({ item })}</span>
                                        {item.expandable === true ? (
                                            <span
                                                aria-hidden="true"
                                                data-slot="notification-chevron"
                                                className={cn(
                                                    'text-muted-foreground mt-0.5 inline-flex shrink-0 transition-transform',
                                                    isOpen(item) && 'rotate-180',
                                                )}
                                            >
                                                {nodeOr(
                                                    chevron,
                                                    <ChevronDownIcon className="size-4" />,
                                                )}
                                            </span>
                                        ) : null}
                                    </button>
                                    {item.readAt === null || unreadable ? (
                                        <button
                                            type="button"
                                            data-testid={`notification-${item.readAt === null ? 'read' : 'unread'}-item-${item.id}`}
                                            aria-label={
                                                item.readAt === null ? readOneText : unreadOneText
                                            }
                                            aria-describedby={openId(index)}
                                            title={
                                                item.readAt === null ? readOneText : unreadOneText
                                            }
                                            className={ROW_ACTION_CLASS}
                                            onClick={() =>
                                                item.readAt === null
                                                    ? onRead?.(item.id)
                                                    : onUnread?.(item.id)
                                            }
                                        >
                                            {item.readAt === null
                                                ? nodeOr(check, <CheckIcon className="size-3.5" />)
                                                : nodeOr(
                                                      unreadGlyph,
                                                      <MailDotIcon className="size-3.5" />,
                                                  )}
                                        </button>
                                    ) : null}
                                    {dismissible ? (
                                        <button
                                            type="button"
                                            data-testid={`notification-dismiss-item-${item.id}`}
                                            aria-label={dismissOneText}
                                            aria-describedby={openId(index)}
                                            title={dismissOneText}
                                            className={ROW_ACTION_CLASS}
                                            onClick={() => onDismiss?.(item.id)}
                                        >
                                            {nodeOr(dismissGlyph, <XIcon className="size-3.5" />)}
                                        </button>
                                    ) : null}
                                    {isOpen(item) ? (
                                        <div
                                            id={detailsId(index)}
                                            role="region"
                                            aria-labelledby={openId(index)}
                                            data-slot="notification-details"
                                            data-testid={`notification-details-${item.id}`}
                                            className="basis-full pe-3 pb-2.5 ps-7"
                                        >
                                            {details?.({ item })}
                                        </div>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {foot !== undefined ? (
                        <p
                            data-testid="notification-foot"
                            className="border-border text-muted-foreground border-t px-3 py-2.5 text-center text-[12.5px]"
                        >
                            {foot}
                            {seeAll !== undefined && seeAll !== null ? (
                                <span className="ms-1">{seeAll}</span>
                            ) : null}
                        </p>
                    ) : null}
                    {hasContent(after) ? (
                        <AfterTag
                            data-slot="notification-list-after"
                            aria-labelledby={afterLabel ? afterId : undefined}
                            className="border-border border-t py-1"
                        >
                            {afterLabel ? (
                                <h3
                                    id={afterId}
                                    className="text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold"
                                >
                                    {afterLabel}
                                </h3>
                            ) : null}
                            {after}
                        </AfterTag>
                    ) : null}
                </>
            }
        />
    );
}

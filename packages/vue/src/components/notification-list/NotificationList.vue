<script setup lang="ts">
import { formatLabel, NOTIFICATION_LIST_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, h, nextTick, ref, useAttrs, useId, useSlots, watch } from 'vue';
import { cn } from '../../lib/cn';
import { useListened } from '../../lib/listened';
import { hasContent } from '../../lib/slotContent';
import { Badge } from '../badge';
import { BellIcon, CheckIcon, ChevronDownIcon, MailDotIcon, XIcon } from '../icon';
import { PopoverPanel } from '../popover-panel';
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import type { Notification, NotificationFilter } from './notifications';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * The notification bell and the panel it opens: a trigger carrying an unread count, a row of
 * filter chips, the rows, a status line, a mark-one-read affordance and a mark-all. Items arrive
 * as a prop; opening, reading, reading all and filtering leave as events. Nothing polls, nothing
 * subscribes, nothing knows an endpoint. The panel IS the published `PopoverPanel`, so its
 * focus, Escape and outside-click behaviour is that shell's.
 *
 * - **Unread is one nullable field** (`Notification.readAt`, `null` for unread), not a flag beside
 *   a timestamp: two fields can disagree.
 * - **Marking read is a consequence of opening.** One gesture on an unread row emits `open` and
 *   then `read`, and does not wait for the mark; a row that is already read emits `open` alone,
 *   so a consumer is never asked to mark a row twice. A small button on an unread row marks it
 *   read without opening it, and is described by that row's own open control.
 * - **The family owns the chips, not the filtering.** It draws `filters`, presses the one whose
 *   key is `activeFilter` (`aria-pressed`), and emits `filter` with the key chosen. It never
 *   filters `items`: what a filter means is the consumer's, which refetches or filters its own
 *   array.
 * - **The trigger's count is the unread items among the `items` it is given**, unless
 *   `unread-count` is given. A consumer that loads a page of rows, or whose filter leaves unread
 *   rows out of `items`, knows a count the list cannot see: `unread-count` is that count, and it
 *   is then the trigger's number, its `cap` and the count in its name. `null` reads as not given,
 *   a negative value as 0, a fractional one is floored, and a value that is not a finite number
 *   (`NaN`, either infinity) reads as 0 with a development warning.
 * - **`read-all` is not gated on that count.** It is an instruction the consumer fulfils against
 *   its own full data, not an operation on the list this family was handed; disabling it on the
 *   family's partial view would make it vanish exactly when a filter shows only read rows.
 * - **A row can be marked unread, and dismissed, and the list only emits.** With `unreadable` a
 *   read row draws "Mark as unread" where an unread row draws "Mark as read", one button that
 *   changes with the row, so focus stays on it while the consumer flips `readAt`; it emits
 *   `unread`. With `dismissible` every row draws a dismiss button after it, which emits `dismiss`.
 *   Both are the row's action column and are described by that row's open control; neither
 *   changes `items`, which is the consumer's to change.
 * - **Focus follows a row that leaves.** When the row that holds focus leaves `items`, by a dismiss
 *   or by any other change of the data, focus moves to the next remaining row's open button, else
 *   the previous one's, else the panel itself.
 * - **It can say that loading failed.** With `error` the one status line reads
 *   `notificationsError` in `--destructive`, and a "Try again" button (`notificationsRetry`) follows
 *   it when the caller listens for `retry`. Only the line's text changes, as for loading; `loading`
 *   beside `error` reads as loading, rows already given stay, and the foot line is not drawn.
 *   When "Try again" holds focus as it goes (a press that sets `loading`, or the error clearing),
 *   focus moves to the panel; focus that is elsewhere is not moved.
 * - **A row can open in place.** A row whose item is `expandable` is a disclosure: its button
 *   carries `aria-expanded`, draws a chevron after the row's content (`chevron`), and a press opens
 *   or shuts the region under it, drawn from `details`, instead of emitting `open`. The open ids
 *   are `v-model:expanded`; opening an unread row emits `read`, shutting emits nothing, and an id
 *   that names no expandable row is ignored. While the region is drawn the button's
 *   `aria-controls` names it, and the region is named by the button.
 * - **The panel can end with a section of the caller's** (`after`), under a rule, after the foot
 *   line, in every state. With `afterLabel` it is a `section` named by a small heading; without, a
 *   plain block.
 * - **The head can carry the caller's own action** (`head-action`), after the mark-all button;
 *   `hideReadAll` takes that button away, so the action can stand in its place. The family gives
 *   the action no look.
 * - **The bell can carry a marker** (`marker`): a non-empty text draws a `--primary` dot ringed
 *   in the page's colour at the bell's bottom left corner, diagonally opposite the count, and the
 *   text, trimmed, joins the trigger's accessible name after the count's part (after `label`). What
 *   the dot means is the caller's, so the text is too, and there is no label key for it.
 * - **There is no grouping.** Not by day, category or read state: neither source this family
 *   replaces groups, both are one flat list, newest first. A grouping by day also splits a short
 *   list a second time along an axis the reader did not choose, now that a read filter exists.
 * - **It has a loading state, which neither source had** (and one of them had a test pinning the
 *   absence). One `role="status"` element carries the loading label, then the empty label or the
 *   number of rows, and only its TEXT changes. It lives in the panel, which the popover renders
 *   only while it is open, so it is inserted already holding text at open, which is the
 *   unreliable case: what a screen reader reliably gets is the CHANGE while the panel stays open
 *   (a filter changing the count, a load finishing). That is the valuable half and the
 *   arrangement is right for it. Two answers with the same count and the same scope announce
 *   nothing, because the text does not change. Rows already given stay while it loads. The line
 *   is only shown when loading or empty and is visually hidden otherwise.
 * - **`cap` has no default.** The two sources chose different caps, which is why it is a prop;
 *   without it the count reads in full, and with it an unread count above `cap` reads `cap+`.
 * - **The foot line says how many more are unread.** When `unreadCount` is larger than the
 *   unread rows listed and at least one is listed, the panel ends with "Showing the latest unread: 8
 *   of 30." (`notificationsShowing`; `notificationsShowingOne` for one row), not live, and the
 *   `see-all` content after it, such as a link to every notification. Without `unreadCount`, or
 *   with no unread row listed, there is no foot. It assumes `items` is the latest-first window of
 *   the unread: under a filter that narrows the list, "latest" is the page's claim to keep true.
 * - **The panel fits a phone.** Below the `sm` breakpoint it is the viewport less 8px a side and
 *   no taller than the room the engine reports, and it keeps 8px from each screen edge
 *   (`collision-padding`), on every bell (owner decision O15).
 * - **The row slot is how a row gets its content.** `Notification` carries only `id` and
 *   `readAt`, so the family has nothing of its own to show: without the slot a row draws nothing
 *   visible, and development warns.
 * - The bell and the row actions' glyphs are slots (`bell`, `check`, `unread`, `dismiss`) with
 *   drawn defaults (decision 0013), and the row is a slot (`row`) because the sources show
 *   different things in it.
 *
 * COPY comes from the label contract (`notificationsName`, `notificationsNameUnread`,
 * `notificationsReadAll`, `notificationsReadOne`, `notificationsUnreadOne`,
 * `notificationsDismissOne`, `notificationsEmpty`, `notificationsLoading`, `notificationsCount`,
 * `notificationsError`, `notificationsRetry`). The props `label`, `readAllLabel`, `readOneLabel`,
 * `emptyLabel`, `loadingLabel`, `errorLabel` and `retryLabel` override ONE instance over the registry value and never replace the registry;
 * `label` replaces the trigger's whole accessible name, count included.
 *
 * THE SHELL KEEPS ITS OWN STATE ATTRIBUTES: the popover shell takes `aria-expanded`,
 * `aria-controls` and `data-state` off the trigger, so a value of yours for one of them never
 * reaches the bell.
 *
 * ATTRIBUTES go to the trigger, where the person finds the control: `class`, `id`, `data-*` and
 * `aria-*` land on the bell button, and `class` merges with its own through `cn`. The panel is
 * not reachable by `class` (it is portalled and exists only while open), and the family draws
 * its own. This is the split `FilterCheckMenu` and `IconPicker` make.
 *
 * FOCUS RING ON THE PRESSED CHIP. The chip's ring is inset (the panel is `p-0`, so an outset
 * ring would clip at the panel's edge) and an inset ring is drawn ON the chip's fill. On the
 * pressed chip the fill is `--primary`, and `--ring` is the same colour as `--primary` in five of
 * the six theme and mode pairs, so the pressed chip names `focus-visible:ring-primary-foreground`,
 * the pair this system gates at 4.5 for the chip's own label (see `CLAUDE.md`, "The first kind").
 * A chip that is current is where focus lands first, so it is the one that must show it.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /**
             * The notifications to list, in order; the unread count on the trigger is taken from them.
             */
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
             * How high the trigger's count may read: above it the count reads `cap+`. Without it the
             * count reads in full.
             */
            cap?: number;
            /**
             * The unread count, where the application knows more than the `items` it handed over
             * (a server's total). Without it, or `null`, the count is the unread items among `items`.
             */
            unreadCount?: number | null;
            /** The caller is fetching: the panel says so in place of the list. */
            loading?: boolean;
            /** Replaces the trigger's whole accessible name for this instance. */
            label?: string;
            /** The mark-all button's text; the contract's wording when not given. */
            readAllLabel?: string;
            /**
             * The accessible name of a row's mark-read button; the contract's wording when not given.
             */
            readOneLabel?: string;
            /** Shown when there is nothing to list; the contract's wording when not given. */
            emptyLabel?: string;
            /** Shown while `loading`; the contract's wording when not given. */
            loadingLabel?: string;
            /** A read row draws a button that marks it unread again, in the place of mark-read. */
            unreadable?: boolean;
            /** Every row draws a button after its actions that dismisses it. */
            dismissible?: boolean;
            /** Loading failed: the status line says so, and "Try again" follows it for a `retry` listener. */
            error?: boolean;
            /** The error line's text; the contract's wording when not given. */
            errorLabel?: string;
            /** The retry button's text; the contract's wording when not given. */
            retryLabel?: string;
            /** Takes the mark-all button away, so the `head-action` content can stand in its place. */
            hideReadAll?: boolean;
            /** Names the `after` content: it is then a section under a small heading with this text. */
            afterLabel?: string;
            /**
             * Something unread elsewhere: a non-empty text draws a dot on the bell and joins the
             * bell's accessible name after the count's part.
             */
            marker?: string;
        } & /* @vue-ignore */ PlainButtonPassThrough
    >(),
    {
        cap: undefined,
        unreadCount: undefined,
        loading: false,
        label: undefined,
        readAllLabel: undefined,
        readOneLabel: undefined,
        emptyLabel: undefined,
        loadingLabel: undefined,
        unreadable: false,
        dismissible: false,
        error: false,
        errorLabel: undefined,
        retryLabel: undefined,
        hideReadAll: false,
        afterLabel: undefined,
        marker: undefined,
    },
);

const emit = defineEmits<{
    /**
     * A ROW was opened: emitted with the item's id. Not the panel's open state, see `update:open`.
     */
    (e: 'open', id: string): void;
    /** A row was marked read, by opening it while unread or by its own button. */
    (e: 'read', id: string): void;
    /** A read row was marked unread by its own button (with `unreadable`). */
    (e: 'unread', id: string): void;
    /** A row's dismiss button was pressed (with `dismissible`): the consumer removes it. */
    (e: 'dismiss', id: string): void;
    /** The mark-all button was pressed. */
    (e: 'read-all'): void;
    /** A chip was pressed: emitted with its key. */
    (e: 'filter', key: string): void;
    /** "Try again" was pressed, after the error line. Drawn only for a listener. */
    (e: 'retry'): void;
}>();

defineSlots<{
    /** What a row shows. Without it a row draws nothing visible, and development warns. */
    row?: (props: { item: Notification }) => unknown;
    /** The bell glyph. Defaults to the package's own bell. */
    bell?: () => unknown;
    /** The mark-one-read glyph. Defaults to the package's own tick. */
    check?: () => unknown;
    /** The mark-one-unread glyph. Defaults to the package's own envelope with a dot. */
    unread?: () => unknown;
    /** The dismiss glyph. Defaults to the package's own cross. */
    dismiss?: () => unknown;
    /** After the foot line's sentence: a way to every notification, such as a "See all" link. */
    'see-all'?: () => unknown;
    /** The region under an open `expandable` row: the caller's content, not a button. */
    details?: (props: { item: Notification }) => unknown;
    /** The glyph after an `expandable` row's content. Defaults to the package's own chevron. */
    chevron?: () => unknown;
    /** The end of the panel, under a rule, after the foot line, in every state. */
    after?: () => unknown;
    /** The head's own action, after the mark-all button. The family gives it no look. */
    'head-action'?: () => unknown;
}>();

const labels = useFamilyLabels(NOTIFICATION_LIST_LABELS);
const slots = useSlots();
const attrs = useAttrs();
const uid = useId();
const listened = useListened();

/** Whether the panel is open, as `v-model:open`. */
const open = defineModel<boolean>('open', { default: false });

/** The ids of the `expandable` rows that are open, as `v-model:expanded`. */
const expanded = defineModel<string[]>('expanded', { default: () => [] });

// A plain function, not a `computed`: enumerating `useAttrs()` depends on the values of the
// attributes present when it runs and not on the key set, so a computed would never see a consumer
// add one later. Measured on Vue 3.5.46, identical in the development and the production build.
function triggerAttrs(): Record<string, unknown> {
    return Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'class'));
}

/** The unread items among `items`, or the application's own count when it gives one. */
const unread = computed(() => {
    const given = props.unreadCount ?? undefined;
    if (given === undefined) return props.items.filter((item) => item.readAt === null).length;
    return Number.isFinite(given) ? Math.max(0, Math.floor(given)) : 0;
});
watch(
    () => props.unreadCount,
    (given) => {
        if (
            given !== undefined &&
            given !== null &&
            !Number.isFinite(given) &&
            process.env.NODE_ENV !== 'production'
        ) {
            console.warn(
                'Warning: `NotificationList` was given an `unreadCount` that is not a finite number; it reads as 0.',
            );
        }
    },
    { immediate: true },
);

const shown = computed(() =>
    props.cap !== undefined && unread.value > props.cap ? `${props.cap}+` : String(unread.value),
);

/** The marker's text when it is one: an empty or blank text draws nothing. */
const markerText = computed(() =>
    props.marker !== undefined && props.marker.trim() !== '' ? props.marker.trim() : undefined,
);

const name = computed(() => {
    const base =
        props.label ??
        (unread.value > 0
            ? formatLabel(labels.value.notificationsNameUnread, { count: unread.value })
            : labels.value.notificationsName);
    return markerText.value === undefined ? base : `${base}, ${markerText.value}`;
});

const readAllText = computed(() => props.readAllLabel ?? labels.value.notificationsReadAll);
const readOneText = computed(() => props.readOneLabel ?? labels.value.notificationsReadOne);
const unreadOneText = computed(() => labels.value.notificationsUnreadOne);
const dismissOneText = computed(() => labels.value.notificationsDismissOne);

/**
 * The look of a row's action buttons: mark read, mark unread and dismiss. With `unreadable` the two
 * marks are ONE button that changes with the row, so focus stays on it while `readAt` flips.
 */
const ROW_ACTION_CLASS =
    'text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:ring-ring px-3 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset';

/** The mark-all button's look, drawn in the head or beside the head's own action. */
const READ_ALL_CLASS =
    'text-primary hover:bg-accent focus-visible:ring-ring rounded-md px-2 py-1 text-xs font-medium outline-none focus-visible:ring-2 focus-visible:ring-inset';

/**
 * The mark-all button as a render function, so the template draws it in two places (bare in the
 * head, or beside the head's own action) from one description.
 */
const ReadAllButton = () =>
    h(
        'button',
        {
            type: 'button',
            'data-testid': 'notification-read-all',
            class: READ_ALL_CLASS,
            onClick: () => emit('read-all'),
        },
        readAllText.value,
    );

const state = computed<'loading' | 'error' | 'empty' | 'ready'>(() =>
    props.loading
        ? 'loading'
        : props.error
          ? 'error'
          : props.items.length === 0
            ? 'empty'
            : 'ready',
);

const statusText = computed(() => {
    if (state.value === 'loading') {
        return props.loadingLabel ?? labels.value.notificationsLoading;
    }
    if (state.value === 'error') {
        return props.errorLabel ?? labels.value.notificationsError;
    }
    if (state.value === 'empty') {
        return props.emptyLabel ?? labels.value.notificationsEmpty;
    }
    return formatLabel(labels.value.notificationsCount, { count: props.items.length });
});

/**
 * The foot line, when the application's `unreadCount` is larger than the unread rows listed: the
 * panel then says how many of how many it shows. Not live: it is read with the panel.
 */
const footParts = computed<string[]>(() => {
    const given = props.unreadCount;
    if (given === undefined || given === null) return [];
    if (state.value === 'loading' || state.value === 'error') return [];
    const listed = props.items.filter((item) => item.readAt === null).length;
    if (listed === 0 || unread.value <= listed) return [];
    const text =
        listed === 1 ? labels.value.notificationsShowingOne : labels.value.notificationsShowing;
    return [formatLabel(text, { shown: listed, total: unread.value })];
});

// By position, never by the consumer's id: an id may hold whitespace, which would split an
// `aria-describedby` token list, and two ids can differ only by it.
const openId = (index: number): string => `${uid}-open-${index}`;
const detailsId = (index: number): string => `${uid}-details-${index}`;
const afterId = `${uid}-after`;

// The optional parts below are each a `v-for` over a list of zero or one, never a `v-if`: a
// `v-if` leaves a placeholder comment, and a list without them draws the markup it drew before
// they existed. Plain functions, read at render, because slots and listeners are not reactive.

/** The retry button's text while the error line shows and someone listens for `retry`. */
const retries = (): string[] =>
    state.value === 'error' && listened('onRetry')
        ? [props.retryLabel ?? labels.value.notificationsRetry]
        : [];
/** The head's own action: one wrapper around the mark-all button and the action. */
const headEnds = (): string[] => (hasContent(slots['head-action']) ? ['end'] : []);
/** The mark-all button inside that wrapper, unless `hideReadAll`. */
const wrappedReadAll = (): string[] => (props.hideReadAll ? [] : ['read-all']);
/** The mark-all button as today, straight in the head, when there is no action. */
const bareReadAll = (): string[] =>
    !hasContent(slots['head-action']) && !props.hideReadAll ? ['read-all'] : [];
/** The section after the list, while the caller gives one that renders something. */
const afters = (): string[] => (hasContent(slots.after) ? ['after'] : []);
/** Its heading, with `afterLabel`. */
const afterHeadings = (): string[] => (props.afterLabel ? [props.afterLabel] : []);

/** Whether a row opens in place and is open now; an id that names no such row is ignored. */
const isOpen = (item: Notification): boolean =>
    item.expandable === true && expanded.value.includes(item.id);
/** The chevron of an `expandable` row, with whether that row is open. */
const chevrons = (item: Notification): { id: string; open: boolean }[] =>
    item.expandable === true ? [{ id: item.id, open: isOpen(item) }] : [];
/** The region of an open row. */
const regions = (item: Notification): string[] => (isOpen(item) ? [item.id] : []);

const rowMissing = computed(() => slots.row === undefined && props.items.length > 0);
watch(
    rowMissing,
    (missing) => {
        if (missing && process.env.NODE_ENV !== 'production') {
            console.warn(
                'Warning: `NotificationList` draws nothing for a row without a `row` slot, ' +
                    'because a notification carries only an id and a read time. ' +
                    'Give it a `row` slot.',
            );
        }
    },
    { immediate: true },
);

/**
 * The row's id while it draws a dismiss button, else nothing. The button is a `v-for` over this
 * rather than a `v-if`, so a list without `dismissible` draws no placeholder comment and its
 * markup stays what it was before the button existed.
 */
const dismissed = (item: Notification): string[] => (props.dismissible ? [item.id] : []);

// FOCUS WHEN THE RETRY BUTTON LEAVES. A press usually sets `loading`, which takes the button away
// with focus on it; focus then goes to the panel, as it does when the last row leaves. Read before
// the re-render, while the button is still drawn; focus that is elsewhere is not moved.
watch(
    state,
    (now) => {
        const active = document.activeElement;
        if (now === 'error' || active?.getAttribute('data-slot') !== 'notification-retry') return;
        const shell = active.closest<HTMLElement>('[data-slot="popover-panel"]');
        void nextTick(() => {
            if (!active.isConnected) shell?.focus();
        });
    },
    { flush: 'pre' },
);

// FOCUS WHEN A ROW LEAVES. Read before the list re-renders (`flush: 'pre'`), while the focused
// row is still in the DOM; moved after it, once the row is gone.
const list = ref<HTMLUListElement | null>(null);
watch(
    () => props.items.map((item) => item.id),
    (ids, before) => {
        const ul = list.value;
        const active = document.activeElement;
        if (ul === null || active === null || !ul.contains(active)) return;
        const row = active.closest('[data-slot="notification-row"]');
        const index = row === null ? -1 : Array.prototype.indexOf.call(ul.children, row);
        const left = before[index];
        if (left === undefined || ids.includes(left)) return;
        const kept = new Set(ids);
        const target =
            before.slice(index + 1).find((id) => kept.has(id)) ??
            before
                .slice(0, index)
                .reverse()
                .find((id) => kept.has(id));
        const shell = ul.closest<HTMLElement>('[data-slot="popover-panel"]');
        void nextTick(() => {
            const at = target === undefined ? -1 : ids.indexOf(target);
            const button = list.value?.children[at]?.querySelector('button');
            (button ?? shell)?.focus();
        });
    },
    { flush: 'pre' },
);

/** An `expandable` row opens or shuts in place; any other row is opened. */
function pressRow(item: Notification): void {
    if (item.expandable !== true) {
        openRow(item);
        return;
    }
    if (isOpen(item)) {
        expanded.value = expanded.value.filter((id) => id !== item.id);
        return;
    }
    expanded.value = [...expanded.value, item.id];
    if (item.readAt === null) {
        emit('read', item.id);
    }
}

function openRow(item: Notification): void {
    emit('open', item.id);
    if (item.readAt === null) {
        emit('read', item.id);
    }
}
</script>

<template>
    <PopoverPanel
        v-model:open="open"
        align="end"
        :collision-padding="8"
        class="w-96 p-0 max-sm:w-[calc(100vw-16px)] max-sm:max-h-(--reka-popover-content-available-height)"
    >
        <template #trigger>
            <button
                type="button"
                data-slot="notification-list-trigger"
                v-bind="triggerAttrs()"
                :aria-label="name"
                :class="
                    cn(
                        'text-foreground hover:bg-accent focus-visible:ring-ring relative inline-flex size-9 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-background',
                        attrs.class as string | undefined,
                    )
                "
            >
                <slot name="bell"><BellIcon class="size-5" /></slot>
                <Badge
                    v-if="unread > 0"
                    tone="teal"
                    class="absolute -top-1 -right-1 min-w-5 justify-center px-1"
                >
                    {{ shown }}
                </Badge>
                <span
                    v-for="text in markerText === undefined ? [] : [markerText]"
                    :key="text"
                    aria-hidden="true"
                    data-slot="notification-list-marker"
                    class="bg-primary ring-background absolute bottom-0.75 left-0.75 size-2 rounded-full ring-2"
                />
            </button>
        </template>
        <template #panel>
            <div class="flex items-center justify-between gap-2 border-b border-border p-2">
                <div class="flex flex-wrap gap-1">
                    <button
                        v-for="filter in filters"
                        :key="filter.key"
                        type="button"
                        data-slot="notification-chip"
                        :data-testid="`notification-filter-${filter.key}`"
                        :aria-pressed="activeFilter === filter.key ? 'true' : 'false'"
                        :class="
                            cn(
                                'hover:bg-accent focus-visible:ring-ring inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 text-xs outline-none focus-visible:ring-2 focus-visible:ring-inset',
                                activeFilter === filter.key &&
                                    'bg-primary text-primary-foreground border-primary focus-visible:ring-primary-foreground font-semibold hover:bg-primary',
                            )
                        "
                        @click="emit('filter', filter.key)"
                    >
                        {{ filter.label }}
                        <span
                            v-if="filter.count !== undefined"
                            data-slot="notification-chip-count"
                            class="tabular-nums"
                        >
                            {{ filter.count }}
                        </span>
                    </button>
                </div>
                <div
                    v-for="end in headEnds()"
                    :key="end"
                    class="flex flex-wrap items-center justify-end gap-1"
                >
                    <ReadAllButton v-for="part in wrappedReadAll()" :key="part" />
                    <slot name="head-action" />
                </div>
                <ReadAllButton v-for="part in bareReadAll()" :key="part" />
            </div>

            <p
                role="status"
                data-testid="notification-status"
                :data-state="state"
                :class="
                    state === 'ready'
                        ? 'sr-only'
                        : state === 'error'
                          ? 'text-destructive px-3 py-5 text-center text-sm'
                          : 'text-muted-foreground px-3 py-5 text-center text-sm'
                "
            >
                {{ statusText
                }}<button
                    v-for="text in retries()"
                    :key="text"
                    type="button"
                    data-slot="notification-retry"
                    data-testid="notification-retry"
                    class="text-primary focus-visible:ring-ring ms-1 rounded-sm px-0.5 font-semibold underline-offset-[3px] outline-none hover:underline focus-visible:ring-2 focus-visible:ring-inset"
                    @click="emit('retry')"
                >
                    {{ text }}
                </button>
            </p>

            <ul v-if="items.length > 0" ref="list" class="m-0 list-none p-0">
                <li
                    v-for="(item, index) in items"
                    :key="item.id"
                    data-slot="notification-row"
                    :data-unread="item.readAt === null ? 'true' : 'false'"
                    :class="
                        cn(
                            'border-border flex items-stretch border-b last:border-b-0',
                            item.expandable === true && 'flex-wrap',
                        )
                    "
                >
                    <button
                        :id="openId(index)"
                        type="button"
                        :data-testid="`notification-open-${item.id}`"
                        :aria-expanded="
                            item.expandable === true ? (isOpen(item) ? 'true' : 'false') : undefined
                        "
                        :aria-controls="isOpen(item) ? detailsId(index) : undefined"
                        class="hover:bg-accent focus-visible:ring-ring flex min-w-0 flex-1 items-start gap-2 px-3 py-2 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-inset"
                        @click="pressRow(item)"
                    >
                        <span
                            aria-hidden="true"
                            :class="
                                cn(
                                    'mt-1.5 size-2 shrink-0 rounded-full',
                                    item.readAt === null ? 'bg-primary' : 'bg-transparent',
                                )
                            "
                        />
                        <span class="min-w-0 flex-1">
                            <slot name="row" :item="item" />
                        </span>
                        <span
                            v-for="chevron in chevrons(item)"
                            :key="chevron.id"
                            aria-hidden="true"
                            data-slot="notification-chevron"
                            :class="
                                cn(
                                    'text-muted-foreground mt-0.5 inline-flex shrink-0 transition-transform',
                                    chevron.open && 'rotate-180',
                                )
                            "
                        >
                            <slot name="chevron"><ChevronDownIcon class="size-4" /></slot>
                        </span>
                    </button>
                    <button
                        v-if="item.readAt === null || unreadable"
                        type="button"
                        :data-testid="`notification-${item.readAt === null ? 'read' : 'unread'}-item-${item.id}`"
                        :aria-label="item.readAt === null ? readOneText : unreadOneText"
                        :aria-describedby="openId(index)"
                        :title="item.readAt === null ? readOneText : unreadOneText"
                        :class="ROW_ACTION_CLASS"
                        @click="
                            item.readAt === null ? emit('read', item.id) : emit('unread', item.id)
                        "
                    >
                        <slot v-if="item.readAt === null" name="check"
                            ><CheckIcon class="size-3.5"
                        /></slot>
                        <slot v-else name="unread"><MailDotIcon class="size-3.5" /></slot>
                    </button>
                    <button
                        v-for="id in dismissed(item)"
                        :key="id"
                        type="button"
                        :data-testid="`notification-dismiss-item-${id}`"
                        :aria-label="dismissOneText"
                        :aria-describedby="openId(index)"
                        :title="dismissOneText"
                        :class="ROW_ACTION_CLASS"
                        @click="emit('dismiss', id)"
                    >
                        <slot name="dismiss"><XIcon class="size-3.5" /></slot>
                    </button>
                    <div
                        v-for="id in regions(item)"
                        :id="detailsId(index)"
                        :key="id"
                        role="region"
                        :aria-labelledby="openId(index)"
                        data-slot="notification-details"
                        :data-testid="`notification-details-${id}`"
                        class="basis-full pe-3 pb-2.5 ps-7"
                    >
                        <slot name="details" :item="item" />
                    </div>
                </li>
            </ul>
            <p
                v-for="sentence in footParts"
                :key="sentence"
                data-testid="notification-foot"
                class="border-border text-muted-foreground border-t px-3 py-2.5 text-center text-[12.5px]"
            >
                {{ sentence
                }}<span v-if="slots['see-all']" class="ms-1"><slot name="see-all" /></span>
            </p>
            <component
                :is="afterLabel ? 'section' : 'div'"
                v-for="part in afters()"
                :key="part"
                data-slot="notification-list-after"
                :aria-labelledby="afterLabel ? afterId : undefined"
                class="border-border border-t py-1"
            >
                <h3
                    v-for="heading in afterHeadings()"
                    :id="afterId"
                    :key="heading"
                    class="text-muted-foreground px-3 pt-2 pb-1 text-xs font-semibold"
                >
                    {{ heading }}
                </h3>
                <slot name="after" />
            </component>
        </template>
    </PopoverPanel>
</template>

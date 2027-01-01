<script setup lang="ts" generic="T">
import {
    REPEATABLE_ROWS_LABELS,
    carryEscapeGuard,
    carryPlaceOf,
    carryPlaceOfTarget,
    dragCopyOf,
    formatLabel,
    isHeldCarryKey,
    moveItem,
    placeCarried,
    reconcileDrafts,
    reorderKeyAction,
    reorderTarget,
    sameRow,
    type CarryPlace,
    type DragTarget,
    type ReorderKey,
} from '@noix-dev/brix-core';
import {
    computed,
    nextTick,
    onBeforeUnmount,
    ref,
    shallowRef,
    useAttrs,
    useId,
    useSlots,
    watch,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { usePointerDrag } from '../../lib/pointerDrag';
import { Button } from '../button';
import type { ElementPassThrough } from '../../lib/passThrough';
import { ChevronDownIcon, ChevronUpIcon, GripVerticalIcon, PlusIcon, Trash2Icon } from '../icon';
import { Label } from '../label';
import { SegmentedChoice } from '../segmented-choice';
import { Textarea } from '../textarea';
import {
    RR_CELLS,
    RR_CONTAINER,
    RR_COPY,
    RR_COPY_GRIP,
    RR_COPY_STACKED,
    RR_ADD,
    RR_ADD_BUTTON,
    RR_COUNT,
    RR_DETAILS,
    RR_DRAGGING,
    RR_DROP,
    RR_DROP_EDGE,
    RR_EMPTY,
    RR_ERROR,
    RR_ERROR_LINE,
    RR_FOOT,
    RR_GRID,
    RR_HANDLE,
    RR_HEAD,
    RR_ICON,
    RR_LABEL,
    RR_LABEL_DISABLED,
    RR_MOVE,
    RR_ROOT,
    RR_ROW_GHOST,
    RR_ROW_LINE,
    RR_TEXT,
    RR_TEXT_ERROR,
    RR_TOP,
    RR_TOP_LABELLED,
    RR_TOP_SWITCH,
    RR_TRACK,
    rowsStack,
} from './repeatableRowsClasses';
import type { RepeatableRowsField, RowErrors } from './types';
import type { RepeatableRowsProps } from './props';

/**
 * Rows a person adds and removes, each drawn by the caller in the `row` slot on one grid with the
 * columns' hidden headings. `field(key)` gives the attributes a column's control binds: its id,
 * its name ("Part, row 2"), and while `validate` reports one, `aria-invalid` and the message it
 * is described by. Add focuses the new row's first control; remove moves the focus to the row
 * that took the removed one's place, else the row above, else the add button; both are announced.
 *
 * A row whose controls are all empty (`isEmpty`) stays on screen and out of the value unless
 * `keepEmpty`. The value is the truth: the rows show what the caller holds, so a caller that caps
 * or refuses a change shows its own value at once. A value the rows already draw (an echo, copied
 * or not) changes nothing, and keeps every key, the focus and an empty row; any other is
 * reconciled (core's `reconcileDrafts`), which only decides the keys that survive: by position
 * for as many rows, by content for rows added or removed, where an empty row goes and its focus
 * moves to the add button. A caller that echoes late therefore resets what was typed since, as
 * any controlled field does. A change the caller makes to its own array in place is drawn too.
 *
 * `min` and `max` disable the remove and the add buttons. `reorder` draws a handle before each
 * row with the sortable list's keyboard, words and instruction line; the carry belongs to the
 * row's key, a held Space or Enter acts once, and while a row is carried an Escape from anywhere
 * in the rows, a field included, puts it back. A pointer drags a row by the handle as the sortable
 * list does (core's `createPointerDrag`, ADR 0028): the row stays as a ghost at 40%, an inert copy
 * follows the pointer, a 2px `--primary` line in the gap marks where it lands, and the drop, its
 * words and its focus are the keyboard's; Escape puts it back and is consumed. The copy is a
 * picture of the row's cells (core's `dragCopyOf`), so the row is never drawn a second time; a
 * pointer's place is said once it rests there 300 ms, and `disabled` ends any carry, emitting
 * nothing. `moveButtons` draws a move-up and a move-down button before each row's remove button,
 * the sortable list's pair: a press moves the row one place, says its new position and keeps the
 * focus on the same button, or on its twin at an end. With both `parse` and `format`, a switch
 * offers a text view, whose text is kept while it does not parse and locks the rows view; without
 * `label` the switch and the text take the field's `aria-labelledby`.
 *
 * The `details` slot draws a line under a row's cells, as wide as its columns, with the `row`
 * slot's props; `field(key, label)` names a control there that is not a column, and its messages
 * are drawn under the line. `errors` shows the messages a server gave, by the row's index in the
 * value (or by `rowKey`), drawn and wired as `validate`'s are, each until its row changes; a move
 * keeps it with its row, and `validate`'s message for the same field wins. A new `errors` object
 * shows its messages again, the same object does not: hold it in state, because an object literal
 * built on every render shows every message again on every render.
 *
 * `view` holds the view and `defaultView` starts it; `update:view` says a view a person chose, never one the
 * caller set. A text that cannot be read is never dropped and never becomes rows: `defaultText`
 * hands one over from the start (nothing is emitted for it), and while the caller shows the rows over it
 * the text is kept, however the rows change, and is there with its message when the text view comes
 * back. Reading it then replaces the rows, as any text does.
 *
 * `canRemove` locks single rows: `false` disables a row's remove button, and a text disables it with
 * that reason (`Button`'s `disabledReason`: focusable, described, refused), also while `min` holds
 * every row. A locked row is never removed or announced by a button or a key. The text
 * view is the exception, and says nothing of its own: a locked row deleted from the text leaves the
 * value like any other, because text names no row, so the caller checks the value it is given, or
 * refuses the text in `parse`, whose message is shown while the text is kept.
 *
 * `addLabel` is the add button's text and `itemLabel` the list's own word for a row, in what is
 * announced as one is added or removed and in a row's default name; a blank one is none. The names
 * of the buttons and the fields keep the label contract's "row".
 *
 * `showLabel` draws `label` at the start of the line the view switch ends, over the rows, the empty
 * state and the text alike. It is no heading element, because the field cannot know the page's
 * levels, and it names the group unless the caller's `aria-labelledby` does.
 *
 * `stackBelow` stacks a row's fields while the field is narrower than that breakpoint, in a phone's
 * page and in a narrow panel alike; `DetailLayout`'s prop of the same name asks the window. It is
 * decided in CSS, so nothing changes on the first frame. The `row` slot then has to draw exactly one
 * element per column, in the columns' order, as the wide row's grid already takes them: the field
 * cannot wrap a control it does not draw, so it puts the labels and the messages on lines of their
 * own and the elements fall into the lines between. A second element would push every later one
 * under the wrong label; a column with nothing to show draws an empty element. The labels and the
 * row's number are for the eye only, because each field and each row already has that name.
 */
const props = withDefaults(
    defineProps<RepeatableRowsProps<T> & /* @vue-ignore */ ElementPassThrough>(),
    {
        min: undefined,
        max: undefined,
        rowLabel: undefined,
        validate: undefined,
        isEmpty: undefined,
        keepEmpty: false,
        reorder: false,
        moveButtons: false,
        canRemove: undefined,
        parse: undefined,
        format: undefined,
        view: undefined,
        defaultView: undefined,
        defaultText: undefined,
        label: undefined,
        emptyText: undefined,
        stackBelow: undefined,
        addLabel: undefined,
        itemLabel: undefined,
        disabled: false,
        errors: undefined,
        rowKey: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The rows after every change, without the empty ones unless `keepEmpty`. */
    (e: 'update:modelValue', rows: T[]): void;
    /** The view a person chose, before it is shown while the caller holds `view`. */
    (e: 'update:view', view: 'rows' | 'text'): void;
}>();

defineSlots<{
    /** A row's controls, one per column, in the columns' order. */
    row?(props: {
        row: T;
        index: number;
        update: (next: T) => void;
        field: (key: string, label?: string) => RepeatableRowsField;
    }): unknown;
    /** A line under the row's cells, as wide as its columns: anything the row needs below them. */
    details?(props: {
        row: T;
        index: number;
        update: (next: T) => void;
        field: (key: string, label?: string) => RepeatableRowsField;
    }): unknown;
}>();
const slots = useSlots();

const labels = useFamilyLabels(REPEATABLE_ROWS_LABELS);
const uid = useId();
const root = ref<HTMLElement | null>(null);

type Draft = { key: number; value: T };
let nextKey = 0;
const newKey = () => nextKey++;
const seed = (rows: readonly T[]): Draft[] => rows.map((value) => ({ key: newKey(), value }));
const keyOf = (draft: Draft) => String(draft.key);
const inValue = (row: T) => props.keepEmpty || !(props.isEmpty?.(row) ?? false);
const valueOf = (list: readonly Draft[]) => list.map((draft) => draft.value).filter(inValue);

const attrs = useAttrs();
const drafts = shallowRef<Draft[]>(seed(props.modelValue));
const sameRows = (a: readonly T[], b: readonly T[]) =>
    a.length === b.length && a.every((row, index) => sameRow(row, b[index]));
/** Whether the rows on screen already draw `value`, with or without their empty rows. */
const draws = (list: readonly Draft[], value: readonly T[]) =>
    sameRows(valueOf(list), value) ||
    sameRows(
        list.map((draft) => draft.value),
        value,
    );

/**
 * The value is the truth: the rows show what the caller holds. A value they already draw changes
 * nothing; any other is reconciled (core's `reconcileDrafts`), which only decides the keys that
 * survive. A focus whose row went with it goes to the add button.
 */
function follow(value: readonly T[]): void {
    if (draws(drafts.value, value)) return;
    const next = reconcileDrafts(drafts.value, value, inValue, newKey);
    const focused = document.activeElement?.closest<HTMLElement>(
        '[data-slot="repeatable-rows-row"]',
    );
    const lost =
        focused != null &&
        root.value?.contains(focused) === true &&
        !next.some((draft) => String(draft.key) === focused.dataset.row);
    drafts.value = next;
    // The caller changed the rows while the text view is shown: the text follows them.
    if (view.value === 'text' && textError.value === null) {
        text.value = props.format!(valueOf(next));
    }
    if (lost) {
        void nextTick(() => {
            if (document.activeElement === document.body) addButton()?.focus();
        });
    }
}
// Read element by element, so a parent's `push` or `splice` on its own array is seen as well.
watch(() => props.modelValue.slice(), follow);

function commit(list: Draft[]): void {
    drafts.value = list;
    emit('update:modelValue', valueOf(list));
    // Once the caller has answered: a value it capped, refused or has not given yet is shown.
    void nextTick(() => follow(props.modelValue));
}

/**
 * The row being carried by its handle: its key, its name and where it started, and where it is
 * now, told by its neighbours (core's `CarryPlace`), so a value the caller reconciles keeps it.
 */
const carry = shallowRef<{
    key: number;
    label: string;
    from: number;
    place: CarryPlace;
    /** By the keys (the rows show the preview order) or by a pointer (they stay, a line shows). */
    by: 'key' | 'pointer';
} | null>(null);
const carried = computed(() => {
    const current = carry.value;
    if (current === null) return null;
    return drafts.value.find((draft) => draft.key === current.key) ?? null;
});
/** The order the carry would drop, from the drafts as they are. */
const placed = computed(() => {
    const current = carry.value;
    const draft = carried.value;
    if (current === null || draft === null) return drafts.value;
    return placeCarried(
        drafts.value.filter((entry) => entry.key !== current.key),
        draft,
        current.place,
        keyOf,
    );
});
/** The rows: the keyboard's preview order, or, while a pointer drags, the drafts where they are. */
const shown = computed(() => (carry.value?.by === 'pointer' ? drafts.value : placed.value));
// The carried row leaving the drafts ends the carry, and says so.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        const current = carry.value;
        if (!gone || current === null) return;
        carry.value = null;
        if (current.by === 'pointer') drag.cancel();
        say(formatLabel(labels.value.sortableListRemoved, { label: current.label }));
    },
);

const ownErrors = computed(() => props.validate?.(shown.value.map((draft) => draft.value)) ?? []);

/**
 * The server's messages, by draft key, with the row's value when they were given: an entry is
 * shown while its row still holds that value, and dropped for good once it does not.
 */
const serverErrors = shallowRef(new Map<number, { errors: RowErrors; value: T }>());
const serverFor = (draft: Draft) => {
    const entry = serverErrors.value.get(draft.key);
    return entry !== undefined && sameRow(entry.value, draft.value) ? entry.errors : undefined;
};

/** Per row on screen, `validate`'s messages over the server's: the row as it is now wins. */
const rowErrors = computed<(RowErrors | undefined)[]>(() =>
    shown.value.map((draft, index) => {
        const own = ownErrors.value[index];
        const server = serverFor(draft);
        if (server === undefined) return own;
        if (own === undefined) return server;
        const fields = { ...server.fields };
        for (const [key, message] of Object.entries(own.fields ?? {})) {
            if (message !== undefined) fields[key] = message;
        }
        return { row: own.row ?? server.row, fields };
    }),
);

/** The cell columns' lines: the details and their messages span them, not the controls' tracks. */
const cellSpan = computed(() => {
    const first = props.reorder ? 2 : 1;
    return `${first} / ${first + props.columns.length}`;
});
/** A row's messages for keys that are not columns: a details control's. */
function detailErrors(index: number): { key: string; message: string }[] {
    return Object.entries(rowErrors.value[index]?.fields ?? {}).flatMap(([key, message]) =>
        typeof message === 'string' && !props.columns.some((column) => column.key === key)
            ? [{ key, message }]
            : [],
    );
}

const template = computed(() =>
    [
        ...(props.reorder ? [RR_TRACK.handle] : []),
        ...props.columns.map((column) => column.width ?? 'minmax(0,1fr)'),
        ...(props.moveButtons ? [RR_TRACK.move] : []),
        RR_TRACK.remove,
    ].join(' '),
);

const stack = computed(() =>
    props.stackBelow === undefined ? undefined : rowsStack(props.stackBelow),
);
/**
 * The stacked row's lines: the number, three per column (its label, the caller's cell, its
 * message), the details and their messages, the row's message, and the buttons.
 */
const labelLine = (column: number) => 2 + column * 3;
const messageLine = (column: number) => 4 + column * 3;
const detailsLine = computed(() => 2 + props.columns.length * 3);
const buttonsLine = (index: number) => detailsLine.value + 2 + detailErrors(index).length;
/** A part's own line in the stacked row; nothing while the field does not stack. */
const atLine = (line: number) => (stack.value ? { '--rr-line': String(line) } : undefined);
/** The Add button's classes, written once for its two places, under the rows and in the empty state. */
const ADD_SLOT = { class: RR_ADD };
const ADD_BUTTON = { class: RR_ADD_BUTTON };
/** A bare part's class while the field stacks; no attribute, not an empty one, while it does not. */
const stackedClass = (name: 'handle' | 'remove' | 'head') =>
    stack.value ? { class: stack.value[name] } : undefined;
/** Where a part of the row stands: `column` in the wide row, `line` in the stacked one. */
function placeAt(column: string, line: number, wide: Record<string, string> = {}) {
    return stack.value
        ? { '--rr-column': column, '--rr-line': String(line) }
        : { gridColumn: column, ...wide };
}
const rowColumns = computed(() =>
    stack.value ? { '--rr-columns': template.value } : { gridTemplateColumns: template.value },
);

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** How long a pointer rests on one place before that place is said. */
const POINTER_REST_MS = 300;
let restTimer: ReturnType<typeof setTimeout> | undefined;
/** Says a pointer's place once the pointer has rested on it, so a drag across rows is not a queue. */
function sayAtRest(text: string): void {
    clearTimeout(restTimer);
    restTimer = setTimeout(() => say(text), POINTER_REST_MS);
}
const announcement = ref('');
function say(text: string): void {
    // A line said now replaces a pointer's place that has not been said yet.
    clearTimeout(restTimer);
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
const named = (text: string, name: string) => (name ? `${text}: ${name}` : text);
const nameOf = (row: T, index: number) => props.rowLabel?.(row, index) ?? '';
/** The label is drawn; the group is named by it unless the caller's `aria-labelledby` does. */
const labelShown = computed(() => props.showLabel && Boolean(props.label?.trim()));
const namedByLabel = computed(() => labelShown.value && !('aria-labelledby' in attrs));
const addText = computed(() => props.addLabel?.trim() || labels.value.repeatableRowsAdd);
/** One of the label contract's row lines, with the list's own word for a row where it has one. */
function rowLine(line: 'Added' | 'Removed' | 'Row', values: Record<string, number>): string {
    const item = props.itemLabel?.trim();
    return item
        ? formatLabel(labels.value[`repeatableRowsItem${line}`], { ...values, item })
        : formatLabel(labels.value[`repeatableRows${line}`], values);
}

const rowId = (draft: Draft) => `${uid}-row-${draft.key}`;
const fieldId = (draft: Draft, key: string) => `${rowId(draft)}-${key}`;

function fieldError(index: number, key: string): string | true | undefined {
    return rowErrors.value[index]?.fields?.[key];
}

function field(draft: Draft, index: number, key: string, label?: string): RepeatableRowsField {
    const column = props.columns.find((entry) => entry.key === key);
    const own = fieldError(index, key);
    const described = [
        typeof own === 'string' ? `${fieldId(draft, key)}-error` : undefined,
        rowErrors.value[index]?.row ? `${rowId(draft)}-error` : undefined,
    ].filter(Boolean);
    return {
        id: fieldId(draft, key),
        'aria-label': formatLabel(labels.value.repeatableRowsFieldName, {
            column: label ?? column?.label ?? key,
            index: index + 1,
        }),
        ...(own !== undefined ? { 'aria-invalid': 'true' as const } : {}),
        ...(described.length > 0 ? { 'aria-describedby': described.join(' ') } : {}),
    };
}

function update(draft: Draft, next: T): void {
    commit(
        drafts.value.map((entry) => (entry.key === draft.key ? { ...entry, value: next } : entry)),
    );
}

const rowElement = (key: number) =>
    [
        ...(root.value?.querySelectorAll<HTMLElement>('[data-slot="repeatable-rows-row"]') ?? []),
    ].find((row) => row.dataset.row === String(key)) ?? null;
const addButton = () =>
    root.value?.querySelector<HTMLButtonElement>('[data-slot="repeatable-rows-add"] button') ??
    null;
const FOCUSABLE =
    'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';
const firstControl = (key: number) =>
    rowElement(key)?.querySelector<HTMLElement>(
        `[data-slot="repeatable-rows-cells"] :is(${FOCUSABLE})`,
    ) ?? null;

const atMin = computed(() => props.min !== undefined && drafts.value.length <= props.min);
const atMax = computed(() => props.max !== undefined && drafts.value.length >= props.max);

function add(): void {
    if (atMax.value) return;
    cancel(false);
    const draft: Draft = { key: nextKey++, value: props.create() };
    const list = [...drafts.value, draft];
    commit(list);
    say(named(rowLine('Added', { index: list.length }), nameOf(draft.value, list.length - 1)));
    void nextTick(() => firstControl(draft.key)?.focus());
}

/** Whether the caller keeps a row: its reason where it gives one, else `true`. */
function lockOf(row: T, index: number): boolean | string {
    const answer = props.canRemove?.(row, index) ?? true;
    return typeof answer === 'string' && answer.trim() !== '' ? answer : answer !== true;
}
/** Per row on screen, `lockOf`'s answer. */
const locks = computed(() => shown.value.map((draft, index) => lockOf(draft.value, index)));
function lockReason(index: number): string | undefined {
    const lock = locks.value[index];
    return !props.disabled && typeof lock === 'string' ? lock : undefined;
}

function remove(draft: Draft): void {
    if (atMin.value) return;
    const index = drafts.value.findIndex((entry) => entry.key === draft.key);
    if (index < 0) return;
    const removed = drafts.value[index]!;
    // Asked again here, of the row where it really is: the button drew an earlier answer.
    if (lockOf(removed.value, index) !== false) return;
    // A carry ends first, so the row removed is the one the button names.
    cancel(false);
    const list = drafts.value.filter((_, at) => at !== index);
    commit(list);
    say(named(rowLine('Removed', { index: index + 1 }), nameOf(removed.value, index)));
    // The row that took its place, else the row above, else the add button.
    const target = list[index] ?? list[index - 1];
    void nextTick(() => {
        if (target === undefined) {
            addButton()?.focus();
            return;
        }
        const button = rowElement(target.key)?.querySelector<HTMLButtonElement>(
            '[data-slot="repeatable-rows-remove"] button',
        );
        (button && !button.disabled ? button : firstControl(target.key))?.focus();
    });
}

/**
 * A move button's press: a carry ends first, then the row moves one place from where it really
 * is, found by its key (the template's index is the preview's during a carry). The focus stays on
 * the same button of the moved row, or goes to its twin where that one has just become disabled.
 */
function moveBy(draft: Draft, which: 'up' | 'down'): void {
    const carrying = carry.value !== null;
    cancel(false);
    const list = drafts.value;
    const index = list.findIndex((entry) => entry.key === draft.key);
    const key: ReorderKey = which === 'up' ? 'ArrowUp' : 'ArrowDown';
    const target = reorderTarget(
        index,
        key,
        list.map(() => false),
    );
    if (index < 0) return;
    if (target === index) {
        // The cancel put the row back at an end, where the pressed button is now disabled.
        if (carrying) focusMove(draft.key, which);
        return;
    }
    commit(moveItem(list, index, target));
    say(
        formatLabel(labels.value.sortableListMoved, {
            position: target + 1,
            count: list.length,
        }),
    );
    focusMove(draft.key, which);
}

/** Once the rows have rendered: the pressed move button, or its twin where that is disabled. */
function focusMove(key: number, which: 'up' | 'down'): void {
    void nextTick(() => {
        const buttons = [
            ...(rowElement(key)?.querySelectorAll<HTMLButtonElement>(
                '[data-slot="repeatable-rows-move"] button',
            ) ?? []),
        ];
        const own = buttons[which === 'up' ? 0 : 1];
        const twin = buttons[which === 'up' ? 1 : 0];
        (own !== undefined && !own.disabled ? own : twin)?.focus();
    });
}

const moveName = (draft: Draft, index: number, which: 'up' | 'down') =>
    named(
        formatLabel(
            which === 'up'
                ? labels.value.repeatableRowsMoveUp
                : labels.value.repeatableRowsMoveDown,
            { index: index + 1 },
        ),
        nameOf(draft.value, index),
    );

function removeName(draft: Draft, index: number): string {
    const name = nameOf(draft.value, index);
    return name
        ? formatLabel(labels.value.repeatableRowsRemoveNamed, { index: index + 1, label: name })
        : formatLabel(labels.value.repeatableRowsRemove, { index: index + 1 });
}

// The handle: the sortable list's keyboard and words, over the rows.
const carriedName = (draft: Draft, index: number) =>
    nameOf(draft.value, index) || rowLine('Row', { index: index + 1, count: shown.value.length });

const handleOf = (key: number) =>
    rowElement(key)?.querySelector<HTMLElement>('[data-slot="repeatable-rows-handle"] button') ??
    null;
function refocus(key: number): void {
    void nextTick(() => {
        const handle = handleOf(key);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    });
}

function lift(draft: Draft, index: number, by: 'key' | 'pointer' = 'key'): void {
    carry.value = {
        key: draft.key,
        label: carriedName(draft, index),
        from: index,
        place: carryPlaceOf(drafts.value, index, keyOf),
        by,
    };
    say(
        formatLabel(labels.value.sortableListPickedUp, {
            label: carriedName(draft, index),
            position: index + 1,
            count: drafts.value.length,
        }),
    );
}

function drop(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    // The order the carry drops, from the drafts as they are.
    const order = placed.value.slice();
    carry.value = null;
    const at = order.findIndex((draft) => draft.key === current.key);
    if (at < 0) return;
    if (order.some((draft, index) => draft.key !== drafts.value[index]?.key)) {
        commit(order);
    }
    say(
        formatLabel(labels.value.sortableListDropped, {
            label: carriedName(order[at]!, at),
            position: at + 1,
            count: order.length,
        }),
    );
    if (focus) refocus(current.key);
}

function cancel(focus: boolean): void {
    const current = carry.value;
    if (current === null) return;
    carry.value = null;
    // A pointer drag ends with it; the engine's own outcome then finds no carry to end.
    if (current.by === 'pointer') drag.cancel();
    const at = drafts.value.findIndex((draft) => draft.key === current.key);
    say(
        formatLabel(labels.value.sortableListCancelled, {
            label: current.label,
            position: (at >= 0 ? at : current.from) + 1,
            count: drafts.value.length,
        }),
    );
    if (focus) refocus(current.key);
}

function onHandleKeydown(event: KeyboardEvent, draft: Draft, index: number): void {
    // A held Space, Enter or Escape acted on its first keydown; its repeats would toggle the carry.
    if (isHeldCarryKey(event)) {
        event.preventDefault();
        return;
    }
    // While a pointer drags, the keys move nothing; Space and Enter would press the handle.
    if (carry.value?.by === 'pointer') {
        if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
        return;
    }
    const action = reorderKeyAction(event.key, carry.value?.key === draft.key);
    if (action === null) return;
    if (
        action !== 'tab-drop' &&
        action !== 'cancel' &&
        (event.altKey || event.ctrlKey || event.metaKey)
    )
        return;
    if (action === 'lift') {
        event.preventDefault();
        if (carry.value !== null) cancel(false);
        lift(draft, index);
    } else if (action === 'move') {
        event.preventDefault();
        const current = carry.value!;
        const order = shown.value;
        const target = reorderTarget(
            index,
            event.key as ReorderKey,
            order.map(() => false),
        );
        if (target !== index) {
            const next = moveItem(order, index, target);
            carry.value = { ...current, place: carryPlaceOf(next, target, keyOf) };
            refocus(draft.key);
        }
        say(
            formatLabel(labels.value.sortableListMoved, {
                position: target + 1,
                count: order.length,
            }),
        );
    } else if (action === 'drop') {
        event.preventDefault();
        drop(true);
    } else if (action === 'cancel') {
        // Consumed: a dialog around the rows stays open, also while the key is held down.
        event.preventDefault();
        event.stopPropagation();
        guard.holdEscape();
        cancel(true);
    } else {
        drop(false);
    }
}

function onHandleKeyup(event: KeyboardEvent): void {
    if (event.key === ' ') event.preventDefault();
}

/** A press toggles too; one that lifts puts the focus on the handle, as the sortable list does. */
function onHandleClick(event: MouseEvent, draft: Draft, index: number): void {
    if (carry.value?.by === 'pointer') return;
    if (carry.value?.key === draft.key) {
        drop(true);
        return;
    }
    if (carry.value !== null) cancel(false);
    lift(draft, index);
    const handle = event.currentTarget;
    if (handle instanceof HTMLElement && document.activeElement !== handle) handle.focus();
}

function onHandleBlur(draft: Draft): void {
    const current = carry.value;
    if (current?.key !== draft.key) return;
    setTimeout(() => {
        if (carry.value === current && document.activeElement !== handleOf(current.key)) {
            cancel(false);
            keepMoveFocus();
        }
    }, 0);
}

/**
 * A pointer press on a move button focuses it before its click, so the handle's blur ends the
 * carry first, and a row the cancel puts back at an end disables the focused button before the
 * click arrives. The focus stays on that row's move buttons, as `moveBy` keeps it.
 */
function keepMoveFocus(): void {
    const active = document.activeElement;
    const pair = active?.closest<HTMLElement>('[data-slot="repeatable-rows-move"]');
    const row = pair?.closest<HTMLElement>('[data-slot="repeatable-rows-row"]');
    if (pair == null || row == null || !root.value?.contains(row)) return;
    const index = [...pair.querySelectorAll('button')].indexOf(active as HTMLButtonElement);
    if (index < 0) return;
    focusMove(Number(row.dataset.row), index === 0 ? 'up' : 'down');
}

// While a row is carried, an Escape from anywhere inside the rows, a field of a row included,
// ends the carry and is hidden from a dialog around them (core's `carryEscapeGuard`); the next
// Escape is the dialog's.
const guard = carryEscapeGuard(
    () => root.value,
    (event) => {
        const current = carry.value;
        if (current !== null) cancel(event.target === handleOf(current.key));
    },
);
// A pointer drag's Escape is the engine's, taken in the same phase and stopped the same way.
watch(
    () => carry.value?.by === 'key',
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => {
    guard.dispose();
    clearTimeout(restTimer);
});

// A field turned disabled ends a carry, by the keys or by a pointer: nothing is emitted.
watch(
    () => props.disabled,
    (disabled) => {
        if (disabled && carry.value !== null) cancel(false);
    },
);

/** Whether two targets name the same place. */
const sameTarget = (a: DragTarget | null, b: DragTarget | null) =>
    a?.index === b?.index && a?.before === b?.before && a?.container === b?.container;

/** A pointer drag has begun: it picks the row up, as Space does, and the handle takes the focus. */
function pickUpByPointer(id: string, target: DragTarget | null): void {
    const index = drafts.value.findIndex((draft) => keyOf(draft) === id);
    const draft = drafts.value[index];
    if (draft === undefined) return;
    if (carry.value !== null) cancel(false);
    lift(draft, index, 'pointer');
    const handle = handleOf(draft.key);
    if (handle !== null && document.activeElement !== handle) handle.focus();
    // The first move may already be past a neighbour.
    if (target !== null && target.index !== index) followPointer(id, target);
}

/** The carried row's place follows the drop line, said as the keys say a move. */
function followPointer(id: string, target: DragTarget): void {
    const current = carry.value;
    if (current?.by !== 'pointer' || String(current.key) !== id) return;
    const others = drafts.value.filter((draft) => keyOf(draft) !== id);
    carry.value = { ...current, place: carryPlaceOfTarget(others, target, keyOf) };
    sayAtRest(
        formatLabel(labels.value.sortableListMoved, {
            position: target.index + 1,
            count: drafts.value.length,
        }),
    );
}

const drag = usePointerDrag(root, {
    containers: () => {
        const element = root.value;
        if (element === null) return [];
        const rows = shown.value.flatMap((draft) => {
            const row = rowElement(draft.key);
            return row === null ? [] : [{ id: keyOf(draft), element: row }];
        });
        return [{ id: 'rows', element, items: rows }];
    },
    onChange: (state, previous) => {
        if (state.phase !== 'dragging' || state.id === null) return;
        if (previous.phase !== 'dragging') pickUpByPointer(state.id, state.target);
        else if (state.target !== null && !sameTarget(state.target, previous.target)) {
            followPointer(state.id, state.target);
        }
    },
    onDrop: ({ id, to }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || String(current.key) !== id) return;
        const others = drafts.value.filter((draft) => keyOf(draft) !== id);
        carry.value = { ...current, place: carryPlaceOfTarget(others, to, keyOf) };
        drop(true);
    },
    onCancel: ({ id, reason }) => {
        const current = carry.value;
        if (current?.by !== 'pointer' || String(current.key) !== id) return;
        // The Escape is stopped; its repeats are too, as for a carry the keys ended.
        if (reason === 'escape') guard.holdEscape();
        cancel(true);
    },
});

/** A handle's press: a pointer drag, unless the field is disabled. */
function onHandlePointerdown(event: PointerEvent, draft: Draft): void {
    if (!props.disabled) drag.press(event, keyOf(draft));
}

// A parent that changes the rows under a drag moves them: the engine measures them again.
watch(drafts, () => {
    if (drag.state.value.phase === 'dragging') void nextTick(() => drag.remeasure());
});

const pointerDragging = computed(
    () => carry.value?.by === 'pointer' && drag.state.value.phase === 'dragging',
);

/**
 * Where the drop line is drawn: under the row it lands after, or over the first row when it
 * lands first, in the middle of the gap either way.
 */
const dropLine = computed<{ key: number; edge: 'before' | 'after' } | null>(() => {
    const target = drag.state.value.target;
    const current = carry.value;
    if (!pointerDragging.value || target === null || current === null) return null;
    const place = carryPlaceOfTarget(
        drafts.value.filter((draft) => draft.key !== current.key),
        target,
        keyOf,
    );
    if (place.after !== null) return { key: Number(place.after), edge: 'after' };
    return place.before === null ? null : { key: Number(place.before), edge: 'before' };
});

/** The copy under the pointer: the row's rect at the press, moved by the pointer's travel. */
const carriedIndex = computed(() =>
    shown.value.findIndex((draft) => draft.key === carry.value?.key),
);
const copyStyle = computed(() => {
    const { origin, translate } = drag.state.value;
    const element = root.value;
    if (!pointerDragging.value || origin === null || element === null) return null;
    const box = element.getBoundingClientRect();
    return {
        left: `${origin.left - box.left + translate.x}px`,
        top: `${origin.top - box.top + translate.y}px`,
        width: `${origin.width}px`,
        height: `${origin.height}px`,
        ...rowColumns.value,
    };
});

/**
 * The copy's cells: a picture of the dragged row's cells (core's `dragCopyOf`), taken once when
 * the drag begins, so the `row` slot is never rendered a second time and no id or name is in the
 * document twice.
 */
const copyCells = ref<HTMLElement | null>(null);
watch(
    copyCells,
    (host) => {
        const current = carry.value;
        if (host === null || current === null) return;
        const cells = rowElement(current.key)?.querySelector('[data-slot="repeatable-rows-cells"]');
        if (cells) host.replaceChildren(...dragCopyOf(cells).childNodes);
    },
    { flush: 'post' },
);

function rowClass(draft: Draft): string {
    const ghost = pointerDragging.value && carry.value?.key === draft.key;
    return cn(
        RR_GRID,
        stack.value?.row,
        ghost ? RR_ROW_GHOST : undefined,
        dropLine.value?.key === draft.key ? RR_ROW_LINE : undefined,
    );
}

// The text view.
const hasText = computed(() => props.parse !== undefined && props.format !== undefined);
/** A stored text that cannot be read, handed over at first; one that can is the value's. */
function storedText(): { text: string; error: string } | null {
    if (!hasText.value || props.defaultText === undefined) return null;
    const result = props.parse!(props.defaultText);
    return 'error' in result ? { text: props.defaultText, error: result.error } : null;
}
const stored = storedText();
const ownView = ref<'rows' | 'text'>(props.defaultView ?? (stored === null ? 'rows' : 'text'));
const view = computed(() => (hasText.value ? (props.view ?? ownView.value) : 'rows'));
const text = ref(
    stored?.text ?? (view.value === 'text' ? props.format!(valueOf(drafts.value)) : ''),
);
const textError = ref<string | null>(stored?.error ?? null);
// The text view opens, by a press or by the caller: its text is the rows', unless it still holds
// one that cannot be read. A carry ends with the rows, whose handle goes without a blur.
watch(view, (now) => {
    if (now !== 'text') return;
    cancel(false);
    if (textError.value === null) text.value = props.format!(valueOf(drafts.value));
});
const viewOptions = computed(() => [
    {
        value: 'rows',
        label: labels.value.repeatableRowsViewRows,
        // A text kept behind the rows never disables the chosen segment.
        disabled: view.value === 'text' && textError.value !== null,
    },
    { value: 'text', label: labels.value.repeatableRowsViewText },
]);

function chooseView(next: string): void {
    const to = next === 'text' ? 'text' : 'rows';
    if (to === view.value || (to === 'rows' && textError.value !== null)) return;
    if (props.view === undefined) ownView.value = to;
    emit('update:view', to);
}

function onText(next: string | number): void {
    text.value = String(next);
    const result = props.parse!(text.value);
    if ('error' in result) {
        textError.value = result.error;
        return;
    }
    textError.value = null;
    commit(seed(result.rows));
}

/**
 * A new `errors` object takes a snapshot: each entry is kept under the draft it names, with that
 * row's value, against the rows as the same update's value leaves them. `follow` first, because a
 * value given in the same update may not have reached the drafts yet; it reads `document`, so the
 * setup's own snapshot below skips it (the drafts were just seeded from the value).
 */
function snapshot(
    given: Readonly<Record<string | number, RowErrors>> | undefined,
    followValue = true,
): void {
    if (followValue) follow(props.modelValue);
    const next = new Map<number, { errors: RowErrors; value: T }>();
    const listed = drafts.value.filter((draft) => inValue(draft.value));
    for (const [key, entry] of Object.entries(given ?? {})) {
        const rowKey = props.rowKey;
        const draft =
            rowKey !== undefined
                ? listed.find((each) => String(rowKey(each.value)) === key)
                : /^(?:0|[1-9]\d*)$/.test(key)
                  ? listed[Number(key)]
                  : undefined;
        if (draft !== undefined && entry !== undefined && !next.has(draft.key)) {
            next.set(draft.key, { errors: entry, value: draft.value });
        }
    }
    serverErrors.value = next;
}
// In setup, also on a server: no `follow`, so nothing reads `document` on that path.
snapshot(props.errors, false);
watch(
    () => props.errors,
    (given) => snapshot(given),
);
// A row that left or changed drops its server messages for good; a move keeps them.
watch(drafts, (list) => {
    const kept = new Map(serverErrors.value);
    for (const [key, entry] of kept) {
        const draft = list.find((each) => each.key === key);
        if (draft === undefined || !sameRow(entry.value, draft.value)) kept.delete(key);
    }
    if (kept.size !== serverErrors.value.size) serverErrors.value = kept;
});

const countText = computed(() => {
    if (props.max === undefined) return '';
    const count = formatLabel(labels.value.repeatableRowsCount, {
        count: drafts.value.length,
        max: props.max,
    });
    return props.min === undefined
        ? count
        : `${count}${formatLabel(labels.value.repeatableRowsAtLeast, { min: props.min })}`;
});
</script>

<template>
    <div
        ref="root"
        role="group"
        :aria-label="namedByLabel ? undefined : props.label"
        :aria-labelledby="namedByLabel ? `${uid}-label` : undefined"
        data-slot="repeatable-rows"
        :class="
            cn(
                RR_ROOT,
                stack && RR_CONTAINER,
                pointerDragging ? RR_DRAGGING : undefined,
                props.class,
            )
        "
    >
        <div
            v-if="labelShown || hasText"
            :data-slot="hasText ? 'repeatable-rows-view' : 'repeatable-rows-top'"
            :class="labelShown ? RR_TOP_LABELLED : RR_TOP"
        >
            <Label
                v-if="labelShown"
                :id="`${uid}-label`"
                as="span"
                :class="cn(RR_LABEL, props.disabled ? RR_LABEL_DISABLED : undefined)"
                >{{ props.label }}</Label
            >
            <SegmentedChoice
                v-if="hasText"
                :model-value="view"
                :options="viewOptions"
                :group-label="
                    formatLabel(labels.repeatableRowsViewLabel, { label: props.label ?? '' })
                "
                :aria-labelledby="props.label ? undefined : attrs['aria-labelledby']"
                :disabled="props.disabled"
                :class="labelShown ? RR_TOP_SWITCH : undefined"
                @update:model-value="chooseView"
            />
        </div>
        <div v-if="view === 'text'" data-slot="repeatable-rows-text" :class="RR_ROOT">
            <Textarea
                :model-value="text"
                :aria-label="
                    formatLabel(labels.repeatableRowsTextName, { label: props.label ?? '' })
                "
                :aria-labelledby="props.label ? undefined : attrs['aria-labelledby']"
                :aria-invalid="textError !== null ? 'true' : undefined"
                :aria-describedby="textError !== null ? `${uid}-text-error` : undefined"
                :disabled="props.disabled"
                :class="RR_TEXT"
                @update:model-value="onText"
            />
            <p
                v-if="textError !== null"
                :id="`${uid}-text-error`"
                role="alert"
                :class="RR_TEXT_ERROR"
            >
                {{ textError }}
            </p>
        </div>
        <template v-else-if="shown.length > 0">
            <div
                data-slot="repeatable-rows-head"
                aria-hidden="true"
                :class="cn(RR_GRID, stack?.head)"
                :style="{ gridTemplateColumns: template }"
            >
                <span v-if="props.reorder" />
                <span v-for="column in props.columns" :key="column.key" :class="RR_HEAD">{{
                    column.label
                }}</span>
                <span v-if="props.moveButtons" />
                <span />
            </div>
            <div
                v-for="(draft, index) in shown"
                :key="draft.key"
                role="group"
                :aria-label="rowLine('Row', { index: index + 1, count: shown.length })"
                data-slot="repeatable-rows-row"
                :data-row="draft.key"
                :class="rowClass(draft)"
                :style="rowColumns"
            >
                <span
                    v-if="props.reorder"
                    data-slot="repeatable-rows-handle"
                    v-bind="stackedClass('handle')"
                >
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        :class="RR_HANDLE"
                        :aria-label="
                            named(
                                formatLabel(labels.repeatableRowsReorder, { index: index + 1 }),
                                nameOf(draft.value, index),
                            )
                        "
                        :aria-describedby="`${uid}-instructions`"
                        :aria-pressed="carry?.key === draft.key ? 'true' : 'false'"
                        :disabled="props.disabled"
                        @keydown="onHandleKeydown($event, draft, index)"
                        @keyup="onHandleKeyup"
                        @click="onHandleClick($event, draft, index)"
                        @blur="onHandleBlur(draft)"
                        @pointerdown="onHandlePointerdown($event, draft)"
                    >
                        <GripVerticalIcon :class="RR_ICON" />
                    </Button>
                </span>
                <span
                    v-if="stack"
                    data-slot="repeatable-rows-number"
                    aria-hidden="true"
                    :class="cn(stack.number, props.reorder && stack.numberBesideHandle)"
                    >{{ rowLine('Row', { index: index + 1, count: shown.length }) }}</span
                >
                <div data-slot="repeatable-rows-cells" :class="cn(RR_CELLS, stack?.cells)">
                    <slot
                        name="row"
                        :row="draft.value"
                        :index="index"
                        :update="(next: T) => update(draft, next)"
                        :field="(key: string, name?: string) => field(draft, index, key, name)"
                    />
                </div>
                <span
                    v-if="props.moveButtons"
                    data-slot="repeatable-rows-move"
                    :class="cn(RR_MOVE, stack?.move)"
                    :style="atLine(buttonsLine(index))"
                >
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        :aria-label="moveName(draft, index, 'up')"
                        :disabled="props.disabled || index === 0"
                        @click="moveBy(draft, 'up')"
                    >
                        <ChevronUpIcon :class="RR_ICON" />
                    </Button>
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        :aria-label="moveName(draft, index, 'down')"
                        :disabled="props.disabled || index === shown.length - 1"
                        @click="moveBy(draft, 'down')"
                    >
                        <ChevronDownIcon :class="RR_ICON" />
                    </Button>
                </span>
                <span
                    data-slot="repeatable-rows-remove"
                    v-bind="stackedClass('remove')"
                    :style="atLine(buttonsLine(index))"
                >
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        :aria-label="removeName(draft, index)"
                        :disabled="props.disabled || atMin || locks[index] === true"
                        :disabled-reason="lockReason(index)"
                        @click="remove(draft)"
                    >
                        <Trash2Icon :class="RR_ICON" />
                    </Button>
                </span>
                <template v-for="(column, columnIndex) in props.columns" :key="column.key">
                    <span
                        v-if="stack"
                        data-slot="repeatable-rows-cell-label"
                        aria-hidden="true"
                        :class="stack.label"
                        :style="atLine(labelLine(columnIndex))"
                        >{{ column.label }}</span
                    >
                    <p
                        v-if="typeof fieldError(index, column.key) === 'string'"
                        :id="`${fieldId(draft, column.key)}-error`"
                        data-slot="repeatable-rows-field-error"
                        :class="stack ? cn(RR_ERROR, RR_ERROR_LINE, stack.message) : RR_ERROR"
                        :style="
                            placeAt(
                                String(columnIndex + 1 + (props.reorder ? 1 : 0)),
                                messageLine(columnIndex),
                                { gridRow: '2' },
                            )
                        "
                    >
                        {{ fieldError(index, column.key) }}
                    </p>
                    <span
                        v-else-if="stack"
                        data-slot="repeatable-rows-cell-line"
                        aria-hidden="true"
                        :class="stack.blank"
                        :style="atLine(messageLine(columnIndex))"
                    />
                </template>
                <template v-if="slots.details">
                    <div
                        data-slot="repeatable-rows-details"
                        :class="cn(RR_DETAILS, stack?.details)"
                        :style="placeAt(cellSpan, detailsLine)"
                    >
                        <slot
                            name="details"
                            :row="draft.value"
                            :index="index"
                            :update="(next: T) => update(draft, next)"
                            :field="(key: string, name?: string) => field(draft, index, key, name)"
                        />
                    </div>
                    <p
                        v-for="(entry, entryIndex) in detailErrors(index)"
                        :id="`${fieldId(draft, entry.key)}-error`"
                        :key="entry.key"
                        data-slot="repeatable-rows-detail-error"
                        :class="cn(RR_ERROR, stack?.message)"
                        :style="placeAt(cellSpan, detailsLine + 1 + entryIndex)"
                    >
                        {{ entry.message }}
                    </p>
                </template>
                <p
                    v-if="rowErrors[index]?.row"
                    :id="`${rowId(draft)}-error`"
                    :class="cn(RR_ERROR, stack?.message)"
                    :style="placeAt('1 / -1', buttonsLine(index) - 1)"
                >
                    {{ rowErrors[index]!.row }}
                </p>
                <span
                    v-if="dropLine !== null && dropLine.key === draft.key"
                    data-slot="repeatable-rows-drop"
                    aria-hidden="true"
                    :class="cn(RR_DROP, RR_DROP_EDGE[dropLine.edge])"
                />
            </div>
            <div
                v-if="copyStyle !== null && carried !== null"
                data-slot="repeatable-rows-copy"
                aria-hidden="true"
                inert
                :class="cn(RR_GRID, stack?.row, stack && RR_COPY_STACKED, RR_COPY)"
                :style="copyStyle"
            >
                <span :class="cn(RR_COPY_GRIP, stack?.handle)"
                    ><GripVerticalIcon :class="RR_ICON"
                /></span>
                <template v-if="stack">
                    <span :class="cn(stack.number, stack.numberBesideHandle)">{{
                        rowLine('Row', { index: carriedIndex + 1, count: shown.length })
                    }}</span>
                    <template v-for="(column, columnIndex) in props.columns" :key="column.key">
                        <span :class="stack.label" :style="atLine(labelLine(columnIndex))">{{
                            column.label
                        }}</span>
                        <span :class="stack.blank" :style="atLine(messageLine(columnIndex))" />
                    </template>
                </template>
                <div ref="copyCells" :class="cn(RR_CELLS, stack?.cells)" />
                <span v-if="props.moveButtons" v-bind="stackedClass('head')" />
                <span v-bind="stackedClass('head')" />
            </div>
            <div :class="RR_FOOT">
                <span data-slot="repeatable-rows-add" v-bind="ADD_SLOT">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        v-bind="ADD_BUTTON"
                        :disabled="props.disabled || atMax"
                        @click="add"
                    >
                        <PlusIcon />
                        {{ addText }}
                    </Button>
                </span>
                <span v-if="countText" data-slot="repeatable-rows-count" :class="RR_COUNT">{{
                    countText
                }}</span>
            </div>
        </template>
        <div v-else data-slot="repeatable-rows-empty" :class="RR_EMPTY">
            {{ props.emptyText ?? labels.repeatableRowsEmpty }}
            <span data-slot="repeatable-rows-add" v-bind="ADD_SLOT">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    v-bind="ADD_BUTTON"
                    :disabled="props.disabled || atMax"
                    @click="add"
                >
                    <PlusIcon />
                    {{ addText }}
                </Button>
            </span>
        </div>
        <span v-if="props.reorder" :id="`${uid}-instructions`" class="sr-only">{{
            labels.sortableListInstructions
        }}</span>
        <span
            data-slot="repeatable-rows-live"
            role="status"
            aria-live="polite"
            aria-atomic="true"
            class="sr-only"
            >{{ announcement }}</span
        >
    </div>
</template>

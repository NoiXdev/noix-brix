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
    type BreakpointName,
    type CarryEscapeGuard,
    type CarryPlace,
    type DragState,
    type DragTarget,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef, CSSProperties, KeyboardEvent, ReactNode } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { usePointerDrag, type FamilyPointerDrag } from '../../lib/usePointerDrag';
import { Button } from '../button';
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
import type {
    RepeatableRowsColumn,
    RepeatableRowsField,
    RepeatableRowsParse,
    RowErrors,
} from './types';

export type RepeatableRowsProps<T> = Omit<
    ComponentPropsWithRef<'div'>,
    'children' | 'onChange' | 'defaultValue'
> & {
    /** The rows the field holds, controlled, without the empty ones unless `keepEmpty`. */
    value?: T[];
    /** The rows at first, uncontrolled. */
    defaultValue?: T[];
    /** The rows after every change, without the empty ones unless `keepEmpty`. */
    onValueChange?: (rows: T[]) => void;
    /** Makes a new row. */
    create: () => T;
    /** The columns: their headings, their controls' names and their grid tracks. */
    columns: readonly RepeatableRowsColumn[];
    /** The fewest rows: at this many every remove button is disabled. */
    min?: number;
    /** The most rows: at this many the add button is disabled. */
    max?: number;
    /** A row's name in the remove button and the announcements; none when it gives ''. */
    rowLabel?: (row: T, index: number) => string;
    /** Run on every change, over every row on screen, in order. */
    validate?: (rows: T[]) => (RowErrors | undefined)[];
    /** Whether a row counts as empty; no row does when not given. */
    isEmpty?: (row: T) => boolean;
    /** Emits an empty row too. */
    keepEmpty?: boolean;
    /** Draws a handle before each row that moves it. */
    reorder?: boolean;
    /** Draws a move-up and a move-down button before every row's remove button. */
    moveButtons?: boolean;
    /**
     * Whether a row may be removed. `false` disables its remove button; a text disables it and says
     * why, on a button that stays focusable. The text view removes whatever row is not in its text:
     * check the value it gives, or refuse the text in `parse`.
     */
    canRemove?: (row: T, index: number) => boolean | string;
    /** Reads the text view; with `format`, it turns the text view on. */
    parse?: (text: string) => RepeatableRowsParse<T>;
    /** Writes the rows as the text view's text. */
    format?: (rows: T[]) => string;
    /** The view shown, controlled; the text view needs both `parse` and `format`. */
    view?: 'rows' | 'text';
    /** The view at first: the rows when not given, or the text when `defaultText` cannot be read. */
    defaultView?: 'rows' | 'text';
    /** Called with the view a person chose, before it is shown while the caller holds `view`. */
    onViewChange?: (view: 'rows' | 'text') => void;
    /**
     * A stored text `parse` cannot read, which the text view opens with, beside its message. Read
     * once, at first; a text that can be read is left for the value, which is the truth.
     */
    defaultText?: string;
    /** The field's name, for the group, the view switch and the text view. */
    label?: string;
    /**
     * Shows `label` over the rows, in the look of a form field's label, and names the group by it.
     * Not for a field inside a `FormField`, whose own label is the visible one.
     */
    showLabel?: boolean;
    /**
     * Below this width of the field itself (not the window's), each row is a bordered block: its
     * number, then its fields under one another with their columns' labels, then its buttons.
     * `renderRow` draws exactly one element per column, in the columns' order, and an empty one for a
     * column with nothing to show.
     */
    stackBelow?: BreakpointName;
    /** What the empty state says; the label contract's line when not given. */
    emptyText?: string;
    /** What the add button says; the label contract's "Add a row" when not given. */
    addLabel?: string;
    /**
     * The word for one row, "Part": it stands in the announcements ("Part 2 added") and in a row's
     * default name ("Part 2 of 3"). The label contract's "Row" when not given.
     */
    itemLabel?: string;
    /** Disables every control the family draws, and the built-in pair's fields. */
    disabled?: boolean;
    /**
     * Messages a server gave, by the row's index in the value (or by `rowKey`), shown until that
     * row changes. A new object shows its messages again and the same object does not, so hold it
     * in state: an object literal built on every render re-shows them each time.
     */
    errors?: Readonly<Record<string | number, RowErrors>>;
    /**
     * Matches `errors` by this key instead of the row's index in the value. A number is compared
     * as text, so a numeric id matches the key `errors` holds it under.
     */
    rowKey?: (row: T) => string | number;
    /** A row's controls, one per column, in the columns' order. */
    renderRow: (
        row: T,
        api: {
            index: number;
            update: (next: T) => void;
            field: (key: string, label?: string) => RepeatableRowsField;
        },
    ) => ReactNode;
    /** A line under the row's cells, as wide as its columns: anything the row needs below them. */
    renderDetails?: (
        row: T,
        api: {
            index: number;
            update: (next: T) => void;
            field: (key: string, label?: string) => RepeatableRowsField;
        },
    ) => ReactNode;
};

type Draft<T> = { key: number; value: T };
/**
 * The row being carried by its handle: its key, its name and where it started, and where it is
 * now, told by its neighbours (core's `CarryPlace`), so a value the caller reconciles keeps it.
 */
type Carry = {
    key: number;
    label: string;
    from: number;
    place: CarryPlace;
    /** By the keys (the rows show the preview order) or by a pointer (they stay, a line shows). */
    by: 'key' | 'pointer';
};

/** Whether two targets name the same place. */
const sameTarget = (a: DragTarget | null, b: DragTarget | null) =>
    a?.index === b?.index && a?.before === b?.before && a?.container === b?.container;

let nextKey = 0;
const newKey = () => nextKey++;
function seed<T>(rows: readonly T[]): Draft<T>[] {
    return rows.map((value) => ({ key: newKey(), value }));
}
const keyOf = (draft: { key: number }) => String(draft.key);
const sameRows = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length && a.every((row, index) => sameRow(row, b[index]));

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** How long a pointer rests on one place before that place is said. */
const POINTER_REST_MS = 300;
const FOCUSABLE =
    'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';
const named = (text: string, name: string) => (name ? `${text}: ${name}` : text);
/** An index written as a whole number, as `errors` keys a row by its place in the value. */
const WHOLE_NUMBER = /^(?:0|[1-9]\d*)$/;
type ServerErrors = Readonly<Record<string | number, RowErrors>>;

/**
 * Rows a person adds and removes, each drawn by the caller through `renderRow` on one grid with
 * the columns' hidden headings. `field(key)` gives the attributes a column's control binds: its
 * id, its name ("Part, row 2"), and while `validate` reports one, `aria-invalid` and the message
 * it is described by. Add focuses the new row's first control; remove moves the focus to the row
 * that took the removed one's place, else the row above, else the add button; both are announced.
 *
 * A row whose controls are all empty (`isEmpty`) stays on screen and out of the value unless
 * `keepEmpty`. Controlled, the value is the truth: the rows show what the caller holds, so a
 * caller that caps or refuses a change shows its own value at once. A value the rows already draw
 * (an echo, copied or not) changes nothing, and keeps every key, the focus and an empty row; any
 * other is reconciled (core's `reconcileDrafts`), which only decides the keys that survive: by
 * position for as many rows, by content for rows added or removed, where an empty row goes and
 * its focus moves to the add button. A caller that echoes late therefore resets what was typed
 * since, as any controlled field does. A caller's array changed in place is read again on its
 * next render.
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
 * `renderDetails` draws a line under a row's cells, as wide as its columns, with `renderRow`'s
 * arguments; `field(key, label)` names a control there that is not a column, and its messages are
 * drawn under the line. `errors` shows the messages a server gave, by the row's index in the value
 * (or by `rowKey`), drawn and wired as `validate`'s are, each until its row changes; a move keeps
 * it with its row, and `validate`'s message for the same field wins. A new `errors` object shows
 * its messages again, the same object does not: hold it in state, because an object literal built
 * on every render shows every message again on every render.
 *
 * `view` holds the view and `defaultView` starts it; `onViewChange` says a view a person chose, never one the
 * caller set. A text that cannot be read is never dropped and never becomes rows: `defaultText`
 * hands one over from the start (nothing is reported for it), and while the caller shows the rows over it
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
 * decided in CSS, so nothing changes on the first frame. `renderRow` then has to draw exactly one
 * element per column, in the columns' order, as the wide row's grid already takes them: the field
 * cannot wrap a control it does not draw, so it puts the labels and the messages on lines of their
 * own and the elements fall into the lines between. A second element would push every later one
 * under the wrong label; a column with nothing to show draws an empty element. The labels and the
 * row's number are for the eye only, because each field and each row already has that name.
 */
export function RepeatableRows<T>({
    value,
    defaultValue,
    onValueChange,
    create,
    columns,
    min,
    max,
    rowLabel,
    validate,
    isEmpty,
    keepEmpty = false,
    reorder = false,
    moveButtons = false,
    canRemove,
    parse,
    format,
    view,
    defaultView,
    onViewChange,
    defaultText,
    label,
    showLabel = false,
    stackBelow,
    emptyText,
    addLabel,
    itemLabel,
    disabled = false,
    errors: serverGiven,
    rowKey,
    renderRow,
    renderDetails,
    className,
    ref,
    ...rest
}: RepeatableRowsProps<T>) {
    const labels = useFamilyLabels(REPEATABLE_ROWS_LABELS);
    const uid = useId();
    const root = useRef<HTMLDivElement | null>(null);

    const [drafts, setDrafts] = useState<Draft<T>[]>(() => seed(value ?? defaultValue ?? []));
    // The drafts as the last change left them, for a second change in the same handler.
    const draftsRef = useRef(drafts);
    useLayoutEffect(() => {
        draftsRef.current = drafts;
    });
    const inValue = (row: T) => keepEmpty || !(isEmpty?.(row) ?? false);
    const valueOf = (list: Draft<T>[]) => list.map((draft) => draft.value).filter(inValue);

    // The text view's state, which a value from the caller writes again.
    const hasText = parse !== undefined && format !== undefined;
    // A stored text that cannot be read, handed over at first; one that can is the value's.
    const [stored] = useState(() => {
        if (!hasText || defaultText === undefined) return null;
        const result = parse(defaultText);
        return 'error' in result ? { text: defaultText, error: result.error } : null;
    });
    const [asked, setAsked] = useControllableState<'rows' | 'text'>({
        value: view,
        defaultValue: defaultView ?? (stored === null ? 'rows' : 'text'),
        onChange: onViewChange,
    });
    const shownView = hasText ? asked : 'rows';
    const [text, setText] = useState(
        () => stored?.text ?? (shownView === 'text' ? format!(valueOf(drafts)) : ''),
    );
    const [textError, setTextError] = useState<string | null>(stored?.error ?? null);

    // The value is the truth: the rows show what the caller holds, read element by element on
    // every render, so an array changed in place is seen too. A value the rows already draw
    // changes nothing; any other is reconciled (core's `reconcileDrafts`), which only decides the
    // keys that survive. The keys a value dropped are kept for the focus to leave them.
    const [dropped, setDropped] = useState<{ keys: number[] } | null>(null);
    const draws =
        value === undefined ||
        sameRows(valueOf(drafts), value) ||
        sameRows(
            drafts.map((draft) => draft.value),
            value,
        );
    // The drafts this render settles on, for the server's messages to be matched against.
    let settled = drafts;
    if (!draws) {
        const next = reconcileDrafts(drafts, value, inValue, newKey);
        settled = next;
        setDrafts(next);
        const gone = drafts.filter((draft) => !next.some((entry) => entry.key === draft.key));
        if (gone.length > 0) setDropped({ keys: gone.map((draft) => draft.key) });
        // The caller changed the rows while the text view is shown: the text follows.
        if (shownView === 'text' && textError === null) setText(format!(valueOf(next)));
    }
    // The text view opens, by a press or by the caller: its text is the rows', unless it still
    // holds one that cannot be read.
    const [drawnView, setDrawnView] = useState(shownView);
    if (shownView !== drawnView) {
        setDrawnView(shownView);
        if (shownView === 'text' && textError === null) setText(format!(valueOf(settled)));
    }

    const [carryState, setCarryState] = useState<Carry | null>(null);
    /** Counts the pointer drags the caller ended by removing the dragged row. */
    const [dragLost, setDragLost] = useState(0);
    const carriedDraft =
        carryState === null ? undefined : drafts.find((draft) => draft.key === carryState.key);
    const carry = carriedDraft === undefined ? null : carryState;
    const carryRef = useRef(carry);
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    /** Sets the carry, and at once the ref the pointer's callbacks read between two renders. */
    const setCarry = (next: Carry | null) => {
        carryRef.current = next;
        setCarryState(next);
    };
    /** The pointer drag, for the calls made before it is declared below. */
    const dragRef = useRef<FamilyPointerDrag | null>(null);
    /** The order a carry would drop, from the drafts as they are. */
    const placedFor = (current: Carry): Draft<T>[] => {
        const draft = drafts.find((entry) => entry.key === current.key);
        if (draft === undefined) return drafts;
        return placeCarried(
            drafts.filter((entry) => entry.key !== current.key),
            draft,
            current.place,
            keyOf,
        );
    };
    // The rows: the keyboard's preview order, or, while a pointer drags, the drafts where they are.
    const shown =
        carry === null || carriedDraft === undefined || carry.by === 'pointer'
            ? drafts
            : placeCarried(
                  drafts.filter((draft) => draft.key !== carry.key),
                  carriedDraft,
                  carry.place,
                  keyOf,
              );

    const commit = (list: Draft<T>[]) => {
        draftsRef.current = list;
        setDrafts(list);
        // A controlled field shows what the caller answers: a value it caps, refuses or has not
        // given yet is drawn on the next render.
        onValueChange?.(valueOf(list));
    };

    /** Reads the drafts the last change left, so two updates in one handler both stay. */
    function updateRow(key: number, next: T): void {
        commit(
            draftsRef.current.map((entry) =>
                entry.key === key ? { ...entry, value: next } : entry,
            ),
        );
    }

    // The server's messages, by draft key, with the row's value when they were given: an entry is
    // shown while its row still holds that value, and dropped for good once it does not. A new
    // `errors` object takes a snapshot against the rows this render settles on.
    type ServerEntry = { errors: RowErrors; value: T };
    const [server, setServer] = useState<{
        given: ServerErrors | undefined;
        entries: Map<number, ServerEntry>;
    }>({ given: undefined, entries: new Map() });
    if (serverGiven !== server.given) {
        const entries = new Map<number, ServerEntry>();
        const listed = settled.filter((draft) => inValue(draft.value));
        for (const [key, entry] of Object.entries(serverGiven ?? {})) {
            const draft =
                rowKey !== undefined
                    ? listed.find((each) => String(rowKey(each.value)) === key)
                    : WHOLE_NUMBER.test(key)
                      ? listed[Number(key)]
                      : undefined;
            if (draft !== undefined && entry !== undefined && !entries.has(draft.key)) {
                entries.set(draft.key, { errors: entry, value: draft.value });
            }
        }
        setServer({ given: serverGiven, entries });
    } else {
        // A row that left or changed drops its server messages for good; a move keeps them.
        const stale = [...server.entries].filter(([key, entry]) => {
            const draft = settled.find((each) => each.key === key);
            return draft === undefined || !sameRow(entry.value, draft.value);
        });
        if (stale.length > 0) {
            const entries = new Map(server.entries);
            for (const [key] of stale) entries.delete(key);
            setServer({ given: server.given, entries });
        }
    }
    const serverFor = (draft: Draft<T>) => {
        const entry = server.entries.get(draft.key);
        return entry !== undefined && sameRow(entry.value, draft.value) ? entry.errors : undefined;
    };

    const ownErrors = validate?.(shown.map((draft) => draft.value)) ?? [];
    // Per row on screen, `validate`'s messages over the server's: the row as it is now wins.
    const errors = shown.map((draft, index): RowErrors | undefined => {
        const own = ownErrors[index];
        const given = serverFor(draft);
        if (given === undefined) return own;
        if (own === undefined) return given;
        const fields = { ...given.fields };
        for (const [key, message] of Object.entries(own.fields ?? {})) {
            if (message !== undefined) fields[key] = message;
        }
        return { row: own.row ?? given.row, fields };
    });
    // The cell columns' lines: the details and their messages span them, not the controls' tracks.
    const firstColumn = reorder ? 2 : 1;
    const cellSpan = `${firstColumn} / ${firstColumn + columns.length}`;
    /** A row's messages for keys that are not columns: a details control's. */
    const detailErrors = (index: number) =>
        Object.entries(errors[index]?.fields ?? {}).flatMap(([key, message]) =>
            typeof message === 'string' && !columns.some((column) => column.key === key)
                ? [{ key, message }]
                : [],
        );
    const template = [
        ...(reorder ? [RR_TRACK.handle] : []),
        ...columns.map((column) => column.width ?? 'minmax(0,1fr)'),
        ...(moveButtons ? [RR_TRACK.move] : []),
        RR_TRACK.remove,
    ].join(' ');

    // `useMemo` for `parity:check`, which reads a getter's classes where the name is used.
    const stack = useMemo(
        () => (stackBelow === undefined ? undefined : rowsStack(stackBelow)),
        [stackBelow],
    );
    /**
     * The stacked row's lines: the number, three per column (its label, the caller's cell, its
     * message), the details and their messages, the row's message, and the buttons.
     */
    const labelLine = (column: number) => 2 + column * 3;
    const messageLine = (column: number) => 4 + column * 3;
    const detailsLine = 2 + columns.length * 3;
    const buttonsLine = (index: number) => detailsLine + 2 + detailErrors(index).length;
    /** A part's own line in the stacked row; nothing while the field does not stack. */
    const atLine = (line: number) =>
        stack ? ({ '--rr-line': String(line) } as CSSProperties) : undefined;
    /** A bare part's class while the field stacks. */
    const stackedClass = (name: 'handle' | 'remove' | 'head') =>
        stack ? { className: stack[name] } : undefined;
    /** Where a part of the row stands: `column` in the wide row, `line` in the stacked one. */
    const placeAt = (column: string, line: number, wide: CSSProperties = {}): CSSProperties =>
        stack
            ? ({ '--rr-column': column, '--rr-line': String(line) } as CSSProperties)
            : { gridColumn: column, ...wide };
    const rowColumns = (
        stack ? { '--rr-columns': template } : { gridTemplateColumns: template }
    ) as CSSProperties;

    const [announcement, setAnnouncement] = useState('');
    const restTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    /** Says a pointer's place once the pointer has rested on it, so a drag is not a queue. */
    const sayAtRest = (text: string) => {
        clearTimeout(restTimer.current);
        restTimer.current = setTimeout(() => say(text), POINTER_REST_MS);
    };

    const nameOf = (row: T, index: number) => rowLabel?.(row, index) ?? '';
    // The label is drawn; the group is named by it unless the caller's `aria-labelledby` does.
    const labelShown = showLabel && Boolean(label?.trim());
    const namedByLabel = labelShown && !('aria-labelledby' in rest);
    const item = itemLabel?.trim();
    /** One of the label contract's row lines, with the list's own word for a row where it has one. */
    const rowLine = (line: 'Added' | 'Removed' | 'Row', values: Record<string, number>) =>
        item
            ? formatLabel(labels[`repeatableRowsItem${line}`], { ...values, item })
            : formatLabel(labels[`repeatableRows${line}`], values);

    const rowId = (draft: Draft<T>) => `${uid}-row-${draft.key}`;
    const fieldId = (draft: Draft<T>, key: string) => `${rowId(draft)}-${key}`;
    const fieldError = (index: number, key: string) => errors[index]?.fields?.[key];

    const field = (
        draft: Draft<T>,
        index: number,
        key: string,
        name?: string,
    ): RepeatableRowsField => {
        const column = columns.find((entry) => entry.key === key);
        const own = fieldError(index, key);
        const described = [
            typeof own === 'string' ? `${fieldId(draft, key)}-error` : undefined,
            errors[index]?.row ? `${rowId(draft)}-error` : undefined,
        ].filter(Boolean);
        return {
            id: fieldId(draft, key),
            'aria-label': formatLabel(labels.repeatableRowsFieldName, {
                column: name ?? column?.label ?? key,
                index: index + 1,
            }),
            ...(own !== undefined ? { 'aria-invalid': 'true' as const } : {}),
            ...(described.length > 0 ? { 'aria-describedby': described.join(' ') } : {}),
        };
    };

    const rowElement = (key: number) =>
        [
            ...(root.current?.querySelectorAll<HTMLElement>('[data-slot="repeatable-rows-row"]') ??
                []),
        ].find((row) => row.dataset.row === String(key)) ?? null;
    const addButton = () =>
        root.current?.querySelector<HTMLButtonElement>(
            '[data-slot="repeatable-rows-add"] button',
        ) ?? null;
    const firstControl = (key: number) =>
        rowElement(key)?.querySelector<HTMLElement>(
            `[data-slot="repeatable-rows-cells"] :is(${FOCUSABLE})`,
        ) ?? null;
    const handleOf = (key: number) =>
        rowElement(key)?.querySelector<HTMLElement>(
            '[data-slot="repeatable-rows-handle"] button',
        ) ?? null;

    // Puts the focus where an add, a remove or a move left it, once the rows have rendered.
    const pendingFocus = useRef<(() => void) | null>(null);
    useLayoutEffect(() => {
        const focus = pendingFocus.current;
        pendingFocus.current = null;
        focus?.();
    });
    const [, rerender] = useState(0);
    const refocus = (key: number) => {
        pendingFocus.current = () => {
            const handle = handleOf(key);
            if (handle !== null && document.activeElement !== handle) handle.focus();
        };
        rerender((tick) => tick + 1);
    };

    const atMin = min !== undefined && drafts.length <= min;
    const atMax = max !== undefined && drafts.length >= max;

    function add(): void {
        if (atMax) return;
        if (carry !== null) cancel(carry, false);
        const draft: Draft<T> = seed([create()])[0]!;
        const list = [...draftsRef.current, draft];
        commit(list);
        say(named(rowLine('Added', { index: list.length }), nameOf(draft.value, list.length - 1)));
        pendingFocus.current = () => firstControl(draft.key)?.focus();
    }

    /** Whether the caller keeps a row: its reason where it gives one, else `true`. */
    const lockOf = (row: T, index: number): boolean | string => {
        const answer = canRemove?.(row, index) ?? true;
        return typeof answer === 'string' && answer.trim() !== '' ? answer : answer !== true;
    };
    const locks = shown.map((draft, index) => lockOf(draft.value, index));
    const lockReason = (index: number) => {
        const lock = locks[index];
        return !disabled && typeof lock === 'string' ? lock : undefined;
    };

    function remove(draft: Draft<T>): void {
        if (atMin) return;
        const current = draftsRef.current;
        const index = current.findIndex((entry) => entry.key === draft.key);
        if (index < 0) return;
        const removed = current[index]!;
        // Asked again here, of the row where it really is: the button drew an earlier answer.
        if (lockOf(removed.value, index) !== false) return;
        // A carry ends first, so the row removed is the one the button names.
        if (carry !== null) cancel(carry, false);
        const list = current.filter((_, at) => at !== index);
        commit(list);
        say(named(rowLine('Removed', { index: index + 1 }), nameOf(removed.value, index)));
        // The row that took its place, else the row above, else the add button.
        const target = list[index] ?? list[index - 1];
        pendingFocus.current = () => {
            if (target === undefined) {
                addButton()?.focus();
                return;
            }
            const button = rowElement(target.key)?.querySelector<HTMLButtonElement>(
                '[data-slot="repeatable-rows-remove"] button',
            );
            (button && !button.disabled ? button : firstControl(target.key))?.focus();
        };
    }

    /**
     * A move button's press: a carry ends first, then the row moves one place from where it
     * really is, found by its key (the index drawn is the preview's during a carry). The focus
     * stays on the same button of the moved row, or goes to its twin where that one has just
     * become disabled.
     */
    function moveBy(draft: Draft<T>, which: 'up' | 'down'): void {
        const carrying = carry !== null;
        if (carry !== null) cancel(carry, false);
        const list = draftsRef.current;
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
            if (carrying) {
                focusMove(draft.key, which);
                rerender((tick) => tick + 1);
            }
            return;
        }
        commit(moveItem(list, index, target));
        say(
            formatLabel(labels.sortableListMoved, {
                position: target + 1,
                count: list.length,
            }),
        );
        focusMove(draft.key, which);
    }

    /** Once the rows have rendered: the pressed move button, or its twin where that is disabled. */
    function focusMove(key: number, which: 'up' | 'down'): void {
        pendingFocus.current = () => {
            const buttons = [
                ...(rowElement(key)?.querySelectorAll<HTMLButtonElement>(
                    '[data-slot="repeatable-rows-move"] button',
                ) ?? []),
            ];
            const own = buttons[which === 'up' ? 0 : 1];
            const twin = buttons[which === 'up' ? 1 : 0];
            (own !== undefined && !own.disabled ? own : twin)?.focus();
        };
    }

    const moveName = (draft: Draft<T>, index: number, which: 'up' | 'down') =>
        named(
            formatLabel(
                which === 'up' ? labels.repeatableRowsMoveUp : labels.repeatableRowsMoveDown,
                { index: index + 1 },
            ),
            nameOf(draft.value, index),
        );

    const removeName = (draft: Draft<T>, index: number) => {
        const name = nameOf(draft.value, index);
        return name
            ? formatLabel(labels.repeatableRowsRemoveNamed, { index: index + 1, label: name })
            : formatLabel(labels.repeatableRowsRemove, { index: index + 1 });
    };

    // The handle: the sortable list's keyboard and words, over the rows.
    const carriedName = (draft: Draft<T>, index: number, count: number) =>
        nameOf(draft.value, index) || rowLine('Row', { index: index + 1, count });

    function lift(draft: Draft<T>, index: number, by: Carry['by'] = 'key'): void {
        setCarry({
            key: draft.key,
            label: carriedName(draft, index, drafts.length),
            from: index,
            place: carryPlaceOf(drafts, index, keyOf),
            by,
        });
        say(
            formatLabel(labels.sortableListPickedUp, {
                label: carriedName(draft, index, drafts.length),
                position: index + 1,
                count: drafts.length,
            }),
        );
    }

    function drop(current: Carry, focus: boolean): void {
        setCarry(null);
        // The order the carry drops, from the drafts as they are.
        const order = placedFor(current);
        const at = order.findIndex((draft) => draft.key === current.key);
        if (at < 0) return;
        if (order.some((draft, index) => draft.key !== drafts[index]?.key)) commit(order);
        say(
            formatLabel(labels.sortableListDropped, {
                label: carriedName(order[at]!, at, order.length),
                position: at + 1,
                count: order.length,
            }),
        );
        if (focus) refocus(current.key);
    }

    function cancel(current: Carry, focus: boolean): void {
        setCarry(null);
        // A pointer drag ends with it; the engine's own outcome then finds no carry to end.
        if (current.by === 'pointer') dragRef.current?.cancel();
        const at = drafts.findIndex((draft) => draft.key === current.key);
        say(
            formatLabel(labels.sortableListCancelled, {
                label: current.label,
                position: (at >= 0 ? at : current.from) + 1,
                count: drafts.length,
            }),
        );
        if (focus) refocus(current.key);
    }

    function onHandleKeyDown(
        event: KeyboardEvent<HTMLButtonElement>,
        draft: Draft<T>,
        index: number,
    ): void {
        // A held Space, Enter or Escape acted on its first keydown; its repeats would toggle it.
        if (isHeldCarryKey(event)) {
            event.preventDefault();
            return;
        }
        // While a pointer drags, the keys move nothing; Space and Enter would press the handle.
        if (carry?.by === 'pointer') {
            if (event.key === ' ' || event.key === 'Enter') event.preventDefault();
            return;
        }
        const action = reorderKeyAction(event.key, carry?.key === draft.key);
        if (action === null) return;
        if (
            action !== 'tab-drop' &&
            action !== 'cancel' &&
            (event.altKey || event.ctrlKey || event.metaKey)
        )
            return;
        if (action === 'lift') {
            event.preventDefault();
            if (carry !== null) cancel(carry, false);
            lift(draft, index);
        } else if (action === 'move') {
            event.preventDefault();
            const current = carry!;
            const target = reorderTarget(
                index,
                event.key as ReorderKey,
                shown.map(() => false),
            );
            if (target !== index) {
                const next = moveItem(shown, index, target);
                setCarry({ ...current, place: carryPlaceOf(next, target, keyOf) });
                refocus(draft.key);
            }
            say(
                formatLabel(labels.sortableListMoved, {
                    position: target + 1,
                    count: shown.length,
                }),
            );
        } else if (action === 'drop') {
            event.preventDefault();
            drop(carry!, true);
        } else if (action === 'cancel') {
            // Consumed: a dialog around the rows stays open, also while the key is held down.
            event.preventDefault();
            event.stopPropagation();
            guard.current?.holdEscape();
            cancel(carry!, true);
        } else {
            drop(carry!, false);
        }
    }

    /** A press toggles too; one that lifts puts the focus on the handle, as the sortable list does. */
    function onHandleClick(handle: HTMLElement, draft: Draft<T>, index: number): void {
        if (carry?.by === 'pointer') return;
        if (carry?.key === draft.key) {
            drop(carry, true);
            return;
        }
        if (carry !== null) cancel(carry, false);
        lift(draft, index);
        if (document.activeElement !== handle) handle.focus();
    }

    function onHandleBlur(draft: Draft<T>): void {
        const current = carryRef.current;
        if (current?.key !== draft.key) return;
        setTimeout(() => {
            if (carryRef.current === current && document.activeElement !== handleOf(current.key)) {
                cancel(current, false);
                keepMoveFocus();
            }
        }, 0);
    }

    /**
     * A pointer press on a move button focuses it before its click, so the handle's blur ends
     * the carry first, and a row the cancel puts back at an end disables the focused button
     * before the click arrives. The focus stays on that row's move buttons, as `moveBy` keeps it.
     */
    function keepMoveFocus(): void {
        const active = document.activeElement;
        const pair = active?.closest<HTMLElement>('[data-slot="repeatable-rows-move"]');
        const row = pair?.closest<HTMLElement>('[data-slot="repeatable-rows-row"]');
        if (pair == null || row == null || !root.current?.contains(row)) return;
        const index = [...pair.querySelectorAll('button')].indexOf(active as HTMLButtonElement);
        if (index < 0) return;
        focusMove(Number(row.dataset.row), index === 0 ? 'up' : 'down');
        rerender((tick) => tick + 1);
    }

    // While a row is carried, an Escape aimed inside the rows is cancelled before a dialog
    // around them sees it (core's `carryEscapeGuard`).
    const guard = useRef<CarryEscapeGuard | null>(null);
    const onGuardEscape = useRef<(event: globalThis.KeyboardEvent) => void>(() => {});
    useLayoutEffect(() => {
        onGuardEscape.current = (event) => {
            const current = carryRef.current;
            if (current !== null) cancel(current, event.target === handleOf(current.key));
        };
    });
    useEffect(() => {
        const made = carryEscapeGuard(
            () => root.current,
            (event) => onGuardEscape.current(event),
        );
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    // A pointer drag's Escape is the engine's, taken in the same phase and stopped the same way.
    const carrying = carry?.by === 'key';
    useEffect(() => {
        if (carrying) guard.current?.arm();
        else guard.current?.disarm();
    }, [carrying]);

    // The carried row leaving the drafts ends the carry, and says so.
    if (carryState !== null && carry === null) {
        setCarryState(null);
        if (carryState.by === 'pointer') setDragLost((was) => was + 1);
        say(formatLabel(labels.sortableListRemoved, { label: carryState.label }));
    }

    // The row that holds the focus, so a focus whose row a value dropped goes to the add button.
    const focusedRow = useRef<string | null>(null);
    useEffect(() => {
        const element = root.current;
        if (element === null) return;
        const onIn = (event: FocusEvent) => {
            const row =
                event.target instanceof Element
                    ? event.target.closest<HTMLElement>('[data-slot="repeatable-rows-row"]')
                    : null;
            focusedRow.current = row?.dataset.row ?? null;
        };
        const onOut = (event: FocusEvent) => {
            const next = event.relatedTarget;
            if (next instanceof Node && !element.contains(next)) focusedRow.current = null;
        };
        element.addEventListener('focusin', onIn);
        element.addEventListener('focusout', onOut);
        return () => {
            element.removeEventListener('focusin', onIn);
            element.removeEventListener('focusout', onOut);
        };
    }, []);
    useLayoutEffect(() => {
        if (dropped === null || focusedRow.current === null) return;
        if (!dropped.keys.some((key) => String(key) === focusedRow.current)) return;
        focusedRow.current = null;
        const lost = document.activeElement;
        if (lost === null || lost === document.body || !lost.isConnected) addButton()?.focus();
    }, [dropped]);

    // The text view.

    function chooseView(next: string): void {
        const to = next === 'text' ? 'text' : 'rows';
        if (to === shownView || (to === 'rows' && textError !== null)) return;
        setAsked(to);
    }

    function onText(next: string): void {
        setText(next);
        const result = parse!(next);
        if ('error' in result) {
            setTextError(result.error);
            return;
        }
        setTextError(null);
        commit(seed(result.rows));
    }

    let countText = '';
    if (max !== undefined) {
        countText = formatLabel(labels.repeatableRowsCount, { count: drafts.length, max });
        if (min !== undefined) countText += formatLabel(labels.repeatableRowsAtLeast, { min });
    }

    const addControl = (
        <span data-slot="repeatable-rows-add" className={RR_ADD}>
            <Button
                type="button"
                variant="outline"
                size="sm"
                className={RR_ADD_BUTTON}
                disabled={disabled || atMax}
                onClick={add}
            >
                <PlusIcon />
                {addLabel?.trim() || labels.repeatableRowsAdd}
            </Button>
        </span>
    );

    /** The carried row's place follows the drop line, said as the keys say a move. */
    const followPointer = (current: Carry, target: DragTarget) => {
        const others = drafts.filter((draft) => draft.key !== current.key);
        setCarry({ ...current, place: carryPlaceOfTarget(others, target, keyOf) });
        sayAtRest(
            formatLabel(labels.sortableListMoved, {
                position: target.index + 1,
                count: drafts.length,
            }),
        );
    };

    /** A pointer drag has begun: it picks the row up, as Space does, and the handle takes the focus. */
    const pickUpByPointer = (state: DragState) => {
        const index = drafts.findIndex((draft) => keyOf(draft) === state.id);
        const draft = drafts[index];
        if (draft === undefined) return;
        if (carryRef.current !== null) cancel(carryRef.current, false);
        lift(draft, index, 'pointer');
        const current = carryRef.current as Carry | null;
        // The first move may already be past a neighbour.
        if (current !== null && state.target !== null && state.target.index !== index) {
            followPointer(current, state.target);
        }
        const handle = handleOf(draft.key);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    };

    const drag = usePointerDrag(root, {
        containers: () => {
            const element = root.current;
            if (element === null) return [];
            const rows = shown.flatMap((draft) => {
                const row = rowElement(draft.key);
                return row === null ? [] : [{ id: keyOf(draft), element: row }];
            });
            return [{ id: 'rows', element, items: rows }];
        },
        onChange: (state, previous) => {
            if (state.phase !== 'dragging' || state.id === null) return;
            if (previous.phase !== 'dragging') {
                pickUpByPointer(state);
                return;
            }
            const current = carryRef.current;
            if (current?.by !== 'pointer' || String(current.key) !== state.id) return;
            if (state.target !== null && !sameTarget(state.target, previous.target)) {
                followPointer(current, state.target);
            }
        },
        onDrop: ({ id, to }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || String(current.key) !== id) return;
            const others = drafts.filter((draft) => keyOf(draft) !== id);
            drop({ ...current, place: carryPlaceOfTarget(others, to, keyOf) }, true);
        },
        onCancel: ({ id, reason }) => {
            const current = carryRef.current;
            if (current?.by !== 'pointer' || String(current.key) !== id) return;
            // The Escape is stopped; its repeats are too, as for a carry the keys ended.
            if (reason === 'escape') guard.current?.holdEscape();
            cancel(current, true);
        },
    });
    useLayoutEffect(() => {
        dragRef.current = drag;
    });
    // A carry that ended, however it ended, says no pointer place after its last line.
    const carried = carry !== null;
    useEffect(() => {
        if (!carried) clearTimeout(restTimer.current);
    }, [carried]);
    useEffect(() => () => clearTimeout(restTimer.current), []);
    // A field turned disabled ends a carry, by the keys or by a pointer: nothing is emitted.
    useLayoutEffect(() => {
        const current = carryRef.current;
        if (disabled && current !== null) cancel(current, false);
        // Only the change of `disabled` ends it; `cancel` reads the render it runs in.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [disabled]);
    // So does the text view, which takes the rows and the handle away without a blur.
    useLayoutEffect(() => {
        const current = carryRef.current;
        if (shownView === 'text' && current !== null) cancel(current, false);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [shownView]);
    // The parent removing the dragged row ends the drag as well.
    useLayoutEffect(() => {
        if (dragLost > 0) dragRef.current?.cancel();
    }, [dragLost]);
    // A parent that changes the rows under a drag moves them: the engine measures them again.
    useLayoutEffect(() => {
        if (dragRef.current?.state.phase === 'dragging') dragRef.current.remeasure();
    }, [drafts]);

    const pointerDragging = carry?.by === 'pointer' && drag.state.phase === 'dragging';
    const target = drag.state.target;
    /**
     * Where the drop line is drawn: under the row it lands after, or over the first row when it
     * lands first, in the middle of the gap either way.
     */
    const dropPlace =
        pointerDragging && target !== null && carry !== null
            ? carryPlaceOfTarget(
                  drafts.filter((draft) => draft.key !== carry.key),
                  target,
                  keyOf,
              )
            : null;
    const dropLine =
        dropPlace === null
            ? null
            : dropPlace.after !== null
              ? { key: Number(dropPlace.after), edge: 'after' as const }
              : dropPlace.before !== null
                ? { key: Number(dropPlace.before), edge: 'before' as const }
                : null;
    // The copy under the pointer: the row's rect at the press, moved by the pointer's travel.
    const copy = useRef<HTMLDivElement | null>(null);
    // Every state the engine publishes, a scroll's re-measure included, places it again.
    const dragState = drag.state;
    useLayoutEffect(() => {
        const element = copy.current;
        const anchor = root.current;
        const { origin, translate } = dragState;
        if (element === null || anchor === null || origin === null) return;
        const box = anchor.getBoundingClientRect();
        element.style.left = `${origin.left - box.left + translate.x}px`;
        element.style.top = `${origin.top - box.top + translate.y}px`;
        element.style.width = `${origin.width}px`;
        element.style.height = `${origin.height}px`;
    }, [dragState, pointerDragging]);
    /**
     * The copy's cells: a picture of the dragged row's cells (core's `dragCopyOf`), taken once
     * when the drag begins, so `renderRow` is never called a second time for the row and no id or
     * name is in the document twice.
     */
    const copyCells = useRef<HTMLDivElement | null>(null);
    const copiedKey = pointerDragging ? (carry?.key ?? null) : null;
    useLayoutEffect(() => {
        const host = copyCells.current;
        if (host === null || copiedKey === null) return;
        const cells = rowElement(copiedKey)?.querySelector('[data-slot="repeatable-rows-cells"]');
        if (cells) host.replaceChildren(...dragCopyOf(cells).childNodes);
    }, [copiedKey]);

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            role="group"
            aria-label={namedByLabel ? undefined : (label ?? rest['aria-label'])}
            {...(namedByLabel ? { 'aria-labelledby': `${uid}-label` } : {})}
            data-slot="repeatable-rows"
            className={cn(
                RR_ROOT,
                stack && RR_CONTAINER,
                pointerDragging ? RR_DRAGGING : undefined,
                className,
            )}
        >
            {labelShown || hasText ? (
                <div
                    data-slot={hasText ? 'repeatable-rows-view' : 'repeatable-rows-top'}
                    className={labelShown ? RR_TOP_LABELLED : RR_TOP}
                >
                    {labelShown ? (
                        <Label
                            as="span"
                            id={`${uid}-label`}
                            className={cn(RR_LABEL, disabled ? RR_LABEL_DISABLED : undefined)}
                        >
                            {label}
                        </Label>
                    ) : null}
                    {hasText ? (
                        <SegmentedChoice
                            value={shownView}
                            options={[
                                {
                                    value: 'rows',
                                    label: labels.repeatableRowsViewRows,
                                    // A text kept behind the rows never disables the chosen segment.
                                    disabled: shownView === 'text' && textError !== null,
                                },
                                { value: 'text', label: labels.repeatableRowsViewText },
                            ]}
                            groupLabel={formatLabel(labels.repeatableRowsViewLabel, {
                                label: label ?? '',
                            })}
                            aria-labelledby={label ? undefined : rest['aria-labelledby']}
                            disabled={disabled}
                            className={labelShown ? RR_TOP_SWITCH : undefined}
                            onValueChange={chooseView}
                        />
                    ) : null}
                </div>
            ) : null}
            {shownView === 'text' ? (
                <div data-slot="repeatable-rows-text" className={RR_ROOT}>
                    <Textarea
                        value={text}
                        aria-label={formatLabel(labels.repeatableRowsTextName, {
                            label: label ?? '',
                        })}
                        aria-labelledby={label ? undefined : rest['aria-labelledby']}
                        aria-invalid={textError !== null ? 'true' : undefined}
                        aria-describedby={textError !== null ? `${uid}-text-error` : undefined}
                        disabled={disabled}
                        className={RR_TEXT}
                        onValueChange={onText}
                    />
                    {textError !== null ? (
                        <p id={`${uid}-text-error`} role="alert" className={RR_TEXT_ERROR}>
                            {textError}
                        </p>
                    ) : null}
                </div>
            ) : shown.length > 0 ? (
                <>
                    <div
                        data-slot="repeatable-rows-head"
                        aria-hidden="true"
                        className={cn(RR_GRID, stack?.head)}
                        style={{ gridTemplateColumns: template }}
                    >
                        {reorder ? <span /> : null}
                        {columns.map((column) => (
                            <span key={column.key} className={RR_HEAD}>
                                {column.label}
                            </span>
                        ))}
                        {moveButtons ? <span /> : null}
                        <span />
                    </div>
                    {/* eslint-disable-next-line react-hooks/refs -- `update` reads the latest drafts when a control calls it, in an event; nothing reads them in render */}
                    {shown.map((draft, index) => (
                        <div
                            key={draft.key}
                            role="group"
                            aria-label={rowLine('Row', {
                                index: index + 1,
                                count: shown.length,
                            })}
                            data-slot="repeatable-rows-row"
                            data-row={draft.key}
                            className={cn(
                                RR_GRID,
                                stack?.row,
                                pointerDragging && carry?.key === draft.key
                                    ? RR_ROW_GHOST
                                    : undefined,
                                dropLine?.key === draft.key ? RR_ROW_LINE : undefined,
                            )}
                            style={rowColumns}
                        >
                            {reorder ? (
                                <span
                                    data-slot="repeatable-rows-handle"
                                    {...stackedClass('handle')}
                                >
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon"
                                        className={RR_HANDLE}
                                        aria-label={named(
                                            formatLabel(labels.repeatableRowsReorder, {
                                                index: index + 1,
                                            }),
                                            nameOf(draft.value, index),
                                        )}
                                        aria-describedby={`${uid}-instructions`}
                                        aria-pressed={carry?.key === draft.key ? 'true' : 'false'}
                                        disabled={disabled}
                                        onKeyDown={(event) => onHandleKeyDown(event, draft, index)}
                                        onKeyUp={(event) => {
                                            if (event.key === ' ') event.preventDefault();
                                        }}
                                        onClick={(event) =>
                                            onHandleClick(event.currentTarget, draft, index)
                                        }
                                        onBlur={() => onHandleBlur(draft)}
                                        onPointerDown={(event) => {
                                            if (!disabled) drag.press(event, keyOf(draft));
                                        }}
                                    >
                                        <GripVerticalIcon className={RR_ICON} />
                                    </Button>
                                </span>
                            ) : null}
                            {stack ? (
                                <span
                                    data-slot="repeatable-rows-number"
                                    aria-hidden="true"
                                    className={cn(
                                        stack.number,
                                        reorder && stack.numberBesideHandle,
                                    )}
                                >
                                    {rowLine('Row', { index: index + 1, count: shown.length })}
                                </span>
                            ) : null}
                            <div
                                data-slot="repeatable-rows-cells"
                                className={cn(RR_CELLS, stack?.cells)}
                            >
                                {renderRow(draft.value, {
                                    index,
                                    update: (next) => updateRow(draft.key, next),
                                    field: (key, name) => field(draft, index, key, name),
                                })}
                            </div>
                            {moveButtons ? (
                                <span
                                    data-slot="repeatable-rows-move"
                                    className={cn(RR_MOVE, stack?.move)}
                                    style={atLine(buttonsLine(index))}
                                >
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        aria-label={moveName(draft, index, 'up')}
                                        disabled={disabled || index === 0}
                                        onClick={() => moveBy(draft, 'up')}
                                    >
                                        <ChevronUpIcon className={RR_ICON} />
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        aria-label={moveName(draft, index, 'down')}
                                        disabled={disabled || index === shown.length - 1}
                                        onClick={() => moveBy(draft, 'down')}
                                    >
                                        <ChevronDownIcon className={RR_ICON} />
                                    </Button>
                                </span>
                            ) : null}
                            <span
                                data-slot="repeatable-rows-remove"
                                {...stackedClass('remove')}
                                style={atLine(buttonsLine(index))}
                            >
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={removeName(draft, index)}
                                    disabled={disabled || atMin || locks[index] === true}
                                    disabledReason={lockReason(index)}
                                    onClick={() => remove(draft)}
                                >
                                    <Trash2Icon className={RR_ICON} />
                                </Button>
                            </span>
                            {columns.map((column, columnIndex) => {
                                const message = fieldError(index, column.key);
                                return (
                                    <Fragment key={column.key}>
                                        {stack ? (
                                            <span
                                                data-slot="repeatable-rows-cell-label"
                                                aria-hidden="true"
                                                className={stack.label}
                                                style={atLine(labelLine(columnIndex))}
                                            >
                                                {column.label}
                                            </span>
                                        ) : null}
                                        {typeof message === 'string' ? (
                                            <p
                                                id={`${fieldId(draft, column.key)}-error`}
                                                data-slot="repeatable-rows-field-error"
                                                className={
                                                    stack
                                                        ? cn(RR_ERROR, RR_ERROR_LINE, stack.message)
                                                        : RR_ERROR
                                                }
                                                style={placeAt(
                                                    String(columnIndex + 1 + (reorder ? 1 : 0)),
                                                    messageLine(columnIndex),
                                                    { gridRow: '2' },
                                                )}
                                            >
                                                {message}
                                            </p>
                                        ) : stack ? (
                                            <span
                                                data-slot="repeatable-rows-cell-line"
                                                aria-hidden="true"
                                                className={stack.blank}
                                                style={atLine(messageLine(columnIndex))}
                                            />
                                        ) : null}
                                    </Fragment>
                                );
                            })}
                            {renderDetails !== undefined ? (
                                <>
                                    <div
                                        data-slot="repeatable-rows-details"
                                        className={cn(RR_DETAILS, stack?.details)}
                                        style={placeAt(cellSpan, detailsLine)}
                                    >
                                        {renderDetails(draft.value, {
                                            index,
                                            update: (next) => updateRow(draft.key, next),
                                            field: (key, name) => field(draft, index, key, name),
                                        })}
                                    </div>
                                    {detailErrors(index).map((entry, entryIndex) => (
                                        <p
                                            key={entry.key}
                                            id={`${fieldId(draft, entry.key)}-error`}
                                            data-slot="repeatable-rows-detail-error"
                                            className={cn(RR_ERROR, stack?.message)}
                                            style={placeAt(cellSpan, detailsLine + 1 + entryIndex)}
                                        >
                                            {entry.message}
                                        </p>
                                    ))}
                                </>
                            ) : null}
                            {errors[index]?.row ? (
                                <p
                                    id={`${rowId(draft)}-error`}
                                    className={cn(RR_ERROR, stack?.message)}
                                    style={placeAt('1 / -1', buttonsLine(index) - 1)}
                                >
                                    {errors[index].row}
                                </p>
                            ) : null}
                            {dropLine !== null && dropLine.key === draft.key ? (
                                <span
                                    data-slot="repeatable-rows-drop"
                                    aria-hidden="true"
                                    className={cn(RR_DROP, RR_DROP_EDGE[dropLine.edge])}
                                />
                            ) : null}
                        </div>
                    ))}
                    {pointerDragging && carriedDraft !== undefined ? (
                        <div
                            ref={copy}
                            data-slot="repeatable-rows-copy"
                            aria-hidden="true"
                            inert
                            className={cn(RR_GRID, stack?.row, stack && RR_COPY_STACKED, RR_COPY)}
                            style={rowColumns}
                        >
                            <span className={cn(RR_COPY_GRIP, stack?.handle)}>
                                <GripVerticalIcon className={RR_ICON} />
                            </span>
                            {stack ? (
                                <>
                                    <span className={cn(stack.number, stack.numberBesideHandle)}>
                                        {rowLine('Row', {
                                            index:
                                                shown.findIndex(
                                                    (draft) => draft.key === carriedDraft.key,
                                                ) + 1,
                                            count: shown.length,
                                        })}
                                    </span>
                                    {columns.map((column, columnIndex) => (
                                        <Fragment key={column.key}>
                                            <span
                                                className={stack.label}
                                                style={atLine(labelLine(columnIndex))}
                                            >
                                                {column.label}
                                            </span>
                                            <span
                                                className={stack.blank}
                                                style={atLine(messageLine(columnIndex))}
                                            />
                                        </Fragment>
                                    ))}
                                </>
                            ) : null}
                            <div ref={copyCells} className={cn(RR_CELLS, stack?.cells)} />
                            {moveButtons ? <span {...stackedClass('head')} /> : null}
                            <span {...stackedClass('head')} />
                        </div>
                    ) : null}
                    <div className={RR_FOOT}>
                        {addControl}
                        {countText ? (
                            <span data-slot="repeatable-rows-count" className={RR_COUNT}>
                                {countText}
                            </span>
                        ) : null}
                    </div>
                </>
            ) : (
                <div data-slot="repeatable-rows-empty" className={RR_EMPTY}>
                    {emptyText ?? labels.repeatableRowsEmpty}
                    {addControl}
                </div>
            )}
            {reorder ? (
                <span id={`${uid}-instructions`} className="sr-only">
                    {labels.sortableListInstructions}
                </span>
            ) : null}
            <span
                data-slot="repeatable-rows-live"
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="sr-only"
            >
                {announcement}
            </span>
        </div>
    );
}

import {
    carryEscapeGuard,
    carryPlaceOf,
    formatLabel,
    isHeldCarryKey,
    moveItem,
    placeCarried,
    reconcileDrafts,
    reorderKeyAction,
    reorderTarget,
    sameRow,
    type CarryEscapeGuard,
    type CarryPlace,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import type { ComponentPropsWithRef, KeyboardEvent, ReactNode } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { Button } from '../button';
import { GripVerticalIcon, PlusIcon, Trash2Icon } from '../icon';
import { SegmentedChoice } from '../segmented-choice';
import { Textarea } from '../textarea';
import {
    RR_CELLS,
    RR_COUNT,
    RR_EMPTY,
    RR_ERROR,
    RR_FOOT,
    RR_GRID,
    RR_HANDLE,
    RR_HEAD,
    RR_ICON,
    RR_ROOT,
    RR_TEXT,
    RR_TEXT_ERROR,
    RR_TOP,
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
    /** Reads the text view; with `format`, it turns the text view on. */
    parse?: (text: string) => RepeatableRowsParse<T>;
    /** Writes the rows as the text view's text. */
    format?: (rows: T[]) => string;
    /** The field's name, for the group, the view switch and the text view. */
    label?: string;
    /** What the empty state says; the label contract's line when not given. */
    emptyText?: string;
    /** Disables every control the family draws, and the built-in pair's fields. */
    disabled?: boolean;
    /** A row's controls, one per column, in the columns' order. */
    renderRow: (
        row: T,
        api: {
            index: number;
            update: (next: T) => void;
            field: (key: string) => RepeatableRowsField;
        },
    ) => ReactNode;
};

type Draft<T> = { key: number; value: T };
/**
 * The row being carried by its handle: its key, its name and where it started, and where it is
 * now, told by its neighbours (core's `CarryPlace`), so a value the caller reconciles keeps it.
 */
type Carry = { key: number; label: string; from: number; place: CarryPlace };

let nextKey = 0;
const newKey = () => nextKey++;
function seed<T>(rows: readonly T[]): Draft<T>[] {
    return rows.map((value) => ({ key: newKey(), value }));
}
const keyOf = (draft: { key: number }) => String(draft.key);
const sameRows = (a: readonly unknown[], b: readonly unknown[]) =>
    a.length === b.length && a.every((row, index) => sameRow(row, b[index]));

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const FOCUSABLE =
    'input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])';
const named = (text: string, name: string) => (name ? `${text}: ${name}` : text);

/**
 * Rows a person adds and removes, each drawn by the caller through `renderRow` on one grid with
 * the columns' hidden headings. `field(key)` gives the attributes a column's control binds: its
 * id, its name ("Part, row 2"), and while `validate` reports one, `aria-invalid` and the message
 * it is described by. Add focuses the new row's first control; remove moves the focus to the row
 * that took the removed one's place, else the row above, else the add button; both are announced.
 *
 * A row whose controls are all empty (`isEmpty`) stays on screen and out of the value unless
 * `keepEmpty`. The rows are a draft of their own, each under a key that follows the row, and a
 * value from the caller is reconciled with them (core's `reconcileDrafts`): with as many rows as
 * the drafts hold, by position, so an echo of the field's own value, copied or not, keeps every
 * key, the focus and an empty row on screen; with rows added or removed, by content, so the rows
 * the caller kept keep their keys and an empty row goes. A value equal to one the field emitted
 * and the caller has not rendered yet is an echo and changes nothing, and a caller's array changed
 * in place is read again on its next render. `min` and `max` disable the remove and the add
 * buttons. `reorder` draws a handle before each row with the sortable list's keyboard, words and
 * instruction line; the carry belongs to the row's key and a held key acts once. With both `parse`
 * and `format`, a switch offers a text view, whose text is kept while it does not parse and locks
 * the rows view; without `label` the switch and the text take the field's `aria-labelledby`.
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
    parse,
    format,
    label,
    emptyText,
    disabled = false,
    renderRow,
    className,
    ref,
    ...rest
}: RepeatableRowsProps<T>) {
    const labels = useUiLabels();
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
    const [view, setView] = useState<'rows' | 'text'>('rows');
    const [text, setText] = useState('');
    const [textError, setTextError] = useState<string | null>(null);

    // A value from the caller is read element by element against the last one seen, so a new
    // array equal to it changes nothing and an array changed in place is seen on its next render.
    const [seen, setSeen] = useState<readonly T[] | undefined>(() => value?.slice());
    const [unanswered, setUnanswered] = useState<readonly T[][]>([]);
    if (value !== undefined && (seen === undefined || !sameRows(value, seen))) {
        setSeen(value.slice());
        const echo = unanswered.findIndex((sent) => sameRows(sent, value));
        if (echo >= 0) {
            // The field's own value coming back; an older one is not taken over a newer draft.
            setUnanswered(unanswered.slice(echo + 1));
            if (echo === unanswered.length - 1) {
                const next = reconcileDrafts(drafts, value, inValue, newKey);
                if (next !== drafts) setDrafts(next);
            }
        } else {
            setUnanswered([]);
            const next = reconcileDrafts(drafts, value, inValue, newKey);
            if (next !== drafts) {
                setDrafts(next);
                // The caller changed the rows while the text view is shown: the text follows.
                if (view === 'text' && textError === null) setText(format!(valueOf(next)));
            }
        }
    }

    const [carryState, setCarry] = useState<Carry | null>(null);
    const carriedDraft =
        carryState === null ? undefined : drafts.find((draft) => draft.key === carryState.key);
    const carry = carriedDraft === undefined ? null : carryState;
    const carryRef = useRef(carry);
    useLayoutEffect(() => {
        carryRef.current = carry;
    });
    const shown =
        carry === null || carriedDraft === undefined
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
        const next = valueOf(list);
        // Only a controlled field hears its value back; the last few unanswered are kept.
        if (value !== undefined) setUnanswered((was) => [...was.slice(-7), next]);
        onValueChange?.(next);
    };

    /** Reads the drafts the last change left, so two updates in one handler both stay. */
    function updateRow(key: number, next: T): void {
        commit(
            draftsRef.current.map((entry) =>
                entry.key === key ? { ...entry, value: next } : entry,
            ),
        );
    }

    const errors = validate?.(shown.map((draft) => draft.value)) ?? [];
    const template = [
        ...(reorder ? ['1.5rem'] : []),
        ...columns.map((column) => column.width ?? 'minmax(0,1fr)'),
        '2rem',
    ].join(' ');

    const [announcement, setAnnouncement] = useState('');
    const say = (text: string) =>
        setAnnouncement((previous) => (previous === text ? `${text}${NO_BREAK_SPACE}` : text));
    const nameOf = (row: T, index: number) => rowLabel?.(row, index) ?? '';

    const rowId = (draft: Draft<T>) => `${uid}-row-${draft.key}`;
    const fieldId = (draft: Draft<T>, key: string) => `${rowId(draft)}-${key}`;
    const fieldError = (index: number, key: string) => errors[index]?.fields?.[key];

    const field = (draft: Draft<T>, index: number, key: string): RepeatableRowsField => {
        const column = columns.find((entry) => entry.key === key);
        const own = fieldError(index, key);
        const described = [
            typeof own === 'string' ? `${fieldId(draft, key)}-error` : undefined,
            errors[index]?.row ? `${rowId(draft)}-error` : undefined,
        ].filter(Boolean);
        return {
            id: fieldId(draft, key),
            'aria-label': formatLabel(labels.repeatableRowsFieldName, {
                column: column?.label ?? key,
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
        say(
            named(
                formatLabel(labels.repeatableRowsAdded, { index: list.length }),
                nameOf(draft.value, list.length - 1),
            ),
        );
        pendingFocus.current = () => firstControl(draft.key)?.focus();
    }

    function remove(draft: Draft<T>): void {
        if (atMin) return;
        // A carry ends first, so the row removed is the one the button names.
        if (carry !== null) cancel(carry, false);
        const current = draftsRef.current;
        const index = current.findIndex((entry) => entry.key === draft.key);
        if (index < 0) return;
        const removed = current[index]!;
        const list = current.filter((_, at) => at !== index);
        commit(list);
        say(
            named(
                formatLabel(labels.repeatableRowsRemoved, { index: index + 1 }),
                nameOf(removed.value, index),
            ),
        );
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

    const removeName = (draft: Draft<T>, index: number) => {
        const name = nameOf(draft.value, index);
        return name
            ? formatLabel(labels.repeatableRowsRemoveNamed, { index: index + 1, label: name })
            : formatLabel(labels.repeatableRowsRemove, { index: index + 1 });
    };

    // The handle: the sortable list's keyboard and words, over the rows.
    const carriedName = (draft: Draft<T>, index: number, count: number) =>
        nameOf(draft.value, index) ||
        formatLabel(labels.repeatableRowsRow, { index: index + 1, count });

    function lift(draft: Draft<T>, index: number): void {
        setCarry({
            key: draft.key,
            label: carriedName(draft, index, drafts.length),
            from: index,
            place: carryPlaceOf(drafts, index, keyOf),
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
        // The order as the rows show it now, from the drafts as they are.
        const order = shown.slice();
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
            }
        }, 0);
    }

    // While a row is carried, an Escape aimed inside the rows is cancelled before a dialog
    // around them sees it (core's `carryEscapeGuard`).
    const guard = useRef<CarryEscapeGuard | null>(null);
    useEffect(() => {
        const made = carryEscapeGuard(() => root.current);
        guard.current = made;
        return () => {
            made.dispose();
            guard.current = null;
        };
    }, []);
    const carrying = carry !== null;
    useEffect(() => {
        if (carrying) guard.current?.arm();
        else guard.current?.disarm();
    }, [carrying]);

    // The carried row leaving the drafts ends the carry, and says so.
    if (carryState !== null && carry === null) {
        setCarry(null);
        say(
            formatLabel(labels.sortableListCancelled, {
                label: carryState.label,
                position: carryState.from + 1,
                count: drafts.length,
            }),
        );
    }

    // The text view.

    function chooseView(next: string): void {
        if (next === 'text' && view !== 'text') {
            setText(format!(valueOf(drafts)));
            setTextError(null);
            setView('text');
            return;
        }
        if (next === 'rows' && textError === null) setView('rows');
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
        <span data-slot="repeatable-rows-add">
            <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled || atMax}
                onClick={add}
            >
                <PlusIcon />
                {labels.repeatableRowsAdd}
            </Button>
        </span>
    );

    return (
        <div
            {...rest}
            ref={(node) => {
                root.current = node;
                if (typeof ref === 'function') ref(node);
                else if (ref) ref.current = node;
            }}
            role="group"
            aria-label={label ?? rest['aria-label']}
            data-slot="repeatable-rows"
            className={cn(RR_ROOT, className)}
        >
            {hasText ? (
                <div data-slot="repeatable-rows-view" className={RR_TOP}>
                    <SegmentedChoice
                        value={view}
                        options={[
                            {
                                value: 'rows',
                                label: labels.repeatableRowsViewRows,
                                disabled: textError !== null,
                            },
                            { value: 'text', label: labels.repeatableRowsViewText },
                        ]}
                        groupLabel={formatLabel(labels.repeatableRowsViewLabel, {
                            label: label ?? '',
                        })}
                        aria-labelledby={label ? undefined : rest['aria-labelledby']}
                        disabled={disabled}
                        onValueChange={chooseView}
                    />
                </div>
            ) : null}
            {view === 'text' ? (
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
                        className={RR_GRID}
                        style={{ gridTemplateColumns: template }}
                    >
                        {reorder ? <span /> : null}
                        {columns.map((column) => (
                            <span key={column.key} className={RR_HEAD}>
                                {column.label}
                            </span>
                        ))}
                        <span />
                    </div>
                    {/* eslint-disable-next-line react-hooks/refs -- `update` reads the latest drafts when a control calls it, in an event; nothing reads them in render */}
                    {shown.map((draft, index) => (
                        <div
                            key={draft.key}
                            role="group"
                            aria-label={formatLabel(labels.repeatableRowsRow, {
                                index: index + 1,
                                count: shown.length,
                            })}
                            data-slot="repeatable-rows-row"
                            data-row={draft.key}
                            className={RR_GRID}
                            style={{ gridTemplateColumns: template }}
                        >
                            {reorder ? (
                                <span data-slot="repeatable-rows-handle">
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
                                    >
                                        <GripVerticalIcon className={RR_ICON} />
                                    </Button>
                                </span>
                            ) : null}
                            <div data-slot="repeatable-rows-cells" className={RR_CELLS}>
                                {renderRow(draft.value, {
                                    index,
                                    update: (next) => updateRow(draft.key, next),
                                    field: (key) => field(draft, index, key),
                                })}
                            </div>
                            <span data-slot="repeatable-rows-remove">
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label={removeName(draft, index)}
                                    disabled={disabled || atMin}
                                    onClick={() => remove(draft)}
                                >
                                    <Trash2Icon className={RR_ICON} />
                                </Button>
                            </span>
                            {columns.map((column, columnIndex) => {
                                const message = fieldError(index, column.key);
                                return typeof message === 'string' ? (
                                    <p
                                        key={column.key}
                                        id={`${fieldId(draft, column.key)}-error`}
                                        data-slot="repeatable-rows-field-error"
                                        className={RR_ERROR}
                                        style={{
                                            gridColumn: String(columnIndex + 1 + (reorder ? 1 : 0)),
                                            gridRow: '2',
                                        }}
                                    >
                                        {message}
                                    </p>
                                ) : (
                                    <Fragment key={column.key} />
                                );
                            })}
                            {errors[index]?.row ? (
                                <p
                                    id={`${rowId(draft)}-error`}
                                    className={RR_ERROR}
                                    style={{ gridColumn: '1 / -1' }}
                                >
                                    {errors[index].row}
                                </p>
                            ) : null}
                        </div>
                    ))}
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

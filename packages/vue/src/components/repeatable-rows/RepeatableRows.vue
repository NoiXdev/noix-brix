<script setup lang="ts" generic="T">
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
    type CarryPlace,
    type ReorderKey,
} from '@noix-dev/brix-core';
import { computed, nextTick, onBeforeUnmount, ref, shallowRef, useAttrs, useId, watch } from 'vue';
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

/**
 * Rows a person adds and removes, each drawn by the caller in the `row` slot on one grid with the
 * columns' hidden headings. `field(key)` gives the attributes a column's control binds: its id,
 * its name ("Part, row 2"), and while `validate` reports one, `aria-invalid` and the message it
 * is described by. Add focuses the new row's first control; remove moves the focus to the row
 * that took the removed one's place, else the row above, else the add button; both are announced.
 *
 * A row whose controls are all empty (`isEmpty`) stays on screen and out of the value unless
 * `keepEmpty`. The rows are a draft of their own, each under a key that follows the row, and a
 * value from the caller is reconciled with them (core's `reconcileDrafts`): with as many rows as
 * the drafts hold, by position, so an echo of the field's own value, copied or not, keeps every
 * key, the focus and an empty row on screen; with rows added or removed, by content, so the rows
 * the caller kept keep their keys and an empty row goes. A change the caller makes to its own
 * array in place is drawn too. `min` and `max` disable the remove and the add buttons. `reorder`
 * draws a handle before each row with the sortable list's keyboard, words and instruction line;
 * the carry belongs to the row's key and a held key acts once. With both `parse` and `format`, a
 * switch offers a text view, whose text is kept while it does not parse and locks the rows view;
 * without `label` the switch and the text take the field's `aria-labelledby`.
 */
const props = withDefaults(
    defineProps<{
        /** The rows the field holds, without the empty ones unless `keepEmpty`. */
        modelValue: T[];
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
        class?: string;
    }>(),
    {
        min: undefined,
        max: undefined,
        rowLabel: undefined,
        validate: undefined,
        isEmpty: undefined,
        keepEmpty: false,
        reorder: false,
        parse: undefined,
        format: undefined,
        label: undefined,
        emptyText: undefined,
        disabled: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The rows after every change, without the empty ones unless `keepEmpty`. */
    (e: 'update:modelValue', rows: T[]): void;
}>();

defineSlots<{
    /** A row's controls, one per column, in the columns' order. */
    row?(props: {
        row: T;
        index: number;
        update: (next: T) => void;
        field: (key: string) => RepeatableRowsField;
    }): unknown;
}>();

const labels = useUiLabels();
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
let lastEmitted: readonly T[] | null = null;
// Read element by element, so a parent's `push` or `splice` on its own array is seen as well.
watch(
    () => props.modelValue.slice(),
    (value) => {
        const echo =
            lastEmitted !== null &&
            lastEmitted.length === value.length &&
            lastEmitted.every((row, index) => sameRow(row, value[index]));
        const next = reconcileDrafts(drafts.value, value, inValue, newKey);
        if (next === drafts.value) return;
        drafts.value = next;
        // The caller changed the rows while the text view is shown: the text follows them.
        if (!echo && view.value === 'text' && textError.value === null) {
            text.value = props.format!(valueOf(next));
        }
    },
);

function commit(list: Draft[]): void {
    drafts.value = list;
    const value = valueOf(list);
    lastEmitted = value;
    emit('update:modelValue', value);
}

/**
 * The row being carried by its handle: its key, its name and where it started, and where it is
 * now, told by its neighbours (core's `CarryPlace`), so a value the caller reconciles keeps it.
 */
const carry = shallowRef<{ key: number; label: string; from: number; place: CarryPlace } | null>(
    null,
);
const carried = computed(() => {
    const current = carry.value;
    if (current === null) return null;
    return drafts.value.find((draft) => draft.key === current.key) ?? null;
});
const shown = computed(() => {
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
// The carried row leaving the drafts ends the carry, and says so.
watch(
    () => carry.value !== null && carried.value === null,
    (gone) => {
        if (gone) cancel(false);
    },
);

const errors = computed(() => props.validate?.(shown.value.map((draft) => draft.value)) ?? []);

const template = computed(() =>
    [
        ...(props.reorder ? ['1.5rem'] : []),
        ...props.columns.map((column) => column.width ?? 'minmax(0,1fr)'),
        '2rem',
    ].join(' '),
);

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
const announcement = ref('');
function say(text: string): void {
    announcement.value = announcement.value === text ? `${text}${NO_BREAK_SPACE}` : text;
}
const named = (text: string, name: string) => (name ? `${text}: ${name}` : text);
const nameOf = (row: T, index: number) => props.rowLabel?.(row, index) ?? '';

const rowId = (draft: Draft) => `${uid}-row-${draft.key}`;
const fieldId = (draft: Draft, key: string) => `${rowId(draft)}-${key}`;

function fieldError(index: number, key: string): string | true | undefined {
    return errors.value[index]?.fields?.[key];
}

function field(draft: Draft, index: number, key: string): RepeatableRowsField {
    const column = props.columns.find((entry) => entry.key === key);
    const own = fieldError(index, key);
    const described = [
        typeof own === 'string' ? `${fieldId(draft, key)}-error` : undefined,
        errors.value[index]?.row ? `${rowId(draft)}-error` : undefined,
    ].filter(Boolean);
    return {
        id: fieldId(draft, key),
        'aria-label': formatLabel(labels.value.repeatableRowsFieldName, {
            column: column?.label ?? key,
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
    say(
        named(
            formatLabel(labels.value.repeatableRowsAdded, { index: list.length }),
            nameOf(draft.value, list.length - 1),
        ),
    );
    void nextTick(() => firstControl(draft.key)?.focus());
}

function remove(draft: Draft): void {
    if (atMin.value) return;
    // A carry ends first, so the row removed is the one the button names.
    cancel(false);
    const index = drafts.value.findIndex((entry) => entry.key === draft.key);
    if (index < 0) return;
    const removed = drafts.value[index]!;
    const list = drafts.value.filter((_, at) => at !== index);
    commit(list);
    say(
        named(
            formatLabel(labels.value.repeatableRowsRemoved, { index: index + 1 }),
            nameOf(removed.value, index),
        ),
    );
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

function removeName(draft: Draft, index: number): string {
    const name = nameOf(draft.value, index);
    return name
        ? formatLabel(labels.value.repeatableRowsRemoveNamed, { index: index + 1, label: name })
        : formatLabel(labels.value.repeatableRowsRemove, { index: index + 1 });
}

// The handle: the sortable list's keyboard and words, over the rows.
const carriedName = (draft: Draft, index: number) =>
    nameOf(draft.value, index) ||
    formatLabel(labels.value.repeatableRowsRow, { index: index + 1, count: shown.value.length });

const handleOf = (key: number) =>
    rowElement(key)?.querySelector<HTMLElement>('[data-slot="repeatable-rows-handle"] button') ??
    null;
function refocus(key: number): void {
    void nextTick(() => {
        const handle = handleOf(key);
        if (handle !== null && document.activeElement !== handle) handle.focus();
    });
}

function lift(draft: Draft, index: number): void {
    carry.value = {
        key: draft.key,
        label: carriedName(draft, index),
        from: index,
        place: carryPlaceOf(drafts.value, index, keyOf),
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
    // The order as the rows show it now, from the drafts as they are.
    const order = shown.value.slice();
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
        }
    }, 0);
}

// While a row is carried, an Escape aimed inside the rows is cancelled before a dialog around
// them sees it (core's `carryEscapeGuard`).
const guard = carryEscapeGuard(() => root.value);
watch(
    () => carry.value !== null,
    (carrying) => (carrying ? guard.arm() : guard.disarm()),
);
onBeforeUnmount(() => guard.dispose());

// The text view.
const hasText = computed(() => props.parse !== undefined && props.format !== undefined);
const view = ref<'rows' | 'text'>('rows');
const text = ref('');
const textError = ref<string | null>(null);
const viewOptions = computed(() => [
    {
        value: 'rows',
        label: labels.value.repeatableRowsViewRows,
        disabled: textError.value !== null,
    },
    { value: 'text', label: labels.value.repeatableRowsViewText },
]);

function chooseView(next: string): void {
    if (next === 'text' && view.value !== 'text') {
        text.value = props.format!(valueOf(drafts.value));
        textError.value = null;
    }
    if (next === 'rows' && textError.value !== null) return;
    view.value = next === 'text' ? 'text' : 'rows';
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
        :aria-label="props.label"
        data-slot="repeatable-rows"
        :class="cn(RR_ROOT, props.class)"
    >
        <div v-if="hasText" data-slot="repeatable-rows-view" :class="RR_TOP">
            <SegmentedChoice
                :model-value="view"
                :options="viewOptions"
                :group-label="
                    formatLabel(labels.repeatableRowsViewLabel, { label: props.label ?? '' })
                "
                :aria-labelledby="props.label ? undefined : attrs['aria-labelledby']"
                :disabled="props.disabled"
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
                :class="RR_GRID"
                :style="{ gridTemplateColumns: template }"
            >
                <span v-if="props.reorder" />
                <span v-for="column in props.columns" :key="column.key" :class="RR_HEAD">{{
                    column.label
                }}</span>
                <span />
            </div>
            <div
                v-for="(draft, index) in shown"
                :key="draft.key"
                role="group"
                :aria-label="
                    formatLabel(labels.repeatableRowsRow, { index: index + 1, count: shown.length })
                "
                data-slot="repeatable-rows-row"
                :data-row="draft.key"
                :class="RR_GRID"
                :style="{ gridTemplateColumns: template }"
            >
                <span v-if="props.reorder" data-slot="repeatable-rows-handle">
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
                    >
                        <GripVerticalIcon :class="RR_ICON" />
                    </Button>
                </span>
                <div data-slot="repeatable-rows-cells" :class="RR_CELLS">
                    <slot
                        name="row"
                        :row="draft.value"
                        :index="index"
                        :update="(next: T) => update(draft, next)"
                        :field="(key: string) => field(draft, index, key)"
                    />
                </div>
                <span data-slot="repeatable-rows-remove">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        :aria-label="removeName(draft, index)"
                        :disabled="props.disabled || atMin"
                        @click="remove(draft)"
                    >
                        <Trash2Icon :class="RR_ICON" />
                    </Button>
                </span>
                <template v-for="(column, columnIndex) in props.columns" :key="column.key">
                    <p
                        v-if="typeof fieldError(index, column.key) === 'string'"
                        :id="`${fieldId(draft, column.key)}-error`"
                        data-slot="repeatable-rows-field-error"
                        :class="RR_ERROR"
                        :style="{
                            gridColumn: String(columnIndex + 1 + (props.reorder ? 1 : 0)),
                            gridRow: '2',
                        }"
                    >
                        {{ fieldError(index, column.key) }}
                    </p>
                </template>
                <p
                    v-if="errors[index]?.row"
                    :id="`${rowId(draft)}-error`"
                    :class="RR_ERROR"
                    :style="{ gridColumn: '1 / -1' }"
                >
                    {{ errors[index]!.row }}
                </p>
            </div>
            <div :class="RR_FOOT">
                <span data-slot="repeatable-rows-add">
                    <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        :disabled="props.disabled || atMax"
                        @click="add"
                    >
                        <PlusIcon />
                        {{ labels.repeatableRowsAdd }}
                    </Button>
                </span>
                <span v-if="countText" data-slot="repeatable-rows-count" :class="RR_COUNT">{{
                    countText
                }}</span>
            </div>
        </template>
        <div v-else data-slot="repeatable-rows-empty" :class="RR_EMPTY">
            {{ props.emptyText ?? labels.repeatableRowsEmpty }}
            <span data-slot="repeatable-rows-add">
                <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    :disabled="props.disabled || atMax"
                    @click="add"
                >
                    <PlusIcon />
                    {{ labels.repeatableRowsAdd }}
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

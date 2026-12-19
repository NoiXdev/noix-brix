<script setup lang="ts">
import { REPEATABLE_ROWS_LABELS, formatLabel } from '@noix-dev/brix-core';
import { computed, useAttrs } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { Input } from '../input';
import { formatKeyValue, keyValueEmpty, parseKeyValue } from './keyValue';
import RepeatableRows from './RepeatableRows.vue';
import type { KeyValueRow, RowErrors } from './types';

/**
 * Name and value pairs, the built-in row of `RepeatableRows`: two fields per row, a row named
 * "name=value", and a row with both fields blank left out of the value unless `keepEmpty`.
 * `textView` adds the text view, one `name=value` row per line, split at the first `=`; a line
 * without one is refused with its number. Duplicate names are the caller's to refuse through
 * `validate`.
 */
const props = withDefaults(
    defineProps<
        {
            /** The pairs the field holds. */
            modelValue: KeyValueRow[];
            /** The first column's heading; the label contract's "Name" when not given. */
            keyLabel?: string;
            /** The second column's heading; the label contract's "Value" when not given. */
            valueLabel?: string;
            /** Adds the `name=value` text view. */
            textView?: boolean;
            /** The fewest rows: at this many every remove button is disabled. */
            min?: number;
            /** The most rows: at this many the add button is disabled. */
            max?: number;
            /** A row's name; "name=value" when not given. */
            rowLabel?: (row: KeyValueRow, index: number) => string;
            /** Run on every change, over every row on screen, in order. */
            validate?: (rows: KeyValueRow[]) => (RowErrors | undefined)[];
            /** Whether a row counts as empty; both fields blank when not given. */
            isEmpty?: (row: KeyValueRow) => boolean;
            /** Emits an empty row too. */
            keepEmpty?: boolean;
            /** Draws a handle before each row that moves it. */
            reorder?: boolean;
            /** The field's name, for the group, the view switch and the text view. */
            label?: string;
            /** What the empty state says; the label contract's line when not given. */
            emptyText?: string;
            /** Disables every control the family draws, and the built-in pair's fields. */
            disabled?: boolean;
            class?: string;
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        keyLabel: undefined,
        valueLabel: undefined,
        textView: false,
        min: undefined,
        max: undefined,
        rowLabel: undefined,
        validate: undefined,
        isEmpty: undefined,
        keepEmpty: false,
        reorder: false,
        label: undefined,
        emptyText: undefined,
        disabled: false,
        class: undefined,
    },
);

defineOptions({ inheritAttrs: false });

/**
 * The attributes handed on to the rows, less what only `RepeatableRows` takes: server messages, a
 * row key and the move buttons are not the built-in pair's, and an attribute would otherwise reach
 * them as props.
 */
const REFUSED = new Set([
    'errors',
    'rowKey',
    'row-key',
    'rowkey',
    'moveButtons',
    'move-buttons',
    'movebuttons',
]);
const attrs = useAttrs();
const passOn = computed(() =>
    Object.fromEntries(Object.entries(attrs).filter(([key]) => !REFUSED.has(key))),
);

const emit = defineEmits<{
    /** The pairs after every change, without the empty ones unless `keepEmpty`. */
    (e: 'update:modelValue', rows: KeyValueRow[]): void;
}>();

const labels = useFamilyLabels(REPEATABLE_ROWS_LABELS);
const columns = computed(() => [
    { key: 'key', label: props.keyLabel ?? labels.value.keyValueRowsKey },
    { key: 'value', label: props.valueLabel ?? labels.value.keyValueRowsValue },
]);
const create = (): KeyValueRow => ({ key: '', value: '' });
const name = (row: KeyValueRow, index: number) =>
    props.rowLabel
        ? props.rowLabel(row, index)
        : keyValueEmpty(row)
          ? ''
          : `${row.key}=${row.value}`;
const parse = (text: string) =>
    parseKeyValue(text, (line) => formatLabel(labels.value.keyValueRowsLineError, { line }));
</script>

<template>
    <RepeatableRows
        :model-value="props.modelValue"
        :create="create"
        :columns="columns"
        :min="props.min"
        :max="props.max"
        :row-label="name"
        :validate="props.validate"
        :is-empty="props.isEmpty ?? keyValueEmpty"
        :keep-empty="props.keepEmpty"
        :reorder="props.reorder"
        :parse="props.textView ? parse : undefined"
        :format="props.textView ? formatKeyValue : undefined"
        :label="props.label"
        :empty-text="props.emptyText"
        :disabled="props.disabled"
        :class="props.class"
        v-bind="passOn"
        @update:model-value="(rows: KeyValueRow[]) => emit('update:modelValue', rows)"
    >
        <template #row="{ row, update, field }">
            <Input
                v-bind="field('key')"
                :model-value="row.key"
                :disabled="props.disabled"
                @update:model-value="(key: string | number) => update({ ...row, key: String(key) })"
            />
            <Input
                v-bind="field('value')"
                :model-value="row.value"
                :disabled="props.disabled"
                @update:model-value="
                    (value: string | number) => update({ ...row, value: String(value) })
                "
            />
        </template>
    </RepeatableRows>
</template>

<script setup lang="ts">
import { REPEATABLE_ROWS_LABELS, formatLabel } from '@noix-dev/brix-core';
import { computed, useAttrs } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import type { ElementPassThrough } from '../../lib/passThrough';
import { Input } from '../input';
import { formatKeyValue, keyValueEmpty, parseKeyValue } from './keyValue';
import RepeatableRows from './RepeatableRows.vue';
import type { KeyValueRow } from './types';
import type { KeyValueRowsProps } from './props';

/**
 * Name and value pairs, the built-in row of `RepeatableRows`: two fields per row, a row named
 * "name=value", and a row with both fields blank left out of the value unless `keepEmpty`.
 * `textView` adds the text view, one `name=value` row per line, split at the first `=`; a line
 * without one is refused with its number. Duplicate names are the caller's to refuse through
 * `validate`.
 *
 * `maskValues` is for values that must not show on a screen: each is a password field the browser is
 * asked neither to fill in nor to keep (`autocomplete="new-password"`, which a browser or a password
 * manager may still pass over), a row is named by its name alone, `rowLabel` is given an empty value,
 * and there is no text view. No value is then in a name, an announcement or the page's text; what
 * `validate` and `canRemove` say is the caller's own wording.
 */
const props = withDefaults(
    defineProps<KeyValueRowsProps & /* @vue-ignore */ ElementPassThrough>(),
    {
        keyLabel: undefined,
        valueLabel: undefined,
        textView: false,
        maskValues: false,
        view: undefined,
        defaultView: undefined,
        defaultText: undefined,
        min: undefined,
        max: undefined,
        rowLabel: undefined,
        validate: undefined,
        isEmpty: undefined,
        keepEmpty: false,
        reorder: false,
        canRemove: undefined,
        label: undefined,
        emptyText: undefined,
        stackBelow: undefined,
        addLabel: undefined,
        itemLabel: undefined,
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
    /** The view a person chose, before it is shown while the caller holds `view`. */
    (e: 'update:view', view: 'rows' | 'text'): void;
}>();

const labels = useFamilyLabels(REPEATABLE_ROWS_LABELS);
const columns = computed(() => [
    { key: 'key', label: props.keyLabel ?? labels.value.keyValueRowsKey },
    { key: 'value', label: props.valueLabel ?? labels.value.keyValueRowsValue },
]);
const create = (): KeyValueRow => ({ key: '', value: '' });
const hasText = computed(() => props.textView && !props.maskValues);
function name(row: KeyValueRow, index: number): string {
    if (props.rowLabel) {
        return props.rowLabel(props.maskValues ? { ...row, value: '' } : row, index);
    }
    if (props.maskValues) return row.key.trim();
    return keyValueEmpty(row) ? '' : `${row.key}=${row.value}`;
}
// A name beside a password would be offered as the user name to keep with it.
const nameField = computed(() => (props.maskValues ? { autocomplete: 'off' } : {}));
const valueField = computed(() =>
    props.maskValues ? { type: 'password', autocomplete: 'new-password' } : {},
);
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
        :can-remove="props.canRemove"
        :parse="hasText ? parse : undefined"
        :format="hasText ? formatKeyValue : undefined"
        :view="props.view"
        :default-view="props.defaultView"
        :default-text="props.defaultText"
        :label="props.label"
        :show-label="props.showLabel"
        :stack-below="props.stackBelow"
        :empty-text="props.emptyText"
        :add-label="props.addLabel"
        :item-label="props.itemLabel"
        :disabled="props.disabled"
        :class="props.class"
        v-bind="passOn"
        @update:model-value="(rows: KeyValueRow[]) => emit('update:modelValue', rows)"
        @update:view="(view: 'rows' | 'text') => emit('update:view', view)"
    >
        <template #row="{ row, update, field }">
            <Input
                v-bind="{ ...field('key'), ...nameField }"
                :model-value="row.key"
                :disabled="props.disabled"
                @update:model-value="(key: string | number) => update({ ...row, key: String(key) })"
            />
            <Input
                v-bind="{ ...field('value'), ...valueField }"
                :model-value="row.value"
                :disabled="props.disabled"
                @update:model-value="
                    (value: string | number) => update({ ...row, value: String(value) })
                "
            />
        </template>
    </RepeatableRows>
</template>

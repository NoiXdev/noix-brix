<script setup lang="ts">
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import { computed } from 'vue';
import { SELECT_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import Select from './Select.vue';
import SelectContent from './SelectContent.vue';
import SelectItem from './SelectItem.vue';
import SelectTrigger from './SelectTrigger.vue';
import SelectValue from './SelectValue.vue';
import type { SelectFieldOption } from './types';

/**
 * A select from an `options` array, in one tag: it composes `Select`, `SelectTrigger`,
 * `SelectValue`, `SelectContent` and one `SelectItem` per option. Its trigger is full width,
 * which is the only thing it draws differently from that composition.
 *
 * Every attribute, `class` included, lands on the trigger, so a `FormField`'s `id` names it,
 * its `describedBy` describes it, and `aria-invalid` draws its invalid edge. `name` and
 * `required` go to the root, which draws a hidden native `<select>` for a form.
 *
 * An option whose value is `''` is not drawn: the engine reserves the empty value for "nothing
 * chosen", and `''` or no value both show the placeholder. A value the options do not hold is
 * kept and never rewritten, and the trigger shows the placeholder's words for it, as the React
 * field does (without marking itself `data-placeholder`, because a value is held).
 *
 * To pick an option in a test: find the trigger by its role and name
 * (`getByRole('combobox', { name })`), open it with a pointer press or with focus and Enter,
 * then press the option found by `getByRole('option', { name })`. `selectOption()` does not
 * apply, because there is no native `<select>` to drive.
 */

defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The chosen option's value. Left out, the field keeps its own. */
            modelValue?: string;
            /** The options, drawn in this order. */
            options: readonly SelectFieldOption[];
            /** The trigger's text while nothing is chosen. Defaults to the label contract's. */
            placeholder?: string;
            /** Shuts the whole field. */
            disabled?: boolean;
            /** The form field name of the hidden native select. */
            name?: string;
            /** Marks the hidden native select required. */
            required?: boolean;
            /** The trigger's height: `default`, or `sm` for a toolbar. */
            size?: 'sm' | 'default';
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'disabled' | 'name'>
    >(),
    { modelValue: undefined, placeholder: undefined, name: undefined, size: 'default' },
);

const emit = defineEmits<{
    /** The value of the option a person chose. */
    (e: 'update:modelValue', value: string): void;
}>();

const labels = useFamilyLabels(SELECT_LABELS);
const drawn = computed(() => props.options.filter((option) => option.value !== ''));

function onChange(value: unknown): void {
    emit('update:modelValue', value as string);
}
</script>

<template>
    <Select
        :model-value="modelValue"
        :disabled="disabled"
        :name="name"
        :required="required"
        @update:model-value="onChange"
    >
        <SelectTrigger v-bind="$attrs" :size="size" :class="cn('w-full', $attrs.class as string)">
            <SelectValue :placeholder="placeholder ?? labels.selectPlaceholder" />
        </SelectTrigger>
        <SelectContent>
            <SelectItem
                v-for="option in drawn"
                :key="option.value"
                :value="option.value"
                :disabled="option.disabled"
            >
                {{ option.label }}
            </SelectItem>
        </SelectContent>
    </Select>
</template>

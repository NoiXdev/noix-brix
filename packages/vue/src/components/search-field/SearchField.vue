<script setup lang="ts">
import { useVModel } from '@vueuse/core';
import { computed, onBeforeUnmount, ref, useAttrs, type HTMLAttributes } from 'vue';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { useTextFieldModel } from '../../lib/textFieldModel';
import { Button } from '../button';
import { SearchIcon, XIcon } from '../icon';
import {
    SEARCH_FIELD_BOX,
    SEARCH_FIELD_BOX_DISABLED,
    SEARCH_FIELD_BOX_FOCUS_EDGE,
    SEARCH_FIELD_CLEAR,
    SEARCH_FIELD_CLEAR_ICON,
    SEARCH_FIELD_ICON,
    SEARCH_FIELD_INPUT,
} from './searchFieldClasses';

/**
 * A search input in a field box, with a clear button and a debounced `search`.
 *
 * The box is the `Input` recipe: the resting `--muted-foreground` edge, the dark fill, the focus
 * ring and its gap drawn behind `focus-within:` (as `Combobox` draws it), the invalid edge at full
 * strength and `opacity-50` while disabled. A leading glyph (the `icon` slot, the magnifier by
 * default) and, only while there is text, a 24px clear button named "Clear search".
 *
 * `search` is the query to run: `debounce` ms (250) after the last key, at once on Enter, and at
 * once with `''` when the text is cleared, by the clear button (which then focuses the field) or
 * by Escape. Escape with text clears it and stops the event; Escape on an empty field is left to
 * whatever holds the field (a dialog, a bar). A key held down, and a key pressed while an input
 * method composes, does nothing.
 *
 * `class` and `style` land on the box; every other attribute lands on the input, so a
 * `FormField`'s `attrs` (`id`, `aria-describedby`, `aria-invalid`, `disabled`) reach the control
 * they describe. `aria-invalid` is also put on the box, which draws the edge. `label` is the
 * input's name when no `FormField` names it.
 *
 * @domTarget input
 * @slot icon - - The leading glyph in place of the magnifier, drawn at 15px and hidden.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** The field's text. */
        modelValue?: string;
        /** Milliseconds of no typing before `search` is emitted. */
        debounce?: number;
        /** The input's accessible name, when no `FormField` label names it. */
        label?: string;
        /** The text shown while the field is empty. */
        placeholder?: string;
        /** Fades the field and takes it out of use. */
        disabled?: boolean;
        class?: HTMLAttributes['class'];
    }>(),
    {
        modelValue: undefined,
        debounce: 250,
        label: undefined,
        placeholder: undefined,
        disabled: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Called with the field's text after every change, `''` when it is cleared. */
    (e: 'update:modelValue', value: string): void;
    /** The query to run: after the debounce, on Enter, or `''` when the text is cleared. */
    (e: 'search', query: string): void;
}>();

const modelValue = useVModel(props, 'modelValue', emit, { passive: true, defaultValue: '' });
const attrs = useAttrs();
const labels = useUiLabels();
const input = ref<HTMLInputElement | null>(null);

// The text model reads and writes `model` as a string or a number; this field only ever holds a
// string, which is what the input's own `value` is.
const textModel = modelValue as unknown as Parameters<typeof useTextFieldModel>[0];
const inputAttrs = new Proxy(attrs, {
    ownKeys: (target) => Reflect.ownKeys(target).filter((k) => k !== 'class' && k !== 'style'),
});
const { bound, vFieldValue } = useTextFieldModel(textModel, inputAttrs);

const hasText = computed(() => (modelValue.value ?? '') !== '');
const invalid = computed(() => attrs['aria-invalid'] as HTMLAttributes['aria-invalid']);
const isInvalid = computed(() => invalid.value !== undefined && String(invalid.value) !== 'false');

let timer: ReturnType<typeof setTimeout> | undefined;
function cancel(): void {
    clearTimeout(timer);
    timer = undefined;
}
onBeforeUnmount(cancel);

function searchNow(query: string): void {
    cancel();
    emit('search', query);
}

function clear(): void {
    modelValue.value = '';
    searchNow('');
}

const own: Record<string, Listener> = {
    onInput(event) {
        // The text model leaves the text alone while an input method composes, and dispatches a
        // plain `input` once it ends: that one carries the finished text.
        if ((event as InputEvent).isComposing) return;
        const query = (event.target as HTMLInputElement).value;
        cancel();
        timer = setTimeout(() => {
            timer = undefined;
            emit('search', query);
        }, props.debounce);
    },
    onKeydown(event) {
        const key = event as KeyboardEvent;
        if (key.isComposing || key.keyCode === 229 || key.repeat) return;
        if (key.key === 'Enter') {
            searchNow((key.target as HTMLInputElement).value);
        } else if (key.key === 'Escape' && hasText.value) {
            key.preventDefault();
            key.stopPropagation();
            clear();
        }
    },
};

function onClear(): void {
    clear();
    input.value?.focus();
}
</script>

<template>
    <div
        data-slot="search-field"
        :aria-invalid="invalid"
        :data-disabled="props.disabled ? '' : undefined"
        :style="attrs.style as HTMLAttributes['style']"
        :class="
            cn(
                SEARCH_FIELD_BOX,
                !isInvalid && SEARCH_FIELD_BOX_FOCUS_EDGE,
                props.disabled && SEARCH_FIELD_BOX_DISABLED,
                props.class,
            )
        "
    >
        <span data-slot="search-field-icon" aria-hidden="true" :class="SEARCH_FIELD_ICON">
            <slot name="icon"><SearchIcon /></slot>
        </span>
        <input
            ref="input"
            v-field-value="modelValue"
            v-bind="consumerFirst(bound(), own)"
            data-slot="search-field-input"
            type="search"
            :aria-label="(attrs['aria-label'] as string | undefined) ?? props.label"
            :placeholder="props.placeholder"
            :disabled="props.disabled"
            :class="SEARCH_FIELD_INPUT"
        />
        <Button
            v-if="hasText && !props.disabled"
            data-slot="search-field-clear"
            type="button"
            variant="ghost"
            size="icon-xs"
            :aria-label="labels.searchFieldClear"
            :class="SEARCH_FIELD_CLEAR"
            @click="onClear"
        >
            <XIcon :class="SEARCH_FIELD_CLEAR_ICON" />
        </Button>
    </div>
</template>

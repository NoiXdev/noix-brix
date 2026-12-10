<script setup lang="ts">
import { useVModel } from '@vueuse/core';
import { computed, onBeforeUnmount, ref, useAttrs, watch, type HTMLAttributes } from 'vue';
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
 * by Escape. A search waiting for the debounce is dropped when the text is changed from outside
 * (a page's "Reset filters"), when the field is disabled or made read-only, and when it unmounts,
 * so it never runs a query the field no longer shows.
 *
 * One Escape does one thing. With text, in the input or on the clear button, it clears the field
 * and stops the event, so a layer around it (a `Dialog`, a `PopoverPanel`) stays open; on an empty
 * or read-only field it is left to whatever holds the field. A held Escape is one press. A key
 * held down, and a key pressed while an input method composes, does nothing.
 *
 * `class` and `style` land on the box; every other attribute lands on the input, so a
 * `FormField`'s `attrs` (`id`, `aria-describedby`, `aria-invalid`, `disabled`) reach the control
 * they describe. `aria-invalid` is also put on the box, which draws the edge; under focus an
 * invalid box keeps its destructive edge and draws the focus ring over the halo. `label` is the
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
        /** Fades the field and takes it out of use; a search waiting for the debounce is dropped. */
        disabled?: boolean;
        /**
         * The text can be read and searched on Enter but not changed: no clear button, and Escape
         * is left to whatever holds the field. A search waiting for the debounce is dropped.
         */
        readonly?: boolean;
        class?: HTMLAttributes['class'];
    }>(),
    {
        modelValue: undefined,
        debounce: 250,
        label: undefined,
        placeholder: undefined,
        disabled: false,
        readonly: false,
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
const canClear = computed(() => hasText.value && !props.disabled && !props.readonly);
const invalid = computed(() => attrs['aria-invalid'] as HTMLAttributes['aria-invalid']);
const isInvalid = computed(() => invalid.value !== undefined && String(invalid.value) !== 'false');

let timer: ReturnType<typeof setTimeout> | undefined;
// The text the search waiting for the debounce will run.
let pending: string | undefined;
function cancel(): void {
    clearTimeout(timer);
    timer = undefined;
    pending = undefined;
}
onBeforeUnmount(cancel);
// Once the field shows another text than the waiting search's (the page reset it), or is out of
// use, that search is dropped.
watch(
    () => modelValue.value ?? '',
    (text) => {
        if (timer !== undefined && text !== pending) cancel();
    },
);
watch(
    () => props.disabled || props.readonly,
    (off) => {
        if (off) cancel();
    },
);

function searchNow(query: string): void {
    cancel();
    emit('search', query);
}

function clear(): void {
    modelValue.value = '';
    searchNow('');
}

// The Escape that cleared the field is held down now: its repeats are the same press.
let held = false;

/**
 * Escape on the input or on the clear button: one press, one thing. Each binds it on itself
 * rather than on the box, so the key is never a second listener on its way up.
 */
function onEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    if (event.repeat) {
        if (held) {
            event.preventDefault();
            event.stopPropagation();
        }
        return;
    }
    held = false;
    if (event.isComposing || event.keyCode === 229 || !canClear.value) return;
    event.preventDefault();
    event.stopPropagation();
    held = true;
    clear();
    if (event.target !== input.value) input.value?.focus();
}

const own: Record<string, Listener> = {
    onInput(event) {
        // The text model leaves the text alone while an input method composes, and dispatches a
        // plain `input` once it ends: that one carries the finished text.
        if ((event as InputEvent).isComposing) return;
        const query = (event.target as HTMLInputElement).value;
        cancel();
        pending = query;
        timer = setTimeout(() => {
            timer = undefined;
            pending = undefined;
            emit('search', query);
        }, props.debounce);
    },
    onKeydown(event) {
        const key = event as KeyboardEvent;
        if (key.key === 'Escape') return onEscape(key);
        if (key.isComposing || key.keyCode === 229 || key.repeat) return;
        if (key.key === 'Enter') searchNow((key.target as HTMLInputElement).value);
    },
    onKeyup(event) {
        if ((event as KeyboardEvent).key === 'Escape') held = false;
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
            :readonly="props.readonly"
            :class="SEARCH_FIELD_INPUT"
        />
        <Button
            v-if="canClear"
            data-slot="search-field-clear"
            type="button"
            variant="ghost"
            size="icon-xs"
            :aria-label="labels.searchFieldClear"
            :class="SEARCH_FIELD_CLEAR"
            @click="onClear"
            @keydown="onEscape"
        >
            <XIcon :class="SEARCH_FIELD_CLEAR_ICON" />
        </Button>
    </div>
</template>

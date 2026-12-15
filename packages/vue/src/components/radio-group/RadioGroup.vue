<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useAttrs, useId } from 'vue';
import { cn } from '../../lib/cn';
import { latchedModel } from '../../lib/latchedModel';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { RadioOption } from './radioOption';
import { isOff, keyTarget, tabStopValue } from './radioKeys';
import {
    RADIO_DESCRIPTION,
    RADIO_DOT,
    RADIO_GROUP_HORIZONTAL,
    RADIO_GROUP_VERTICAL,
    RADIO_INDICATOR,
    RADIO_INDICATOR_FOCUS,
    RADIO_INVALID,
    RADIO_LABEL,
    RADIO_OPTION,
} from './radioClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * One of a few options as a list, each a filled circle with a label and, where it helps, a line of
 * description under it. Use it where seeing the alternatives is part of the choice and each one
 * needs a sentence; `SegmentedChoice` is the compact row for short labels, `ChoiceCards` the
 * larger target.
 *
 * A radiogroup named by `groupLabel`, the way `SegmentedChoice` is, or by the `aria-labelledby` it
 * is given: a `FormField`'s label points at no labelable element, so bind the field's `attrs`
 * (which name the group by the label) or pass the label text here as well. A group with no name
 * at all warns in development. Keyboard, as a native radio group: one tab stop (the chosen option,
 * or the first enabled one while nothing is chosen), the arrows move to the next or previous
 * enabled option and choose it, wrapping at the ends, Home and End jump to the first and last,
 * Space chooses and Enter does nothing. A disabled option stays in the tree, is skipped by the
 * keys, and its `reason` is read with it. Give `name` and a hidden input carries the value into a
 * native form.
 */
const props = withDefaults(
    defineProps<
        {
            /**
             * The value of the chosen option, as `v-model`. With none given the group keeps its own.
             * Once a value has been given the parent owns it, and a later `undefined` is nothing chosen.
             */
            modelValue?: string;
            /** The options: each a `value` and a `label`, optionally a description, a reason and `disabled`. */
            options: RadioOption[];
            /**
             * Names the group for a screen reader. May be left out when the group is given an
             * `aria-labelledby` (a `FormField`'s `attrs` carry one), which names it instead.
             */
            groupLabel?: string;
            /** `vertical` stacks the options, `horizontal` lays them in a row that wraps. */
            orientation?: 'vertical' | 'horizontal';
            /** Greys every option out; none can be chosen. */
            disabled?: boolean;
            /** Sets `aria-required` on the group; an explicit `aria-required` attribute wins over it. */
            required?: boolean;
            /**
             * When given, a hidden input of this name carries the value for a native form, while an
             * option that is still among the options is chosen and the group is enabled; otherwise
             * nothing is submitted, as with native radios. `required` blocks no submit.
             */
            name?: string;
            /** The group's `id`, for a `FormField`'s label and message. */
            id?: string;
            class?: string;
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'id'>
    >(),
    {
        modelValue: undefined,
        groupLabel: undefined,
        orientation: 'vertical',
        disabled: false,
        required: false,
        name: undefined,
        id: undefined,
        class: undefined,
    },
);

// A group with no `groupLabel`, `aria-label` or `aria-labelledby` has no name. Said once per mount
// in development, as `Tabs` and `Dialog` say a missing name.
const attrs = useAttrs();
onMounted(() => {
    if (process.env.NODE_ENV === 'production') return;
    if (props.groupLabel || attrs['aria-label'] || attrs['aria-labelledby']) return;
    console.warn(
        'Warning: `RadioGroup` has no accessible name.\n\n' +
            'Give it a `groupLabel` prop, or an `aria-label` or `aria-labelledby` attribute.',
    );
});

const emit = defineEmits<{
    /** Called with the value of the option a person chose. */
    (e: 'update:modelValue', value: string): void;
}>();

// Once the parent has given a value, it owns it: a later `undefined` is nothing chosen.
const model = latchedModel(() => props.modelValue);
const current = model.current;
/** What the hidden input submits: a chosen option still among the options, in an enabled group. */
const submitted = computed(() =>
    !props.disabled && props.options.some((o) => o.value === current.value)
        ? current.value
        : undefined,
);
const tabStop = computed(() => tabStopValue(props.options, current.value, props.disabled));
const uid = useId();
const root = ref<HTMLElement | null>(null);

function choose(option: RadioOption): void {
    if (isOff(option, props.disabled) || option.value === current.value) {
        return;
    }
    model.set(option.value);
    emit('update:modelValue', option.value);
}

function onKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === ' ') {
        event.preventDefault();
        const option = props.options[index];
        if (option !== undefined) choose(option);
        return;
    }
    if (event.key === 'Enter') {
        // A button would turn Enter into a click; a radio does not.
        event.preventDefault();
        return;
    }
    // An arrow held with a modifier is the browser's or the system's (history, a text command).
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const target = keyTarget(event.key, props.options, props.disabled, index);
    if (target === null) {
        return;
    }
    event.preventDefault();
    const option = props.options[target];
    if (option === undefined) {
        return;
    }
    choose(option);
    // The caller owns the value and may not take it, so focus follows the key, not the prop.
    void nextTick(() =>
        root.value?.querySelectorAll<HTMLElement>('[data-slot="radio-option"]')[target]?.focus(),
    );
}

function onKeyup(event: KeyboardEvent): void {
    // Space already chose on keydown; the click a button makes on its keyup is not another choice.
    if (event.key === ' ') event.preventDefault();
}
</script>

<template>
    <div
        :id="props.id"
        ref="root"
        data-slot="radio-group"
        role="radiogroup"
        :aria-label="props.groupLabel"
        :aria-orientation="props.orientation"
        :aria-required="props.required ? 'true' : undefined"
        :aria-disabled="props.disabled ? 'true' : undefined"
        :class="
            cn(
                props.orientation === 'horizontal' ? RADIO_GROUP_HORIZONTAL : RADIO_GROUP_VERTICAL,
                props.class,
            )
        "
    >
        <button
            v-for="(option, index) in props.options"
            :key="option.value"
            type="button"
            role="radio"
            data-slot="radio-option"
            :aria-checked="current === option.value"
            :aria-disabled="isOff(option, props.disabled) ? 'true' : undefined"
            :aria-labelledby="`${uid}-${index}-label`"
            :aria-describedby="
                [
                    option.description ? `${uid}-${index}-description` : undefined,
                    option.reason ? `${uid}-${index}-reason` : undefined,
                ]
                    .filter(Boolean)
                    .join(' ') || undefined
            "
            :tabindex="option.value === tabStop ? 0 : -1"
            :class="RADIO_OPTION"
            @click="choose(option)"
            @keydown="onKeydown($event, index)"
            @keyup="onKeyup"
        >
            <span
                data-slot="radio-indicator"
                aria-hidden="true"
                :class="cn(RADIO_INDICATOR, RADIO_INDICATOR_FOCUS, RADIO_INVALID)"
            >
                <span data-slot="radio-dot" :class="RADIO_DOT" />
            </span>
            <span :id="`${uid}-${index}-label`" data-slot="radio-label" :class="RADIO_LABEL">{{
                option.label
            }}</span>
            <span
                v-if="option.description"
                :id="`${uid}-${index}-description`"
                data-slot="radio-description"
                :class="RADIO_DESCRIPTION"
                >{{ option.description }}</span
            >
            <span
                v-if="option.reason"
                :id="`${uid}-${index}-reason`"
                data-slot="radio-reason"
                :class="RADIO_DESCRIPTION"
                >{{ option.reason }}</span
            >
        </button>
        <input
            v-if="props.name && submitted !== undefined"
            type="hidden"
            data-slot="radio-input"
            :name="props.name"
            :value="submitted"
        />
    </div>
</template>

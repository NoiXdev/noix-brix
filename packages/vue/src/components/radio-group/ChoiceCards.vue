<script setup lang="ts">
import { computed, nextTick, onMounted, ref, useAttrs, useId, useSlots } from 'vue';
import { cn } from '../../lib/cn';
import { latchedModel } from '../../lib/latchedModel';
import type { ElementPassThrough } from '../../lib/passThrough';
import { Badge } from '../badge';
import type { RadioOption } from './radioOption';
import { isOff, keyTarget, tabStopValue } from './radioKeys';
import {
    CARD,
    CARD_DESCRIPTION,
    CARD_GROUP,
    CARD_ICON,
    CARD_INVALID,
    CARD_REASON,
    CARD_TEXT_PLAIN,
    CARD_TITLE,
    CARD_TITLE_PLAIN,
    RADIO_DOT,
    RADIO_INDICATOR,
} from './radioClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * One of a few options as cards, for a choice that needs a title, a sentence and perhaps a glyph
 * each. The whole card is the hit area. A chosen card has a 2px `--primary` edge and the filled
 * radio, and no wash: the edge and the radio carry the state, and the ground stays the card.
 *
 * It takes the same `options` as `RadioGroup` and behaves the same way: a radiogroup named by
 * `groupLabel` or by the `aria-labelledby` it is given, one tab stop, arrows that move and choose
 * and wrap, Home and End, Space to choose, Enter does nothing, disabled cards skipped with their
 * `reason` read with them, and a hidden input when `name` is given. `badge` draws an info badge
 * after the title, read with the card after its description and before its reason.
 *
 * @slot icon - - A glyph in the card's tile, given the `option`. No tile is drawn without it.
 */
const props = withDefaults(
    defineProps<
        {
            /**
             * The value of the chosen option, as `v-model`. With none given the group keeps its own.
             * Once a value has been given the parent owns it, and a later `undefined` is nothing chosen.
             */
            modelValue?: string;
            /** The options: each a `value` and a `label`, optionally a description, badge, reason and `disabled`. */
            options: RadioOption[];
            /**
             * Names the group for a screen reader. May be left out when the group is given an
             * `aria-labelledby` (a `FormField`'s `attrs` carry one), which names it instead.
             */
            groupLabel?: string;
            /** Greys every card out; none can be chosen. */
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
        'Warning: `ChoiceCards` has no accessible name.\n\n' +
            'Give it a `groupLabel` prop, or an `aria-label` or `aria-labelledby` attribute.',
    );
});

const emit = defineEmits<{
    /** Called with the value of the option a person chose. */
    (e: 'update:modelValue', value: string): void;
}>();

const slots = useSlots();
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
        root.value?.querySelectorAll<HTMLElement>('[data-slot="choice-card"]')[target]?.focus(),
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
        data-slot="choice-cards"
        role="radiogroup"
        :aria-label="props.groupLabel"
        :aria-required="props.required ? 'true' : undefined"
        :aria-disabled="props.disabled ? 'true' : undefined"
        :class="cn(CARD_GROUP, props.class)"
    >
        <button
            v-for="(option, index) in props.options"
            :key="option.value"
            type="button"
            role="radio"
            data-slot="choice-card"
            :aria-checked="current === option.value"
            :aria-disabled="isOff(option, props.disabled) ? 'true' : undefined"
            :aria-labelledby="`${uid}-${index}-label`"
            :aria-describedby="
                [
                    option.description ? `${uid}-${index}-description` : undefined,
                    option.badge ? `${uid}-${index}-badge` : undefined,
                    option.reason ? `${uid}-${index}-reason` : undefined,
                ]
                    .filter(Boolean)
                    .join(' ') || undefined
            "
            :tabindex="option.value === tabStop ? 0 : -1"
            :class="cn(CARD, CARD_INVALID)"
            @click="choose(option)"
            @keydown="onKeydown($event, index)"
            @keyup="onKeyup"
        >
            <span v-if="slots.icon" data-slot="choice-card-icon" :class="CARD_ICON"
                ><slot name="icon" :option="option"
            /></span>
            <span
                data-slot="choice-card-title"
                :class="cn(CARD_TITLE, slots.icon ? undefined : CARD_TITLE_PLAIN)"
                ><span :id="`${uid}-${index}-label`" data-slot="radio-label">{{
                    option.label
                }}</span
                ><Badge v-if="option.badge" :id="`${uid}-${index}-badge`" tone="info">{{
                    option.badge
                }}</Badge></span
            >
            <span data-slot="radio-indicator" aria-hidden="true" :class="RADIO_INDICATOR">
                <span data-slot="radio-dot" :class="RADIO_DOT" />
            </span>
            <span
                v-if="option.description"
                :id="`${uid}-${index}-description`"
                data-slot="radio-description"
                :class="cn(CARD_DESCRIPTION, slots.icon ? undefined : CARD_TEXT_PLAIN)"
                >{{ option.description }}</span
            >
            <span
                v-if="option.reason"
                :id="`${uid}-${index}-reason`"
                data-slot="radio-reason"
                :class="cn(CARD_REASON, slots.icon ? undefined : CARD_TEXT_PLAIN)"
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

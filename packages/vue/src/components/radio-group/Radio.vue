<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useAttrs, useId, watch } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useRadioGroup } from './radioGroupContext';
import {
    RADIO_ALONE,
    RADIO_DOT,
    RADIO_INDICATOR,
    RADIO_INDICATOR_FOCUS,
    RADIO_INVALID,
    RADIO_LABEL,
    RADIO_OPTION,
} from './radioClasses';
import type { RadioProps } from './props';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

defineOptions({ inheritAttrs: false });

/**
 * One option of a `RadioGroup` drawn from free content, placed wherever the option belongs: in a
 * row of a `SortableList` or a `DataTable`, say, beside the row's other controls. It is the group's
 * radio circle, with its label beside it or, with no `label`, the circle alone, named then by the
 * `aria-label` or `aria-labelledby` it is given (a radio with no name warns in development).
 *
 * The group holds the value, the name, `disabled` and `invalid`, and the keyboard: the radios are
 * one tab stop, and the arrows walk them in document order, whatever stands between them, choose
 * as they move and wrap at the ends; Home and End jump; Space chooses and Enter does nothing. A
 * disabled radio stays drawn and is skipped. While its group has a `name`, the chosen radio carries
 * the hidden input that submits the value. Outside a group it chooses nothing and warns in
 * development. Attributes land on the radio's button, and a `class` is merged over its own.
 *
 * Give each radio of a group its own value. Where two share one, the first of them in the document
 * holds the tab stop and the hidden input, both are drawn chosen, and development warns. The group
 * walks only the radios drawn inside its own element, under no nearer `role="radiogroup"`: a radio
 * in a row a windowed table has not drawn is not walked (Tab then lands on the first drawn one),
 * and a radio teleported out of the group, into a popover say, is never reached by the arrows,
 * and neither is one under an element of the caller's that carries that role.
 */
const props = withDefaults(
    defineProps<RadioProps & /* @vue-ignore */ Omit<ElementPassThrough, 'role' | 'tabindex'>>(),
    { disabled: false, label: undefined, class: undefined },
);

const group = useRadioGroup();
const attrs = useAttrs();
const uid = useId();
const button = ref<HTMLButtonElement | null>(null);

const off = computed(() => group === null || group.disabled() || props.disabled);
const checked = computed(() => group !== null && group.current() === props.value);
const stop = computed(() => group !== null && group.isStop(button.value, props.value, off.value));
const name = computed(() => (group === null ? undefined : group.name()));
/** A consumer's `aria-labelledby`, which names a radio drawn with no `label`. */
const labelledBy = computed(() => attrs['aria-labelledby'] as string | undefined);

let release: (() => void) | undefined;
onMounted(() => {
    if (process.env.NODE_ENV !== 'production') {
        if (group === null) {
            console.warn('Warning: `Radio` is outside a `RadioGroup` and chooses nothing.');
        } else if (!props.label && !attrs['aria-label'] && !attrs['aria-labelledby']) {
            console.warn(
                'Warning: `Radio` has no accessible name.\n\n' +
                    'Give it a `label` prop, or an `aria-label` or `aria-labelledby` attribute.',
            );
        }
    }
    if (group !== null && button.value !== null) {
        release = group.register(button.value, { value: () => props.value, off: () => off.value });
    }
});
onBeforeUnmount(() => release?.());
watch([() => props.value, off], () => group?.refresh());

function onClick(): void {
    if (group !== null && !off.value) group.choose(props.value);
}

function onKeydown(event: KeyboardEvent): void {
    if (group !== null && button.value !== null) {
        group.keydown(event, button.value, props.value, off.value);
    }
}

function onKeyup(event: KeyboardEvent): void {
    // Space already chose on keydown; the click a button makes on its keyup is not another choice.
    if (event.key === ' ') event.preventDefault();
}
</script>

<template>
    <button
        v-bind="
            consumerFirst(attrs, {
                onClick: onClick as Listener,
                onKeydown: onKeydown as Listener,
                onKeyup: onKeyup as Listener,
            })
        "
        ref="button"
        type="button"
        role="radio"
        data-slot="radio-option"
        :aria-checked="checked"
        :aria-disabled="off ? 'true' : undefined"
        :aria-labelledby="props.label ? `${uid}-label` : labelledBy"
        :tabindex="stop ? 0 : -1"
        :class="cn(props.label ? RADIO_OPTION : cn(RADIO_OPTION, RADIO_ALONE), props.class)"
    >
        <span
            data-slot="radio-indicator"
            aria-hidden="true"
            :class="cn(RADIO_INDICATOR, RADIO_INDICATOR_FOCUS, RADIO_INVALID)"
        >
            <span data-slot="radio-dot" :class="RADIO_DOT" />
        </span>
        <span
            v-if="props.label"
            :id="`${uid}-label`"
            data-slot="radio-label"
            :class="RADIO_LABEL"
            >{{ props.label }}</span
        >
    </button>
    <input
        v-if="name && checked && stop"
        type="hidden"
        data-slot="radio-input"
        :name="name"
        :value="props.value"
    />
</template>

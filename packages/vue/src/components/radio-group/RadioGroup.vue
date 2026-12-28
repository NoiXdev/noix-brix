<script setup lang="ts">
import {
    computed,
    nextTick,
    onBeforeUnmount,
    onMounted,
    provide,
    ref,
    shallowRef,
    useAttrs,
    useId,
    watch,
} from 'vue';
import { cn } from '../../lib/cn';
import { latchedModel } from '../../lib/latchedModel';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { RadioOption } from './radioOption';
import { groupRadios, isOff, keyTarget, tabStopValue } from './radioKeys';
import { RADIO_GROUP_KEY, type RadioItem } from './radioGroupContext';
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
import type { RadioGroupProps } from './props';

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
 *
 * Without `options` the group draws its default slot instead, and a `Radio` anywhere inside it is
 * one of its options: one per row of a `SortableList` or a `DataTable`, say, beside the row's own
 * controls. The keyboard is the same, and the arrows walk the radios in document order, whatever
 * stands between them, reading the order when the key is pressed, so a sorted list is walked as it
 * is drawn. The roving is the family's own, as it is with `options`; no engine draws it. While
 * nothing is chosen the first enabled radio in the document is the tab stop, found once the group
 * is mounted and again whenever its content moves: on the server, and before the group is
 * mounted, a group with nothing chosen has no tab stop. With `options` given the slot is not drawn.
 */
const props = withDefaults(
    defineProps<RadioGroupProps & /* @vue-ignore */ Omit<ElementPassThrough, 'id'>>(),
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

defineSlots<{
    /**
     * Free content, drawn when no `options` are given: a `Radio` anywhere inside it is one of the
     * group's options.
     */
    default?: () => unknown;
}>();

const emit = defineEmits<{
    /** Called with the value of the option a person chose. */
    (e: 'update:modelValue', value: string): void;
}>();

// Once the parent has given a value, it owns it: a later `undefined` is nothing chosen.
const model = latchedModel(() => props.modelValue);
const current = model.current;
/**
 * What the hidden input submits: a chosen option still among the options, enabled itself and in an
 * enabled group, as a disabled native radio submits nothing.
 */
const submitted = computed(() =>
    props.options?.some((o) => o.value === current.value && !isOff(o, props.disabled))
        ? current.value
        : undefined,
);
const tabStop = computed(() => tabStopValue(props.options ?? [], current.value, props.disabled));
const uid = useId();
const root = ref<HTMLElement | null>(null);

function choose(option: RadioOption): void {
    if (isOff(option, props.disabled)) {
        return;
    }
    chooseValue(option.value);
}

function chooseValue(value: string): void {
    if (value === current.value) {
        return;
    }
    model.set(value);
    emit('update:modelValue', value);
}

// The radios a free-content group holds. Not reactive: the order is read from the document when it
// is needed, and the map only says which of the group's elements are radios and what they carry.
const items = new Map<HTMLElement, RadioItem>();
/**
 * The radio that holds the tab stop once the group is mounted: the first enabled radio of the
 * chosen value in the document, else the first enabled one, and none while every radio is off.
 * Before the group is mounted it is not known, and a radio is the stop while it is the chosen one,
 * so the server and the first render in the browser agree.
 */
const stopRadio = shallowRef<HTMLElement | null>(null);
const mounted = ref(false);
let warnedTwice = false;

function drawn(): Array<{ radio: HTMLElement; value: string; off: boolean }> {
    if (root.value === null) return [];
    return groupRadios(root.value).flatMap((radio) => {
        const item = items.get(radio);
        return item === undefined ? [] : [{ radio, value: item.value(), off: item.off() }];
    });
}

function refresh(): void {
    const list = drawn();
    const enabled = list.filter((each) => !each.off);
    stopRadio.value =
        (enabled.find((each) => each.value === current.value) ?? enabled[0])?.radio ?? null;
    if (process.env.NODE_ENV !== 'production' && !warnedTwice) {
        const values = list.map((each) => each.value);
        const twice = values.find((value, index) => values.indexOf(value) !== index);
        if (twice !== undefined) {
            warnedTwice = true;
            console.warn(
                `Warning: two \`Radio\`s of one \`RadioGroup\` share the value "${twice}".\n\n` +
                    'Give each its own: the first of them holds the tab stop and the input.',
            );
        }
    }
}
const later = (): void => void nextTick(refresh);

function keydownFree(event: KeyboardEvent, radio: HTMLElement, value: string, off: boolean): void {
    if (event.key === ' ') {
        event.preventDefault();
        if (!off) chooseValue(value);
        return;
    }
    if (event.key === 'Enter') {
        // A button would turn Enter into a click; a radio does not.
        event.preventDefault();
        return;
    }
    // An arrow held with a modifier is the browser's or the system's (history, a text command).
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const list = drawn();
    const from = list.findIndex((each) => each.radio === radio);
    const target = keyTarget(
        event.key,
        list.map((each) => ({ value: each.value, label: '', disabled: each.off })),
        false,
        from,
    );
    if (target === null) {
        return;
    }
    event.preventDefault();
    const next = list[target];
    if (next === undefined) {
        return;
    }
    chooseValue(next.value);
    // The caller owns the value and may not take it, so focus follows the key, not the prop.
    void nextTick(() => next.radio.focus());
}

provide(RADIO_GROUP_KEY, {
    current: () => current.value,
    disabled: () => props.disabled,
    name: () => props.name,
    isStop: (radio, value, off) =>
        !off &&
        (mounted.value
            ? radio !== null && radio === stopRadio.value
            : current.value !== undefined && value === current.value),
    choose: (value) => {
        if (!props.disabled) chooseValue(value);
    },
    keydown: keydownFree,
    register: (radio, item) => {
        items.set(radio, item);
        later();
        return () => {
            items.delete(radio);
            later();
        };
    },
    refresh: later,
});
// A sorted list moves its rows without remounting them, so the group looks for its tab stop again
// whenever its content moves. Attributes are not watched: the stop's own `tabindex` is one.
let observer: MutationObserver | undefined;
onMounted(() => {
    mounted.value = true;
    refresh();
    if (typeof MutationObserver !== 'undefined' && root.value !== null) {
        observer = new MutationObserver(refresh);
        observer.observe(root.value, { childList: true, subtree: true });
    }
});
onBeforeUnmount(() => observer?.disconnect());
watch([current, () => props.disabled], later);

function onKeydown(event: KeyboardEvent, index: number): void {
    const options = props.options ?? [];
    if (event.key === ' ') {
        event.preventDefault();
        const option = options[index];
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
    const target = keyTarget(event.key, options, props.disabled, index);
    if (target === null) {
        return;
    }
    event.preventDefault();
    const option = options[target];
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
        <slot v-if="props.options === undefined" />
        <button
            v-for="(option, index) in props.options ?? []"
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

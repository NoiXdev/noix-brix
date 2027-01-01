<script setup lang="ts" generic="V extends string = string">
import type { ElementPassThrough } from '../../lib/passThrough';
import { computed, nextTick, ref, type Slot } from 'vue';
import { cn } from '../../lib/cn';
import { hasContent } from '../../lib/slotContent';
import type { SegmentedOption } from './segmentedOption';
import type { SegmentedChoiceProps } from './props';

/**
 * One of a few options, all of them visible.
 *
 * For choices where seeing the alternatives is part of making the choice —
 * who will be able to read what you are writing, most of all. A closed select
 * hides the answer behind a click at the moment it matters most, and hides the
 * other options entirely.
 *
 * A radiogroup, not a tab set: it picks a value rather than swapping panels.
 * Use it for three or four options; past that the row stops being readable and
 * a select is the better tool.
 *
 * Keyboard, as a native radio group: the group is one tab stop (the chosen option, or the
 * first enabled one while nothing is chosen), and the arrow keys move to the next or previous
 * enabled option and choose it, wrapping at the ends. Home and End jump to the first and last.
 *
 * A LABEL WITH ELEMENTS. The `label` slot draws an option in place of its `label`, for a name that
 * needs break points (`<wbr>`) or a glyph beside its words. The option's `label` is then its
 * accessible name, so draw the same words. Phrasing elements only, and no control: the option is
 * a button. A slot that draws nothing for an option leaves it its `label`.
 *
 * @slot label { option: SegmentedOption } - An option's label, in place of its `label` text.
 */
const props = defineProps<SegmentedChoiceProps<V> & /* @vue-ignore */ ElementPassThrough>();

const emit = defineEmits<{
    /** Called with the value of the option a person chose. */
    (e: 'update:modelValue', value: V): void;
}>();

const slots = defineSlots<{
    label?: (scope: { option: SegmentedOption<V> }) => unknown;
}>();

/** The accessible name of an option the slot draws; one drawn from its text is named by it. */
function nameOf(option: SegmentedOption<V>): string | undefined {
    const draw = slots.label;
    return draw && hasContent((() => draw({ option })) as Slot) ? option.label : undefined;
}

const buttons = ref<HTMLButtonElement[]>([]);

function isOff(option: SegmentedOption<V>): boolean {
    return props.disabled === true || option.disabled === true;
}

function choose(option: SegmentedOption<V>): void {
    if (isOff(option)) {
        return;
    }
    emit('update:modelValue', option.value);
}

// The one option the Tab key lands on.
const tabStop = computed(() => {
    const chosen = props.options.find((o) => o.value === props.modelValue && !isOff(o));
    return (chosen ?? props.options.find((o) => !isOff(o)))?.value;
});

function enabledFrom(start: number, step: 1 | -1): number {
    const count = props.options.length;
    for (let i = 1; i <= count; i += 1) {
        const index = (((start + step * i) % count) + count) % count;
        const option = props.options[index];
        if (option !== undefined && !isOff(option)) {
            return index;
        }
    }
    return -1;
}

function onKeydown(event: KeyboardEvent, index: number): void {
    let target = -1;
    switch (event.key) {
        case 'ArrowRight':
        case 'ArrowDown':
            target = enabledFrom(index, 1);
            break;
        case 'ArrowLeft':
        case 'ArrowUp':
            target = enabledFrom(index, -1);
            break;
        case 'Home':
            target = enabledFrom(-1, 1);
            break;
        case 'End':
            target = enabledFrom(props.options.length, -1);
            break;
        default:
            return;
    }
    event.preventDefault();
    const option = props.options[target];
    if (option === undefined) {
        return;
    }
    choose(option);
    // The caller owns the value and may not take it, so focus follows the key, not the prop.
    void nextTick(() => buttons.value[target]?.focus());
}
</script>

<template>
    <div
        data-slot="segmented-choice"
        role="radiogroup"
        :aria-label="props.groupLabel"
        :class="
            cn(
                'inline-flex flex-wrap gap-0.5 rounded-lg border border-muted-foreground p-0.5',
                // The group is the bordered element, so the invalid edge belongs here and not
                // on the options: a `FormField` hands this control one `aria-invalid`, which
                // falls through to the root, and a group of radios is invalid as a group.
                'aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:aria-invalid:ring-destructive/40',
                props.class,
            )
        "
    >
        <button
            v-for="(option, index) in props.options"
            :key="option.value"
            ref="buttons"
            data-slot="segmented-choice-option"
            type="button"
            role="radio"
            :aria-checked="props.modelValue === option.value"
            :aria-label="nameOf(option)"
            :tabindex="option.value === tabStop ? 0 : -1"
            :disabled="isOff(option)"
            :data-testid="`${props.testidPrefix ?? 'segmented'}-${option.value}`"
            :class="
                cn(
                    'rounded-md border border-transparent px-2.5 py-1 text-[11.5px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background disabled:cursor-not-allowed disabled:opacity-50',
                    props.modelValue === option.value
                        ? 'border-primary bg-accent-tint text-primary-on-wash'
                        : 'text-muted-foreground hover:text-foreground',
                )
            "
            @click="choose(option)"
            @keydown="onKeydown($event, index)"
        >
            <slot name="label" :option="option">{{ option.label }}</slot>
        </button>
    </div>
</template>

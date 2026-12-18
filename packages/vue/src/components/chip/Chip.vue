<script setup lang="ts">
import { CHIP_LABELS, formatLabel } from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, ref, useAttrs, useSlots } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { latchedModel } from '../../lib/latchedModel';
import { useFamilyLabels } from '../../lib/familyLabels';
import { LockIcon, XIcon } from '../icon';
import { Spinner } from '../spinner';
import {
    CHIP_BASE,
    CHIP_COUNT,
    CHIP_DISABLED,
    CHIP_FILLED,
    CHIP_ICON,
    CHIP_LABEL,
    CHIP_LOCK,
    CHIP_LOCKED_REASON,
    CHIP_REMOVE,
    CHIP_REMOVE_ICON,
    CHIP_TOGGLE,
    CHIP_TOGGLE_PRESSED,
} from './chipClasses';
import { chipTone, type ChipTone } from '../../lib/chipTone';
import type { PlainButtonPassThrough } from '../../lib/passThrough';

// The attributes are bound by hand: the toggle's own click goes behind a consumer's.
defineOptions({ inheritAttrs: false });

/**
 * A small rounded label in one of three kinds. `static` is a value to read, `removable` adds a
 * remove button, `toggle` is a pressed-or-not filter. The first two take a `tone`: one of the
 * badge's five semantic tones, a consumer's pair, or a colour; a toggle has no tone, it is
 * outlined at rest and filled when pressed.
 *
 * A removable chip never removes itself: the remove button (a press, Delete or Backspace) emits
 * `remove` and the parent drops the chip. When a chip goes while its remove button holds focus,
 * focus moves on to the next chip beside it, else the previous one. A `locked` chip has no
 * remove button and says why, to assistive technology, in its own text.
 *
 * @slot icon - - A leading glyph, drawn at 13px. A locked chip draws a lock in its place.
 */
const props = withDefaults(
    defineProps<
        {
            /** The visible text, and the base of the remove button's name. */
            label: string;
            /** `static`, `removable` (with a remove button) or `toggle` (a pressed-or-not button). */
            kind?: 'static' | 'removable' | 'toggle';
            /**
             * Static and removable chips only: a toggle ignores any tone, without a word. One of the
             * badge's five semantic tones; or a consumer's own pair,
             * `{ wash: '--rental', ink: '--rental-on-wash' }`, the names of two custom properties
             * starting with `--`, drawn as a 10% wash; or a colour, `{ colour: '#f97316' }` (hex,
             * `rgb()`, `oklch()` or `oklab()`), drawn as its 10% wash under an ink derived from it:
             * the colour moved in OKLCH lightness, hue kept, until it reads 4.5:1 on the wash in light
             * and in dark (`@noix-dev/brix-tokens/tone`). The colour is never announced. A tone the
             * chip cannot use (a name that is no tone, a pair that is not two such names, a colour the
             * maths cannot read or a translucent one) draws the neutral tone and is said once in
             * development; a colour outside sRGB is mapped into it, said once too. The derived ink is
             * measured against the shipped themes' grounds; for a theme of your own pass a
             * `DerivedTone` made with `toneFromColour(colour, { grounds })`, and hold its `readings`
             * in your own test, as you add a pair to your own run of the exported theme check.
             */
            tone?: ChipTone;
            /** A number drawn after the label. */
            count?: number;
            /** Fades the chip and takes its button out of use. */
            disabled?: boolean;
            /** Draws a lock and no remove button, at full strength. */
            locked?: boolean;
            /** Why the chip is locked, read by assistive technology after "Locked". */
            lockedReason?: string;
            /** The remove button's whole name, in place of "Remove {label}". */
            removeLabel?: string;
            /**
             * A removal under way. The remove button stays, and keeps focus, but draws an 11px spinner
             * in place of its cross, is `aria-disabled` and ignores its presses. Nothing fades: busy
             * is not unavailable. Removable chips only.
             */
            busy?: boolean;
            /**
             * Whether a toggle chip is pressed, as `v-model:pressed`. Toggle only. With no value given
             * the chip keeps its own state, starting unpressed. Once a value has been given the parent
             * owns it, and a later `undefined` is drawn as not pressed.
             */
            pressed?: boolean;
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'disabled' | 'type'>
    >(),
    {
        kind: 'static',
        tone: 'neutral',
        count: undefined,
        disabled: false,
        locked: false,
        lockedReason: undefined,
        removeLabel: undefined,
        busy: false,
        pressed: undefined,
    },
);

const emit = defineEmits<{
    /** The remove button was pressed (or Delete or Backspace was pressed on it). */
    (e: 'remove'): void;
    /** A toggle chip was pressed: the value it asks for. */
    (e: 'update:pressed', value: boolean): void;
}>();

// Once the parent has given `pressed`, it owns it: a later `undefined` is not pressed.
const model = latchedModel(() => props.pressed, false);
const isPressed = computed(() => model.current.value === true);
const attrs = useAttrs();
const slots = useSlots();
const labels = useFamilyLabels(CHIP_LABELS);

const isToggle = computed(() => props.kind === 'toggle');
const showRemove = computed(() => props.kind === 'removable' && !props.locked);
const removeName = computed(
    () => props.removeLabel ?? formatLabel(labels.value.chipRemove, { label: props.label }),
);
const reason = computed(() =>
    props.lockedReason
        ? `${labels.value.chipLocked}: ${props.lockedReason}`
        : labels.value.chipLocked,
);

// A toggle ignores its tone, so it is never resolved, and never said.
const toneParts = computed(() => (isToggle.value ? undefined : chipTone(props.tone)));

function toggle(): void {
    if (props.disabled) return;
    const next = !isPressed.value;
    model.set(next);
    emit('update:pressed', next);
}

// A function and not a computed: spreading the attributes reads no key while there are none, so
// a computed would not see the first one arrive. The render calls it again on every update.
function rootAttrs(): Record<string, unknown> {
    const rest = { ...attrs };
    delete rest.class;
    return isToggle.value ? consumerFirst(rest, { onClick: toggle as Listener }) : rest;
}

function remove(): void {
    if (props.disabled || props.busy) return;
    emit('remove');
}

function onRemoveKeydown(event: KeyboardEvent): void {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    event.preventDefault();
    remove();
}

const root = ref<HTMLElement | null>(null);

/** The control a chip offers focus: its remove button, or itself when it is a toggle. */
function controlOf(chip: Element): HTMLElement | null {
    if (chip.getAttribute('data-kind') === 'toggle') {
        return (chip as HTMLButtonElement).disabled ? null : (chip as HTMLElement);
    }
    const button = chip.querySelector<HTMLButtonElement>('[data-slot="chip-remove"]');
    return button && !button.disabled ? button : null;
}

// The chip goes while its remove button holds focus: hand the focus to a neighbour while the
// node is still in the document, or it falls to the body and a keyboard user loses their place.
onBeforeUnmount(() => {
    const node = root.value;
    if (!node) return;
    const held = node.querySelector('[data-slot="chip-remove"]');
    if (!held || document.activeElement !== held) return;
    for (const direction of ['nextElementSibling', 'previousElementSibling'] as const) {
        for (let sibling = node[direction]; sibling; sibling = sibling[direction]) {
            if (sibling.getAttribute('data-slot') !== 'chip') continue;
            const control = controlOf(sibling);
            if (control) {
                control.focus();
                return;
            }
        }
    }
});
</script>

<template>
    <component
        :is="isToggle ? 'button' : 'span'"
        ref="root"
        :style="toneParts?.style"
        v-bind="rootAttrs()"
        data-slot="chip"
        :data-kind="props.kind"
        :data-tone="toneParts?.name"
        :data-disabled="props.disabled ? '' : undefined"
        :type="isToggle ? 'button' : undefined"
        :aria-pressed="isToggle ? isPressed : undefined"
        :disabled="isToggle ? props.disabled : undefined"
        :class="
            cn(
                CHIP_BASE,
                isToggle
                    ? [CHIP_TOGGLE, isPressed && CHIP_TOGGLE_PRESSED]
                    : [CHIP_FILLED, toneParts?.classes, props.disabled && CHIP_DISABLED],
                attrs.class as string | undefined,
            )
        "
    >
        <LockIcon v-if="props.locked" data-slot="chip-lock" :class="CHIP_LOCK" />
        <span v-else-if="slots.icon" data-slot="chip-icon" :class="CHIP_ICON"
            ><slot name="icon"
        /></span>
        <span data-slot="chip-label" :class="CHIP_LABEL">{{ props.label }}</span>
        <span v-if="props.count !== undefined" data-slot="chip-count" :class="CHIP_COUNT">{{
            props.count
        }}</span>
        <button
            v-if="showRemove"
            type="button"
            data-slot="chip-remove"
            :aria-label="removeName"
            :aria-disabled="props.busy ? true : undefined"
            :disabled="props.disabled"
            :class="CHIP_REMOVE"
            @click="remove"
            @keydown="onRemoveKeydown"
        >
            <Spinner v-if="props.busy" size="sm" :class="CHIP_REMOVE_ICON" />
            <XIcon v-else :class="CHIP_REMOVE_ICON" stroke-width="2.6" />
        </button>
        <span v-if="props.locked" data-slot="chip-locked-reason" :class="CHIP_LOCKED_REASON">{{
            reason
        }}</span>
    </component>
</template>

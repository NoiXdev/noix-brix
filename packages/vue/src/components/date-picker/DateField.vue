<script setup lang="ts">
import { DATE_PICKER_LABELS, type DateTypingState } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { PopoverAnchor, PopoverContent, PopoverPortal, PopoverRoot, PopoverTrigger } from 'reka-ui';
import { computed, nextTick, useAttrs, useId, useTemplateRef, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { holdEscape } from '../../lib/escapeHold';
import { isLayerEscape } from '../../lib/layerEscape';
import { usePortalBinding } from '../../lib/portalTarget';
import { DialogSurface } from '../dialog';
import { CalendarDaysIcon, XIcon } from '../icon';
import type { ElementPassThrough } from '../../lib/passThrough';

/**
 * The shell every date picker shares: the text input with its clear and open-calendar
 * buttons, the layer the calendar sits in (a popover, or a bottom sheet when `narrow`), and
 * the component's own error text. The calendar is the default slot's business. It owns no
 * date: the picker holds the value and the open state, passes the text and its error in, and
 * handles `update:text`, `commit` (blur, Enter), `clear` and `opened` (the layer is up and
 * focus may move into it).
 *
 * The picker forwards its attributes here (`v-bind="$attrs"`): everything but `style` lands
 * on the input; `style` and `class` go on the outer element. A `readonly` attribute locks the
 * buttons like `disabled` does. The glyphs are the `calendar-icon` and `clear-icon` slots (ADR 0013).
 *
 * The error's native validity is the picker's to set (see `useDateField`): a prop reaches this
 * component only on the next render, too late for an Enter's implicit submit.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** `data-slot` of the outer element. */
            slotName: string;
            text: string;
            placeholder: string;
            open: boolean;
            /** Below the picker's breakpoint: the calendar opens as a bottom sheet. */
            narrow: boolean;
            /** The picker's own parse or bounds error; a parent's aria-invalid is separate. */
            error?: boolean;
            disabled?: boolean;
            /**
             * The input's `inputmode`: the number pad for dates, the text keyboard where `:` and a
             * space are typed. Not named `inputmode`, so a caller's forwarded `inputmode` attribute
             * stays an attribute and this value still wins over it.
             */
            keyboard?: 'numeric' | 'text';
            /**
             * Rewrites the text while it is typed at its end (the date pickers put in the dots):
             * given what it returned for the key before (`null` for none), the text and the key.
             * Deleting, typing in the middle and pasting are left alone; the field keeps the
             * returned state between keys (core's `maskDateKey`).
             */
            mask?: (state: DateTypingState | null, text: string, key: string) => DateTypingState;
            /** The error paragraph's text; the `dateInvalid` label when not given. */
            errorText?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ ElementPassThrough
    >(),
    {
        error: false,
        disabled: false,
        keyboard: 'numeric',
        mask: undefined,
        errorText: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    (e: 'update:open', value: boolean): void;
    (e: 'update:text', value: string): void;
    (e: 'commit'): void;
    (e: 'clear'): void;
    (e: 'opened'): void;
}>();

defineSlots<{
    default?: () => unknown;
    'calendar-icon'?: () => unknown;
    'clear-icon'?: () => unknown;
    /** Drawn in the box after the input, before the buttons: a note the value is read with. */
    adornment?: () => unknown;
}>();

const labels = useFamilyLabels(DATE_PICKER_LABELS);
// The application's portal target, where one is provided, for the popover; the sheet is a
// `DialogSurface` and reads it itself.
const portal = usePortalBinding();
const attrs = useAttrs();

/** Everything but `style` goes to the input; `style` and the `class` prop go on the outer element. */
const inputAttrs = computed(() =>
    Object.fromEntries(Object.entries(attrs).filter(([key]) => key !== 'style')),
);

const readonly = computed(() => attrs.readonly !== undefined && attrs.readonly !== false);
const locked = computed(() => props.disabled || readonly.value);

const inputEl = useTemplateRef<HTMLInputElement>('input');
const fieldEl = useTemplateRef<HTMLElement>('field');

const errorId = `${useId()}-error`;

// --- The layer: a popover, or a bottom sheet on a phone. ---

/** Set when the layer closes because of a click or focus elsewhere: focus stays there. */
let closedFromOutside = false;

watch(
    () => props.open,
    (isOpen) => {
        if (isOpen) {
            closedFromOutside = false;
        }
    },
);

function setOpen(value: boolean): void {
    emit('update:open', value && !locked.value);
}

// What the mask returned for the last key typed at the end: the field's typing history.
let typing: DateTypingState | null = null;

function onInput(event: Event): void {
    const el = event.target as HTMLInputElement;
    const typedAtEnd =
        event instanceof InputEvent &&
        event.inputType === 'insertText' &&
        el.selectionStart === el.value.length;
    if (props.mask && typedAtEnd) {
        // Written to the element as well: when the mask swallows a keystroke (a dot after an
        // automatic one) the text prop does not change, so Vue would not touch the input.
        typing = props.mask(typing, el.value, (event as InputEvent).data ?? '');
        el.value = typing.text;
    }
    emit('update:text', el.value);
}

function clear(): void {
    emit('clear');
    inputEl.value?.focus();
}

function onKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowDown' && !props.open) {
        event.preventDefault();
        setOpen(true);
    } else if (event.key === 'Escape' && props.open) {
        // Claimed, so a surrounding dialog does not take the same Escape: in a browser the
        // popover layer is gone before the key reaches the document. A closed popover leaves
        // Escape alone, for the dialog to close. A held key's repeats are swallowed until it is up
        // (`lib/escapeHold.ts`), so they do not close the dialog either.
        event.preventDefault();
        emit('update:open', false);
        holdEscape();
    } else if (event.key === 'Enter') {
        // No preventDefault: the surrounding form still submits, with the committed value.
        emit('commit');
    }
}

// The same claim for an Escape pressed in the open calendar or sheet (on a day, a month button),
// on the layer's own element: the engine closes it from a window listener, after every document
// listener, and cancels nothing, so a container that closes on a document keydown would close
// too. Claimed there, the engine dismisses nothing, so the field closes the layer itself, and
// focus goes back to the input as on every close (`onCloseAutoFocus`).
function onLayerKeydown(event: KeyboardEvent): void {
    if (!props.open || !isLayerEscape(event)) return;
    event.preventDefault();
    emit('update:open', false);
    holdEscape();
}

// Opening hands focus to the calendar (onto the selected day), so the arrow keys walk the grid.
function onOpenAutoFocus(event: Event): void {
    event.preventDefault();
    void nextTick(() => emit('opened'));
}

function onCloseAutoFocus(event: Event): void {
    event.preventDefault();
    if (!closedFromOutside) {
        inputEl.value?.focus();
    }
}

// The field itself (input, clear, open) is not "outside": typing on while the calendar is open
// is fine, and the open button toggles it itself.
function onInteractOutside(event: Event): void {
    const target = event.target;
    if (target instanceof Node && fieldEl.value?.contains(target)) {
        event.preventDefault();
        return;
    }
    closedFromOutside = true;
}

defineExpose({
    /** The text input, for the picker's native validity. */
    input: inputEl,
});

// The resting edge, the full-strength focus ring on a background gap and the invalid edge are
// the Input's own control-state recipe, moved to the wrapper so the two buttons sit inside it.
const iconButton =
    'text-muted-foreground hover:bg-primary/10 hover:text-primary grid size-7 shrink-0 place-items-center rounded-md transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none';

// The popover is capped at the height the engine leaves it beside the field and scrolls past it,
// as a menu panel is (`menu/menuClasses.ts`): flip and shift only move a panel, so in a short
// window the calendar would otherwise run off the screen on either side. Every control inside
// draws an inset ring, so the scroller's clip costs no focus ring its room.
const popoverClass =
    'border-border bg-popover z-50 max-h-(--reka-popover-content-available-height) overflow-x-hidden overflow-y-auto rounded-xl border p-2.5 shadow-lg outline-none';
</script>

<template>
    <div
        :data-slot="props.slotName"
        :class="cn('w-full', props.class)"
        :style="attrs.style as never"
    >
        <PopoverRoot :open="props.open && !props.narrow" @update:open="setOpen">
            <PopoverAnchor as-child>
                <div
                    ref="field"
                    :class="
                        cn(
                            'border-muted-foreground dark:bg-input/30 flex h-8 w-full min-w-0 items-center rounded-lg border bg-transparent pr-0.5 transition-colors',
                            'focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2',
                            'has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3',
                            props.disabled &&
                                'bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50',
                        )
                    "
                >
                    <input
                        ref="input"
                        v-bind="inputAttrs"
                        type="text"
                        :inputmode="props.keyboard"
                        autocomplete="off"
                        :value="props.text"
                        :placeholder="props.placeholder"
                        :disabled="props.disabled"
                        :aria-invalid="props.error ? 'true' : (inputAttrs['aria-invalid'] as never)"
                        :aria-describedby="
                            [inputAttrs['aria-describedby'], props.error ? errorId : null]
                                .filter(Boolean)
                                .join(' ') || undefined
                        "
                        class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent px-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm"
                        @input="onInput"
                        @blur="emit('commit')"
                        @keydown="onKeydown"
                    />
                    <slot name="adornment" />
                    <button
                        type="button"
                        tabindex="-1"
                        data-testid="date-field-clear"
                        :aria-label="labels.dateClear"
                        :disabled="locked"
                        :class="cn(iconButton, props.text === '' && 'invisible')"
                        @click="clear"
                    >
                        <slot name="clear-icon"><XIcon class="size-3.5" /></slot>
                    </button>
                    <PopoverTrigger as-child>
                        <button
                            type="button"
                            data-testid="date-field-open"
                            :aria-label="labels.dateOpen"
                            :disabled="locked"
                            :class="iconButton"
                        >
                            <slot name="calendar-icon"><CalendarDaysIcon /></slot>
                        </button>
                    </PopoverTrigger>
                </div>
            </PopoverAnchor>
            <PopoverPortal v-bind="portal">
                <PopoverContent
                    align="start"
                    :side-offset="4"
                    :collision-padding="8"
                    :class="popoverClass"
                    @open-auto-focus="onOpenAutoFocus"
                    @close-auto-focus="onCloseAutoFocus"
                    @interact-outside="onInteractOutside"
                    v-on="{ keydown: onLayerKeydown }"
                >
                    <slot />
                </PopoverContent>
            </PopoverPortal>
        </PopoverRoot>

        <!-- Phone: the same content on the dialog's shared bottom sheet (its scrim, handle and cap). -->
        <DialogSurface
            :open="props.open && props.narrow"
            sheet
            :label="labels.dateCalendar"
            :described="false"
            data-testid="date-field-sheet"
            class="overflow-y-auto px-4 pb-4"
            @update:open="setOpen"
            @open-auto-focus="onOpenAutoFocus"
            @close-auto-focus="onCloseAutoFocus"
            @keydown="onLayerKeydown"
        >
            <slot />
        </DialogSurface>

        <p
            v-if="props.error"
            :id="errorId"
            data-testid="date-field-error"
            class="text-destructive mt-1 text-[11px]"
        >
            {{ props.errorText ?? labels.dateInvalid }}
        </p>
    </div>
</template>

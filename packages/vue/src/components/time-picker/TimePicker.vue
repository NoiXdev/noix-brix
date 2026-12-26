<script setup lang="ts">
import type { FieldPassThrough } from '../../lib/passThrough';
import {
    TIME_PICKER_LABELS,
    formatTime,
    hourOptions,
    minuteOptions,
    parseTime,
    parseTypedTime,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, nextTick, ref, useAttrs, useId, useTemplateRef, watch, watchEffect } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import {
    injectFormField,
    provideNoFormField,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
import { ClockIcon } from '../icon';
import { Label } from '../label';
import { PopoverPanel } from '../popover-panel';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * Whether Enter and blur read the forms people type as well as a whole time: `14.45`, `14,45`,
 * `19:7` and a bare hour `14`, on both. On by default (stage 3, decision O3); `false` here makes
 * it opt-in again in one line, and reads only whole times on Enter and blur.
 */
const READ_TYPED_TIMES = true;

/**
 * A time-of-day field: a text input that takes `hh:mm`, and a panel of two columns, hours on
 * the left and minutes on the right. The model is `'HH:MM'` and `''` for no time at all, never
 * midnight. `HH:MM:SS` is accepted and shortened to `HH:MM`, once and at once (the field emits
 * the short form on mount), so a form seeded straight from an API never holds the long one.
 *
 * WHY TWO COLUMNS and not 96 ready-made times: two taps instead of a scroll through ninety-six
 * entries, and rows big enough for a thumb. The native control this replaces is good on a
 * phone, so a cramped panel would be a downgrade there.
 *
 * TYPING. A whole time (`14:45`, or `9:30`) commits as it is typed; anything shorter does not,
 * and the text is not rewritten under the fingers. More forms people type are read when the field
 * is committed, never while the fingers move (stage 3, on by default). On Enter and on leaving the
 * field (Tab, a click elsewhere, a press on the clock button) alike, a dot or a comma for the
 * colon is read (`14.45`, `14,45`, two minute digits), and so are the short forms: one minute
 * digit (`9:5`, 09:05) and a bare hour (`8`, 08:00; `19`, 19:00). The field then shows `HH:MM`.
 * A short form is also what is left of a whole time after a deleted character, so `14:3` of
 * `14:30` left behind commits 14:03: leaving the field reads what it shows, as Enter does (the
 * owner's decision, issue #179). Leaving the field with text that is no time at all (`14:`,
 * `noon`) puts the last committed one back, because clearing the field would be the harsher
 * answer. A whole time on Enter is committed and left as typed, as before. While the fingers move
 * only a whole time commits, so `19:4` on the way to `19:45` reports nothing. Clearing the text
 * empties the model.
 * A time typed without the colon (`1430`, as a numeric keypad produces it) commits live ONLY at
 * four digits. Three digits (`930`) are a time too, but `143` is also the start of `1430`, so
 * they are read on Enter or on leaving the field and never while the fingers are still moving.
 *
 * ENTER confirms the field and does not submit its form: when the text would change the time, or
 * is no time at all, Enter's default is prevented, so a `<form>` round the field is not sent with a
 * value the person has not seen committed. When the text already stands for the time in force
 * (empty for no time, or a whole time equal to it, which typing has committed), the field has
 * nothing to confirm and Enter is left to the browser, which submits the form as a text input's
 * Enter always does. A held Enter acts once: a repeat only has its default prevented, so the press
 * that committed is not followed by a submit. An Enter an input method composes with ends the
 * composition and is left alone: it neither commits nor has its default prevented.
 *
 * THE PANEL is the `PopoverPanel` shell, named by its trigger: the clock button's accessible
 * name, `timePickerChoose` ("Choose a time"), is what a screen reader announces for the panel,
 * so it reads as a purpose and not as an action. It is anchored to that button, and its right
 * edge is held to the button's so it opens inward under the field. The trigger is a full-height,
 * 36px-wide target and not a glyph-sized box: where the field is the only way in, the glyph's
 * own box would be the smallest target on the screen.
 *
 * A pick sets only its own half and leaves the panel open, since choosing a time takes two
 * taps and the second must not land on a closed panel. On an empty field the half not yet
 * picked is `00`, so one tap always leaves a whole time behind. A minute the raster does not
 * hold (`09:07` with the default step of 15) is added to the column, in its place, and shown
 * as chosen: the value in force is never hidden by the grid it was not picked from. Picking
 * another minute takes it off again.
 *
 * KEYBOARD. Both columns hold ONE tab stop between them, on the option in force (the hour,
 * or 08 when nothing is chosen: the earliest hour a day usually starts, rather than midnight),
 * and every other option is `tabindex="-1"`, so Tab never walks twenty-four hours and four
 * minutes. Without `footer` there is no second stop to move to and the panel has no trap of its
 * own: the engine's focus loop takes Tab and Shift+Tab on that stop, focus stays on it and the
 * panel stays open (Escape closes it). With `footer` Clear and Done follow it (Done alone on a
 * required field), so Tab from the column is the browser's own move and the loop takes Tab only
 * on Done and Shift+Tab only on the column's stop. Up and Down, PageUp and PageDown, Home and End move
 * within a column; Left and Right cross to the other. Moving picks nothing: Enter or Space on
 * the focused option does, through its own click.
 *
 * DENSITY, MEASURED. The field box is the `input` slot and the inner input and the trigger both
 * fill it, so a page's density settings size all three together and nothing overflows. On the
 * playground page's form section (the only place the page-density rule's whole ancestor chain
 * `[data-brix-page-shape] [data-slot=form-section] [data-slot=form-field]` exists), measured on a
 * form-section instance with nothing forced in the DOM, in pixels:
 *
 *   normal   box 36   input 34   trigger 34
 *   compact  box 28   input 26   trigger 26
 *   dense    box 26   input 24   trigger 24
 *
 * The playground's variant and state sections are outside that chain by design, as every
 * family's are, so their boxes stay 36.
 *
 * THE GLYPH is the `clock-icon` slot (ADR 0013).
 *
 * CONTRAST, MEASURED with `packages/tokens/src/contrast.ts` over the six theme and mode pairs
 * (kingfisher light and dark, graphite light and dark, noix light and dark). The row's hover
 * wash is `--foreground` on `--muted`, the pairing `PinField` records too, and a CSS `:hover`
 * cannot be set from a script, so the playground's walk never reads it:
 *
 *   --foreground on --muted:  18.15 14.48 16.31 12.18 15.96 12.58
 *
 * (`PinField` quotes 18.16 and 14.50 for the first two, read through a canvas; the maths and the
 * canvas differ in the second decimal and agree on every conclusion.)
 *
 * THE FOOTER is opt-in (`footer`, stage 3d): a rule, then Clear at the start and Done at the end,
 * in the calendar footer's own button string. Clear empties the field (`''`, the field's own empty
 * value), closes the panel and puts focus in the input; a required field draws no Clear. Done
 * closes the panel and puts focus in the input, and commits nothing, because a pick already has.
 * Both are tab stops after the columns' one, so Tab from a column reaches Clear and then Done, and
 * the engine's loop takes Tab only on the last of them. Without `footer` the panel is the two
 * columns alone, as before. Clear rests in `--muted-foreground` on `--popover` and takes
 * `--foreground` on its 10% `--primary` hover; Done is `--primary`, plain and on that hover: all
 * four are enforced pairs. The buttons keep the calendar footer's inset ring, because the panel's
 * other controls draw it (the third kind of inset ring in the recipe).
 *
 * WORDING comes from the labels contract (`timePickerHour`, `timePickerMinute`,
 * `timePickerChoose`, `timePickerClear`, `timePickerDone`); `labels` overrides member by member
 * and the rest keep the contract's.
 *
 * INSIDE A `FormField` the field draws the label, the hint, the required marker and the error,
 * and the picker draws none of its own: its `label`, `hint`, `error` and `required` are ignored
 * there, and a development build warns once when one of them is given. The input takes the field's
 * wiring (its `id`, `aria-labelledby`, `aria-describedby`, `aria-invalid` and `aria-required`; the
 * native `required` stays off, as `FormField`'s own attributes leave it), the field box carries
 * `aria-invalid` too, a field's `disabled` disables the picker, a required field draws no Clear,
 * and the clock button is named "Choose a time, " and the field's label. The field's wiring stops
 * here: nothing inside the picker reads it. A consumer `id` gives way to the field's, which is
 * what its label points at; a consumer's `aria-label` names the input over the field's label, and
 * the field's own attributes bound on the picker as well are taken once. Alone, the picker is
 * exactly what it was. Inside a field a focused
 * invalid box draws the focus ring over the error's halo, and keeps its destructive edge; alone it
 * draws the halo over the ring, as it always has (`docs/residuals.md`).
 *
 * Attributes (`id`, `name`, `data-testid`, `aria-*`) land on the input; `class` and `style` on
 * the outer element. The outer element, its label and the field box carry the `form-field`,
 * `label` and `input` slots, so a page's density settings reach this field as they reach every
 * other.
 *
 * @slot clock-icon - - The glyph on the button that opens the list, in place of the package's
 * clock.
 */
defineOptions({ inheritAttrs: false });

interface TimePickerLabels {
    timePickerHour: string;
    timePickerMinute: string;
    timePickerChoose: string;
    timePickerClear: string;
    timePickerDone: string;
}

const props = withDefaults(
    defineProps<
        {
            /** `'HH:MM'` (`'HH:MM:SS'` is shortened); `''` for no time. */
            modelValue?: string;
            /** The visible label above the field, which names the input. */
            label?: string;
            /** Text shown in the empty input. */
            placeholder?: string;
            /** Marks the field as required. */
            required?: boolean;
            /** Greys the field out; it cannot be typed into and the list does not open. */
            disabled?: boolean;
            /** The error message. It marks the input invalid and is announced with it. */
            error?: string;
            /** A line under the field, announced with it. */
            hint?: string;
            /** The raster of the minute column. */
            minuteStep?: number;
            /** Overrides the five words below member by member; the rest keep the contract's. */
            labels?: Partial<TimePickerLabels>;
            /** Draws Clear and Done under the columns. Clear is left out on a required field. */
            footer?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<
            FieldPassThrough,
            'placeholder' | 'required' | 'disabled' | 'type' | 'inputmode' | 'autocomplete'
        >
    >(),
    {
        modelValue: '',
        label: undefined,
        placeholder: undefined,
        required: false,
        disabled: false,
        error: undefined,
        hint: undefined,
        minuteStep: 15,
        labels: undefined,
        footer: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** The time as `'HH:MM'`, or `''` when the field is cleared. */
    (e: 'update:modelValue', value: string): void;
}>();

const attrs = useAttrs();
const contract = useFamilyLabels(TIME_PICKER_LABELS);
/** The surrounding `FormField`, read once and hidden from everything inside the picker. */
const field = injectFormField();
provideNoFormField();
const fieldWiring = computed(() => field?.value ?? null);
/** Inside a field its label, required and disabled hold; the picker's own label and required do not. */
const label = computed(() => (fieldWiring.value ? fieldWiring.value.label : props.label));
const required = computed(() => (fieldWiring.value ? fieldWiring.value.required : props.required));
const disabled = computed(() => props.disabled || Boolean(fieldWiring.value?.disabled));

let warned = false;
watchEffect(() => {
    if (warned || !fieldWiring.value || process.env.NODE_ENV === 'production') return;
    if (!props.label && !props.hint && !props.error && !props.required) return;
    warned = true;
    console.warn(
        'Warning: a `TimePicker` inside a `FormField` was given its own `label`, `hint`, `error` or ' +
            '`required`.\n\nThe field draws those; the picker ignores its own. Give them to the field.',
    );
});

const text = computed<TimePickerLabels>(() => ({
    timePickerHour: contract.value.timePickerHour,
    timePickerMinute: contract.value.timePickerMinute,
    timePickerChoose: contract.value.timePickerChoose,
    timePickerClear: contract.value.timePickerClear,
    timePickerDone: contract.value.timePickerDone,
    // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
    ...Object.fromEntries(Object.entries(props.labels ?? {}).filter(([, v]) => v !== undefined)),
}));

/**
 * The trigger's name is the panel's name (the shell names the panel after it), so on a form
 * with two of these ("Start time", "End time") it carries the field as well as the action.
 * It is the trigger's own `aria-label`, not an `aria-labelledby` pointing at the label: the
 * panel reaches the trigger by `aria-labelledby`, and a name computed through one reference
 * ignores the trigger's own `aria-labelledby`, so only a label on the trigger itself is
 * carried across.
 */
const triggerName = computed(() =>
    label.value ? `${text.value.timePickerChoose}, ${label.value}` : text.value.timePickerChoose,
);

/** The hour a column's tab stop starts on when nothing is chosen. */
const FALLBACK_HOUR = '08';
/** Up and Down by this many rows is about what a column shows at once. */
const PAGE = 6;

const fallbackId = useId();
const fieldId = computed(
    () => fieldWiring.value?.id ?? (attrs.id as string | undefined) ?? fallbackId,
);
const hintId = `${useId()}-hint`;
const errorId = `${useId()}-error`;
const hourHeadingId = useId();
const minuteHeadingId = useId();

/** The model as the parts it holds, or null when it is empty or no time. */
const parts = computed(() => parseTime(props.modelValue ?? ''));
/** The canonical string for the model: `'09:30'`, or `''`. */
const value = computed(() => (parts.value ? formatTime(parts.value) : ''));
const chosenHour = computed(() => (parts.value ? formatTime(parts.value).slice(0, 2) : null));
const chosenMinute = computed(() => (parts.value ? formatTime(parts.value).slice(3) : null));

const typed = ref(value.value);
watch(value, (current) => {
    typed.value = current;
});

// A model that is present but not canonical is corrected on the spot, and not only in what is
// shown: a form seeded with `HH:MM:SS` that never touches this field would otherwise send the
// long form back untouched. An empty model is left alone, because emitting `''` over an absent
// value would make a pristine form dirty, and so is one that is no time at all.
watch(
    () => props.modelValue,
    (raw) => {
        if (raw && value.value !== '' && value.value !== raw) {
            emit('update:modelValue', value.value);
        }
    },
    { immediate: true },
);

function onInput(event: Event): void {
    const raw = (event.target as HTMLInputElement).value;
    typed.value = raw;
    if (raw.trim() === '') {
        if (value.value !== '') {
            emit('update:modelValue', '');
        }
        return;
    }
    // A colon-free entry commits live ONLY at four digits. Four is terminal (no valid form is
    // longer), whereas `143` and `1430` are both times and one is the prefix of the other: a
    // live commit at three digits would rewrite the field to `01:43` under the fingers.
    // Three digits wait for the blur or Enter.
    if (!raw.includes(':') && raw.trim().length < 4) {
        return;
    }
    commitTyped(raw);
}

/** Emits the time the text holds when it is a whole one and is not already the model. */
function commitTyped(raw: string): void {
    const parsed = parseTime(raw);
    if (parsed && formatTime(parsed) !== props.modelValue) {
        emit('update:modelValue', formatTime(parsed));
    }
}

/** Emits a time read from one of the typed forms and shows it as `HH:MM`; `false` for none. */
function commitRead(raw: string): boolean {
    const parsed = READ_TYPED_TIMES ? parseTypedTime(raw) : parseTime(raw);
    if (parsed === null) {
        return false;
    }
    if (formatTime(parsed) !== props.modelValue) {
        emit('update:modelValue', formatTime(parsed));
    }
    typed.value = formatTime(parsed);
    return true;
}

/** Whether the text already stands for the time in force, so Enter has nothing to confirm. */
function standsForModel(raw: string): boolean {
    if (raw.trim() === '') {
        return value.value === '';
    }
    const whole = parseTime(raw);
    return whole !== null && formatTime(whole) === value.value;
}

function onEnter(event: KeyboardEvent): void {
    // An Enter an input method composes with ends the composition, not the time.
    if (event.isComposing || event.keyCode === 229) {
        return;
    }
    // A held Enter acts once: the repeats must not submit the form the first press confirmed.
    if (event.repeat) {
        event.preventDefault();
        return;
    }
    // Enter confirms a pending entry rather than submitting the form round the field.
    if (!standsForModel(typed.value)) {
        event.preventDefault();
    }
    // A whole time commits as it always did, and the text is left as typed.
    if (!READ_TYPED_TIMES || parseTime(typed.value) !== null) {
        commitTyped(typed.value);
        return;
    }
    commitRead(typed.value);
}

function onBlur(): void {
    if (typed.value.trim() === '' || !commitRead(typed.value)) {
        typed.value = value.value;
    }
}

// --- The panel. ---

const open = ref(false);
const hours = hourOptions();
const minutes = computed(() => {
    const raster = minuteOptions(props.minuteStep);
    const off = chosenMinute.value;
    return off !== null && !raster.includes(off) ? [...raster, off].sort() : raster;
});

type Column = 'hour' | 'minute';
const hourList = useTemplateRef<HTMLElement>('hourList');
const minuteList = useTemplateRef<HTMLElement>('minuteList');

/** The one option in the tab order, for both columns together. */
const stop = ref<{ column: Column; value: string }>({ column: 'hour', value: FALLBACK_HOUR });

const columns = computed<Record<Column, string[]>>(() => ({ hour: hours, minute: minutes.value }));

/** The stop, unless the option it names has gone (an off-raster minute taken off the column). */
const tabStop = computed(() =>
    columns.value[stop.value.column].includes(stop.value.value)
        ? stop.value
        : { column: 'hour' as Column, value: chosenHour.value ?? FALLBACK_HOUR },
);

function listOf(column: Column): HTMLElement | null {
    return column === 'hour' ? hourList.value : minuteList.value;
}

function optionEl(column: Column, optionValue: string): HTMLElement | null {
    return listOf(column)?.querySelector<HTMLElement>(`[data-value="${optionValue}"]`) ?? null;
}

async function moveTo(column: Column, optionValue: string): Promise<void> {
    stop.value = { column, value: optionValue };
    await nextTick();
    optionEl(column, optionValue)?.focus();
}

function centre(column: Column, optionValue: string): void {
    const list = listOf(column);
    const cell = optionEl(column, optionValue);
    if (list && cell) {
        // `offsetTop` is measured from the nearest positioned ancestor, which is why the lists
        // are `relative`: without it the figure carried the panel's padding and the heading.
        list.scrollTop = cell.offsetTop - list.clientHeight / 2 + cell.clientHeight / 2;
    }
}

/** Whether this opening has been centred yet: the lists may mount after `open` turns true. */
let centred = false;

watch(open, (isOpen) => {
    centred = false;
    if (isOpen) {
        stop.value = { column: 'hour', value: chosenHour.value ?? FALLBACK_HOUR };
    }
});

// Centred when the lists EXIST, not on a fixed tick after `open` turns true: the panel is
// portalled and mounted by the popover engine, and a one-shot `nextTick` that found no list
// would do nothing at all and leave the column at its top for the whole opening. Scrolled by
// hand (`scrollIntoView()` also scrolls every scrollable ancestor, and the window with them).
// Both columns are centred on what is chosen in them: a fine raster (a step of 5 gives twelve
// minutes, and a window shows about six) would otherwise open with the chosen minute out of
// sight. A jsdom test with stubbed measures cannot tell a first opening from a later one; the
// first-opening behaviour was checked in a browser.
watch(
    [open, hourList, minuteList],
    () => {
        if (!open.value || centred || !hourList.value || !minuteList.value) {
            return;
        }
        centred = true;
        centre('hour', stop.value.value);
        if (chosenMinute.value !== null) {
            centre('minute', chosenMinute.value);
        }
    },
    { flush: 'post' },
);

function pickHour(hour: string): void {
    emit('update:modelValue', `${hour}:${chosenMinute.value ?? '00'}`);
    stop.value = { column: 'hour', value: hour };
}

function pickMinute(minute: string): void {
    emit('update:modelValue', `${chosenHour.value ?? '00'}:${minute}`);
    stop.value = { column: 'minute', value: minute };
}

// --- The footer. ---

const inputEl = useTemplateRef<HTMLInputElement>('inputEl');
/** Set by Clear and Done: the panel's closing focus goes to the input, not to the clock button. */
let toInput = false;

watch(open, (isOpen) => {
    if (isOpen) {
        toInput = false;
    }
});

async function closeToInput(): Promise<void> {
    toInput = true;
    open.value = false;
    await nextTick();
    inputEl.value?.focus();
}

/** The engine would hand focus back to the trigger; after Clear or Done it stays in the input. */
function onCloseAutoFocus(event: Event): void {
    if (toInput) {
        toInput = false;
        event.preventDefault();
        inputEl.value?.focus();
    }
}

function clearFromFooter(): void {
    typed.value = '';
    if (props.modelValue !== '') {
        emit('update:modelValue', '');
    }
    void closeToInput();
}

function target(event: KeyboardEvent, index: number, length: number): number | null {
    switch (event.key) {
        case 'ArrowUp':
            return Math.max(index - 1, 0);
        case 'ArrowDown':
            return Math.min(index + 1, length - 1);
        case 'PageUp':
            return Math.max(index - PAGE, 0);
        case 'PageDown':
            return Math.min(index + PAGE, length - 1);
        case 'Home':
            return 0;
        case 'End':
            return length - 1;
        default:
            return null;
    }
}

function onOptionKeydown(event: KeyboardEvent, column: Column, optionValue: string): void {
    if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
        const other: Column = column === 'hour' ? 'minute' : 'hour';
        const wanted = (other === 'hour' ? chosenHour.value : chosenMinute.value) ?? null;
        const list = columns.value[other];
        const next = wanted !== null && list.includes(wanted) ? wanted : list[0]!;
        if ((event.key === 'ArrowRight') === (column === 'hour')) {
            event.preventDefault();
            void moveTo(other, next);
        }
        return;
    }
    const list = columns.value[column];
    const index = target(event, list.indexOf(optionValue), list.length);
    if (index === null) {
        return;
    }
    event.preventDefault();
    void moveTo(column, list[index]!);
}

/** Inside a field, what the field supplies is taken out, so a consumer who binds it gets it once. */
const inputAttrs = computed(() =>
    withoutFieldWiring(
        Object.fromEntries(
            Object.entries(attrs).filter(([key]) => key !== 'style' && key !== 'class'),
        ),
        fieldWiring.value,
    ),
);
const describedBy = computed(
    () =>
        (fieldWiring.value
            ? [inputAttrs.value['aria-describedby'], fieldWiring.value.describedBy]
            : [
                  inputAttrs.value['aria-describedby'],
                  props.hint ? hintId : null,
                  props.error ? errorId : null,
              ]
        )
            .filter(Boolean)
            .join(' ') || undefined,
);
/** `'true'` while an error shows: the field's inside a field, the picker's own alone. */
const invalid = computed(() =>
    (fieldWiring.value ? fieldWiring.value.invalid : Boolean(props.error))
        ? 'true'
        : (inputAttrs.value['aria-invalid'] as never),
);
/** Inside a field only: alone none of these is drawn, so the input is what it was. */
const fieldInputAttrs = computed((): Record<string, string | undefined> => {
    if (!fieldWiring.value) return {};
    const own = inputAttrs.value as Record<string, string | undefined>;
    return {
        // A consumer who names the input (`aria-label` or `aria-labelledby`) outranks the field.
        'aria-labelledby':
            own['aria-labelledby'] ??
            (own['aria-label']?.trim() ? undefined : fieldWiring.value.attrs['aria-labelledby']),
        'aria-required': fieldWiring.value.attrs['aria-required'] ?? own['aria-required'],
    };
});

/** The calendar footer's button string, restated (`date-picker/CalendarPanel.vue`). */
const FOOTER_BUTTON =
    'hover:bg-primary/10 rounded-md px-1.5 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50';

/**
 * Inside a field the box carries `aria-invalid` itself, and a focused invalid box draws the focus
 * ring in place of the error's halo: one variant deeper than the halo's `has-[…]` (and its `dark:`
 * twin), so it wins in either rule order, with the recipe's gap restated beside it, while the
 * halo's destructive border stays.
 */
const FIELD_FOCUS_OVER_HALO =
    'aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring aria-invalid:focus-within:ring-offset-2 aria-invalid:focus-within:ring-offset-background dark:aria-invalid:focus-within:ring-ring';

const OPTION =
    'text-foreground hover:bg-muted aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:hover:bg-primary block w-full rounded-[calc(var(--radius)-6px)] px-2 py-[5px] text-left text-sm tabular-nums transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset aria-selected:font-semibold';
</script>

<template>
    <div
        data-slot="form-field"
        :class="cn('grid content-start gap-1.5', props.class)"
        :style="attrs.style as never"
    >
        <Label v-if="!fieldWiring && props.label" :for="fieldId">
            {{ props.label }}
            <span v-if="props.required" aria-hidden="true" class="text-destructive">*</span>
        </Label>
        <!-- The field box is the `input` slot: it is what a page's density settings size. -->
        <div
            data-slot="input"
            :aria-invalid="fieldWiring?.invalid ? 'true' : undefined"
            :class="
                cn(
                    'border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors',
                    'focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2',
                    'has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3',
                    disabled && 'bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50',
                    fieldWiring && FIELD_FOCUS_OVER_HALO,
                )
            "
        >
            <input
                v-bind="{ ...inputAttrs, ...fieldInputAttrs }"
                :id="fieldId"
                ref="inputEl"
                type="text"
                inputmode="numeric"
                autocomplete="off"
                :value="typed"
                :placeholder="props.placeholder"
                :required="!fieldWiring && props.required"
                :disabled="disabled"
                :aria-invalid="invalid as never"
                :aria-describedby="describedBy"
                class="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent pr-9 pl-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm"
                @input="onInput"
                @keydown.enter="onEnter"
                @blur="onBlur"
            />
            <PopoverPanel
                v-model:open="open"
                :disabled="disabled"
                align="end"
                @close-auto-focus="onCloseAutoFocus"
            >
                <template #trigger>
                    <!--
                        An inset focus ring, and why: the field box draws its own outset focus ring
                        (2px, with a 2px offset) as soon as the input OR this button holds
                        focus, and this button sits flush on the box's right edge, so its own
                        outset ring would land on those same 4px. The inset ring says which of
                        the two has it, inside the box.
                    -->
                    <button
                        type="button"
                        data-slot="time-picker-trigger"
                        :aria-label="triggerName"
                        :disabled="disabled"
                        class="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"
                    >
                        <slot name="clock-icon"><ClockIcon /></slot>
                    </button>
                </template>
                <template #panel>
                    <div class="flex w-44 gap-2">
                        <div class="flex min-w-0 flex-1 flex-col">
                            <p
                                :id="hourHeadingId"
                                class="text-muted-foreground mb-1 px-1 text-xs font-medium"
                            >
                                {{ text.timePickerHour }}
                            </p>
                            <div
                                ref="hourList"
                                role="listbox"
                                :aria-labelledby="hourHeadingId"
                                class="relative flex max-h-44 flex-col gap-0.5 overflow-auto pr-0.5"
                            >
                                <button
                                    v-for="hour in hours"
                                    :key="hour"
                                    type="button"
                                    data-slot="time-picker-option"
                                    role="option"
                                    :data-value="hour"
                                    :aria-selected="chosenHour === hour"
                                    :tabindex="
                                        tabStop.column === 'hour' && tabStop.value === hour ? 0 : -1
                                    "
                                    :class="OPTION"
                                    @click="pickHour(hour)"
                                    @keydown="onOptionKeydown($event, 'hour', hour)"
                                >
                                    {{ hour }}
                                </button>
                            </div>
                        </div>
                        <div class="flex min-w-0 flex-1 flex-col">
                            <p
                                :id="minuteHeadingId"
                                class="text-muted-foreground mb-1 px-1 text-xs font-medium"
                            >
                                {{ text.timePickerMinute }}
                            </p>
                            <div
                                ref="minuteList"
                                role="listbox"
                                :aria-labelledby="minuteHeadingId"
                                class="relative flex max-h-44 flex-col gap-0.5 overflow-auto pr-0.5"
                            >
                                <button
                                    v-for="minute in minutes"
                                    :key="minute"
                                    type="button"
                                    data-slot="time-picker-option"
                                    role="option"
                                    :data-value="minute"
                                    :aria-selected="chosenMinute === minute"
                                    :tabindex="
                                        tabStop.column === 'minute' && tabStop.value === minute
                                            ? 0
                                            : -1
                                    "
                                    :class="OPTION"
                                    @click="pickMinute(minute)"
                                    @keydown="onOptionKeydown($event, 'minute', minute)"
                                >
                                    {{ minute }}
                                </button>
                            </div>
                        </div>
                    </div>
                    <div
                        v-if="props.footer"
                        class="border-border mt-2 flex items-center justify-between border-t pt-2"
                    >
                        <button
                            v-if="!required"
                            type="button"
                            :class="
                                cn(FOOTER_BUTTON, 'text-muted-foreground hover:text-foreground')
                            "
                            @click="clearFromFooter"
                        >
                            {{ text.timePickerClear }}
                        </button>
                        <button
                            type="button"
                            :class="cn(FOOTER_BUTTON, 'text-primary ms-auto')"
                            @click="closeToInput"
                        >
                            {{ text.timePickerDone }}
                        </button>
                    </div>
                </template>
            </PopoverPanel>
        </div>
        <p
            v-if="!fieldWiring && props.hint"
            :id="hintId"
            data-testid="time-picker-hint"
            class="text-muted-foreground text-xs"
        >
            {{ props.hint }}
        </p>
        <p
            v-if="!fieldWiring && props.error"
            :id="errorId"
            role="alert"
            class="text-destructive text-sm"
        >
            {{ props.error }}
        </p>
    </div>
</template>

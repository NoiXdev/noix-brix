<script setup lang="ts" generic="V extends number | [number, number] = number | [number, number]">
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from 'reka-ui';
import {
    computed,
    h,
    nextTick,
    onBeforeUnmount,
    onMounted,
    ref,
    useAttrs,
    useId,
    watch,
    watchEffect,
    type HTMLAttributes,
} from 'vue';
import {
    SLIDER_LABELS,
    formatLabel,
    parseSliderNumber,
    placeRangeThumb,
    sliderBoundsCovered,
    sliderCaptionPlace,
    type SliderCaptionAlign,
    sliderDrawnValues,
    sliderFieldChars,
    sliderPlaces,
    sliderPosition,
    sliderRangeRequest,
    sliderRangeText,
    sliderTicks,
    snapSliderValue,
    writeSliderNumber,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import { useFamilyLabels } from '../../lib/familyLabels';
import { latchedModel } from '../../lib/latchedModel';
import { composingKey, takeListEscape } from '../../lib/escapeHold';
import { usePageLanguage } from '../../lib/pageLanguage';
import { injectFormField } from '../form-field/formFieldContext';
import {
    SLIDER,
    SLIDER_BOUNDS,
    SLIDER_BOUNDS_RANGE,
    SLIDER_BOUND_COVERED,
    SLIDER_BOUND_MAX,
    SLIDER_BOUND_MIN,
    SLIDER_CAPTION,
    SLIDER_CAPTION_CENTER,
    SLIDER_CAPTION_END,
    SLIDER_CAPTION_START,
    SLIDER_CONTROL,
    SLIDER_CONTROL_DISABLED,
    SLIDER_CONTROL_TICKS,
    SLIDER_DISABLED,
    SLIDER_EDITABLE,
    SLIDER_EDITABLE_RANGE,
    SLIDER_ERROR,
    SLIDER_FIELD,
    SLIDER_FIELD_DISABLED,
    SLIDER_FIELD_FOCUS_EDGE,
    SLIDER_FIELD_INPUT,
    SLIDER_FIELD_UNIT,
    SLIDER_FIELD_UNIT_SPOKEN,
    SLIDER_MARKER,
    SLIDER_RANGE,
    SLIDER_THUMB,
    SLIDER_THUMB_ACTIVE,
    SLIDER_THUMB_DISABLED,
    SLIDER_THUMB_INVALID,
    SLIDER_TICK,
    SLIDER_TRACK,
    SLIDER_VALUE,
    sliderLeft,
} from './sliderClasses';
import type { SliderProps } from './props';

// The attributes are routed by hand: the names and the state go to the thumbs, the rest to the root.
defineOptions({ inheritAttrs: false });

/**
 * A number in a range, picked on a horizontal track: one thumb for a `number`, two for a
 * `[number, number]`, between which the track is filled. The value emitted has the shape of the
 * value given. Without `modelValue` the slider keeps its own, one thumb starting at `min`; once a
 * parent has given a value, the parent owns it from then on.
 *
 * Each thumb is a `role="slider"` with the WAI-ARIA keys: the arrows step by `step`, Page Up and
 * Page Down and a shifted arrow by ten steps, Home and End go to the ends. A press anywhere on
 * the row moves the nearest thumb there. A value outside `min`..`max` is drawn at the nearer
 * bound, and the two thumbs of a range may meet and never pass each other: the thumb a gesture
 * holds stops at the other, by keyboard and by pointer. Where the two have met, a drag moves the
 * one it travels toward. `commit` is emitted with the value when a drag or a key press ends, if
 * the value changed.
 *
 * `format` writes the value with its unit, and its text is the value shown, the end labels and
 * each thumb's `aria-valuetext`. A range is shown "from – to" with one unit ("10 – 40 days").
 * Inside a `FormField` the value is drawn at the end of the field's label line; outside one, in a
 * row of its own above the track. `hideValue` draws it nowhere, `hideBounds` leaves out the end
 * labels under the track, which are hidden from assistive technology (each thumb's
 * `aria-valuemin` and `aria-valuemax` say them). `minLabel` and `maxLabel` give an end words of
 * its own in place of `format(min)` or `format(max)`: the value shown and `aria-valuetext` keep
 * `format`. Unlike the numbers, the words join each thumb's `aria-describedby`, after the
 * marker's caption, because nothing else says what an end means. An empty string draws no words
 * at that end, and describes nothing. An end the caption covers is not drawn, words included,
 * though they still describe the thumbs.
 *
 * `marker` draws a tick across the track at a value of note, a default or a recommendation, and
 * its `label` as a caption under it, which joins each thumb's `aria-describedby`. An end label the
 * caption would cover is not drawn. `ticks` draws a tick under the track at every step, and is
 * ignored above 21 stops, where ticks merge.
 *
 * Naming: `id`, `aria-label`, `aria-labelledby`, `aria-describedby` and `aria-invalid` go to the
 * thumb of a single slider, so `v-bind="attrs"` from a `FormField` names it by the field's label.
 * A range is a `role="group"` named that way, and its two thumbs are named "From" and "To" from
 * the label contract (`sliderFrom`, `sliderTo`); `aria-describedby` and `aria-invalid` go to both.
 * `aria-invalid` draws the invalid look: the thumb's edge in `--destructive` with the halo.
 * `disabled` (or a `disabled` attribute, as `FormField` hands it) fades the whole slider by half
 * and takes no key and no pointer. `tabindex` goes to every thumb, so `-1` takes a single slider or
 * both ends of a range out of the tab order while the keys still work on a thumb that has focus; a
 * disabled slider's thumbs stay out of it whatever is given. Every other attribute, a listener
 * included, lands on the root, but `role`, which the root writes itself and the type omits.
 *
 * `editable` draws a number field at the end of the track's row in place of the value shown, so
 * a person who knows the exact value types it; a range draws two, "From" before the track and
 * "To" after it (`sliderFrom`, `sliderTo`). The field is a text box (`inputmode="decimal"`) that
 * reads and writes the number in the page's language ("6,5" in German), as wide as the longest
 * number the slider can take. Typing emits nothing: the text is committed on Enter, which never
 * submits the form round it, and when the field is left. A committed number is clamped to
 * `min`..`max` and snapped to the step, a range's "From" never past its "To" nor "To" before its
 * "From", and written back; `update:modelValue` and `commit` are emitted once each, only where
 * the value changed. A text that is not a number emits nothing and stays as typed; once the field
 * is left it is invalid and shows `sliderNotANumber`, through the surrounding `FormField`'s error
 * (a caller's own `error` wins) or under the row outside one. Escape puts the value back while the
 * text differs from it, and is otherwise left to whatever holds the slider, a dialog included.
 * ArrowUp and ArrowDown step and commit at once, with Shift or by Page Up and Page Down ten
 * steps. A thumb's move is shown in the field, unless the field holds the focus and a text not yet
 * committed. The field takes the slider's `id` (the `FormField`'s, so its label focuses the field;
 * a range's goes to "From"), its `aria-label` or `aria-labelledby`, `aria-describedby`,
 * `aria-invalid` and `aria-required`; each thumb stays a tab stop before it. `unit` is drawn after
 * the number inside the field and named in the field's description, so it reads "Tyre pressure,
 * 4, bar"; without `format` it also follows the number, after a no-break space, in the end labels,
 * the value shown and `aria-valuetext`.
 *
 * Under `data-brix-control-size="touch"` the row is 48px with a 28px thumb on a 6px track, and the
 * number field is 48px with 18px type.
 */
const props = withDefaults(
    defineProps<SliderProps<V> & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>>(),
    // `undefined`, so Vue's boolean casting does not turn an absent model into a controlled value.
    { modelValue: undefined, min: 0, max: 100, step: 1, format: undefined, marker: undefined },
);
const emits = defineEmits<{
    /** Called with the new value as a thumb moves, in the shape of the value given. */
    (e: 'update:modelValue', value: V): void;
    /** Called with the value when a drag or a key press ends, if it changed. */
    (e: 'commit', value: V): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(SLIDER_LABELS);
const field = injectFormField();
const sliderId = useId();
const captionId = `${sliderId}-marker`;
const minWordsId = `${sliderId}-min`;
const maxWordsId = `${sliderId}-max`;

const model = latchedModel<number | [number, number]>(() => props.modelValue, undefined);
const given = computed(() => model.current.value ?? props.min);
const isRange = computed(() => Array.isArray(given.value));
/** What is drawn: clamped into the bounds and, for a range, in order. */
const drawn = computed(() =>
    sliderDrawnValues(given.value as number | readonly number[], props.min, props.max),
);

const isDisabled = computed(
    () => props.disabled || attrs.disabled === true || attrs.disabled === '',
);
const invalid = computed(() => {
    const value = attrs['aria-invalid'];
    return value !== undefined && value !== false && value !== 'false';
});

/* ---- The number field ------------------------------------------------------------------------ */

const language = usePageLanguage();
const places = computed(() => sliderPlaces(props.min, props.step));
/** A number as the field writes it, in the page's language. */
const writeNumber = (value: number): string =>
    writeSliderNumber(value, language.value || undefined, places.value);

const write = (value: number): string => {
    if (props.format) return props.format(value);
    if (props.unit) return `${writeNumber(value)}\u00a0${props.unit}`;
    // An editable slider writes its ends as its field writes the value.
    return props.editable ? writeNumber(value) : String(value);
};
const readout = computed(() => {
    const [from, to] = drawn.value;
    if (to === undefined) return write(from!);
    return sliderRangeText(write(from!), write(to));
});

// Inside a field the value goes to the end of its label line; an editable slider's field shows it.
watchEffect(() => {
    field?.value.setLabelEnd(props.hideValue || props.editable ? undefined : readout.value);
});
onBeforeUnmount(() => field?.value.setLabelEnd(undefined));
const showsOwnValue = computed(() => !props.hideValue && !props.editable && !field);

const ticks = computed(() => (props.ticks ? sliderTicks(props.min, props.max, props.step) : []));
const markerAt = computed(() =>
    props.marker ? sliderPosition(props.marker.value, props.min, props.max) : undefined,
);
const caption = computed(() => props.marker?.label || undefined);
const showsBounds = computed(() => !props.hideBounds || caption.value !== undefined);

/** The root's attributes: everything but what goes to the thumbs. */
const ROUTED = new Set([
    'id',
    'aria-label',
    'aria-labelledby',
    'aria-describedby',
    'aria-invalid',
    'aria-required',
    'disabled',
    'class',
    'tabindex',
]);
const rootAttrs = computed(() => {
    const out: Record<string, unknown> = {};
    for (const [key, value] of Object.entries(attrs)) if (!ROUTED.has(key)) out[key] = value;
    if (isRange.value) {
        // An editable range's `id` is its "From" field's, which a label can focus.
        out.id = props.editable ? undefined : attrs.id;
        out['aria-label'] = attrs['aria-label'];
        out['aria-labelledby'] = attrs['aria-labelledby'];
    }
    return out;
});
const describedBy = computed(
    () =>
        [
            attrs['aria-describedby'] as string | undefined,
            caption.value ? captionId : undefined,
            // The end words are drawn hidden, so browse mode reads them once, here.
            !props.hideBounds && props.minLabel ? minWordsId : undefined,
            !props.hideBounds && props.maxLabel ? maxWordsId : undefined,
            // The fields' own error, as a FormField's error describes both inside one.
            showsOwnError.value ? errorId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined,
);
function thumbAttrs(index: number): Record<string, unknown> {
    const value = drawn.value[index]!;
    return {
        // An editable slider's `id` is its field's, which a label can focus.
        id: isRange.value || props.editable ? undefined : attrs.id,
        'aria-label': isRange.value
            ? index === 0
                ? labels.value.sliderFrom
                : labels.value.sliderTo
            : attrs['aria-label'],
        'aria-labelledby': isRange.value ? undefined : attrs['aria-labelledby'],
        'aria-describedby': describedBy.value,
        'aria-invalid': invalid.value ? 'true' : undefined,
        'aria-valuetext': props.format || props.unit ? write(value) : undefined,
        'data-dragging': dragging.value && index === activeThumb() ? '' : undefined,
    };
}

/**
 * A consumer's `tabindex`, for every thumb: `-1` takes a single slider or both ends of a range out
 * of the tab order, and the keys still work on a thumb that has focus. Nothing while disabled, where
 * the engine leaves the thumbs out of the tab order, and nothing when none is given, so the
 * engine's own `0` stays. It is bound on the thumb's child (`as-child`), because the engine writes
 * its own `tabindex` over the attributes the thumb is given, and a child's attribute wins over it.
 */
const thumbTabindex = computed((): { tabindex?: HTMLAttributes['tabindex'] } =>
    attrs.tabindex === undefined || attrs.tabindex === null || isDisabled.value
        ? {}
        : { tabindex: attrs.tabindex as HTMLAttributes['tabindex'] },
);

/* ---- Moving -------------------------------------------------------------------------------- */

const control = ref<{ $el: HTMLElement } | null>(null);
const thumbEls = () =>
    Array.from(
        control.value?.$el.querySelectorAll<HTMLElement>('[data-slot="slider-thumb"]') ?? [],
    );
const dragging = ref(false);
/** The thumb of a range the current gesture holds, once it holds one. */
let held: 0 | 1 | undefined;
/** Set while a range's Home or End is the gesture: the slider moves the thumb itself. */
let keyDone = false;
/** The value when the gesture started, so `commit` fires only for a change. */
let atStart: number[] = [];
/** The value the gesture last asked for, which a parent may not have applied yet. */
let latest: number[] = [];

function activeThumb(): number {
    return isRange.value ? (held ?? 0) : 0;
}

function emitValue(values: number[]): void {
    const next: number | [number, number] = isRange.value ? [values[0]!, values[1]!] : values[0]!;
    latest = [...values];
    model.set(next);
    // The shape follows the value given (`isRange`), which is the shape `V` was taken from.
    emits('update:modelValue', next as V);
}

function onPointerDown(): void {
    if (isDisabled.value) return;
    held = undefined;
    keyDone = false;
    atStart = [...drawn.value];
    latest = atStart;
    dragging.value = true;
}
function onPointerEnd(): void {
    dragging.value = false;
}
function onKeyDown(event: KeyboardEvent): void {
    if (isDisabled.value) return;
    keyDone = false;
    atStart = [...drawn.value];
    latest = atStart;
    const index = thumbEls().indexOf(event.target as HTMLElement);
    held = isRange.value && index >= 0 ? (index as 0 | 1) : undefined;
    if (held === undefined || (event.key !== 'Home' && event.key !== 'End')) return;
    // The engine sends Home to the first thumb and End to the last, whichever holds focus, and
    // sends nothing where that thumb is already there; a range moves the focused one instead.
    keyDone = true;
    const pair = drawn.value as unknown as [number, number];
    const next = placeRangeThumb(pair, held, event.key === 'Home' ? props.min : props.max);
    if (next[0] === pair[0] && next[1] === pair[1]) return;
    emitValue(next);
    atStart = [...next];
    emits('commit', next as V);
}

/** Keeps focus on the thumb the gesture holds, where the engine moved it to the other. */
function keepFocus(index: 0 | 1): void {
    const thumb = thumbEls()[index];
    if (thumb && document.activeElement !== thumb) thumb.focus({ preventScroll: true });
}

function onEngine(requested: number[] | undefined): void {
    if (!requested || isDisabled.value) return;
    if (!isRange.value) {
        if (requested[0] !== drawn.value[0]) emitValue([requested[0]!]);
        return;
    }
    if (keyDone) {
        if (held !== undefined) keepFocus(held);
        return;
    }
    const pair = drawn.value as unknown as [number, number];
    const move = sliderRangeRequest(pair, requested, held);
    if (!move) return;
    held = move.index;
    const next = placeRangeThumb(pair, move.index, move.value);
    // The engine focuses the thumb it thinks it moved; the gesture keeps the one it holds.
    keepFocus(move.index);
    if (next[0] !== pair[0] || next[1] !== pair[1]) emitValue(next);
}

/**
 * The DOM listeners the engine's root takes as attributes: it declares none of them, and they fall
 * through to the element it draws. An object, because a template's `@pointerdown` on the engine
 * part is an unknown prop to a strict template check, while every binding beside it stays checked.
 * `Capture` in a key is the `.capture` modifier.
 */
const gestureListeners = {
    onPointerdownCapture: onPointerDown,
    onPointerup: onPointerEnd,
    onPointercancel: onPointerEnd,
    onLostpointercapture: onPointerEnd,
    onKeydownCapture: onKeyDown,
};

function onEngineCommit(): void {
    // The engine commits before the last move reaches the model; read the value after it.
    queueMicrotask(() => {
        const now = latest;
        if (now.length === atStart.length && now.every((value, i) => value === atStart[i])) return;
        atStart = [...now];
        emits('commit', (isRange.value ? [now[0]!, now[1]!] : now[0]!) as V);
    });
}

/* ---- Typing a value --------------------------------------------------------------------------- */

const unitId = `${sliderId}-unit`;
const errorId = `${sliderId}-error`;
/** Each field's text where it is not the value's own: as typed, not yet committed. */
const edits = ref<(string | undefined)[]>([]);
/** The fields left holding a text that is not a number. */
const refused = ref<boolean[]>([]);
/** The field that holds the focus. */
const focusedField = ref<number>();
const fieldChars = computed(() => sliderFieldChars(props.min, props.max, props.step));
const written = computed(() => drawn.value.map(writeNumber));
/** Field `index`'s text: its edit, else the value's own. */
const textOf = (index: number): string => edits.value[index] ?? written.value[index] ?? '';

// A thumb's move is shown in each field, unless that field holds the focus with a text of its own.
watch(
    () => written.value.join('\n'),
    () => {
        edits.value = edits.value.map((each, i) => (focusedField.value === i ? each : undefined));
        refused.value = refused.value.map((each, i) => focusedField.value === i && each);
    },
);

/** Whether field `index` holds something Escape puts back: a text that is not the value's. */
const changed = (index: number): boolean =>
    (edits.value[index] !== undefined && edits.value[index] !== written.value[index]) ||
    refused.value[index] === true;
/** Drops field `index`'s edit, so it shows the value's own text again. */
function putBack(index: number): void {
    edits.value[index] = undefined;
    refused.value[index] = false;
}

/** `value` as field `index` can take it: in the bounds, on the step, never past the other end. */
function constrain(index: number, value: number): number {
    const snapped = snapSliderValue(value, props.min, props.max, props.step);
    if (!isRange.value) return snapped;
    const [from, to] = drawn.value as [number, number];
    return index === 0 ? Math.min(snapped, to) : Math.max(snapped, from);
}

/** Writes `value` into field `index` and emits it, once, if it changed. */
function place(index: number, value: number): void {
    putBack(index);
    const now = drawn.value;
    if (now[index] === value) return;
    const next = [...now];
    next[index] = value;
    emitValue(next);
    atStart = [...next];
    emits('commit', (isRange.value ? [next[0]!, next[1]!] : next[0]!) as V);
}

/** Commits field `index`'s text; `leaving` names a text that is not a number as invalid. */
function commitField(index: number, leaving: boolean): void {
    if (isDisabled.value) return;
    const typed = parseSliderNumber(textOf(index), language.value || undefined);
    if (typed === null) {
        if (leaving) refused.value[index] = true;
        return;
    }
    place(index, constrain(index, typed));
}

function onFieldKeydown(index: number, event: KeyboardEvent): void {
    if (isDisabled.value || composingKey(event)) return;
    if (event.key === 'Escape') {
        // Only an Escape with something to put back is the field's; any other is left alone.
        if (!changed(index)) return;
        if (!takeListEscape(event)) return;
        putBack(index);
        return;
    }
    if (event.key === 'Enter') {
        // Enter commits and never submits the form round the field.
        event.preventDefault();
        commitField(index, false);
        return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    const steps =
        event.key === 'ArrowUp' || event.key === 'ArrowDown'
            ? event.shiftKey
                ? 10
                : 1
            : event.key === 'PageUp' || event.key === 'PageDown'
              ? 10
              : 0;
    if (steps === 0) return;
    event.preventDefault();
    const up = event.key === 'ArrowUp' || event.key === 'PageUp';
    const from =
        parseSliderNumber(textOf(index), language.value || undefined) ?? drawn.value[index]!;
    place(index, constrain(index, from + (up ? steps : -steps) * props.step));
}

const refusedAny = computed(() => refused.value.some(Boolean));
const notANumber = computed(() =>
    formatLabel(labels.value.sliderNotANumber, {
        min: writeNumber(props.min),
        max: writeNumber(props.max),
    }),
);
// Inside a field the message is the field's error, which a caller's own error outranks.
watchEffect(() => {
    field?.value.setControlError(props.editable && refusedAny.value ? notANumber.value : undefined);
});
onBeforeUnmount(() => field?.value.setControlError(undefined));
const showsOwnError = computed(() => Boolean(props.editable && refusedAny.value && !field));

/** The fields' description: the unit first, so the field reads "4, bar", then the slider's. */
const fieldDescribedBy = computed(
    () =>
        [
            props.unit ? unitId : undefined,
            attrs['aria-describedby'] as string | undefined,
            showsOwnError.value ? errorId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined,
);

/** One number field, drawn before the track for a range's "From" and after it otherwise. */
function NumberField(fieldProps: { index: number }) {
    const index = fieldProps.index;
    const bad = invalid.value || refused.value[index] === true;
    const range = isRange.value;
    return h(
        'span',
        {
            'data-slot': 'slider-field',
            'aria-invalid': bad ? 'true' : undefined,
            class: cn(
                SLIDER_FIELD,
                !bad && SLIDER_FIELD_FOCUS_EDGE,
                isDisabled.value && SLIDER_FIELD_DISABLED,
            ),
        },
        [
            h('input', {
                'data-slot': 'slider-field-input',
                type: 'text',
                inputmode: 'decimal',
                autocomplete: 'off',
                id: range ? (index === 0 ? attrs.id : undefined) : attrs.id,
                'aria-label': range
                    ? index === 0
                        ? labels.value.sliderFrom
                        : labels.value.sliderTo
                    : attrs['aria-label'],
                'aria-labelledby': range ? undefined : attrs['aria-labelledby'],
                'aria-describedby': fieldDescribedBy.value,
                'aria-invalid': bad ? 'true' : undefined,
                'aria-required': attrs['aria-required'],
                disabled: isDisabled.value,
                value: textOf(index),
                class: SLIDER_FIELD_INPUT,
                style: { width: `${fieldChars.value}ch` },
                onInput: (event: Event) => {
                    edits.value[index] = (event.target as HTMLInputElement).value;
                },
                onFocus: () => {
                    focusedField.value = index;
                },
                onBlur: () => {
                    commitField(index, true);
                    if (focusedField.value === index) focusedField.value = undefined;
                },
                onKeydown: (event: KeyboardEvent) => onFieldKeydown(index, event),
            }),
            props.unit
                ? h(
                      'span',
                      {
                          'data-slot': 'slider-field-unit',
                          'aria-hidden': 'true',
                          class: SLIDER_FIELD_UNIT,
                      },
                      props.unit,
                  )
                : null,
        ],
    );
}
NumberField.props = ['index'];

onBeforeUnmount(() => {
    focusedField.value = undefined;
});

/* ---- The end labels a caption covers --------------------------------------------------------- */

const bounds = ref<HTMLElement | null>(null);
const covered = ref({ start: false, end: false });
const captionAlign = ref<SliderCaptionAlign>('center');
function measure(): void {
    const row = bounds.value;
    if (!row) return;
    const box = (el: Element | null | undefined) => {
        if (!el) return undefined;
        const rect = el.getBoundingClientRect();
        return { left: rect.left, right: rect.right };
    };
    const span = (selector: string) => box(row.querySelector(selector));
    const markerBox = box(row.parentElement?.querySelector('[data-slot="slider-marker"]'));
    const captionBox = span('[data-slot="slider-caption"]');
    let placed = captionBox;
    if (markerBox && captionBox) {
        const place = sliderCaptionPlace(
            (markerBox.left + markerBox.right) / 2,
            captionBox.right - captionBox.left,
            box(row)!,
            getComputedStyle(row).direction === 'rtl',
        );
        captionAlign.value = place.align;
        placed = place.span;
    }
    covered.value = sliderBoundsCovered(
        placed,
        span('[data-slot="slider-min"]'),
        span('[data-slot="slider-max"]'),
        12,
    );
}
let observer: ResizeObserver | undefined;
onMounted(() => {
    measure();
    if (typeof ResizeObserver !== 'undefined' && bounds.value) {
        observer = new ResizeObserver(measure);
        observer.observe(bounds.value);
    }
});
onBeforeUnmount(() => observer?.disconnect());
watch(
    () => [
        props.marker?.value,
        caption.value,
        props.min,
        props.max,
        props.format,
        props.minLabel,
        props.maxLabel,
        showsBounds.value,
    ],
    () => nextTick(measure),
);
</script>

<template>
    <div
        v-bind="rootAttrs"
        data-slot="slider"
        :role="isRange ? 'group' : undefined"
        :class="
            cn(
                SLIDER,
                editable && SLIDER_EDITABLE,
                editable && isRange && SLIDER_EDITABLE_RANGE,
                isDisabled && SLIDER_DISABLED,
                props.class,
            )
        "
    >
        <div v-if="showsOwnValue" data-slot="slider-value" :class="SLIDER_VALUE">
            {{ readout }}
        </div>
        <NumberField v-if="editable && isRange" :index="0" />
        <SliderRoot
            ref="control"
            data-slot="slider-control"
            :model-value="drawn"
            :min="min"
            :max="max"
            :step="step"
            :disabled="isDisabled"
            :min-steps-between-thumbs="0"
            :data-dragging="dragging ? '' : undefined"
            :class="
                cn(
                    SLIDER_CONTROL,
                    ticks.length > 0 && SLIDER_CONTROL_TICKS,
                    isDisabled && SLIDER_CONTROL_DISABLED,
                )
            "
            v-bind="gestureListeners"
            @update:model-value="onEngine"
            @value-commit="onEngineCommit"
        >
            <SliderTrack data-slot="slider-track" :class="SLIDER_TRACK">
                <SliderRange data-slot="slider-range" :class="SLIDER_RANGE" />
            </SliderTrack>
            <span
                v-if="markerAt !== undefined"
                data-slot="slider-marker"
                aria-hidden="true"
                :class="SLIDER_MARKER"
                :style="{ left: sliderLeft(markerAt) }"
            />
            <span
                v-for="tick in ticks"
                :key="tick"
                data-slot="slider-tick"
                aria-hidden="true"
                :class="SLIDER_TICK"
                :style="{ left: sliderLeft(sliderPosition(tick, min, max)) }"
            />
            <SliderThumb
                v-for="(_, index) in drawn"
                :key="index"
                data-slot="slider-thumb"
                v-bind="thumbAttrs(index)"
                :class="
                    cn(
                        SLIDER_THUMB,
                        isDisabled ? SLIDER_THUMB_DISABLED : SLIDER_THUMB_ACTIVE,
                        SLIDER_THUMB_INVALID,
                    )
                "
                as-child
            >
                <span v-bind="thumbTabindex" />
            </SliderThumb>
        </SliderRoot>
        <NumberField v-if="editable" :index="drawn.length - 1" />
        <!-- The value in a form: one field for one thumb, `name[]` for each end of a range. -->
        <template v-if="name">
            <input
                v-for="(value, index) in drawn"
                :key="index"
                type="hidden"
                :name="isRange ? `${name}[]` : name"
                :value="value"
                :disabled="isDisabled"
            />
        </template>
        <div
            v-if="showsBounds"
            ref="bounds"
            data-slot="slider-bounds"
            :class="cn(SLIDER_BOUNDS, editable && isRange && SLIDER_BOUNDS_RANGE)"
        >
            <span
                v-if="!hideBounds"
                :id="minLabel ? minWordsId : undefined"
                data-slot="slider-min"
                aria-hidden="true"
                :class="cn(SLIDER_BOUND_MIN, covered.start && SLIDER_BOUND_COVERED)"
                >{{ minLabel ?? write(min) }}</span
            >
            <span
                v-if="caption !== undefined && markerAt !== undefined"
                :id="captionId"
                data-slot="slider-caption"
                :data-align="captionAlign"
                :class="
                    cn(
                        SLIDER_CAPTION,
                        captionAlign === 'center' && SLIDER_CAPTION_CENTER,
                        captionAlign === 'start' && SLIDER_CAPTION_START,
                        captionAlign === 'end' && SLIDER_CAPTION_END,
                    )
                "
                :style="captionAlign === 'center' ? { left: sliderLeft(markerAt) } : undefined"
                >{{ caption }}</span
            >
            <span
                v-if="!hideBounds"
                :id="maxLabel ? maxWordsId : undefined"
                data-slot="slider-max"
                aria-hidden="true"
                :class="cn(SLIDER_BOUND_MAX, covered.end && SLIDER_BOUND_COVERED)"
                >{{ maxLabel ?? write(max) }}</span
            >
        </div>
        <template v-if="editable">
            <span
                v-if="unit"
                :id="unitId"
                data-slot="slider-field-unit-spoken"
                aria-hidden="true"
                :class="SLIDER_FIELD_UNIT_SPOKEN"
                >{{ unit }}</span
            >
            <p
                v-if="showsOwnError"
                :id="errorId"
                data-slot="slider-error"
                role="alert"
                :class="SLIDER_ERROR"
            >
                {{ notANumber }}
            </p>
        </template>
    </div>
</template>

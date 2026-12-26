import {
    useCallback,
    useEffect,
    useId,
    useLayoutEffect,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type KeyboardEvent,
} from 'react';
import { Slider as SliderPrimitive } from 'radix-ui';
import {
    SLIDER_LABELS,
    placeRangeThumb,
    sliderBoundsCovered,
    sliderCaptionPlace,
    type SliderCaptionAlign,
    sliderDrawnValues,
    sliderPosition,
    sliderRangeRequest,
    sliderRangeText,
    sliderTicks,
} from '@noix-dev/brix-core';
import { cn } from '../../lib/cn';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useControllableState } from '../../lib/useControllableState';
import { useFormFieldContext } from '../form-field/formFieldContext';
import {
    SLIDER,
    SLIDER_BOUNDS,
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

/** A slider's value: a number for one thumb, a pair for a range. */
type SliderValue = number | [number, number];

export type SliderProps<V extends SliderValue = SliderValue> = Omit<
    ComponentPropsWithRef<'div'>,
    'defaultValue' | 'onChange' | 'children' | 'value' | 'role'
> & {
    /** The value: a number for one thumb, a pair for a range. Give it and the caller owns it. */
    value?: V;
    /** The starting value while the slider keeps its own; `min` when neither is given. */
    defaultValue?: V;
    /** Called with the new value as a thumb moves, in the shape of the value given. */
    onValueChange?: (value: V) => void;
    /** Called with the value when a drag or a key press ends, if it changed. */
    onCommit?: (value: V) => void;
    /** The lower bound. */
    min?: number;
    /** The upper bound. */
    max?: number;
    /** The distance between two values a thumb can take. */
    step?: number;
    /** Fades the slider and takes no key and no pointer. */
    disabled?: boolean;
    /**
     * The name the value is submitted under in a form: `name` for one thumb, `name[]` for each
     * end of a range. A disabled slider submits nothing.
     */
    name?: string;
    /**
     * Writes a value with its unit: the value shown, the end labels (unless `minLabel` or
     * `maxLabel` names one) and `aria-valuetext`.
     */
    format?: (value: number) => string;
    /** Draws the value nowhere. */
    hideValue?: boolean;
    /** Leaves out the end labels under the track. */
    hideBounds?: boolean;
    /**
     * Words of its own for the label under the track's start, in place of `format(min)`. The
     * value shown and `aria-valuetext` keep `format`. The words describe each thumb
     * (`aria-describedby`), and an empty string draws no words at that end.
     */
    minLabel?: string;
    /**
     * Words of its own for the label under the track's end, in place of `format(max)`. The words
     * describe each thumb (`aria-describedby`), and an empty string draws no words at that end.
     */
    maxLabel?: string;
    /** A tick across the track at a value of note, with an optional caption under it. */
    marker?: { value: number; label?: string };
    /** Draws a tick under the track at every step, up to 21 stops. */
    ticks?: boolean;
};

/** The attributes that go to the thumbs rather than the root. */
const ROUTED = [
    'id',
    'aria-label',
    'aria-labelledby',
    'aria-describedby',
    'aria-invalid',
    'aria-required',
    'tabIndex',
] as const;

/**
 * A number in a range, picked on a horizontal track: one thumb for a `number`, two for a
 * `[number, number]`, between which the track is filled. The value reported has the shape of the
 * value given. Without `value` the slider keeps its own, starting at `defaultValue` or one thumb
 * at `min`; once a parent has given a value, the parent owns it from then on.
 *
 * Each thumb is a `role="slider"` with the WAI-ARIA keys: the arrows step by `step`, Page Up and
 * Page Down and a shifted arrow by ten steps, Home and End go to the ends. A press anywhere on
 * the row moves the nearest thumb there. A value outside `min`..`max` is drawn at the nearer
 * bound, and the two thumbs of a range may meet and never pass each other: the thumb a gesture
 * holds stops at the other, by keyboard and by pointer. Where the two have met, a drag moves the
 * one it travels toward. `onCommit` is called with the value when a drag or a key press ends, if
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
 * thumb of a single slider, so `{...field.attrs}` from a `FormField` names it by the field's
 * label. A range is a `role="group"` named that way, and its two thumbs are named "From" and "To"
 * from the label contract (`sliderFrom`, `sliderTo`); `aria-describedby` and `aria-invalid` go to
 * both. `aria-invalid` draws the invalid look: the thumb's edge in `--destructive` with the halo.
 * `disabled` fades the whole slider by half and takes no key and no pointer. `tabIndex` goes to
 * every thumb, so `-1` takes a single slider or both ends of a range out of the tab order while
 * the keys still work on a thumb that has focus; a disabled slider's thumbs stay out of it whatever
 * is given. Every other prop, a handler included, lands on the root.
 *
 * Under `data-brix-control-size="touch"` the row is 48px with a 28px thumb on a 6px track.
 */
export function Slider<V extends SliderValue = SliderValue>({
    value,
    defaultValue,
    onValueChange,
    onCommit,
    min = 0,
    max = 100,
    step = 1,
    disabled = false,
    name,
    format,
    hideValue = false,
    hideBounds = false,
    minLabel,
    maxLabel,
    marker,
    ticks: withTicks = false,
    className,
    ...consumer
}: SliderProps<V>) {
    const labels = useFamilyLabels(SLIDER_LABELS);
    const field = useFormFieldContext();
    const sliderId = useId();
    const captionId = `${sliderId}-marker`;
    const minWordsId = `${sliderId}-min`;
    const maxWordsId = `${sliderId}-max`;
    const [model, setModel] = useControllableState<SliderValue | undefined>({
        value,
        defaultValue,
        onChange: onValueChange as ((next: SliderValue | undefined) => void) | undefined,
        latch: true,
    });
    const given = model ?? min;
    const isRange = Array.isArray(given);
    const drawn = sliderDrawnValues(given, min, max);
    const invalid =
        consumer['aria-invalid'] !== undefined &&
        consumer['aria-invalid'] !== false &&
        consumer['aria-invalid'] !== 'false';

    const write = (each: number): string => (format ? format(each) : String(each));
    const readout =
        drawn[1] === undefined
            ? write(drawn[0]!)
            : sliderRangeText(write(drawn[0]!), write(drawn[1]));

    // Inside a field the value goes to the end of its label line.
    const setLabelEnd = field?.setLabelEnd;
    useEffect(() => {
        setLabelEnd?.(hideValue ? undefined : readout);
    }, [setLabelEnd, hideValue, readout]);
    useEffect(() => () => setLabelEnd?.(undefined), [setLabelEnd]);
    const showsOwnValue = !hideValue && !field;

    const ticks = withTicks ? sliderTicks(min, max, step) : [];
    const markerAt = marker ? sliderPosition(marker.value, min, max) : undefined;
    const caption = marker?.label || undefined;
    const showsBounds = !hideBounds || caption !== undefined;

    const rest: Record<string, unknown> = { ...consumer };
    for (const key of ROUTED) delete rest[key];
    const describedBy =
        [
            consumer['aria-describedby'],
            caption ? captionId : undefined,
            // The end words are drawn hidden, so browse mode reads them once, here.
            !hideBounds && minLabel ? minWordsId : undefined,
            !hideBounds && maxLabel ? maxWordsId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    // A consumer's `tabIndex`, for every thumb, spread only when given: the library writes its own
    // `0` before the thumb's props, and an `undefined` there would take the thumb out of the tab
    // order. Nothing while disabled, where the library leaves the thumbs out of it.
    const thumbTabIndex =
        consumer.tabIndex === undefined || disabled ? {} : { tabIndex: consumer.tabIndex };

    /* ---- Moving ---------------------------------------------------------------------------- */

    const control = useRef<HTMLSpanElement>(null);
    const thumbEls = () =>
        Array.from(
            control.current?.querySelectorAll<HTMLElement>('[data-slot="slider-thumb"]') ?? [],
        );
    const [dragging, setDragging] = useState(false);
    /** The thumb a drag moves, which draws the dragged wash. */
    const [dragThumb, setDragThumb] = useState(0);
    const gesture = useRef<{
        /** The thumb of a range the gesture holds, once it holds one. */
        held: 0 | 1 | undefined;
        /** Set while a range's Home or End is the gesture: the slider moves the thumb itself. */
        keyDone: boolean;
        /** The value when the gesture started, so `onCommit` fires only for a change. */
        atStart: number[];
        /** The value the gesture last asked for, which a parent may not have applied yet. */
        latest: number[];
    }>({ held: undefined, keyDone: false, atStart: [], latest: [] });

    const shape = (values: number[]): V => (isRange ? [values[0]!, values[1]!] : values[0]!) as V;
    const emitValue = (values: number[]) => {
        gesture.current.latest = [...values];
        setModel(shape(values));
    };
    const keepFocus = (index: 0 | 1) => {
        const thumb = thumbEls()[index];
        if (thumb && document.activeElement !== thumb) thumb.focus({ preventScroll: true });
    };

    const onPointerDown = () => {
        if (disabled) return;
        gesture.current = { held: undefined, keyDone: false, atStart: drawn, latest: drawn };
        setDragThumb(0);
        setDragging(true);
    };
    const onPointerEnd = () => setDragging(false);
    const onKeyDown = (event: KeyboardEvent<HTMLSpanElement>) => {
        if (disabled) return;
        const index = thumbEls().indexOf(event.target as HTMLElement);
        const held = isRange && index >= 0 ? (index as 0 | 1) : undefined;
        gesture.current = { held, keyDone: false, atStart: drawn, latest: drawn };
        if (held === undefined || (event.key !== 'Home' && event.key !== 'End')) return;
        // The engine sends Home to the first thumb and End to the last, whichever holds focus,
        // and sends nothing where that thumb is already there; a range moves the focused one.
        gesture.current.keyDone = true;
        const pair = drawn as [number, number];
        const next = placeRangeThumb(pair, held, event.key === 'Home' ? min : max);
        if (next[0] === pair[0] && next[1] === pair[1]) return;
        emitValue(next);
        gesture.current.atStart = next;
        onCommit?.(shape(next));
    };

    const onEngine = (requested: number[]) => {
        if (disabled) return;
        const now = gesture.current;
        if (!isRange) {
            if (requested[0] !== drawn[0]) emitValue([requested[0]!]);
            return;
        }
        if (now.keyDone) {
            if (now.held !== undefined) keepFocus(now.held);
            return;
        }
        const pair = drawn as [number, number];
        const move = sliderRangeRequest(pair, requested, now.held);
        if (!move) return;
        now.held = move.index;
        setDragThumb(move.index);
        const next = placeRangeThumb(pair, move.index, move.value);
        // The engine focuses the thumb it thinks it moved; the gesture keeps the one it holds.
        keepFocus(move.index);
        if (next[0] !== pair[0] || next[1] !== pair[1]) emitValue(next);
    };

    // The engine commits a key press before the move reaches `onValueChange`; read the value
    // after it.
    const onEngineCommit = () => queueMicrotask(commitIfChanged);
    const commitIfChanged = () => {
        const now = gesture.current;
        const { latest, atStart } = now;
        if (latest.length === atStart.length && latest.every((each, i) => each === atStart[i])) {
            return;
        }
        now.atStart = [...latest];
        onCommit?.(shape(latest));
    };

    /* ---- The end labels a caption covers ------------------------------------------------------ */

    const bounds = useRef<HTMLDivElement>(null);
    const [covered, setCovered] = useState({ start: false, end: false });
    const [captionAlign, setCaptionAlign] = useState<SliderCaptionAlign>('center');
    const measure = useCallback(() => {
        const row = bounds.current;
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
            setCaptionAlign(place.align);
            placed = place.span;
        }
        const next = sliderBoundsCovered(
            placed,
            span('[data-slot="slider-min"]'),
            span('[data-slot="slider-max"]'),
            12,
        );
        setCovered((was) => (was.start === next.start && was.end === next.end ? was : next));
    }, []);
    const minText = minLabel ?? write(min);
    const maxText = maxLabel ?? write(max);
    useLayoutEffect(measure, [measure, markerAt, caption, minText, maxText, showsBounds]);
    useEffect(() => {
        const row = bounds.current;
        if (!row || typeof ResizeObserver === 'undefined') return;
        const observer = new ResizeObserver(measure);
        observer.observe(row);
        return () => observer.disconnect();
    }, [measure, showsBounds]);

    return (
        <div
            {...rest}
            id={isRange ? consumer.id : undefined}
            aria-label={isRange ? consumer['aria-label'] : undefined}
            aria-labelledby={isRange ? consumer['aria-labelledby'] : undefined}
            role={isRange ? 'group' : undefined}
            data-slot="slider"
            className={cn(SLIDER, disabled && SLIDER_DISABLED, className)}
        >
            {showsOwnValue ? (
                <div data-slot="slider-value" className={SLIDER_VALUE}>
                    {readout}
                </div>
            ) : null}
            <SliderPrimitive.Root
                ref={control}
                data-slot="slider-control"
                value={drawn}
                min={min}
                max={max}
                step={step}
                disabled={disabled}
                minStepsBetweenThumbs={0}
                data-dragging={dragging ? '' : undefined}
                className={cn(
                    SLIDER_CONTROL,
                    ticks.length > 0 && SLIDER_CONTROL_TICKS,
                    disabled && SLIDER_CONTROL_DISABLED,
                )}
                onValueChange={onEngine}
                onValueCommit={onEngineCommit}
                onPointerDownCapture={onPointerDown}
                onPointerUp={onPointerEnd}
                onPointerCancel={onPointerEnd}
                onLostPointerCapture={onPointerEnd}
                onKeyDownCapture={onKeyDown}
            >
                <SliderPrimitive.Track data-slot="slider-track" className={SLIDER_TRACK}>
                    <SliderPrimitive.Range data-slot="slider-range" className={SLIDER_RANGE} />
                </SliderPrimitive.Track>
                {markerAt !== undefined ? (
                    <span
                        data-slot="slider-marker"
                        aria-hidden="true"
                        className={SLIDER_MARKER}
                        style={{ left: sliderLeft(markerAt) }}
                    />
                ) : null}
                {ticks.map((tick) => (
                    <span
                        key={tick}
                        data-slot="slider-tick"
                        aria-hidden="true"
                        className={SLIDER_TICK}
                        style={{ left: sliderLeft(sliderPosition(tick, min, max)) }}
                    />
                ))}
                {drawn.map((each, index) => (
                    <SliderPrimitive.Thumb
                        // The thumbs are positional: the first and the second end.
                        key={index}
                        data-slot="slider-thumb"
                        id={isRange ? undefined : consumer.id}
                        aria-label={
                            isRange
                                ? index === 0
                                    ? labels.sliderFrom
                                    : labels.sliderTo
                                : consumer['aria-label']
                        }
                        aria-labelledby={isRange ? undefined : consumer['aria-labelledby']}
                        aria-describedby={describedBy}
                        // The library writes `aria-disabled` on its root only, which has no role
                        // here; the thumb is what assistive technology reads.
                        aria-disabled={disabled || undefined}
                        aria-invalid={invalid ? 'true' : undefined}
                        aria-valuetext={format ? format(each) : undefined}
                        data-dragging={dragging && index === dragThumb ? '' : undefined}
                        {...thumbTabIndex}
                        className={cn(
                            SLIDER_THUMB,
                            disabled ? SLIDER_THUMB_DISABLED : SLIDER_THUMB_ACTIVE,
                            SLIDER_THUMB_INVALID,
                        )}
                    />
                ))}
            </SliderPrimitive.Root>
            {/* The value in a form: one field for one thumb, `name[]` for each end of a range. */}
            {name
                ? drawn.map((each, index) => (
                      <input
                          key={index}
                          type="hidden"
                          name={isRange ? `${name}[]` : name}
                          value={each}
                          disabled={disabled}
                      />
                  ))
                : null}
            {showsBounds ? (
                <div ref={bounds} data-slot="slider-bounds" className={SLIDER_BOUNDS}>
                    {!hideBounds ? (
                        <span
                            id={minLabel ? minWordsId : undefined}
                            data-slot="slider-min"
                            aria-hidden="true"
                            className={cn(SLIDER_BOUND_MIN, covered.start && SLIDER_BOUND_COVERED)}
                        >
                            {minText}
                        </span>
                    ) : null}
                    {caption !== undefined && markerAt !== undefined ? (
                        <span
                            id={captionId}
                            data-slot="slider-caption"
                            data-align={captionAlign}
                            className={cn(
                                SLIDER_CAPTION,
                                captionAlign === 'center' && SLIDER_CAPTION_CENTER,
                                captionAlign === 'start' && SLIDER_CAPTION_START,
                                captionAlign === 'end' && SLIDER_CAPTION_END,
                            )}
                            style={
                                captionAlign === 'center'
                                    ? { left: sliderLeft(markerAt) }
                                    : undefined
                            }
                        >
                            {caption}
                        </span>
                    ) : null}
                    {!hideBounds ? (
                        <span
                            id={maxLabel ? maxWordsId : undefined}
                            data-slot="slider-max"
                            aria-hidden="true"
                            className={cn(SLIDER_BOUND_MAX, covered.end && SLIDER_BOUND_COVERED)}
                        >
                            {maxText}
                        </span>
                    ) : null}
                </div>
            ) : null}
        </div>
    );
}

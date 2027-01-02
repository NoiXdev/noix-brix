import {
    TIME_PICKER_LABELS,
    formatTime,
    hourOptions,
    minuteOptions,
    parseTime,
    parseTypedTime,
} from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState } from 'react';
import type {
    ChangeEvent,
    ComponentPropsWithRef,
    CSSProperties,
    FocusEvent,
    KeyboardEvent,
    ReactNode,
} from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { nodeOr } from '../../lib/slotContent';
import { useControllableState } from '../../lib/useControllableState';
import { ClockIcon } from '../icon';
import {
    FormFieldContext,
    useFormFieldContext,
    withoutFieldWiring,
} from '../form-field/formFieldContext';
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

interface TimePickerLabels {
    timePickerHour: string;
    timePickerMinute: string;
    timePickerChoose: string;
    timePickerClear: string;
    timePickerDone: string;
}

export type TimePickerProps = Omit<
    ComponentPropsWithRef<'input'>,
    | 'value'
    | 'defaultValue'
    | 'children'
    | 'className'
    | 'style'
    | 'type'
    | 'inputMode'
    | 'autoComplete'
> & {
    /** `'HH:MM'` (`'HH:MM:SS'` is shortened); `''` for no time. */
    value?: string;
    /** The time the field starts on while it keeps its own. */
    defaultValue?: string;
    /** The time as `'HH:MM'`, or `''` when the field is cleared. */
    onValueChange?: (value: string) => void;
    /** The visible label above the field, which names the input. */
    label?: string;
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
    /** Lands on the outer element. */
    className?: string;
    /** Lands on the outer element. */
    style?: CSSProperties;
    /**
     * The clock button's glyph. Anything that draws nothing (`undefined`, `null`, `false`, `true`,
     * an empty or whitespace-only string, an empty fragment) draws the package's own clock, as a
     * Vue slot that renders nothing falls back to its default; `0` is content.
     */
    clockIcon?: ReactNode;
};

type Column = 'hour' | 'minute';

/** The hour a column's tab stop starts on when nothing is chosen. */
const FALLBACK_HOUR = '08';
/** Up and Down by this many rows is about what a column shows at once. */
const PAGE = 6;

/**
 * Inside a field the box carries `aria-invalid` itself, and a focused invalid box draws the focus
 * ring in place of the error's halo: one variant deeper than the halo's `has-[…]` (and its `dark:`
 * twin), so it wins in either rule order, with the recipe's gap restated beside it, while the
 * halo's destructive border stays.
 */
const FIELD_FOCUS_OVER_HALO =
    'aria-invalid:focus-within:ring-2 aria-invalid:focus-within:ring-ring aria-invalid:focus-within:ring-offset-2 aria-invalid:focus-within:ring-offset-background dark:aria-invalid:focus-within:ring-ring';

/** The calendar footer's button string, restated (`date-picker/CalendarPanel.tsx`). */
const FOOTER_BUTTON =
    'hover:bg-primary/10 rounded-md px-1.5 py-1 text-xs font-semibold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:pointer-events-none disabled:opacity-50';

const OPTION =
    'text-foreground hover:bg-muted aria-selected:bg-primary aria-selected:text-primary-foreground aria-selected:hover:bg-primary block w-full rounded-[calc(var(--radius)-6px)] px-2 py-[5px] text-left text-sm tabular-nums transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset aria-selected:font-semibold';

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

const HOURS = hourOptions();

/**
 * A time-of-day field: a text input that takes `hh:mm`, and a panel of two columns, hours on
 * the left and minutes on the right. The model is `'HH:MM'` and `''` for no time at all, never
 * midnight, as `value`, `onValueChange` and `defaultValue`. `HH:MM:SS` is accepted and shortened
 * to `HH:MM`, once and at once (the field reports the short form after it mounts, and when the
 * parent gives it another long one), so a form seeded straight from an API never holds the long
 * one. Once a defined `value` has been given the caller keeps owning it, and a later `undefined`
 * reads as no time.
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
 * Text that is not a time (`25:99`, half a time such as `14:` or `:30`, spaces inside it) is never
 * reported, whatever is pressed; half a time that is a short form (`14:3`) is reported on Enter
 * and on leaving the field. Only a string the field has formatted (`HH:MM`, or `''`) ever reaches
 * `onValueChange`.
 * Spaces round a time are ignored. A time typed without the colon (`1430`, as a numeric keypad
 * produces it) commits live ONLY at four digits. Three digits (`930`) are a time too, but `143`
 * is also the start of `1430`, so they are read on Enter or on leaving the field and never while
 * the fingers are still moving. A model that is no time at all (`25:99`, `abc`) shows as an
 * empty field and is left alone: nothing is reported over it.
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
 * and every other option is `tabIndex={-1}`, so Tab does not walk twenty-four hours and four
 * minutes. The panel has no focus trap, and what Tab does there is the engine's loop, as in the
 * Vue family (probed): without `footer`, the single stop, Tab and Shift+Tab are taken, focus
 * stays on it and the panel stays open. With `footer` Clear and Done follow it (Done alone on a
 * required field), so Tab from the column is the browser's own move and the loop takes Tab only
 * on Done and Shift+Tab only on the column's stop. Up and Down, PageUp and PageDown, Home and End move within a column; Left and
 * Right cross to the other. Moving picks nothing: Enter or Space on the focused option does,
 * through its own click. Escape closes the panel and nothing behind it, and focus returns to the
 * clock button.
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
 * THE GLYPH is the `clockIcon` node prop (ADR 0013).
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
 * other controls draw it (the third kind of inset ring in the recipe). At the touch size both are
 * at least 48px high and wide, and the columns give up height where the window is short, so the
 * footer stays in view.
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
 * Attributes (`id`, `name`, `data-testid`, `aria-*`, handlers, the ref) land on the input;
 * `className` and `style` on the outer element. The input's own `type`, `inputMode`,
 * `autoComplete`, `value`, `placeholder`, `required`, `disabled`, `aria-invalid` and
 * `aria-describedby` come after the consumer's props (a consumer's `aria-describedby` is kept in
 * front of the family's ids, and its `aria-invalid` stands until an `error` is given). A consumer
 * `onChange`, `onKeyDown` and `onBlur` run first and the family's own work after them; there is no
 * veto. The clock button is the shell's trigger, so a consumer `aria-expanded`, `aria-controls` or
 * `data-state` lands on the input like every other attribute and never reaches the button, which
 * always says what the panel is doing (the Vue family's attributes land on the input too, and
 * its shell would let a child's win on the button). The outer element, its label and the field
 * box carry the `form-field`, `label` and `input` slots, so a page's density settings reach this
 * field as they reach every other.
 */
export function TimePicker(props: TimePickerProps) {
    // The surrounding `FormField`; the picker renders its own parts outside it (below). Inside it,
    // what the field supplies is taken out of the consumer's props, so spreading it too is harmless.
    const field = useFormFieldContext();
    const {
        value,
        defaultValue,
        onValueChange,
        label: ownLabel,
        placeholder,
        required: ownRequired = false,
        disabled: ownDisabled = false,
        error,
        hint,
        minuteStep = 15,
        labels,
        footer = false,
        className,
        style,
        clockIcon,
        id,
        'aria-describedby': consumerDescribedBy,
        'aria-invalid': consumerInvalid,
        onChange: consumerOnChange,
        onKeyDown: consumerOnKeyDown,
        onBlur: consumerOnBlur,
        ...rest
    } = withoutFieldWiring(props, field);
    const contract = useFamilyLabels(TIME_PICKER_LABELS);
    // Inside a field its label, required and disabled hold; the picker's own label and required
    // do not.
    const label = field ? field.label : ownLabel;
    const required = field ? field.required : ownRequired;
    const disabled = ownDisabled || Boolean(field?.disabled);
    const warned = useRef(false);
    const ownGiven = Boolean(ownLabel || hint || error || ownRequired);
    useEffect(() => {
        if (warned.current || !field || !ownGiven || process.env.NODE_ENV === 'production') return;
        warned.current = true;
        console.warn(
            'Warning: a `TimePicker` inside a `FormField` was given its own `label`, `hint`, `error` or ' +
                '`required`.\n\nThe field draws those; the picker ignores its own. Give them to the field.',
        );
    }, [field, ownGiven]);
    const text: TimePickerLabels = {
        timePickerHour: contract.timePickerHour,
        timePickerMinute: contract.timePickerMinute,
        timePickerChoose: contract.timePickerChoose,
        timePickerClear: contract.timePickerClear,
        timePickerDone: contract.timePickerDone,
        // Members given as `undefined` are dropped, not spread: they would blank the contract's word.
        ...(Object.fromEntries(
            Object.entries(labels ?? {}).filter(([, v]) => v !== undefined),
        ) as Partial<TimePickerLabels>),
    };

    const [model, setModel] = useControllableState<string | undefined>({
        value,
        defaultValue: defaultValue ?? '',
        onChange: onValueChange as ((next: string | undefined) => void) | undefined,
        // Once given a value, the caller keeps it: a later `undefined` shows no time.
        latch: true,
    });
    const stored = model ?? '';
    const emit = (next: string): void => setModel(next);

    /**
     * The trigger's name is the panel's name (the shell names the panel after it), so on a form
     * with two of these ("Start time", "End time") it carries the field as well as the action.
     * It is the trigger's own `aria-label`, not an `aria-labelledby` pointing at the label: the
     * panel reaches the trigger by `aria-labelledby`, and a name computed through one reference
     * ignores the trigger's own `aria-labelledby`, so only a label on the trigger itself is
     * carried across.
     */
    const triggerName = label ? `${text.timePickerChoose}, ${label}` : text.timePickerChoose;

    const generated = useId();
    const fieldId = field?.id ?? id ?? generated;
    const hintId = `${generated}-hint`;
    const errorId = `${generated}-error`;
    const hourHeadingId = `${generated}-hour`;
    const minuteHeadingId = `${generated}-minute`;

    /** The model as the parts it holds, or null when it is empty or no time. */
    const parts = parseTime(stored);
    /** The canonical string for the model: `'09:30'`, or `''`. */
    const canonical = parts ? formatTime(parts) : '';
    const chosenHour = parts ? canonical.slice(0, 2) : null;
    const chosenMinute = parts ? canonical.slice(3) : null;

    const [typed, setTyped] = useState(canonical);
    // The model settling on another time replaces the text. Adjusted while rendering, from the time
    // last seen, so no frame draws the old text beside the new time.
    const [seen, setSeen] = useState(canonical);
    if (seen !== canonical) {
        setSeen(canonical);
        setTyped(canonical);
    }

    // A model that is present but not canonical is corrected on the spot, and not only in what is
    // shown: a form seeded with `HH:MM:SS` that never touches this field would otherwise send the
    // long form back untouched. An empty model is left alone, because reporting `''` over an absent
    // value would make a pristine form dirty, and so is one that is no time at all.
    const latestEmit = useRef(emit);
    useEffect(() => {
        latestEmit.current = emit;
    });
    // The pair just reported, so that an effect run twice in a row for one pair reports once:
    // under `<StrictMode>` React runs every effect a second time on mount, and the Vue family's
    // watch reports once. A run that reports nothing clears it, so a long value that comes back
    // after the model settled (a form reset) is reported again, as the Vue watch reports it.
    // Outside `<StrictMode>` the effect runs only when the pair changes, and a changed pair
    // never equals the one held, so this skips nothing there.
    const reported = useRef<string | null>(null);
    useEffect(() => {
        if (!stored || canonical === '' || canonical === stored) {
            reported.current = null;
            return;
        }
        const pair = `${stored}\n${canonical}`;
        if (reported.current === pair) return;
        reported.current = pair;
        latestEmit.current(canonical);
    }, [stored, canonical]);

    function commitTyped(raw: string): void {
        const parsed = parseTime(raw);
        if (parsed && formatTime(parsed) !== model) emit(formatTime(parsed));
    }

    function onInputChange(event: ChangeEvent<HTMLInputElement>): void {
        consumerOnChange?.(event);
        const raw = event.target.value;
        setTyped(raw);
        if (raw.trim() === '') {
            if (canonical !== '') emit('');
            return;
        }
        // A colon-free entry commits live ONLY at four digits. Four is terminal (no valid form is
        // longer), whereas `143` and `1430` are both times and one is the prefix of the other: a
        // live commit at three digits would rewrite the field to `01:43` under the fingers.
        // Three digits wait for the blur or Enter.
        if (!raw.includes(':') && raw.trim().length < 4) return;
        commitTyped(raw);
    }

    function onInputKeyDown(event: KeyboardEvent<HTMLInputElement>): void {
        consumerOnKeyDown?.(event);
        if (event.key !== 'Enter') return;
        // An Enter an input method composes with ends the composition, not the time.
        if (event.nativeEvent.isComposing || event.keyCode === 229) return;
        // A held Enter acts once: the repeats must not submit the form the first press confirmed.
        if (event.repeat) {
            event.preventDefault();
            return;
        }
        // Enter confirms a pending entry rather than submitting the form round the field.
        if (!standsForModel(typed)) event.preventDefault();
        // A whole time commits as it always did, and the text is left as typed.
        if (!READ_TYPED_TIMES || parseTime(typed) !== null) commitTyped(typed);
        else commitRead(typed);
    }

    /** Whether the text already stands for the time in force, so Enter has nothing to confirm. */
    function standsForModel(raw: string): boolean {
        if (raw.trim() === '') return canonical === '';
        const whole = parseTime(raw);
        return whole !== null && formatTime(whole) === canonical;
    }

    /** Reports a time read from one of the typed forms and shows it as `HH:MM`; `false` for none. */
    function commitRead(raw: string): boolean {
        const parsed = READ_TYPED_TIMES ? parseTypedTime(raw) : parseTime(raw);
        if (parsed === null) return false;
        if (formatTime(parsed) !== model) emit(formatTime(parsed));
        setTyped(formatTime(parsed));
        return true;
    }

    function onInputBlur(event: FocusEvent<HTMLInputElement>): void {
        consumerOnBlur?.(event);
        if (typed.trim() === '' || !commitRead(typed)) setTyped(canonical);
    }

    // --- The panel. ---

    const [open, setOpen] = useState(false);
    const raster = minuteOptions(minuteStep);
    const minutes =
        chosenMinute !== null && !raster.includes(chosenMinute)
            ? [...raster, chosenMinute].sort()
            : raster;
    const columns: Record<Column, string[]> = { hour: HOURS, minute: minutes };

    // The lists are state, not refs, so that finding them (they mount after `open` turns true,
    // portalled by the popover engine) runs the centring below.
    const [hourList, setHourList] = useState<HTMLDivElement | null>(null);
    const [minuteList, setMinuteList] = useState<HTMLDivElement | null>(null);

    /** The one option in the tab order, for both columns together. */
    const [stop, setStop] = useState<{ column: Column; value: string }>({
        column: 'hour',
        value: FALLBACK_HOUR,
    });
    /** The stop, unless the option it names has gone (an off-raster minute taken off the column). */
    const tabStop = columns[stop.column].includes(stop.value)
        ? stop
        : { column: 'hour' as Column, value: chosenHour ?? FALLBACK_HOUR };

    function optionEl(column: Column, optionValue: string): HTMLElement | null {
        const list = column === 'hour' ? hourList : minuteList;
        return list?.querySelector<HTMLElement>(`[data-value="${optionValue}"]`) ?? null;
    }

    function moveTo(column: Column, optionValue: string): void {
        // Focus first: an option with `tabIndex={-1}` takes focus all the same, and the stop then
        // follows it on the next render.
        optionEl(column, optionValue)?.focus();
        setStop({ column, value: optionValue });
    }

    /** Whether this opening has been centred yet: the lists may mount after `open` turns true. */
    const centred = useRef(false);

    // --- The footer. ---

    /** The field box: the input inside it is focused after Clear and Done (the ref is the caller's). */
    const fieldBox = useRef<HTMLDivElement>(null);
    /** Set by Clear and Done: the panel's closing focus goes to the input, not to the clock button. */
    const toInput = useRef(false);
    const focusInput = (): void => fieldBox.current?.querySelector('input')?.focus();

    function closeToInput(): void {
        toInput.current = true;
        changeOpen(false);
        focusInput();
    }

    /** The engine would hand focus back to the trigger; after Clear or Done it stays in the input. */
    function onCloseAutoFocus(event: Event): void {
        if (!toInput.current) return;
        toInput.current = false;
        event.preventDefault();
        focusInput();
    }

    function clearFromFooter(): void {
        setTyped('');
        if (stored !== '') emit('');
        closeToInput();
    }

    function changeOpen(next: boolean): void {
        if (next) toInput.current = false;
        centred.current = false;
        if (next) setStop({ column: 'hour', value: chosenHour ?? FALLBACK_HOUR });
        setOpen(next);
    }

    // Centred when the lists EXIST, not on a fixed tick after `open` turns true. Scrolled by hand
    // (`scrollIntoView()` also scrolls every scrollable ancestor, and the window with them). Both
    // columns are centred on what is chosen in them: a fine raster (a step of 5 gives twelve
    // minutes, and a window shows about six) would otherwise open with the chosen minute out of
    // sight. A jsdom test with stubbed measures cannot tell a first opening from a later one.
    useEffect(() => {
        if (!open || centred.current || !hourList || !minuteList) return;
        centred.current = true;
        const centre = (list: HTMLElement, optionValue: string): void => {
            const cell = list.querySelector<HTMLElement>(`[data-value="${optionValue}"]`);
            if (cell) {
                // `offsetTop` is measured from the nearest positioned ancestor, which is why the
                // lists are `relative`: without it the figure carried the panel's padding and the
                // heading.
                list.scrollTop = cell.offsetTop - list.clientHeight / 2 + cell.clientHeight / 2;
            }
        };
        centre(hourList, chosenHour ?? FALLBACK_HOUR);
        if (chosenMinute !== null) centre(minuteList, chosenMinute);
    }, [open, hourList, minuteList, chosenHour, chosenMinute]);

    function pickHour(hour: string): void {
        emit(`${hour}:${chosenMinute ?? '00'}`);
        setStop({ column: 'hour', value: hour });
    }

    function pickMinute(minute: string): void {
        emit(`${chosenHour ?? '00'}:${minute}`);
        setStop({ column: 'minute', value: minute });
    }

    function onOptionKeyDown(event: KeyboardEvent, column: Column, optionValue: string): void {
        if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
            const other: Column = column === 'hour' ? 'minute' : 'hour';
            const wanted = other === 'hour' ? chosenHour : chosenMinute;
            const list = columns[other];
            const next = wanted !== null && list.includes(wanted) ? wanted : list[0]!;
            if ((event.key === 'ArrowRight') === (column === 'hour')) {
                event.preventDefault();
                moveTo(other, next);
            }
            return;
        }
        const list = columns[column];
        const index = target(event, list.indexOf(optionValue), list.length);
        if (index === null) return;
        event.preventDefault();
        moveTo(column, list[index]!);
    }

    const describedBy =
        (field
            ? [consumerDescribedBy, field.describedBy]
            : [consumerDescribedBy, hint ? hintId : null, error ? errorId : null]
        )
            .filter(Boolean)
            .join(' ') || undefined;
    /** `'true'` while an error shows: the field's inside a field, the picker's own alone. */
    const invalid = (field ? field.invalid : Boolean(error)) ? 'true' : consumerInvalid;
    /** Inside a field only: alone none of these is drawn, so the input is what it was. */
    const fieldInputProps = field
        ? {
              // A consumer who names the input (`aria-label` or `aria-labelledby`) outranks the field.
              'aria-labelledby':
                  rest['aria-labelledby'] ??
                  (rest['aria-label']?.trim() ? undefined : field.attrs['aria-labelledby']),
              'aria-required': field.attrs['aria-required'] ?? rest['aria-required'],
          }
        : {};

    return (
        // The field's wiring stops at this picker: nothing inside it reads the field.
        <FormFieldContext value={null}>
            <div
                data-slot="form-field"
                className={cn('grid grid-cols-[minmax(0,1fr)] content-start gap-1.5', className)}
                style={style}
            >
                {!field && label ? (
                    <Label htmlFor={fieldId}>
                        {label}
                        {required ? (
                            <span
                                data-slot="form-field-required"
                                aria-hidden="true"
                                className="font-semibold"
                            >
                                *
                            </span>
                        ) : null}
                    </Label>
                ) : null}
                {/* The field box is the `input` slot: it is what a page's density settings size. */}
                <div
                    ref={fieldBox}
                    data-slot="input"
                    aria-invalid={field?.invalid ? 'true' : undefined}
                    className={cn(
                        'border-muted-foreground dark:bg-input/30 relative flex h-9 w-full min-w-0 items-center rounded-lg border bg-transparent transition-colors',
                        'focus-within:border-ring focus-within:ring-ring focus-within:ring-offset-background focus-within:ring-2 focus-within:ring-offset-2',
                        'has-[input[aria-invalid=true]]:border-destructive has-[input[aria-invalid=true]]:ring-destructive/20 dark:has-[input[aria-invalid=true]]:ring-destructive/40 has-[input[aria-invalid=true]]:ring-3',
                        disabled && 'bg-input/50 dark:bg-input/80 cursor-not-allowed opacity-50',
                        field && FIELD_FOCUS_OVER_HALO,
                    )}
                >
                    <input
                        {...rest}
                        id={fieldId}
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        value={typed}
                        placeholder={placeholder}
                        {...fieldInputProps}
                        required={!field && required}
                        disabled={disabled}
                        aria-invalid={invalid}
                        aria-describedby={describedBy}
                        className="placeholder:text-muted-foreground h-full min-w-0 flex-1 bg-transparent pr-9 pl-2.5 text-base tabular-nums outline-none disabled:cursor-not-allowed md:text-sm"
                        onChange={onInputChange}
                        onKeyDown={onInputKeyDown}
                        onBlur={onInputBlur}
                    />
                    <PopoverPanel
                        open={open}
                        onOpenChange={changeOpen}
                        disabled={disabled}
                        align="end"
                        onCloseAutoFocus={onCloseAutoFocus}
                        trigger={
                            /*
                             * An inset focus ring, and why: the field box draws its own outset focus ring
                             * (2px, with a 2px offset) as soon as the input OR this button holds
                             * focus, and this button sits flush on the box's right edge, so its own
                             * outset ring would land on those same 4px. The inset ring says which of
                             * the two has it, inside the box.
                             */
                            <button
                                type="button"
                                data-slot="time-picker-trigger"
                                aria-label={triggerName}
                                disabled={disabled}
                                className="text-muted-foreground hover:text-foreground absolute inset-y-0 right-0 grid w-9 place-items-center rounded-r-lg transition-colors outline-none focus-visible:ring-ring focus-visible:ring-2 focus-visible:ring-inset disabled:pointer-events-none"
                            >
                                {nodeOr(clockIcon, <ClockIcon />)}
                            </button>
                        }
                        panel={
                            <>
                                <div className="flex w-44 gap-2">
                                    <div className="flex min-w-0 flex-1 flex-col">
                                        <p
                                            id={hourHeadingId}
                                            className="text-muted-foreground mb-1 px-1 text-xs font-medium"
                                        >
                                            {text.timePickerHour}
                                        </p>
                                        <div
                                            ref={setHourList}
                                            role="listbox"
                                            aria-labelledby={hourHeadingId}
                                            className="relative flex max-h-44 flex-col gap-0.5 overflow-auto pr-0.5"
                                        >
                                            {HOURS.map((hour) => (
                                                <button
                                                    key={hour}
                                                    type="button"
                                                    data-slot="time-picker-option"
                                                    role="option"
                                                    data-value={hour}
                                                    aria-selected={chosenHour === hour}
                                                    tabIndex={
                                                        tabStop.column === 'hour' &&
                                                        tabStop.value === hour
                                                            ? 0
                                                            : -1
                                                    }
                                                    className={OPTION}
                                                    onClick={() => pickHour(hour)}
                                                    onKeyDown={(event) =>
                                                        onOptionKeyDown(event, 'hour', hour)
                                                    }
                                                >
                                                    {hour}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex min-w-0 flex-1 flex-col">
                                        <p
                                            id={minuteHeadingId}
                                            className="text-muted-foreground mb-1 px-1 text-xs font-medium"
                                        >
                                            {text.timePickerMinute}
                                        </p>
                                        <div
                                            ref={setMinuteList}
                                            role="listbox"
                                            aria-labelledby={minuteHeadingId}
                                            className="relative flex max-h-44 flex-col gap-0.5 overflow-auto pr-0.5"
                                        >
                                            {minutes.map((minute) => (
                                                <button
                                                    key={minute}
                                                    type="button"
                                                    data-slot="time-picker-option"
                                                    role="option"
                                                    data-value={minute}
                                                    aria-selected={chosenMinute === minute}
                                                    tabIndex={
                                                        tabStop.column === 'minute' &&
                                                        tabStop.value === minute
                                                            ? 0
                                                            : -1
                                                    }
                                                    className={OPTION}
                                                    onClick={() => pickMinute(minute)}
                                                    onKeyDown={(event) =>
                                                        onOptionKeyDown(event, 'minute', minute)
                                                    }
                                                >
                                                    {minute}
                                                </button>
                                            ))}
                                        </div>
                                    </div>
                                </div>
                                {footer ? (
                                    <div
                                        data-slot="time-picker-footer"
                                        className="border-border mt-2 flex items-center justify-between border-t pt-2"
                                    >
                                        {required ? null : (
                                            <button
                                                type="button"
                                                data-slot="time-picker-footer-button"
                                                className={cn(
                                                    FOOTER_BUTTON,
                                                    'text-muted-foreground hover:text-foreground',
                                                )}
                                                onClick={clearFromFooter}
                                            >
                                                {text.timePickerClear}
                                            </button>
                                        )}
                                        <button
                                            type="button"
                                            data-slot="time-picker-footer-button"
                                            className={cn(FOOTER_BUTTON, 'text-primary ms-auto')}
                                            onClick={closeToInput}
                                        >
                                            {text.timePickerDone}
                                        </button>
                                    </div>
                                ) : null}
                            </>
                        }
                    />
                </div>
                {!field && hint ? (
                    <p
                        id={hintId}
                        data-testid="time-picker-hint"
                        className="text-muted-foreground text-xs"
                    >
                        {hint}
                    </p>
                ) : null}
                {!field && error ? (
                    <p id={errorId} role="alert" className="text-destructive text-sm">
                        {error}
                    </p>
                ) : null}
            </div>
        </FormFieldContext>
    );
}

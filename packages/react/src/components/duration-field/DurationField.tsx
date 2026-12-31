import {
    DURATION_FIELD_LABELS,
    formatDuration,
    formatDurationSeconds,
    formatLabel,
    parseDuration,
    parseDurationSeconds,
} from '@noix-dev/brix-core';
import { useEffect, useId, useRef, useState } from 'react';
import type { ChangeEvent, ComponentPropsWithRef, FocusEvent, KeyboardEvent } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { FIELD_ADORNMENT, FIELD_BOX, FIELD_BOX_INPUT, FIELD_STATUS } from './fieldBoxClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type DurationFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'type' | 'min' | 'max' | 'step' | 'inputMode' | 'autoComplete'
> & {
    /** The duration in whole minutes from 0 (seconds with `unit="seconds"`), `null` when empty. Give it and the caller owns it. */
    value?: number | null;
    /** The duration the field starts with while it keeps its own. */
    defaultValue?: number | null;
    /** Called with the duration in `unit`, or `null`, when a blur or Enter writes a new duration. */
    onValueChange?: (value: number | null) => void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    onRefusalChange?: (message: string | null) => void;
    /**
     * What the value, `min`, `max` and `step` count: `minutes`, read and written as `h:mm`, or
     * `seconds`, read and written with units (`30s`, `1m 30s`, `5m`, `1h`, `1d`).
     */
    unit?: 'minutes' | 'seconds';
    /** The shortest duration taken, in `unit`; a shorter one is refused. */
    min?: number;
    /** The longest duration taken, in `unit`; a longer one is refused. */
    max?: number;
    /** Rounds a reading up to the next multiple of this many of `unit`, and says so. */
    step?: number;
};

const holdable = (value: number | null | undefined): value is number =>
    typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
/** How each unit reads and writes its text: a reading is the number, or why there is none. */
const FORMS = {
    minutes: {
        read(text: string) {
            const reading = parseDuration(text);
            return reading.kind === 'minutes' ? reading.minutes : reading.kind;
        },
        write: formatDuration,
    },
    seconds: {
        read(text: string) {
            const reading = parseDurationSeconds(text);
            return reading.kind === 'seconds' ? reading.seconds : reading.kind;
        },
        write: formatDurationSeconds,
    },
};
const written = (value: number | null | undefined, unit: keyof typeof FORMS) =>
    holdable(value) ? FORMS[unit].write(value) : '';
/** What the hidden input posts: the number as a decimal string, else nothing. */
const posted = (value: number | null | undefined) => (holdable(value) ? String(value) : '');

/**
 * A text field for a duration in hours and minutes. Its value is whole minutes, or `null` while
 * it is empty (never 0). It reads what people type in the forms core's `parseDuration` lists
 * (`1:30`, `1,5`, `1.5`, `90m`, `1h 30m`; `1.30` is 78 minutes, because only a colon separates
 * hours from minutes) and writes `h:mm` on blur and on Enter. Hours past 24 stay hours.
 *
 * With `unit="seconds"` its value, `min`, `max` and `step` are whole seconds. It reads core's
 * `parseDurationSeconds` forms, every number with its unit (`30s`, `1m 30s`, `1,5 h`, `1d`), and
 * writes them back (`90s` becomes `1m 30s`); a bare number and `1:30` are refused, because neither
 * says what it counts. The text carries its units, so nothing is drawn beside it at rest. A `unit`
 * that changes writes the same number again in the new one; it converts nothing.
 *
 * While the field has focus and its text reads as a duration it would write differently, the unit
 * beside the text shows the reading (`= 1:30 h`) instead, hidden from assistive technology, which
 * hears the written form after blur. The name carries the unit: a hidden "hours and minutes" is
 * appended to an `aria-labelledby` (a `FormField`'s `attrs` carries one) or else joined to the
 * description.
 *
 * `step` rounds a reading UP to the next multiple of that many minutes or seconds, and says so: a status line
 * under the box, joined to the description, until the next edit. Text it cannot read, and a
 * reading past `max` or under `min`, is a refusal: the text stays as typed, the value does not
 * change, the box draws the invalid edge and `onRefusalChange` carries the message, then `null` on
 * the next keystroke, on a new value from the parent (which is shown) and on unmount. The field
 * never draws the message: hand it to a `FormField`'s `error`. While it refuses, the input
 * carries the message as its custom validity, so a native submit is blocked. `name` posts the
 * whole number through a hidden input (`90`, or the empty string), never the text; the visible
 * input carries no `name`, and a `form` attribute goes on both, so a field outside its form posts
 * into it.
 *
 * Both lines reach assistive technology through one polite live region per field, there from the
 * first render: the rounding is said when a commit makes it, and the reading while typing is said
 * once the typing pauses for 700 ms, never per keystroke.
 *
 * Only an edit writes: a blur or an Enter after the text was typed in reads it, while tabbing
 * through, or a blur of a read-only field, writes, rounds and refuses nothing. A new value from
 * the parent is shown at once, even over typed text and with focus in the field: the typed text
 * is dropped and a blur writes nothing; only an echo of the field's own last write keeps it. A value that is not a whole number from 0 (`90.5`, `-5`) is
 * drawn as an empty field with a development warning naming the prop; the field never throws
 * while it renders.
 *
 * A text input with `inputMode="text"`, not `type="number"` (which takes no letters) and no
 * `spinbutton`. `className` and `style` land on the root; every other prop (`id`, `aria-*`,
 * `disabled`, handlers) on the input, so `{...field.attrs}` from a `FormField` reaches it. A
 * consumer's `onChange`, `onFocus`, `onBlur` and `onKeyDown` run before the field's own.
 */
export function DurationField({
    value,
    defaultValue = null,
    onValueChange,
    onRefusalChange,
    unit = 'minutes',
    min,
    max,
    step,
    disabled,
    readOnly,
    name,
    className,
    style,
    onChange,
    onFocus,
    onBlur,
    onKeyDown,
    ...rest
}: DurationFieldProps) {
    const labels = useFamilyLabels(DURATION_FIELD_LABELS);
    const inSeconds = unit === 'seconds';
    const counted = inSeconds ? 'seconds' : 'minutes';
    const form = FORMS[counted];
    // The words of the unit in force.
    const words = inSeconds
        ? {
              unit: labels.durationFieldSecondsUnit,
              short: '',
              reading: labels.durationFieldSecondsReading,
              rounded: labels.durationFieldSecondsRounded,
              atMost: labels.durationFieldSecondsAtMost,
              atLeast: labels.durationFieldSecondsAtLeast,
              unreadable: labels.durationFieldSecondsUnreadable,
          }
        : {
              unit: labels.durationFieldUnit,
              short: labels.durationFieldUnitShort,
              reading: labels.durationFieldReading,
              rounded: labels.durationFieldRounded,
              atMost: labels.durationFieldAtMost,
              atLeast: labels.durationFieldAtLeast,
              unreadable: labels.durationFieldUnreadable,
          };
    const unitId = useId();
    const statusId = useId();
    const [current, setCurrent] = useControllableState<number | null>({
        value,
        defaultValue,
        onChange: onValueChange,
        latch: true,
    });
    const [text, setText] = useState(() => written(current, counted));
    const [focused, setFocused] = useState(false);
    // Whether the text was typed in since it was last written; only then does a blur read it.
    const [dirty, setDirty] = useState(false);
    // The value the field last wrote, until the parent's next value arrives. Only that next value,
    // when it is this one, is the echo that keeps typed text; any value from the parent clears
    // it, so a later reset to the same number is a reset.
    const [lastWritten, setLastWritten] = useState<{ value: number | null } | null>(null);
    const [refusal, setRefusal] = useState<string | null>(null);
    const [rounded, setRounded] = useState<string | null>(null);
    // What the live region says: a rounding on commit, or the reading after a pause in typing.
    const [announcement, setAnnouncement] = useState('');
    const boxRef = useRef<HTMLDivElement>(null);
    const hiddenRef = useRef<HTMLInputElement>(null);
    const pause = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

    // A new value from the parent shows at once, over typed text too, and clears a refusal: the
    // field wrote nothing since. Only an echo of the field's own last write keeps typed text. State derived from a prop, set during render;
    // the refusal's `null` is said in the effect below, never in render.
    const [seen, setSeen] = useState(current);
    const [cleared, setCleared] = useState(0);
    if (!Object.is(seen, current)) {
        setLastWritten(null);
        setSeen(current);
        if (refusal) {
            setRefusal(null);
            setDirty(false);
            setText(written(current, counted));
            setCleared((count) => count + 1);
        } else if (!dirty || lastWritten === null || !Object.is(current, lastWritten.value)) {
            setDirty(false);
            setText(written(current, counted));
        }
    }

    // The same number in the other unit: text nobody is typing in is written again.
    const [seenUnit, setSeenUnit] = useState(counted);
    if (seenUnit !== counted) {
        setSeenUnit(counted);
        if (!dirty) {
            setRounded(null);
            setText(written(current, counted));
        }
    }

    // Read and written in handlers and effects only, so a callback runs once per change.
    const said = useRef<string | null>(null);
    const latest = useRef(onRefusalChange);
    useEffect(() => {
        latest.current = onRefusalChange;
    });
    function refuse(message: string | null): void {
        // Set at once, not after a render: the submit an Enter starts reads it in the same task.
        boxRef.current?.querySelector('input')?.setCustomValidity(message ?? '');
        if (said.current === message) return;
        said.current = message;
        setRefusal(message);
        latest.current?.(message);
    }
    useEffect(() => {
        if (cleared === 0 || !said.current) return;
        said.current = null;
        boxRef.current?.querySelector('input')?.setCustomValidity('');
        latest.current?.(null);
    }, [cleared]);
    // Typed text dropped for a parent's value takes its pending reading with it.
    useEffect(() => {
        if (!dirty) clearTimeout(pause.current);
    }, [dirty]);
    useEffect(
        () => () => {
            clearTimeout(pause.current);
            if (said.current) latest.current?.(null);
        },
        [],
    );

    const warned = useRef(false);
    useEffect(() => {
        if (warned.current || current === null || current === undefined || holdable(current))
            return;
        if (process.env.NODE_ENV === 'production') return;
        warned.current = true;
        console.warn(
            `Warning: a \`DurationField\`'s \`value\` is ${current}, not a whole number of ` +
                `${counted} from 0; the field shows it empty.`,
        );
    }, [current, counted]);

    function setValue(next: number | null): void {
        if (current === next) return;
        // Written into the hidden input at once, so a submit in the same task posts it.
        if (hiddenRef.current) hiddenRef.current.value = posted(next);
        setLastWritten({ value: next });
        setCurrent(next);
    }

    /** The reading while it differs from the text, as the unit beside the text says it. */
    function readingOf(value: string): string | null {
        const reading = form.read(value);
        if (typeof reading !== 'number') return null;
        const duration = form.write(reading);
        return duration === value.trim() ? null : formatLabel(words.reading, { duration });
    }

    /** Reads the typed text and writes it, or refuses it; on blur and on Enter after an edit. */
    function commit(): void {
        if (!dirty || readOnly) return;
        clearTimeout(pause.current);
        setAnnouncement('');
        const typed = text.trim();
        const reading = form.read(typed);
        if (reading === 'empty') {
            setDirty(false);
            setText('');
            refuse(null);
            setValue(null);
            return;
        }
        if (reading === 'unreadable') {
            refuse(words.unreadable);
            return;
        }
        const by = step && step > 0 ? step : 1;
        const next = Math.ceil(reading / by) * by;
        if (max !== undefined && next > max) {
            refuse(formatLabel(words.atMost, { max: form.write(max) }));
            return;
        }
        if (min !== undefined && next < min) {
            refuse(formatLabel(words.atLeast, { min: form.write(min) }));
            return;
        }
        setDirty(false);
        refuse(null);
        const line =
            next === reading
                ? null
                : formatLabel(words.rounded, { step: inSeconds ? form.write(by) : by, typed });
        setRounded(line);
        setAnnouncement(line ?? '');
        setText(form.write(next));
        setValue(next);
    }

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        const typed = event.target.value;
        setText(typed);
        setDirty(true);
        setRounded(null);
        setAnnouncement('');
        clearTimeout(pause.current);
        pause.current = setTimeout(() => setAnnouncement(readingOf(typed) ?? ''), 700);
        refuse(null);
    };
    const handleFocus = (event: FocusEvent<HTMLInputElement>) => {
        onFocus?.(event);
        setFocused(true);
    };
    const handleBlur = (event: FocusEvent<HTMLInputElement>) => {
        onBlur?.(event);
        setFocused(false);
        commit();
    };
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        onKeyDown?.(event);
        if (event.key === 'Enter') commit();
    };

    const adornment = (focused && readingOf(text)) || words.short;

    const given = rest['aria-invalid'];
    const invalid = Boolean(refusal) || given === 'true' || given === true;
    const labelledBy = rest['aria-labelledby'];
    const describedBy =
        [rest['aria-describedby'], labelledBy ? undefined : unitId, rounded ? statusId : undefined]
            .filter(Boolean)
            .join(' ') || undefined;

    return (
        <div
            data-slot="duration-field"
            className={cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', className)}
            style={style}
        >
            <div
                ref={boxRef}
                data-slot="input"
                aria-invalid={invalid ? 'true' : undefined}
                className={FIELD_BOX}
            >
                <input
                    {...rest}
                    data-slot="duration-field-input"
                    type="text"
                    inputMode="text"
                    autoComplete="off"
                    value={text}
                    disabled={disabled}
                    readOnly={readOnly}
                    aria-labelledby={labelledBy ? `${labelledBy} ${unitId}` : undefined}
                    aria-describedby={describedBy}
                    aria-invalid={invalid ? 'true' : undefined}
                    className={FIELD_BOX_INPUT}
                    onChange={handleChange}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    onKeyDown={handleKeyDown}
                />
                {!inSeconds || adornment ? (
                    <span
                        data-slot="duration-field-unit"
                        aria-hidden="true"
                        className={FIELD_ADORNMENT}
                    >
                        {adornment}
                    </span>
                ) : null}
                <span id={unitId} className="sr-only">
                    {words.unit}
                </span>
                <span role="status" aria-live="polite" className="sr-only">
                    {announcement}
                </span>
            </div>
            {rounded ? (
                <p id={statusId} data-slot="duration-field-status" className={FIELD_STATUS}>
                    {rounded}
                </p>
            ) : null}
            {name !== undefined ? (
                <input
                    ref={hiddenRef}
                    type="hidden"
                    name={name}
                    form={rest.form}
                    value={posted(current)}
                    disabled={disabled}
                />
            ) : null}
        </div>
    );
}

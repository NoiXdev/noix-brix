import { formatDuration, formatLabel, parseDuration } from '@noix-dev/brix-core';
import { useId, useRef, useState } from 'react';
import type { ChangeEvent, ComponentPropsWithRef, FocusEvent, KeyboardEvent } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { FIELD_ADORNMENT, FIELD_BOX, FIELD_BOX_INPUT, FIELD_STATUS } from './fieldBoxClasses';

export type DurationFieldProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'type' | 'min' | 'max' | 'step'
> & {
    /** The duration in whole minutes, `null` when empty. Give it and the caller owns it. */
    value?: number | null;
    /** The minutes the field starts with while it keeps its own. */
    defaultValue?: number | null;
    /** Called with the minutes, or `null`, when a blur or Enter writes a new duration. */
    onValueChange?: (value: number | null) => void;
    /** Called with a refusal's message, and with `null` when the next keystroke clears it. */
    onRefusalChange?: (message: string | null) => void;
    /** The shortest duration taken, in minutes; a shorter one is refused. */
    min?: number;
    /** The longest duration taken, in minutes; a longer one is refused. */
    max?: number;
    /** Rounds a reading up to the next multiple of this many minutes, and says so. */
    step?: number;
};

const written = (value: number | null | undefined) =>
    value === null || value === undefined ? '' : formatDuration(value);

/**
 * A text field for a duration in hours and minutes. Its value is whole minutes, or `null` while
 * it is empty (never 0). It reads what people type in the forms core's `parseDuration` lists
 * (`1:30`, `1,5`, `1.5`, `90m`, `1h 30m`; `1.30` is 78 minutes, because only a colon separates
 * hours from minutes) and writes `h:mm` on blur and on Enter. Hours past 24 stay hours.
 *
 * While the field has focus and its text reads as a duration it would write differently, the unit
 * beside the text shows the reading (`= 1:30 h`) instead, hidden from assistive technology, which
 * hears the written form after blur. The name carries the unit: a hidden "hours and minutes" is
 * appended to an `aria-labelledby` (a `FormField`'s `attrs` carries one) or else joined to the
 * description.
 *
 * `step` rounds a reading UP to the next multiple of that many minutes, and says so: a status line
 * under the box, joined to the description, until the next edit. Text it cannot read, and a
 * reading past `max` or under `min`, is a refusal: the text stays as typed, the value does not
 * change, the box draws the invalid edge and `onRefusalChange` carries the message, then `null` on
 * the next keystroke. The field never draws the message: hand it to a `FormField`'s `error`.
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
    min,
    max,
    step,
    disabled,
    className,
    style,
    onChange,
    onFocus,
    onBlur,
    onKeyDown,
    ...rest
}: DurationFieldProps) {
    const labels = useUiLabels();
    const unitId = useId();
    const statusId = useId();
    const [current, setCurrent] = useControllableState<number | null>({
        value,
        defaultValue,
        onChange: onValueChange,
        latch: true,
    });
    const [text, setText] = useState(() => written(current));
    const [focused, setFocused] = useState(false);
    const [refusal, setRefusal] = useState<string | null>(null);
    const [rounded, setRounded] = useState<string | null>(null);

    // A value that changes shows while the field is not being typed in, as the Vue field's watch
    // does: a parent that does not take a written value leaves the written text standing. State
    // derived from a prop, set during render.
    const [seen, setSeen] = useState(current);
    if (!Object.is(seen, current)) {
        setSeen(current);
        if (!focused) setText(written(current));
    }

    // Read and written in handlers only, so the callback runs once per change, never in render.
    const said = useRef<string | null>(null);
    function refuse(message: string | null): void {
        if (said.current === message) return;
        said.current = message;
        setRefusal(message);
        onRefusalChange?.(message);
    }

    function setValue(next: number | null): void {
        if (current === next) return;
        setCurrent(next);
    }

    /** Reads the text and writes it, or refuses it; on blur and on Enter. */
    function commit(): void {
        const typed = text.trim();
        const reading = parseDuration(typed);
        if (reading.kind === 'empty') {
            setText('');
            refuse(null);
            setValue(null);
            return;
        }
        if (reading.kind === 'unreadable') {
            refuse(labels.durationFieldUnreadable);
            return;
        }
        const by = step && step > 0 ? step : 1;
        const next = Math.ceil(reading.minutes / by) * by;
        if (max !== undefined && next > max) {
            refuse(formatLabel(labels.durationFieldAtMost, { max: formatDuration(max) }));
            return;
        }
        if (min !== undefined && next < min) {
            refuse(formatLabel(labels.durationFieldAtLeast, { min: formatDuration(min) }));
            return;
        }
        refuse(null);
        setRounded(
            next === reading.minutes
                ? null
                : formatLabel(labels.durationFieldRounded, { step: by, typed }),
        );
        setText(formatDuration(next));
        setValue(next);
    }

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        onChange?.(event);
        setText(event.target.value);
        setRounded(null);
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

    let adornment = labels.durationFieldUnitShort;
    if (focused) {
        const reading = parseDuration(text);
        if (reading.kind === 'minutes') {
            const form = formatDuration(reading.minutes);
            if (form !== text.trim()) {
                adornment = formatLabel(labels.durationFieldReading, { duration: form });
            }
        }
    }

    const given = rest['aria-invalid'];
    const invalid = Boolean(refusal) || given === 'true' || given === true;
    const labelledBy = rest['aria-labelledby'];
    const describedBy =
        [rest['aria-describedby'], labelledBy ? undefined : unitId, rounded ? statusId : undefined]
            .filter(Boolean)
            .join(' ') || undefined;

    return (
        <div data-slot="duration-field" className={cn('grid gap-1.5', className)} style={style}>
            <div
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
                    aria-labelledby={labelledBy ? `${labelledBy} ${unitId}` : undefined}
                    aria-describedby={describedBy}
                    aria-invalid={invalid ? 'true' : undefined}
                    className={FIELD_BOX_INPUT}
                    onChange={handleChange}
                    onFocus={handleFocus}
                    onBlur={handleBlur}
                    onKeyDown={handleKeyDown}
                />
                <span
                    data-slot="duration-field-unit"
                    aria-hidden="true"
                    className={FIELD_ADORNMENT}
                >
                    {adornment}
                </span>
                <span id={unitId} className="sr-only">
                    {labels.durationFieldUnit}
                </span>
            </div>
            {rounded ? (
                <p id={statusId} data-slot="duration-field-status" className={FIELD_STATUS}>
                    {rounded}
                </p>
            ) : null}
        </div>
    );
}

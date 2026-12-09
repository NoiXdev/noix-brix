import { formatIsoDate, isWithin, maskDateTyping, parseDateInput } from '@noix-dev/brix-core';
import { useRef, useState, type ComponentPropsWithRef, type CSSProperties } from 'react';
import { useUiLabels } from '../../labels';
import { useControllableState } from '../../lib/useControllableState';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { CalendarPanel, type CalendarPanelHandle } from './CalendarPanel';
import { DateField, type DateFieldHandle } from './DateField';
import { useDateField } from './useDateField';

export type DatePickerProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'min' | 'max' | 'disabled' | 'className' | 'style' | 'children'
> & {
    /** The date as ISO `'YYYY-MM-DD'`, or `''` for none. */
    value?: string;
    /** The committed date as ISO `'YYYY-MM-DD'`, or `''` when the field is cleared. */
    onValueChange?: (value: string) => void;
    /** The date the field starts on while it keeps its own. */
    defaultValue?: string;
    /** The earliest date that can be typed or picked, as ISO; no limit when empty. */
    min?: string;
    /** The latest date that can be typed or picked, as ISO; no limit when empty. */
    max?: string;
    /** Greys the field out; it cannot be typed into and the calendar does not open. */
    disabled?: boolean;
    /** Lands on the outer element. */
    className?: string;
    /** Lands on the outer element. */
    style?: CSSProperties;
};

/** Today in the browser's own zone, as ISO. */
function localToday(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * A single date field: type `DD.MM.YYYY` (the dots go in by themselves where they can only go,
 * see `maskDateTyping`; short forms are normalised when the field is left) or pick from the
 * calendar. A drop-in for `<input type="date">`: the value is the ISO date ('YYYY-MM-DD'), `''`
 * when empty, as `value`, `onValueChange` and `defaultValue`, and `id`, `name`, `data-testid`,
 * `aria-*`, `required` and `ref` land on the inner text input; `className` and `style` on the
 * outer element.
 *
 * A typed date that does not parse, or lies outside `min`/`max`, keeps its text, shows the
 * field's own error and leaves the value as it was.
 *
 * The field shows what it last committed, even to a parent that does not give it back, and
 * shows the parent's value again whenever that changes. A parent that stops giving a `value`
 * leaves the shown date as it stands and is told nothing.
 *
 * It owns the calendar (`CalendarPanel`), which needs the optional peers `react-aria`,
 * `react-stately` and `@internationalized/date`; this is why the component is published on its
 * own subpath, `@noix-dev/brix-react/date-picker`, and not through the root barrel (ADR 0014).
 *
 * Hidden default: when `document.documentElement.lang` is empty, or a tag `Intl` refuses such as
 * `en_US`, the calendar panel falls back to the `'de'` locale for its month and weekday names.
 * Set `<html lang>` to get another one.
 */
export function DatePicker({
    value,
    onValueChange,
    defaultValue = '',
    min = '',
    max = '',
    disabled = false,
    className,
    style,
    ref,
    ...rest
}: DatePickerProps) {
    const labels = useUiLabels();

    const [model, setModel] = useControllableState({
        value,
        defaultValue,
        onChange: onValueChange,
        keepOnRelease: true,
    });

    const fieldRef = useRef<DateFieldHandle>(null);
    const panelRef = useRef<CalendarPanelHandle>(null);

    const { open, setOpen, error, setError, dropError } = useDateField(
        () => fieldRef.current?.input,
        seed,
    );

    /** The value this field last showed as committed: the given value, or what it just reported. */
    const [current, setCurrent] = useState(model);
    const [text, setText] = useState(() => formatIsoDate(model));

    /** Shows the value and drops a pending error. Also a date field guard's `reset()`. */
    function seed(): void {
        setCurrent(model);
        setText(formatIsoDate(model));
        setError(false);
    }

    // A form that re-seeds or resets replaces what is shown and drops a pending error. Derived
    // during render from the value as it changes, so a parent that never echoes a commit still
    // sees the committed text. Only state is set here: the input's validity follows the error in
    // an effect, so a render React throws away leaves the validity of the screen that stays.
    const [seeded, setSeeded] = useState(model);
    if (seeded !== model) {
        setSeeded(model);
        setCurrent(model);
        setText(formatIsoDate(model));
        dropError();
    }

    function emitValue(iso: string): void {
        setCurrent(iso);
        setText(formatIsoDate(iso));
        setError(false);
        setModel(iso);
    }

    /**
     * Reads the typed text from the input itself: an Enter that submits a form submits this
     * value, and the keydown comes before any render of what was typed.
     */
    function commit(): void {
        const typed = fieldRef.current?.input?.value ?? text;
        // Untouched text is left alone: a stored date outside min/max (an old record) stays
        // without an error until someone edits it.
        if (typed.trim() === formatIsoDate(current)) {
            setText(formatIsoDate(current));
            setError(false);
            return;
        }
        // Pasted digits ('9999') read the way typed ones would have been masked.
        const parsed = parseDateInput(maskDateTyping(typed));
        if (parsed.kind === 'empty') {
            emitValue('');
            return;
        }
        if (parsed.kind === 'invalid' || !isWithin(parsed.iso, min, max)) {
            setText(typed);
            setError(true);
            return;
        }
        emitValue(parsed.iso);
    }

    // --- The calendar: a popover, or a bottom sheet on a phone. ---

    const narrow = useMediaQuery('(max-width: 639px)');

    function pick(iso: string): void {
        emitValue(iso);
        setOpen(false);
    }

    return (
        <DateField
            {...rest}
            ref={fieldRef}
            inputRef={ref}
            open={open}
            onOpenChange={setOpen}
            text={text}
            onTextChange={setText}
            slotName="date-picker"
            className={className}
            style={style}
            placeholder={labels.datePlaceholder}
            mask={maskDateTyping}
            narrow={narrow}
            error={error}
            disabled={disabled}
            onCommit={commit}
            onClear={() => emitValue('')}
            onOpened={() => panelRef.current?.focus()}
        >
            {/* On a phone (the sheet) with larger days. */}
            <CalendarPanel
                ref={panelRef}
                large={narrow}
                selected={current}
                min={min}
                max={max}
                onPick={pick}
                onToday={() => pick(localToday())}
                onClear={() => pick('')}
            />
        </DateField>
    );
}

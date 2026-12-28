import {
    DATE_PICKER_LABELS,
    BREAKPOINTS,
    dateInvalidFor,
    dateLimitBroken,
    dateLimitText,
    datePlaceholderFor,
    formatIsoDate,
    isWithin,
    maskDateKey,
    maskDateTyping,
    parseDateInput,
    zoneToday,
    type DateFormatPattern,
    type WeekStart,
    type DateTypingState,
} from '@noix-dev/brix-core';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useRef, useState, type ComponentPropsWithRef, type CSSProperties } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { useControllableState } from '../../lib/useControllableState';
import { CalendarPanel, resolveWeekStart, type CalendarPanelHandle } from './CalendarPanel';
import { DateField, type DateFieldHandle } from './DateField';
import { resolveDateSettings, useDateDefaults } from './dateDefaults';
import { useDateField } from './useDateField';
import { useTodayZone } from './todayZone';

/**
 * Whether typed ISO text (`2026-03-05`) is read in every format. On by default: it reads only text
 * that was refused before. `false` here is the one line that makes it refused again.
 */
const READ_TYPED_ISO = true;

export type DatePickerProps = Omit<
    ComponentPropsWithRef<'input'>,
    | 'value'
    | 'defaultValue'
    | 'min'
    | 'max'
    | 'disabled'
    | 'className'
    | 'style'
    | 'children'
    | 'placeholder'
> & {
    /** The date as ISO `'YYYY-MM-DD'`, or `''` for none. */
    value?: string;
    /** The committed date as ISO `'YYYY-MM-DD'`, or `''` when the field is cleared. */
    onValueChange?: (value: string) => void;
    /** The date the field starts on while it keeps its own. */
    defaultValue?: string;
    /**
     * The earliest date that can be typed or picked, as a plain ISO date `'YYYY-MM-DD'`; no limit
     * when empty. A `min` after `max` leaves no date to accept. A bound in another form is still
     * enforced, but a refusal then says the date is invalid.
     */
    min?: string;
    /**
     * The latest date that can be typed or picked, as a plain ISO date `'YYYY-MM-DD'`; no limit
     * when empty. A `min` after `max` leaves no date to accept. A bound in another form is still
     * enforced, but a refusal then says the date is invalid.
     */
    max?: string;
    /** Greys the field out; it cannot be typed into and the calendar does not open. */
    disabled?: boolean;
    /**
     * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
     * given, the provided language (`UiLanguageProvider`), else the document's `<html lang>`,
     * German when that is empty or refused.
     */
    locale?: string;
    /**
     * The order and separator a date is typed and shown in, or `'locale'` for the one the
     * language writes; `'DD.MM.YYYY'` when not given.
     */
    format?: 'locale' | DateFormatPattern;
    /** The calendar's first column, or `'locale'` for the language's own; Monday when not given. */
    weekStart?: WeekStart;
    /**
     * The IANA zone whose date is today: the calendar's ring and Today button, the century of a
     * typed two-digit year. The browser's own zone when not given; a zone the browser does not
     * know is the browser's own too, with a development warning.
     */
    timeZone?: string;
    /** Lands on the outer element. */
    className?: string;
    /** Lands on the outer element. */
    style?: CSSProperties;
};

/** Today in `zone` (the browser's own when none), as ISO. */
function zoneTodayIso(zone: string | undefined): string {
    const now = zoneToday(zone);
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * A single date field: type `DD.MM.YYYY` (the dots go in by themselves where they can only go,
 * see `maskDateTyping`; short forms are normalised when the field is left) or pick from the
 * calendar. `format` takes another order and separator (`MM/DD/YYYY`, `YYYY-MM-DD`), or
 * `'locale'` for the one `locale` writes; the placeholder and the error follow it. Typed ISO
 * (`2026-03-05`) is read in every format. A drop-in for `<input type="date">`: the value is the ISO date ('YYYY-MM-DD'), `''`
 * when empty, as `value`, `onValueChange` and `defaultValue`, and `id`, `name`, `data-testid`,
 * `aria-*`, `required` and `ref` land on the inner text input; `className` and `style` on the
 * outer element.
 *
 * A typed date that does not parse, or lies outside `min`/`max`, keeps its text, shows the
 * field's own error and leaves the value as it was. A date that reads but breaks a limit says
 * which one and writes it in the field's format ("Choose a date on or before 03.11.2026.");
 * a typo keeps the invalid-date words.
 *
 * The field shows what it last committed, even to a parent that does not give it back, and
 * shows the parent's value again whenever that changes. A parent that stops giving a `value`
 * leaves the shown date as it stands and is told nothing.
 *
 * It owns the calendar (`CalendarPanel`), which needs the optional peers `react-aria`,
 * `react-stately` and `@internationalized/date`; this is why the component is published on its
 * own subpath, `@noix-dev/brix-react/date-picker`, and not through the root barrel (ADR 0014).
 *
 * The language of the month and weekday names is `locale`, else the provided language, else
 * `<html lang>`, else German when
 * that is empty or a tag `Intl` refuses such as `en_US`. `weekStart` sets the calendar's first
 * column (Monday by default; `'locale'` for the language's own).
 */
export function DatePicker({
    value,
    onValueChange,
    defaultValue = '',
    min = '',
    max = '',
    disabled = false,
    locale,
    format: formatSetting,
    weekStart,
    timeZone,
    className,
    style,
    ref,
    ...rest
}: DatePickerProps) {
    const labels = useFamilyLabels(DATE_PICKER_LABELS);
    const settings = resolveDateSettings(
        { locale, format: formatSetting, weekStart },
        useDateDefaults(),
        useUiLanguage(),
    );
    const format = settings.format;
    const weekday = resolveWeekStart(settings.weekStart, settings.locale);
    const zone = useTodayZone('DatePicker', timeZone);
    /** The refused date as ISO when it lay outside `min` or `max`; `null` for a typo. */
    const [refused, setRefused] = useState<string | null>(null);
    // The bound a refused date broke is worked out from the current `min`, `max`, format and labels.
    const wordsFor = (iso: string | null): string => {
        const broken = iso === null ? undefined : dateLimitBroken(iso, min, max);
        return (
            (broken === undefined ? undefined : dateLimitText(broken, min, max, format, labels)) ??
            dateInvalidFor(format, labels)
        );
    };
    // Read only while `error` is set, and every commit that sets it sets `refused` too.
    const errorText = wordsFor(refused);
    const mask = (typed: string) => maskDateTyping(typed, format);
    // A key typed at the end, masked with the field's history (see `maskDateKey`).
    const maskKey = (state: DateTypingState | null, typed: string, key: string) =>
        maskDateKey(state, typed, key, format);
    const show = (iso: string) => formatIsoDate(iso, format);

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
        () => errorText,
    );

    /** The value this field last showed as committed: the given value, or what it just reported. */
    const [current, setCurrent] = useState(model);
    const [text, setText] = useState(() => show(model));

    /** Shows the value and drops a pending error. Also a date field guard's `reset()`. */
    function seed(): void {
        setCurrent(model);
        setText(show(model));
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
        setText(show(model));
        dropError();
    }

    // A new typed format shows the committed value again in it, the same way, and reports nothing.
    const [shownFormat, setShownFormat] = useState(format);
    if (shownFormat !== format) {
        setShownFormat(format);
        setText(show(current));
        dropError();
    }

    // A bound that moves past the date the error refused leaves nothing to refuse: the error goes,
    // the text stays for the next commit, and nothing is emitted, as with a new typed format.
    if (error && refused !== null && isWithin(refused, min, max)) {
        setRefused(null);
        dropError();
    }

    function emitValue(iso: string): void {
        setCurrent(iso);
        setText(show(iso));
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
        if (typed.trim() === show(current)) {
            setText(show(current));
            setError(false);
            return;
        }
        // Pasted digits ('9999') read the way typed ones would have been masked.
        const parsed = parseDateInput(mask(typed), zoneToday(zone), format, READ_TYPED_ISO);
        if (parsed.kind === 'empty') {
            emitValue('');
            return;
        }
        if (parsed.kind === 'invalid' || !isWithin(parsed.iso, min, max)) {
            const outside = parsed.kind === 'invalid' ? null : parsed.iso;
            setText(typed);
            setRefused(outside);
            setError(true, wordsFor(outside));
            return;
        }
        emitValue(parsed.iso);
    }

    // --- The calendar: a popover, or a bottom sheet on a phone. ---

    // The shared table's `sm`, asked as "narrower than sm" rather than `!useBreakpoint('sm')`:
    // without matchMedia (on the server, in jsdom) the answer is false either way, and here that
    // must mean the popover, as it always has.
    const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.sm - 1}px)`);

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
            placeholder={datePlaceholderFor(format, labels)}
            errorText={errorText}
            mask={maskKey}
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
                locale={settings.panelLocale}
                weekStart={weekday}
                timeZone={zone}
                onPick={pick}
                onToday={() => pick(zoneTodayIso(zone))}
                onClear={() => pick('')}
            />
        </DateField>
    );
}

import {
    DATE_RANGE_PICKER_LABELS,
    BREAKPOINTS,
    dateInvalidFor,
    formatRange,
    parseRangeInput,
    RANGE_PRESETS,
    rangePreset,
    readControlSize,
    zoneToday,
    type DateFormatPattern,
    type RangePresetKey,
    type WeekStart,
} from '@noix-dev/brix-core';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useRef, useState, type ComponentPropsWithRef, type CSSProperties } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import {
    CalendarPanel,
    resolveWeekStart,
    type CalendarPanelHandle,
} from '../date-picker/CalendarPanel';
import { DateField, type DateFieldHandle } from '../date-picker/DateField';
import { resolveDateSettings, useDateDefaults } from '../date-picker/dateDefaults';
import { useDateField } from '../date-picker/useDateField';
import { useTodayZone } from '../date-picker/todayZone';

/**
 * Whether typed ISO (`2026-03-05`, at either end) is read whatever `format` is. On by default
 * (stage 3, decision O3); `false` here makes it opt-in again in one line.
 */
const READ_TYPED_ISO = true;

interface DateRange {
    from: string;
    to: string;
}

export type DateRangePickerProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'disabled' | 'className' | 'style' | 'children' | 'placeholder'
> & {
    /** The start of the range as ISO `'YYYY-MM-DD'`, or `''` for an open start. */
    from?: string;
    /** The committed start, after `onRangeChange`. */
    onFromChange?: (value: string) => void;
    /** The start the field begins with while it keeps its own. */
    defaultFrom?: string;
    /** The end of the range as ISO `'YYYY-MM-DD'`, or `''` for an open end. */
    to?: string;
    /** The committed end, after `onRangeChange` and `onFromChange`. */
    onToChange?: (value: string) => void;
    /** The end the field begins with while it keeps its own. */
    defaultTo?: string;
    /** Both ends in one call, once per commit: what a filter view binds. */
    onRangeChange?: (range: DateRange) => void;
    /** Greys the field out; it cannot be typed into and the calendar does not open. */
    disabled?: boolean;
    /**
     * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
     * given, the provided language (`UiLanguageProvider`), else the document's `<html lang>`,
     * German when that is empty or refused.
     */
    locale?: string;
    /**
     * The order and separator each end is typed and shown in, or `'locale'` for the one the
     * language writes; `'DD.MM.YYYY'` when not given.
     */
    format?: 'locale' | DateFormatPattern;
    /**
     * The calendar's first column and the first day of "This week", or `'locale'` for the
     * language's own; Monday when not given.
     */
    weekStart?: WeekStart;
    /**
     * The IANA zone whose date is today: the calendar's ring, the presets and the one the open
     * calendar marks, and the century of a typed two-digit year. The browser's own zone when not
     * given; a zone the browser does not know is the browser's own too, with a development warning.
     */
    timeZone?: string;
    /** Lands on the outer element. */
    className?: string;
    /** Lands on the outer element. */
    style?: CSSProperties;
};

/**
 * A from/to date field for list filters: one text field (`01.10.2026 – 31.10.2026`, `from …`,
 * `until …`) that can be typed into, and a calendar with presets and two months, one at the
 * touch size. The values are two ISO dates ('YYYY-MM-DD'), `''` when empty, and either side may
 * be empty on its own: `from`, `onFromChange` and `defaultFrom`, `to`, `onToChange` and
 * `defaultTo`. `id`, `name`, `data-testid`, `aria-*`, `required` and `ref` land on the inner text
 * input; `className` and `style` on the outer element.
 *
 * Picking the end day or a preset commits and closes. Closing after only a start was picked
 * commits that start alone. Nothing is committed on the first click, so a filter does not
 * reload on a half-finished choice, and a commit equal to the current range reports nothing. A
 * commit calls `onRangeChange`, then `onFromChange`, then `onToChange`, once each. A parent that
 * stops giving `from` or `to` leaves the field as it stands and is told nothing.
 *
 * Imported from `@noix-dev/brix-react/date-range-picker`, and not through the root barrel: it
 * draws the calendar, which needs the optional peers `react-aria`, `react-stately` and
 * `@internationalized/date` (ADR 0014).
 *
 * The language of the month and weekday names is `locale`, else the provided language, else
 * `<html lang>`, else German when
 * that is empty or a tag `Intl` refuses such as `en_US`. Each end is typed and shown in `format`
 * (day first, `DD.MM.YYYY`, when not given; `'locale'` for the language's own), ISO included.
 * `weekStart` sets the calendar's first column and the week "This week" counts (Monday when not
 * given).
 *
 * The words in the field come from the `dateRangeFrom` and `dateRangeTo` labels, and typed text
 * in those words is read back, as are the built-in `from` / `ab` and `until` / `bis`.
 *
 * At the touch size (`data-brix-control-size="touch"` on the document root) the popover draws one
 * month instead of two: two months of 48px days beside the presets are wider than a tablet's
 * screen, while one month fits a 768px one. This is the one family that reads the control size
 * in script, because a month count cannot be a stylesheet rule: the calendar pages by the number
 * of months it shows. It is read (`readControlSize`) each time the calendar opens, never while
 * rendering, so a server render and the first client render agree, and a size changed between
 * two opens is followed at the next one.
 */
export function DateRangePicker({
    from,
    onFromChange,
    defaultFrom = '',
    to,
    onToChange,
    defaultTo = '',
    onRangeChange,
    disabled = false,
    locale,
    format: formatSetting,
    weekStart,
    timeZone,
    className,
    style,
    ref,
    ...rest
}: DateRangePickerProps) {
    const labels = useFamilyLabels(DATE_RANGE_PICKER_LABELS);
    const settings = resolveDateSettings(
        { locale, format: formatSetting, weekStart },
        useDateDefaults(),
        useUiLanguage(),
    );
    const typedFormat = settings.format;
    const weekday = resolveWeekStart(settings.weekStart, settings.locale);
    const zone = useTodayZone('DateRangePicker', timeZone);
    const errorText = dateInvalidFor(typedFormat, labels);
    /** A range as the field writes it, in the typed format. */
    const written = (start: string, end: string) => formatRange(start, end, labels, typedFormat);

    const [fromModel, setFromModel] = useControllableState({
        value: from,
        defaultValue: defaultFrom,
        onChange: onFromChange,
        keepOnRelease: true,
    });
    const [toModel, setToModel] = useControllableState({
        value: to,
        defaultValue: defaultTo,
        onChange: onToChange,
        keepOnRelease: true,
    });

    const fieldRef = useRef<DateFieldHandle>(null);
    const panelRef = useRef<CalendarPanelHandle>(null);

    const { open, setOpen, error, setError, dropError } = useDateField(
        () => fieldRef.current?.input,
        seed,
        () => errorText,
    );

    /** The range this field last showed as committed: the values, or what it just reported. */
    const [current, setCurrent] = useState<DateRange>({ from: fromModel, to: toModel });
    /** Set between the first and the second click: a start that is picked but not committed. */
    const [draft, setDraft] = useState<DateRange | null>(null);
    /** What the field and the calendar show: the draft while a start is being picked. */
    const shown = draft ?? current;

    const [text, setText] = useState(() => written(fromModel, toModel));

    /** Shows the values and drops a pending error or pick. Also a date field guard's `reset()`. */
    function seed(): void {
        setCurrent({ from: fromModel, to: toModel });
        setDraft(null);
        setText(written(fromModel, toModel));
        setError(false);
    }

    // A form that re-seeds or resets replaces what is shown, and drops a pending error or pick.
    // Derived during render from the values as they change; only state is set here.
    const [seeded, setSeeded] = useState<DateRange>({ from: fromModel, to: toModel });
    if (seeded.from !== fromModel || seeded.to !== toModel) {
        setSeeded({ from: fromModel, to: toModel });
        setCurrent({ from: fromModel, to: toModel });
        setDraft(null);
        setText(written(fromModel, toModel));
        dropError();
    }

    // A new typed format shows the range again in it and reports nothing.
    const [shownFormat, setShownFormat] = useState(typedFormat);
    if (shownFormat !== typedFormat) {
        setShownFormat(typedFormat);
        setText(written(shown.from, shown.to));
        dropError();
    }

    /** Commits a range. One equal to the current one only tidies up: a filter would reload for nothing. */
    function emitRange(range: DateRange): void {
        const unchanged = range.from === current.from && range.to === current.to;
        setCurrent(range);
        setDraft(null);
        setText(written(range.from, range.to));
        setError(false);
        if (unchanged) {
            return;
        }
        onRangeChange?.({ from: range.from, to: range.to });
        setFromModel(range.from);
        setToModel(range.to);
    }

    /**
     * Reads the typed text from the input itself: an Enter that submits a form submits this
     * value, and the keydown comes before any render of what was typed.
     */
    function commit(): void {
        const typed = fieldRef.current?.input?.value ?? text;
        const unchanged = written(shown.from, shown.to);
        if (typed.trim() === unchanged) {
            setText(unchanged);
            setError(false);
            return;
        }
        const parsed = parseRangeInput(typed, zoneToday(zone), {
            format: typedFormat,
            labels,
            iso: READ_TYPED_ISO,
        });
        if (parsed.kind === 'empty') {
            emitRange({ from: '', to: '' });
        } else if (parsed.kind === 'invalid') {
            setText(typed);
            setError(true);
        } else {
            emitRange({ from: parsed.from, to: parsed.to });
        }
    }

    // --- The calendar: a popover, or a bottom sheet below 768px (the popover is about 724px wide,
    // and one month at the touch size). ---

    // The shared table's `md`, asked as "narrower than md" rather than `!useBreakpoint('md')`:
    // without matchMedia (on the server, in jsdom) the answer is false either way, and here that
    // must mean the popover, as it always has.
    const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.md - 1}px)`);
    /** Whether the calendar was opened at the touch size: one month then (see the docblock). */
    const [touchSize, setTouchSize] = useState(false);

    /**
     * The layer asks to open or close (the button, ArrowDown, Escape, a click outside). Closed
     * with only a start picked, that start is the value. A pick, a preset and "Clear" commit
     * first and close with `setOpen` itself, so they never reach this.
     */
    function onOpenChange(next: boolean): void {
        if (next) {
            // Read as the calendar opens, in the handler: never during a render.
            setTouchSize(readControlSize() === 'touch');
        }
        if (!next && draft !== null) {
            emitRange({ from: draft.from, to: '' });
        }
        setOpen(next);
    }

    /** A day was clicked: the first click starts a range, the second ends it (earlier = swapped). */
    function pick(iso: string): void {
        if (draft === null) {
            setDraft({ from: iso, to: '' });
            setText(written(iso, ''));
            setError(false);
            return;
        }
        emitRange(iso < draft.from ? { from: iso, to: draft.from } : { from: draft.from, to: iso });
        setOpen(false);
    }

    function pickPreset(key: RangePresetKey): void {
        emitRange(rangePreset(key, zoneToday(zone), weekday));
        setOpen(false);
    }

    function reset(): void {
        emitRange({ from: '', to: '' });
        setOpen(false);
    }

    const presetLabels: Record<RangePresetKey, string> = {
        today: labels.datePresetToday,
        thisWeek: labels.datePresetThisWeek,
        thisMonth: labels.datePresetThisMonth,
        lastMonth: labels.datePresetLastMonth,
        last30Days: labels.datePresetLast30Days,
        thisYear: labels.datePresetThisYear,
        lastYear: labels.datePresetLastYear,
    };

    /** The preset the shown range equals, if any (the open calendar marks it). */
    const now = zoneToday(zone);
    const activePreset =
        RANGE_PRESETS.find((key) => {
            const range = rangePreset(key, now, weekday);
            return range.from === shown.from && range.to === shown.to;
        }) ?? null;

    return (
        <DateField
            {...rest}
            ref={fieldRef}
            inputRef={ref}
            open={open}
            onOpenChange={onOpenChange}
            text={text}
            onTextChange={setText}
            slotName="date-range-picker"
            className={className}
            style={style}
            placeholder={labels.dateRangePlaceholder}
            errorText={errorText}
            narrow={narrow}
            keyboard="text"
            error={error}
            disabled={disabled}
            onCommit={commit}
            onClear={() => emitRange({ from: '', to: '' })}
            onOpened={() => panelRef.current?.focus()}
        >
            {/* On a phone (the sheet): one month, and the presets as chips above it. */}
            <div className={cn('flex', narrow ? 'flex-col gap-2.5' : 'gap-3.5')}>
                <div
                    className={cn(
                        'flex gap-0.5',
                        narrow
                            ? 'flex-wrap'
                            : 'border-border min-w-37.5 shrink-0 flex-col border-r pr-2.5',
                    )}
                >
                    {RANGE_PRESETS.map((key) => (
                        <button
                            key={key}
                            type="button"
                            data-slot="date-range-picker-preset"
                            data-testid={`date-range-preset-${key}`}
                            aria-pressed={activePreset === key ? 'true' : 'false'}
                            className={cn(
                                'hover:bg-primary/10 rounded-md px-2 py-1.5 text-left text-[12.5px] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                                narrow && 'px-2.5 py-1.5',
                                activePreset === key && 'bg-primary/10 text-primary font-semibold',
                            )}
                            onClick={() => pickPreset(key)}
                        >
                            {presetLabels[key]}
                        </button>
                    ))}
                </div>
                <CalendarPanel
                    ref={panelRef}
                    large={narrow}
                    months={narrow || touchSize ? 1 : 2}
                    selected=""
                    range={shown}
                    hint={draft !== null ? labels.dateRangePickEnd : ''}
                    locale={settings.panelLocale}
                    weekStart={weekday}
                    timeZone={zone}
                    onPick={pick}
                    onClear={reset}
                />
            </div>
        </DateField>
    );
}

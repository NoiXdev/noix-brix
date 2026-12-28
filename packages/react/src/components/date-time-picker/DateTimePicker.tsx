import {
    DATE_TIME_PICKER_LABELS,
    BREAKPOINTS,
    dateInvalidFor,
    dateTimePlaceholderFor,
    deviceTimeZone,
    formatIsoDate,
    formatLabel,
    formatWallDateTime,
    instantToWall,
    isTimeZone,
    sameTimeZone,
    maskDateKey,
    maskDateTyping,
    parseDateInput,
    parseDateTimeInput,
    parseWallDateTime,
    wallToInstant,
    zoneLabel,
    zoneOffset,
    type DateFormatPattern,
    type WallDateTime,
    type WeekStart,
    type DateTypingState,
} from '@noix-dev/brix-core';
import { useBreakpoint } from '../../lib/useBreakpoint';
import {
    useEffect,
    useId,
    useRef,
    useState,
    type ComponentPropsWithRef,
    type CSSProperties,
    type KeyboardEvent,
} from 'react';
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

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * Whether typed ISO (`2026-03-05T14:30`, `2026-03-05 14:30`) is read whatever `format` is. On by
 * default (stage 3, decision O3); `false` here makes it opt-in again in one line.
 */
const READ_TYPED_ISO = true;

export type DateTimePickerProps = Omit<
    ComponentPropsWithRef<'input'>,
    | 'value'
    | 'defaultValue'
    | 'id'
    | 'className'
    | 'style'
    | 'children'
    | 'min'
    | 'max'
    | 'placeholder'
> & {
    /** The moment in the form `model` names, or the empty value for none. */
    value?: string | null;
    /** The committed moment in the model's form, or the empty value when the field is cleared. */
    onValueChange?: (value: string | null) => void;
    /** The moment the field starts on while it keeps its own. */
    defaultValue?: string | null;
    /** The id of the inner text input, so a `<label for>` can name it. */
    id?: string;
    /**
     * `'instant'`: the value is an ISO 8601 instant, shown in `timeZone`. `'wall'`: it is a wall
     * time, `'YYYY-MM-DDTHH:MM'`, with no zone.
     */
    model?: 'instant' | 'wall';
    /** The IANA zone the field shows and takes an instant in; the browser's own when not given. */
    timeZone?: string;
    /**
     * The earliest moment that can be chosen, in the model's form, or a date alone for the start
     * of that day in the field's zone; `''` for none.
     */
    min?: string;
    /**
     * The latest moment that can be chosen, in the model's form, or a date alone for the end of
     * that day (23:59) in the field's zone; `''` for none.
     */
    max?: string;
    /**
     * The time a day takes when it is picked or typed alone over an empty field, `'HH:MM'`; 09:00
     * when not given. Over a field that holds a value, the day keeps that value's time.
     */
    defaultTime?: string;
    /** What a cleared field reports: `null`, or `''`. */
    emptyValue?: null | '';
    /**
     * The language (a BCP 47 tag) of the calendar's names and of `format="locale"`; when not
     * given, the provided language (`UiLanguageProvider`), else the document's `<html lang>`,
     * German when that is empty or refused.
     */
    locale?: string;
    /**
     * The order and separator the date part is typed and shown in, or `'locale'` for the one the
     * language writes; `'DD.MM.YYYY'` when not given.
     */
    format?: 'locale' | DateFormatPattern;
    /** The calendar's first column, or `'locale'` for the language's own; Monday when not given. */
    weekStart?: WeekStart;
    /**
     * Whether the box names the zone the time is shown in: `'auto'` when it is not the reader's
     * own (under any spelling of it), `'always'` (the reader's own zone when none is given), or
     * `'never'`. A wall time has no zone and never shows one.
     */
    showTimeZone?: 'auto' | 'always' | 'never';
    /** Lands on the outer element. */
    className?: string;
    /** Lands on the outer element. */
    style?: CSSProperties;
};

/** What picking a day without a time sets when no `defaultTime` is given. */
const DEFAULT_TIME = '09:00';
/** Where the time list scrolls when no time is set and no `defaultTime` is given. */
const SCROLL_DEFAULT = '08:00';
const WALL_TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** The time list: 00:00 to 23:45 in 15-minute steps. */
const TIMES = Array.from(
    { length: 96 },
    (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`,
);

function same(a: WallDateTime | null, b: WallDateTime | null): boolean {
    return a === null || b === null ? a === b : a.date === b.date && a.time === b.time;
}

const wallKey = (value: WallDateTime) => `${value.date}T${value.time}`;

/**
 * A date and time field: type `DD.MM.YYYY HH:MM` (any minute; a date alone keeps the time the
 * field holds, else `defaultTime`, 09:00 when not given) or pick a day from the calendar and a
 * time from the list beside it (00:00–23:45 in quarter hours). Typed ISO (`2026-03-05T14:30`) is
 * read in any format. The value is given as `value`, `onValueChange` and `defaultValue`. `id`,
 * `name`, `data-testid`, `aria-*`, `required`, `disabled` and `ref` land on the inner text input;
 * `className` and `style` on the outer element.
 *
 * The value is an ISO 8601 instant or the empty value (`null`, or `''` with `emptyValue=""`).
 * The field shows and takes it as wall time in `timeZone`, or in the browser's own zone when none
 * is given. With `model="wall"` the value is a wall time instead, `'YYYY-MM-DDTHH:MM'` (seconds
 * read and dropped), with no zone at all. A zone the browser does not know, or a zone given with
 * `model="wall"`, is ignored with a warning in development.
 *
 * `min` and `max` are in the value's own form, or a date alone (`'2026-11-05'`) in either model:
 * then `min` is the start of that day (00:00) and `max` its end (23:59), as wall time in the field's
 * zone, so one date means the same day in both models. A day outside them cannot be picked; on a
 * bound's day the times outside it are disabled; a typed date and time outside them keeps its text,
 * shows the error and reports nothing; a picked day, or a date typed alone, whose time falls
 * outside takes the bound's time. A bound the field cannot read is no bound.
 *
 * Picking a day commits it (with the time already set, else the default time) and keeps the
 * calendar open for the time. Picking a time commits and closes. A time picked before any day
 * waits for the day, which then commits both and closes; a value committed or given in the
 * meantime drops it. A parent that stops giving a `value` leaves the shown moment as it stands
 * and is told nothing.
 *
 * It owns the calendar (`CalendarPanel`), which needs the optional peers `react-aria`,
 * `react-stately` and `@internationalized/date`; this is why the component is published on its
 * own subpath, `@noix-dev/brix-react/date-time-picker`, and not through the root barrel
 * (ADR 0014).
 *
 * The language of the month and weekday names is `locale`, else the provided language, else
 * `<html lang>`, else German when
 * that is empty or a tag `Intl` refuses such as `en_US`. The date part is typed and shown in
 * `format` (`DD.MM.YYYY` when not given); the time part is always `HH:MM` on a 24-hour clock.
 * `weekStart` sets the calendar's first column (Monday when not given).
 */
export function DateTimePicker({
    value,
    onValueChange,
    defaultValue = null,
    id,
    model: modelKind = 'instant',
    timeZone,
    min = '',
    max = '',
    defaultTime,
    emptyValue = null,
    locale,
    format: formatSetting,
    weekStart,
    showTimeZone = 'auto',
    className,
    style,
    ref,
    ...rest
}: DateTimePickerProps) {
    const labels = useFamilyLabels(DATE_TIME_PICKER_LABELS);
    const settings = resolveDateSettings(
        { locale, format: formatSetting, weekStart },
        useDateDefaults(),
        useUiLanguage(),
    );
    const typedFormat = settings.format;
    const weekday = resolveWeekStart(settings.weekStart, settings.locale);
    const placeholder = dateTimePlaceholderFor(typedFormat, labels);
    const errorText = dateInvalidFor(typedFormat, labels);

    /** Why the given zone is not used, if it is not: the wall model, or a zone `Intl` refuses. */
    const givenZone = timeZone === undefined || timeZone === '' ? undefined : timeZone;
    const zoneProblem =
        givenZone === undefined
            ? undefined
            : modelKind === 'wall'
              ? 'wall'
              : isTimeZone(givenZone)
                ? undefined
                : 'unknown';
    const zone = zoneProblem === undefined ? givenZone : undefined;

    // A development warning per zone and reason, once for the life of the field.
    const warned = useRef(new Set<string>());
    useEffect(() => {
        if (zoneProblem === undefined || process.env.NODE_ENV === 'production') {
            return;
        }
        const key = `${zoneProblem}:${givenZone}`;
        if (warned.current.has(key)) {
            return;
        }
        warned.current.add(key);
        console.warn(
            zoneProblem === 'wall'
                ? `Warning: \`DateTimePicker\` was given \`timeZone="${givenZone}"\` with ` +
                      '`model="wall"`.\n\nA wall time has no zone, so the zone is ignored.'
                : `Warning: \`DateTimePicker\` was given \`timeZone="${givenZone}"\`, which this ` +
                      "browser does not know.\n\nThe field shows and takes the browser's own zone " +
                      'instead.',
        );
    }, [zoneProblem, givenZone]);

    /** A value (or a bound) as wall time, read in the value's form. */
    function fromModel(next: string | null): WallDateTime | null {
        if (!next) {
            return null;
        }
        return modelKind === 'wall' ? parseWallDateTime(next) : instantToWall(next, zone);
    }

    function toModel(next: WallDateTime | null): string | null {
        if (next === null) {
            return emptyValue;
        }
        return modelKind === 'wall' ? formatWallDateTime(next) : wallToInstant(next, zone);
    }

    function format(next: WallDateTime | null): string {
        return next ? `${formatIsoDate(next.date, typedFormat)} ${next.time}` : '';
    }

    const givenDefault =
        defaultTime !== undefined && WALL_TIME.test(defaultTime) ? defaultTime : undefined;
    const dayTime = givenDefault ?? DEFAULT_TIME;

    /**
     * A bound as wall time: a date alone is the start (`min`) or the end (`max`) of that day in the
     * field's zone, in either model; anything else is read in the value's form.
     */
    function fromBound(bound: string, side: 'min' | 'max'): WallDateTime | null {
        const day = bound.trim();
        if (DATE_ONLY.test(day)) {
            return parseWallDateTime(`${day}T${side === 'min' ? '00:00' : '23:59'}`);
        }
        return fromModel(bound);
    }

    const minWall = fromBound(min, 'min');
    const maxWall = fromBound(max, 'max');

    /** Whether a wall time lies outside `min` / `max`. */
    function outside(next: WallDateTime): boolean {
        return (
            (minWall !== null && wallKey(next) < wallKey(minWall)) ||
            (maxWall !== null && wallKey(next) > wallKey(maxWall))
        );
    }

    /** `time` on `date`, moved to the bound's time when it falls outside on the bound's day. */
    function within(date: string, time: string): WallDateTime {
        if (minWall !== null && date === minWall.date && time < minWall.time) {
            return { date, time: minWall.time };
        }
        if (maxWall !== null && date === maxWall.date && time > maxWall.time) {
            return { date, time: maxWall.time };
        }
        return { date, time };
    }

    const [model, setModel] = useControllableState<string | null>({
        value,
        defaultValue,
        onChange: onValueChange,
        keepOnRelease: true,
    });

    const fieldRef = useRef<DateFieldHandle>(null);
    const panelRef = useRef<CalendarPanelHandle>(null);
    const timesEl = useRef<HTMLDivElement>(null);

    const { open, setOpen, error, setError, dropError } = useDateField(
        () => fieldRef.current?.input,
        seed,
        () => errorText,
    );

    /** The value this field last showed as committed: the given value, or what it just reported. */
    const [current, setCurrent] = useState(() => fromModel(model));
    const [text, setText] = useState(() => format(fromModel(model)));
    /** A time picked while no day is set yet: it waits for the day (this opening only). */
    const [pendingTime, setPendingTime] = useState<string | null>(null);

    // --- The zone in the box: named when it is not the reader's own (or always, when asked to). ---

    const zoneId = `${useId()}-zone`;
    const device = deviceTimeZone();
    const ownZone = zone ?? device;
    /** The zone the box names, or none. */
    const shownZone =
        modelKind === 'wall' || showTimeZone === 'never' || ownZone === null
            ? null
            : showTimeZone === 'always' || !sameTimeZone(ownZone, device)
              ? ownZone
              : null;
    /** The zone's city, its offset at the value (now when there is none), and that offset short. */
    const zoneParts = (() => {
        if (shownZone === null) {
            return null;
        }
        const committed = current === null ? null : toModel(current);
        const at = committed ? new Date(committed) : new Date();
        const offset = zoneOffset(shownZone, Number.isNaN(at.getTime()) ? new Date() : at);
        return {
            city: zoneLabel(shownZone),
            offset,
            short: offset.replace(/([+\u2212])0?(\d+):00$/, '$1$2'),
        };
    })();
    /** The input's description: the caller's, then the zone's (an error's is joined by the field). */
    const describedBy =
        [rest['aria-describedby'], zoneParts ? zoneId : null].filter(Boolean).join(' ') ||
        undefined;

    /** Shows the value and drops a pending error or time. Also a date field guard's `reset()`. */
    function seed(): void {
        const shown = fromModel(model);
        setCurrent(shown);
        setText(format(shown));
        setPendingTime(null);
        setError(false);
    }

    // A form that re-seeds or resets replaces what is shown, and drops a pending error or a
    // waiting time, as a typed commit does; so does a new zone, model or typed format, which
    // shows the same value differently. Derived during render from what it is shown by; only
    // state is set here.
    const shownBy = `${model ?? ''}|${zone ?? ''}|${modelKind}|${typedFormat}`;
    const [seeded, setSeeded] = useState(shownBy);
    if (seeded !== shownBy) {
        const shown = fromModel(model);
        setSeeded(shownBy);
        setCurrent(shown);
        setText(format(shown));
        setPendingTime(null);
        dropError();
    }

    /** Commits a value; one equal to the current one only tidies the text up. */
    function commitValue(next: WallDateTime | null): void {
        const unchanged = same(next, current);
        setCurrent(next);
        setText(format(next));
        setError(false);
        // A time picked before any day no longer waits: this value carries its own time.
        setPendingTime(null);
        if (!unchanged) {
            setModel(toModel(next));
        }
    }

    const mask = (typed: string) => maskDateTyping(typed, typedFormat);
    // A key typed at the end, masked with the field's history (see `maskDateKey`).
    const maskKey = (state: DateTypingState | null, typed: string, key: string) =>
        maskDateKey(state, typed, key, typedFormat);

    /**
     * Reads the typed text from the input itself: an Enter that submits a form submits this
     * value, and the keydown comes before any render of what was typed.
     */
    function commit(): void {
        const typed = fieldRef.current?.input?.value ?? text;
        if (typed.trim() === format(current)) {
            setText(format(current));
            setError(false);
            return;
        }
        // Pasted digits ('9999') read the way typed ones would have been masked; with a time after
        // the date the text has a space, which the mask leaves alone.
        const masked = mask(typed);
        const today = new Date();
        const parsed = parseDateTimeInput(masked, today, {
            format: typedFormat,
            defaultTime: dayTime,
            iso: READ_TYPED_ISO,
        });
        if (parsed.kind === 'empty') {
            commitValue(null);
            return;
        }
        if (parsed.kind === 'invalid') {
            setText(typed);
            setError(true);
            return;
        }
        // A date alone takes the time a picked day would: the one waiting, the one the field
        // holds, else the default, moved onto a bound's time on the bound's day.
        const alone = parseDateInput(masked, today, typedFormat, READ_TYPED_ISO).kind === 'date';
        const next = alone
            ? within(parsed.date, pendingTime ?? current?.time ?? dayTime)
            : { date: parsed.date, time: parsed.time };
        if (outside(next)) {
            setText(typed);
            setError(true);
        } else {
            commitValue(next);
        }
    }

    // --- The calendar and the time list: a popover, or a bottom sheet on a phone. ---

    // The shared table's `sm`, asked as "narrower than sm" rather than `!useBreakpoint('sm')`:
    // without matchMedia (on the server, in jsdom) the answer is false either way, and here that
    // must mean the popover, as it always has.
    const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.sm - 1}px)`);

    /** The layer opens or closes: a time that waited for a day is forgotten either way. */
    function onOpenChange(next: boolean): void {
        setPendingTime(null);
        setOpen(next);
    }

    /** A day was picked: it keeps the time already set (else the default) and waits for a time. */
    function pickDay(iso: string): void {
        const waiting = pendingTime;
        commitValue(within(iso, waiting ?? current?.time ?? dayTime));
        if (waiting !== null) {
            // The time came first: the choice is complete.
            setOpen(false);
        }
    }

    function pickToday(): void {
        const today = instantToWall(new Date().toISOString(), zone);
        if (today !== null) {
            pickDay(today.date);
        }
    }

    function pickTime(time: string): void {
        if (current === null) {
            setPendingTime(time);
            return;
        }
        commitValue({ date: current.date, time });
        setOpen(false);
    }

    function reset(): void {
        commitValue(null);
        setOpen(false);
    }

    /** Whether the list's row for `time` is outside the bounds on the committed day. */
    function timeDisabled(time: string): boolean {
        return current !== null && outside({ date: current.date, time });
    }

    /** `time` when its row is enabled, else the enabled row closest to it. */
    function nearestEnabled(time: string): string {
        if (!timeDisabled(time)) {
            return time;
        }
        const at = TIMES.indexOf(time);
        for (let step = 1; step < TIMES.length; step += 1) {
            for (const index of [at - step, at + step]) {
                const nearby = TIMES[index];
                if (nearby !== undefined && !timeDisabled(nearby)) {
                    return nearby;
                }
            }
        }
        return time;
    }

    /** The time the list marks: one picked this opening, else the committed one. */
    const selectedTime = pendingTime ?? current?.time ?? null;

    /**
     * The row the list scrolls to and the one tab stop in it: the selected time (the quarter hour
     * before an off-list one such as 14:07), else the default time when one is given, else 08:00;
     * when that row is disabled, the nearest enabled one.
     */
    let anchorTime = nearestEnabled(SCROLL_DEFAULT);
    const anchored = selectedTime ?? givenDefault;
    if (anchored !== undefined) {
        const [hours = 0, minutes = 0] = anchored.split(':').map(Number);
        anchorTime = nearestEnabled(`${pad(hours)}:${pad(minutes - (minutes % 15))}`);
    }

    /** Centres the anchor row in the list (the list only, never the page). */
    function scrollTimes(): void {
        const list = timesEl.current;
        const row = list?.querySelector<HTMLElement>(`[data-time="${anchorTime}"]`);
        if (list && row) {
            list.scrollTop = Math.max(
                0,
                row.offsetTop - (list.clientHeight - row.offsetHeight) / 2,
            );
        }
    }

    /** ↑ / ↓ walk the enabled times, so the list costs one Tab rather than 96. */
    function onTimesKeydown(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
            return;
        }
        const row =
            event.target instanceof HTMLElement ? event.target.closest('[data-time]') : null;
        const step = (element: Element | null | undefined) =>
            event.key === 'ArrowDown'
                ? element?.nextElementSibling
                : element?.previousElementSibling;
        let next = step(row);
        while (next instanceof HTMLButtonElement && next.disabled) {
            next = step(next);
        }
        event.preventDefault();
        if (next instanceof HTMLElement) {
            next.focus();
        }
    }

    function onOpened(): void {
        panelRef.current?.focus();
        scrollTimes();
    }

    return (
        <DateField
            {...rest}
            id={id}
            ref={fieldRef}
            inputRef={ref}
            open={open}
            onOpenChange={onOpenChange}
            text={text}
            onTextChange={setText}
            aria-describedby={describedBy}
            slotName="date-time-picker"
            keyboard="text"
            className={className}
            style={style}
            placeholder={placeholder}
            errorText={errorText}
            mask={maskKey}
            narrow={narrow}
            error={error}
            onCommit={commit}
            onClear={() => commitValue(null)}
            onOpened={onOpened}
            adornment={
                zoneParts && (
                    <>
                        <span
                            data-slot="date-time-zone"
                            aria-hidden="true"
                            className="text-muted-foreground grid max-w-[30%] min-w-0 shrink-0 grid-cols-[minmax(0,auto)] pe-1 text-end text-[12.5px] whitespace-nowrap"
                        >
                            {/* Sizes the zone: the city, at least the width the city is drawn from. */}
                            <span
                                data-zone-part="size"
                                className="invisible col-start-1 row-start-1 h-0 min-w-[5.4rem] overflow-hidden"
                            >
                                {zoneParts.city}
                            </span>
                            <span className="@container col-start-1 row-start-1 min-w-0 truncate">
                                <span data-zone-part="city" className="hidden @[5.4rem]:inline">
                                    {zoneParts.city}
                                </span>
                                <span data-zone-part="offset" className="@[5.4rem]:hidden">
                                    {zoneParts.short}
                                </span>
                            </span>
                        </span>
                        <span id={zoneId} className="sr-only">
                            {formatLabel(labels.dateTimeZone, {
                                city: zoneParts.city,
                                offset: zoneParts.offset,
                            })}
                        </span>
                    </>
                )
            }
        >
            <div className={cn('flex', narrow ? 'gap-3' : 'gap-2.5')}>
                <CalendarPanel
                    ref={panelRef}
                    large={narrow}
                    className={narrow ? 'min-w-0 flex-1' : undefined}
                    selected={current?.date ?? ''}
                    min={minWall?.date ?? ''}
                    max={maxWall?.date ?? ''}
                    locale={settings.panelLocale}
                    weekStart={weekday}
                    timeZone={zone}
                    onPick={pickDay}
                    onToday={pickToday}
                    onClear={reset}
                />
                {/* As tall as the calendar beside it; the list scrolls inside. */}
                <div className="border-border relative w-19 shrink-0 border-l">
                    <div className="absolute inset-0 flex flex-col pl-2">
                        <div
                            data-testid="date-time-picker-time-heading"
                            aria-hidden="true"
                            className="text-muted-foreground py-1 text-center text-[10.5px] font-semibold"
                        >
                            {labels.dateTime}
                        </div>
                        <div
                            ref={timesEl}
                            role="group"
                            data-testid="date-time-picker-times"
                            aria-label={labels.dateTime}
                            className="relative min-h-0 flex-1 overflow-y-auto"
                            onKeyDown={onTimesKeydown}
                        >
                            {TIMES.map((time) => (
                                <button
                                    key={time}
                                    type="button"
                                    data-time={time}
                                    aria-pressed={selectedTime === time ? 'true' : 'false'}
                                    tabIndex={time === anchorTime ? 0 : -1}
                                    disabled={timeDisabled(time)}
                                    className={cn(
                                        'enabled:hover:bg-primary/10 block w-full rounded-md py-1.25 text-center tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:opacity-50 disabled:cursor-not-allowed',
                                        narrow ? 'text-sm' : 'text-[12.5px]',
                                        selectedTime === time &&
                                            'bg-primary text-primary-foreground hover:bg-primary focus-visible:ring-primary-foreground font-bold',
                                    )}
                                    onClick={() => pickTime(time)}
                                >
                                    {time}
                                </button>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </DateField>
    );
}

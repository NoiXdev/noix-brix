import { formatIsoDate, maskDateTyping, parseDateTimeInput } from '@noix-dev/brix-core';
import {
    useRef,
    useState,
    type ComponentPropsWithRef,
    type CSSProperties,
    type KeyboardEvent,
} from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { useControllableState } from '../../lib/useControllableState';
import { useMediaQuery } from '../../lib/useMediaQuery';
import { CalendarPanel, type CalendarPanelHandle } from '../date-picker/CalendarPanel';
import { DateField, type DateFieldHandle } from '../date-picker/DateField';
import { useDateField } from '../date-picker/useDateField';

export type DateTimePickerProps = Omit<
    ComponentPropsWithRef<'input'>,
    'value' | 'defaultValue' | 'id' | 'className' | 'style' | 'children'
> & {
    /** The moment as an ISO 8601 instant, or `null` for none; shown and typed in local time. */
    value?: string | null;
    /** The committed moment as an ISO 8601 instant, or `null` when the field is cleared. */
    onValueChange?: (value: string | null) => void;
    /** The moment the field starts on while it keeps its own. */
    defaultValue?: string | null;
    /** The id of the inner text input, so a `<label for>` can name it. */
    id?: string;
    /** Lands on the outer element. */
    className?: string;
    /** Lands on the outer element. */
    style?: CSSProperties;
};

/** A local wall-clock moment: 'YYYY-MM-DD' and 'HH:MM'. */
interface LocalDateTime {
    date: string;
    time: string;
}

/** What picking a day without a time sets (as a typed date without a time means). */
const DEFAULT_TIME = '09:00';
/** Where the time list scrolls when no time is set. */
const SCROLL_DEFAULT = '08:00';

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** The time list: 00:00 to 23:45 in 15-minute steps. */
const TIMES = Array.from(
    { length: 96 },
    (_, i) => `${pad(Math.floor(i / 4))}:${pad((i % 4) * 15)}`,
);

/** The given instant in local time. Read from the local parts, never via toISOString(). */
function fromModel(value: string | null): LocalDateTime | null {
    if (!value) {
        return null;
    }
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) {
        return null;
    }
    return {
        date: `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
        time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
    };
}

function format(value: LocalDateTime | null): string {
    return value ? `${formatIsoDate(value.date)} ${value.time}` : '';
}

function same(a: LocalDateTime | null, b: LocalDateTime | null): boolean {
    return a === null || b === null ? a === b : a.date === b.date && a.time === b.time;
}

/**
 * A date and time field: type `DD.MM.YYYY HH:MM` (any minute; a date alone means 09:00) or
 * pick a day from the calendar and a time from the list beside it (00:00–23:45 in quarter
 * hours). The value is an ISO 8601 instant or `null`, as `value`, `onValueChange` and
 * `defaultValue`; the field shows and takes local time. `id`, `name`, `data-testid`, `aria-*`,
 * `required`, `disabled` and `ref` land on the inner text input; `className` and `style` on the
 * outer element.
 *
 * Picking a day commits it (with the time already set, else 09:00) and keeps the calendar
 * open for the time. Picking a time commits and closes. A time picked before any day waits
 * for the day, which then commits both and closes; a value committed or given in the meantime
 * drops it. A parent that stops giving a `value` leaves the shown moment as it stands and is
 * told nothing.
 *
 * It owns the calendar (`CalendarPanel`), which needs the optional peers `react-aria`,
 * `react-stately` and `@internationalized/date`; this is why the component is published on its
 * own subpath, `@noix-dev/brix-react/date-time-picker`, and not through the root barrel
 * (ADR 0014).
 *
 * Hidden default: when `document.documentElement.lang` is empty, or a tag `Intl` refuses such as
 * `en_US`, the calendar panel falls back to the `'de'` locale for its month and weekday names.
 * Set `<html lang>` to get another one.
 * The typed format is day first (`DD.MM.YYYY HH:MM`) whatever the language.
 * The time list is 24-hour.
 */
export function DateTimePicker({
    value,
    onValueChange,
    defaultValue = null,
    id,
    className,
    style,
    ref,
    ...rest
}: DateTimePickerProps) {
    const labels = useUiLabels();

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
    );

    /** The value this field last showed as committed: the given value, or what it just reported. */
    const [current, setCurrent] = useState(() => fromModel(model));
    const [text, setText] = useState(() => format(fromModel(model)));
    /** A time picked while no day is set yet: it waits for the day (this opening only). */
    const [pendingTime, setPendingTime] = useState<string | null>(null);

    /** Shows the value and drops a pending error or time. Also a date field guard's `reset()`. */
    function seed(): void {
        const shown = fromModel(model);
        setCurrent(shown);
        setText(format(shown));
        setPendingTime(null);
        setError(false);
    }

    // A form that re-seeds or resets replaces what is shown, and drops a pending error or a
    // waiting time, as a typed commit does. Derived during render from the value as it changes;
    // only state is set here.
    const [seeded, setSeeded] = useState(model);
    if (seeded !== model) {
        const shown = fromModel(model);
        setSeeded(model);
        setCurrent(shown);
        setText(format(shown));
        setPendingTime(null);
        dropError();
    }

    /** Commits a value; one equal to the current one only tidies the text up. */
    function commitValue(next: LocalDateTime | null): void {
        const unchanged = same(next, current);
        setCurrent(next);
        setText(format(next));
        setError(false);
        // A time picked before any day no longer waits: this value carries its own time.
        setPendingTime(null);
        if (!unchanged) {
            setModel(next === null ? null : new Date(`${next.date}T${next.time}`).toISOString());
        }
    }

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
        const parsed = parseDateTimeInput(maskDateTyping(typed));
        if (parsed.kind === 'empty') {
            commitValue(null);
        } else if (parsed.kind === 'invalid') {
            setText(typed);
            setError(true);
        } else {
            commitValue({ date: parsed.date, time: parsed.time });
        }
    }

    // --- The calendar and the time list: a popover, or a bottom sheet on a phone. ---

    const narrow = useMediaQuery('(max-width: 639px)');

    /** The layer opens or closes: a time that waited for a day is forgotten either way. */
    function onOpenChange(next: boolean): void {
        setPendingTime(null);
        setOpen(next);
    }

    /** A day was picked: it keeps the time already set (else 09:00) and waits for a time. */
    function pickDay(iso: string): void {
        const waiting = pendingTime;
        commitValue({ date: iso, time: waiting ?? current?.time ?? DEFAULT_TIME });
        if (waiting !== null) {
            // The time came first: the choice is complete.
            setOpen(false);
        }
    }

    function pickToday(): void {
        const now = new Date();
        pickDay(`${pad(now.getFullYear(), 4)}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`);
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

    /** The time the list marks: one picked this opening, else the committed one. */
    const selectedTime = pendingTime ?? current?.time ?? null;

    /**
     * The row the list scrolls to and the one tab stop in it: the selected time (the quarter
     * hour before an off-list one such as 14:07), else 08:00.
     */
    let anchorTime = SCROLL_DEFAULT;
    if (selectedTime !== null) {
        const [hours = 0, minutes = 0] = selectedTime.split(':').map(Number);
        anchorTime = `${pad(hours)}:${pad(minutes - (minutes % 15))}`;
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

    /** ↑ / ↓ walk the times, so the list costs one Tab rather than 96. */
    function onTimesKeydown(event: KeyboardEvent<HTMLDivElement>): void {
        if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
            return;
        }
        const row =
            event.target instanceof HTMLElement ? event.target.closest('[data-time]') : null;
        const next =
            event.key === 'ArrowDown' ? row?.nextElementSibling : row?.previousElementSibling;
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
            slotName="date-time-picker"
            keyboard="text"
            className={className}
            style={style}
            placeholder={labels.dateTimePlaceholder}
            mask={maskDateTyping}
            narrow={narrow}
            error={error}
            onCommit={commit}
            onClear={() => commitValue(null)}
            onOpened={onOpened}
        >
            <div className={cn('flex', narrow ? 'gap-3' : 'gap-2.5')}>
                <CalendarPanel
                    ref={panelRef}
                    large={narrow}
                    className={narrow ? 'min-w-0 flex-1' : undefined}
                    selected={current?.date ?? ''}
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
                                    className={cn(
                                        'hover:bg-primary/10 block w-full rounded-md py-1.25 text-center tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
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

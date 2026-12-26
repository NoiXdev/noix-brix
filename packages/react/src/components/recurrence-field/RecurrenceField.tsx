import {
    BREAKPOINTS,
    RECURRENCE_COUNT_MAX,
    RECURRENCE_FIELD_LABELS,
    RECURRENCE_INTERVAL_MAX,
    RECURRENCE_OCCURRENCE_LIMIT,
    describeRecurrence,
    expandRecurrence,
    followStart,
    formatLabel,
    formatRecurrence,
    formatRecurrenceDate,
    formatRecurrenceOccurrence,
    parseRecurrence,
    recurrenceExcludes,
    recurrenceMonthName,
    recurrenceOffStart,
    recurrencePositionWord,
    recurrencePresets,
    recurrenceStartChoices,
    recurrenceStartDate,
    recurrenceWeekdayName,
    recurrenceWithin,
    type RecurrenceEnd,
    type RecurrenceFrequency,
    type RecurrenceOccurrence,
    type RecurrencePosition,
    type RecurrenceRule,
    type Weekday,
    type WeekStart,
} from '@noix-dev/brix-core';
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ComponentPropsWithRef } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { useControllableState } from '../../lib/useControllableState';
import { Badge } from '../badge';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { Chip, ChipGroup } from '../chip';
import { DatePicker } from '../date-picker';
import { resolveWeekStart } from '../date-picker/CalendarPanel';
import { useDateDefaults } from '../date-picker/dateDefaults';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { LockIcon, TriangleAlertIcon } from '../icon';
import { Input } from '../input';
import { RadioGroup } from '../radio-group';
import { SegmentedChoice } from '../segmented-choice';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectSeparator,
    SelectField,
    SelectTrigger,
    SelectValue,
} from '../select';
import { Spinner } from '../spinner';
import {
    RECURRENCE_DATE,
    RECURRENCE_DATE_BADGE,
    RECURRENCE_DATE_EXCLUDED,
    RECURRENCE_DATE_ROW,
    RECURRENCE_DATES,
    RECURRENCE_DATES_COUNT,
    RECURRENCE_DATES_ERROR,
    RECURRENCE_DATES_ERROR_TEXT,
    RECURRENCE_DATES_HEAD,
    RECURRENCE_DATES_HEADING,
    RECURRENCE_DATES_LIST,
    RECURRENCE_DATES_MORE,
    RECURRENCE_DATES_PENDING,
    RECURRENCE_ERROR,
    RECURRENCE_KEPT,
    RECURRENCE_NOTE,
    RECURRENCE_PLACE,
    RECURRENCE_ROW,
    RECURRENCE_ROW_WORD,
    RECURRENCE_SUMMARY,
} from './recurrenceFieldClasses';
import {
    RECURRENCE_PREVIEW_ROWS,
    type RecurrenceBadge,
    type RecurrenceListedDate,
} from './preview';

export type RecurrenceFieldProps = Omit<
    ComponentPropsWithRef<'button'>,
    'value' | 'defaultValue' | 'children' | 'disabled'
> & {
    /** The rule's text; `''` is no repeat. Give it and the caller owns it. */
    value?: string;
    /** The rule the field starts with while it keeps its own. */
    defaultValue?: string;
    /** Called with the rule's text a preset, Apply or a moved start writes. */
    onValueChange?: (value: string) => void;
    /**
     * The event's start: `'YYYY-MM-DD'`, a wall date and time, or an instant. The presets, the
     * monthly choices, the first weekday, the warning and the last date's form follow from it.
     */
    start: string;
    /** The zone a start with a time is read in and the last date is written from. */
    timeZone?: string;
    /** The language of the weekday names and the dates. */
    locale?: string;
    /** The first weekday chip and the order of a sentence's weekdays; Monday when not given. */
    weekStart?: WeekStart;
    /** Lists the presets that follow from the start; `false` lists only none, the rule and Custom. */
    presets?: boolean;
    /** The frequencies the builder offers; every one when not given. A rule outside them is kept. */
    frequencies?: RecurrenceFrequency[];
    /** The ways a rule may end; every one when not given. A rule outside them is kept. */
    ends?: RecurrenceEnd['kind'][];
    /** Lists the dates the rule falls on under the field, each with a checkbox. */
    preview?: boolean;
    /**
     * The excluded dates (`EXDATE`), which unticking a date writes in the start's kind and its ISO
     * form (`'2027-01-26'`, `'2027-01-26T18:00'` or an instant), not iCalendar's. Give it and the
     * caller owns it.
     */
    exdates?: string[];
    /** The excluded dates the field starts with while it keeps its own. */
    defaultExdates?: string[];
    /** Called with the excluded dates when a date of the list is unticked or ticked again. */
    onExdatesChange?: (exdates: string[]) => void;
    /**
     * A badge at the end of a date's row, in a semantic tone, or `null` for none. Called for the
     * dates shown only: five, then every listed date once the rest is shown.
     */
    occurrenceBadge?: (occurrence: RecurrenceOccurrence) => RecurrenceBadge | null;
    /**
     * The dates to list, in order, from the caller's own service: given, the field expands
     * nothing. A date is excluded when `exdates` names it. Pass `[]` with `occurrencesPending`
     * while the first list is fetched. A new array shows the first five again.
     */
    occurrences?: readonly RecurrenceListedDate[];
    /** The caller stopped listing before the rule did: draws the limit line. */
    occurrencesLimited?: boolean;
    /** The caller is fetching new dates: the old ones stay, their boxes disabled. */
    occurrencesPending?: boolean;
    /**
     * The caller could not list the dates: the error line, with "Try again", whose press moves
     * the focus to the dates' group.
     */
    occurrencesError?: boolean;
    /** Called when "Try again" is pressed beside the line that says the dates could not be listed. */
    onOccurrencesRetry?: () => void;
    /**
     * Rewrites the rule when `start` moves (core's `followStart`); `false` leaves its text as it
     * is and writes nothing, for an event whose stored rule must keep its days.
     */
    followStart?: boolean;
    /** Greys the field out; nothing opens. */
    disabled?: boolean;
};

type EndKind = 'never' | 'after' | 'on';

/** The frequencies and ends in the builder's order. */
const FREQUENCIES: RecurrenceFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];
const END_KINDS = { never: 'never', count: 'after', until: 'on' } as const;
const NO_EXDATES: string[] = [];

const whole = (text: string, max: number): number | null => {
    const raw = text.trim();
    if (!/^\d+$/.test(raw)) return null;
    const number = Number(raw);
    return number >= 1 && number <= max ? number : null;
};

const POSITIONS: RecurrencePosition[] = [1, 2, 3, 4, -1];

/**
 * A field for the rule an event repeats by: a subset of the iCalendar repeat rule (RFC 5545, the
 * value of the `RRULE` property without its name), read, written and described by core's
 * `parseRecurrence`, `formatRecurrence` and `describeRecurrence`. Its value is the rule's text;
 * `''` is no repeat.
 *
 * THE FIELD is a select, composed from the select's parts: its trigger shows the rule's sentence,
 * and its list the presets that follow from `start` (no repeat, every day, every week on the
 * start's weekday, every month on its place in the month, every year on its date), the current
 * rule under them, checked, when it is none of them, and "Custom…", which opens the builder and
 * changes nothing. `presets={false}` lists only no repeat, the current rule and "Custom…".
 *
 * THE BUILDER is a dialog (the bottom sheet below `md`): the frequency, its interval, the
 * weekdays of a weekly rule (the start's pressed on a new rule, a warning when it is not), the
 * monthly choices (the start's day, or "On the [place] [weekday]", whose two selects are drawn
 * under the option while it is chosen and open on the start's own place and weekday), the yearly
 * choices (the start's date, with its note, or the same place with a third select, the month),
 * how it ends (never,
 * after a number of times, on a last date no earlier than the start), and the sentence, said
 * politely once the edits pause for 700 ms. Apply writes the rule and closes; Cancel and Escape
 * drop the draft; Apply is disabled while the draft is refused. The focus returns to the trigger.
 * The place's selects are a group named by the option's sentence ("On the last Friday"), each
 * select by its own name; the weekday select ends with the working day, "Weekday (Monday to
 * Friday)", after a separator, at any place. A place the start is not on draws the weekly row's
 * warning, joined to the group's description: RFC 5545 still counts the start as the first time.
 *
 * LIMITS: `frequencies` and `ends` narrow what the builder offers and which presets are listed.
 * A choice left with one option is not drawn at all (the sentence still says it), and the builder
 * opens on the first allowed frequency (weekly when it is allowed) and end (never when it is). The
 * focus then starts where the dialog puts it, since no frequency is drawn to start on.
 *
 * A RULE THE FIELD CANNOT EDIT is shown as its text in the monospace face, with a note joined to
 * the trigger's description, and kept: never rewritten, unless the person replaces it by a preset
 * or by the builder, which then opens on the start's defaults. A rule outside `frequencies` or
 * `ends` is shown and kept the same way, never rewritten to fit them.
 *
 * THE DATES (`preview`): under the field, a group named "Dates" listing the dates the rule falls
 * on (core's `expandRecurrence`, from `start` in `timeZone`), the first five and a button that
 * shows the rest, up to 100 with a line saying the list stops there. Each date has a checkbox
 * named by the date; unticking one writes it into `exdates` (`onExdatesChange`) in the start's
 * kind, in the ISO forms `start` takes rather than iCalendar's: `'2027-01-26'` for a day,
 * `'2027-01-26T18:00'` for a wall date and time, `'2027-01-26T17:00:00.000Z'` for an instant (a
 * caller writing an `EXDATE` line converts them). Ticking it again takes out every entry that names
 * it, in those forms or iCalendar's. An excluded date is struck through. `occurrenceBadge` gives a
 * date a badge at the row's end, in a semantic tone, and is called for the dates shown and no
 * others: five, then every listed date (up to 100) once the rest is shown. Nothing is listed for no repeat, a
 * rule the field keeps as text (one outside `frequencies` or `ends` included), or a start that
 * cannot be read.
 *
 * THE CALLER'S DATES (`occurrences`): given, the list shows those dates, in their order, and the
 * field expands nothing, also for a rule it keeps as text (never for no repeat). A date is
 * excluded when `exdates` names it, as for the field's own, so the caller lists its excluded dates
 * too; its `badge` is drawn, and `occurrenceBadge` is asked only for a date that gives none
 * (`undefined`). `occurrencesLimited` draws the line saying the list stops there. While
 * `occurrencesPending`, the old dates stay at full ink with their boxes disabled, the count's place
 * says "Updating the dates…" beside a spinner and the group is `aria-busy`, so no date of the old
 * rule is excluded against a new one. `occurrencesError` draws "The dates could not be listed."
 * with "Try again", which calls `onOccurrencesRetry`, in the list's place; pending wins over it, so
 * a retry shows the waiting look. Neither line is live: the caller's own status says the change. A
 * press on "Try again" moves the focus to the group (`tabIndex={-1}`), since the button goes, and
 * the group says why while it is `aria-busy`. Pass `[]` with `occurrencesPending` while the first
 * list is fetched, for the waiting look; left `undefined`, the field lists its own dates. A new
 * `occurrences` array shows the first five again, as a new list.
 *
 * A MOVED START: when `start` changes on its own, the parts of the rule that came from the old
 * start follow the new one, and the field writes the rewritten rule (core's `followStart`). It
 * does so from a prop change, which a form does not do itself: never on the first render, never
 * when the value changes in the same render as the start, and never for a kept rule or a part the
 * person chose differently. `followStart={false}` turns it off, for an event that already has a
 * stored rule: a moved start then leaves the rule's text as it is and writes nothing, while the
 * sentence, the dates and the off-start warning still read the rule from the new start.
 *
 * `className` and `style` land on the root; every other prop (`id`, `aria-*`, handlers) on the
 * trigger, so `{...field.attrs}` from a `FormField` reaches it. Wording is the label contract's
 * (`recurrence*`, with `cancel`); the language of the weekday names and the dates is `locale`,
 * else the provided language, else the document's, else the runtime's.
 */
export function RecurrenceField({
    value,
    defaultValue = '',
    onValueChange,
    start,
    timeZone,
    locale: localeProp,
    weekStart,
    presets = true,
    frequencies,
    ends,
    preview = false,
    exdates,
    defaultExdates = NO_EXDATES,
    onExdatesChange,
    occurrenceBadge,
    occurrences: listedDates,
    occurrencesLimited = false,
    occurrencesPending = false,
    occurrencesError = false,
    onOccurrencesRetry,
    followStart: follow = true,
    disabled = false,
    className,
    style,
    ref,
    ...rest
}: RecurrenceFieldProps) {
    const labels = useFamilyLabels(RECURRENCE_FIELD_LABELS);
    const keptNoteId = useId();
    const onId = useId();
    const summaryId = useId();
    const noDayId = useId();
    const offStartId = useId();
    const shortMonthId = useId();

    const [current, setCurrent] = useControllableState<string>({
        value,
        defaultValue,
        onChange: onValueChange,
        latch: true,
    });
    const text = current ?? '';

    const provided = useUiLanguage();
    const locale =
        localeProp ||
        provided ||
        (typeof document !== 'undefined' ? document.documentElement.lang : '') ||
        new Intl.DateTimeFormat().resolvedOptions().locale;
    // The week start the date fields take: the prop, else the date defaults, else Monday.
    const defaults = useDateDefaults();
    const firstWeekday = resolveWeekStart(weekStart ?? defaults.weekStart ?? 'mon', locale);
    const startOptions = { start, timeZone };
    const startDate = recurrenceStartDate(start, { timeZone });

    const reading = parseRecurrence(text, startOptions);
    const limits = { frequencies, ends };
    /** The rule the field edits: read, and within the limits. */
    const editable =
        reading.kind === 'rule' && recurrenceWithin(reading.rule, limits) ? reading.rule : null;
    const isKept = reading.kind !== 'none' && editable === null;

    const sentenceOf = (rule: RecurrenceRule): string =>
        describeRecurrence(rule, { ...startOptions, locale, labels, weekStart: firstWeekday });

    const normalised = (rule: string): string | null => {
        const read = parseRecurrence(rule, startOptions);
        return read.kind === 'rule'
            ? formatRecurrence(read.rule, { ...startOptions, weekStart: firstWeekday })
            : null;
    };

    const presetRows = presets
        ? recurrencePresets(start, { timeZone }).filter((preset) => {
              if (preset.id === 'none') return false;
              const read = parseRecurrence(preset.text, startOptions);
              return read.kind === 'rule' && recurrenceWithin(read.rule, limits);
          })
        : [];

    const presetSentence = (rule: string): string => {
        const read = parseRecurrence(rule, startOptions);
        return read.kind === 'rule' ? sentenceOf(read.rule) : rule;
    };

    let chosen = 'none';
    if (reading.kind !== 'none') {
        const own = normalised(text);
        chosen = presetRows.find((row) => own !== null && row.text === own)?.id ?? 'current';
    }

    const shown =
        reading.kind === 'none'
            ? labels.recurrenceNone
            : reading.kind === 'kept'
              ? reading.text
              : editable
                ? sentenceOf(reading.rule)
                : text;

    const describedBy =
        [rest['aria-describedby'], isKept ? keptNoteId : undefined].filter(Boolean).join(' ') ||
        undefined;

    // --- A moved start (decision 7). ---

    const seen = useRef({ start, text });
    useEffect(() => {
        const before = seen.current;
        seen.current = { start, text };
        if (!follow || before.start === start || before.text !== text) return;
        // A rule outside the limits is kept as given, as a rule the field cannot read is.
        const read = parseRecurrence(text, { start: before.start, timeZone });
        if (read.kind === 'rule' && !recurrenceWithin(read.rule, { frequencies, ends })) return;
        const next = followStart(text, before.start, start, { timeZone, weekStart: firstWeekday });
        if (next !== text) setCurrent(next);
    }, [start, text, timeZone, firstWeekday, setCurrent, frequencies, ends, follow]);

    // --- The builder. ---

    const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.md - 1}px)`);
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement | null>(null);

    const [frequency, setFrequency] = useState<RecurrenceFrequency>('weekly');
    const [interval, setIntervalText] = useState('1');
    const [weekdays, setWeekdays] = useState<Weekday[]>([]);
    const [monthlyKind, setMonthlyKind] = useState('day');
    const [yearlyKind, setYearlyKind] = useState('date');
    const [place, setPlace] = useState<RecurrencePosition>(1);
    const [placeWeekday, setPlaceWeekday] = useState<Weekday | 'workday'>(1);
    const [placeMonth, setPlaceMonth] = useState(1);
    const [endKind, setEndKind] = useState<EndKind>('never');
    const [count, setCount] = useState('1');
    const [until, setUntil] = useState('');
    const [weekStartRead, setWeekStartRead] = useState<Weekday | undefined>(undefined);
    // Which change of the sentence the live region last said: a change clears it at once.
    const [announced, setAnnounced] = useState(-1);
    const opening = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
    useEffect(() => () => clearTimeout(opening.current), []);

    const choices = recurrenceStartChoices(start, { timeZone });

    function startWeekdays(): Weekday[] {
        return startDate ? [new Date(`${startDate}T00:00:00Z`).getUTCDay() as Weekday] : [];
    }

    const allowedFrequencies =
        frequencies && frequencies.length > 0
            ? FREQUENCIES.filter((entry) => frequencies.includes(entry))
            : FREQUENCIES;
    const allowedEnds = (['never', 'count', 'until'] as const)
        .filter((kind) => !ends || ends.length === 0 || ends.includes(kind))
        .map((kind) => END_KINDS[kind]);

    function openBuilder(): void {
        if (disabled) return;
        const rule = editable;
        setFrequency(
            rule?.frequency ??
                (allowedFrequencies.includes('weekly') ? 'weekly' : allowedFrequencies[0]!),
        );
        setIntervalText(String(rule?.interval ?? 1));
        setWeekdays(rule?.weekdays ? [...rule.weekdays] : startWeekdays());
        // The place opens on the rule's, else on the start's own place and weekday.
        const own = choices[1];
        const held = rule?.monthly?.kind === 'position' ? rule.monthly : rule?.yearly;
        setMonthlyKind(rule?.monthly?.kind === 'position' ? 'place' : 'day');
        setYearlyKind(rule?.yearly ? 'place' : 'date');
        setPlace(held?.position ?? (own?.kind === 'position' ? own.position : 1));
        setPlaceWeekday(held?.weekday ?? (own?.kind === 'position' ? own.weekday : 1));
        setPlaceMonth(rule?.yearly?.month ?? (startDate ? Number(startDate.slice(5, 7)) : 1));
        const end = rule?.end;
        setEndKind(
            end ? END_KINDS[end.kind] : allowedEnds.includes('never') ? 'never' : allowedEnds[0]!,
        );
        setCount(String(end?.kind === 'count' ? end.count : 1));
        setUntil(end?.kind === 'until' ? end.date : '');
        setWeekStartRead(rule?.weekStart);
        setOpen(true);
    }

    function choose(next: string): void {
        if (next === 'custom') {
            // The list closes and gives the focus back to the trigger first; the dialog opens after.
            clearTimeout(opening.current);
            opening.current = setTimeout(openBuilder, 0);
            return;
        }
        if (next === 'current' || next === chosen) return;
        if (next === 'none') return setCurrent('');
        const preset = presetRows.find((row) => row.id === next);
        if (preset) setCurrent(preset.text);
    }

    const intervalValue = whole(interval, RECURRENCE_INTERVAL_MAX);
    const countValue = whole(count, RECURRENCE_COUNT_MAX);
    const noDay = frequency === 'weekly' && weekdays.length === 0;
    const untilBefore = endKind === 'on' && until !== '' && startDate !== null && until < startDate;

    /** What the draft falls on, whatever its interval and end say: the off-start note reads it. */
    const pattern: RecurrenceRule = { frequency, interval: 1, end: { kind: 'never' } };
    if (frequency === 'weekly') pattern.weekdays = [...weekdays];
    if (frequency === 'monthly' && startDate) {
        pattern.monthly =
            monthlyKind === 'place'
                ? { kind: 'position', position: place, weekday: placeWeekday }
                : { kind: 'day', day: Number(startDate.slice(8, 10)) };
    }
    if (frequency === 'yearly' && startDate && yearlyKind === 'place') {
        pattern.yearly = { month: placeMonth, position: place, weekday: placeWeekday };
    }

    let draft: RecurrenceRule | null = null;
    if (intervalValue !== null && !noDay) {
        let end: RecurrenceEnd | null = { kind: 'never' };
        if (endKind === 'after') {
            end = countValue === null ? null : { kind: 'count', count: countValue };
        } else if (endKind === 'on') {
            end = until === '' || untilBefore ? null : { kind: 'until', date: until };
        }
        if (end) {
            draft = { ...pattern, interval: intervalValue, end };
            if (weekStartRead !== undefined) draft.weekStart = weekStartRead;
        }
    }

    const draftSentence = draft ? sentenceOf(draft) : null;
    const wholeError = (max: number) => formatLabel(labels.recurrenceErrorWhole, { max });
    const intervalError = intervalValue === null ? wholeError(RECURRENCE_INTERVAL_MAX) : undefined;
    const countError =
        endKind === 'after' && countValue === null ? wholeError(RECURRENCE_COUNT_MAX) : undefined;
    const longStart = startDate ? formatRecurrenceDate(startDate, { locale }) : '';
    const untilError = untilBefore
        ? formatLabel(labels.recurrenceErrorUntil, { date: longStart })
        : undefined;
    const offStart = !noDay && recurrenceOffStart(pattern, start, { timeZone });
    const offStartText = formatLabel(labels.recurrenceOffStart, { date: longStart });
    const shortMonth =
        frequency === 'monthly' && pattern.monthly?.kind === 'day' && pattern.monthly.day > 28
            ? formatLabel(labels.recurrenceSkipsShort, { day: pattern.monthly.day })
            : null;
    const refusal =
        intervalError ??
        (noDay ? labels.recurrenceErrorNoDay : undefined) ??
        countError ??
        untilError;

    const spoken = draftSentence ?? refusal ?? '';
    // Every change of the sentence while the builder is open is an edit, and counts; the one that
    // comes with opening is not, since that sentence is on the screen already (page C8).
    const [heard, setHeard] = useState({ spoken, open, change: 0, edited: false });
    if (heard.spoken !== spoken || heard.open !== open) {
        const opened = open && !heard.open;
        setHeard({
            spoken,
            open,
            change: heard.change + 1,
            edited: open && !opened && (heard.edited || heard.spoken !== spoken),
        });
    }
    useEffect(() => {
        if (!open || !heard.edited) return undefined;
        const pause = setTimeout(() => setAnnounced(heard.change), 700);
        return () => clearTimeout(pause);
    }, [open, heard.change, heard.edited]);
    const announcement = open && heard.edited && announced === heard.change ? spoken : '';

    function apply(): void {
        if (!draft) return;
        setCurrent(formatRecurrence(draft, { ...startOptions, weekStart: firstWeekday }));
        setOpen(false);
    }

    // The focus starts on the checked frequency (page C8), not on the close button.
    function focusFrequency(event: Event): void {
        const panel = event.target;
        if (!(panel instanceof HTMLElement)) return;
        const checked = panel.querySelector<HTMLElement>(
            '[data-slot="recurrence-field-frequency"] [role="radio"][aria-checked="true"]',
        );
        if (!checked) return;
        event.preventDefault();
        checked.focus();
    }

    function returnFocus(event: Event): void {
        event.preventDefault();
        trigger.current?.focus();
    }

    function setTrigger(element: HTMLButtonElement | null): void {
        trigger.current = element;
        if (typeof ref === 'function') ref(element);
        else if (ref) ref.current = element;
    }

    const frequencyOptions = [
        { value: 'daily' as const, label: labels.recurrenceFrequencyDaily },
        { value: 'weekly' as const, label: labels.recurrenceFrequencyWeekly },
        { value: 'monthly' as const, label: labels.recurrenceFrequencyMonthly },
        { value: 'yearly' as const, label: labels.recurrenceFrequencyYearly },
    ].filter((option) => allowedFrequencies.includes(option.value));

    const intervalLabel = {
        daily: labels.recurrenceIntervalDays,
        weekly: labels.recurrenceIntervalWeeks,
        monthly: labels.recurrenceIntervalMonths,
        yearly: labels.recurrenceIntervalYears,
    }[frequency];

    const endOptions = [
        { value: 'never' as const, label: labels.recurrenceEndNever },
        { value: 'after' as const, label: labels.recurrenceEndAfter },
        { value: 'on' as const, label: labels.recurrenceEndOn },
    ].filter((option) => allowedEnds.includes(option.value));

    /** The seven days, from the week's first, by their short names, named by their long ones. */
    const weekdayChips = Array.from({ length: 7 }, (_, index) => {
        const day = ((firstWeekday + index) % 7) as Weekday;
        return {
            value: day,
            label: recurrenceWeekdayName(day, { locale, width: 'short' }),
            name: recurrenceWeekdayName(day, { locale }),
        };
    });

    function toggleWeekday(day: Weekday, pressed: boolean): void {
        setWeekdays((previous) => {
            const others = previous.filter((entry) => entry !== day);
            return pressed ? [...others, day] : others;
        });
    }

    /** A place's weekday as the options and the sentence name it. */
    const placeWeekdayName = (day: Weekday | 'workday'): string =>
        day === 'workday' ? labels.recurrenceWorkday : recurrenceWeekdayName(day, { locale });
    const placeSentence = formatLabel(labels.recurrenceChoicePosition, {
        position: recurrencePositionWord(place, labels),
        weekday: placeWeekdayName(placeWeekday),
    });
    const yearlyPlaceSentence = formatLabel(labels.recurrenceChoicePositionOfMonth, {
        position: recurrencePositionWord(place, labels),
        weekday: placeWeekdayName(placeWeekday),
        month: recurrenceMonthName(placeMonth, { locale }),
    });
    const monthlyOptions = startDate
        ? [
              {
                  value: 'day',
                  label: formatLabel(labels.recurrenceChoiceMonthDay, {
                      day: Number(startDate.slice(8, 10)),
                  }),
              },
              { value: 'place', label: placeSentence },
          ]
        : [];
    const yearlyOptions = startDate
        ? [
              {
                  value: 'date',
                  label: formatLabel(labels.recurrenceChoiceDate, {
                      date: formatRecurrenceDate(startDate, { locale, year: false }),
                  }),
              },
              { value: 'place', label: yearlyPlaceSentence },
          ]
        : [];
    const onStartDate = yearlyKind !== 'place';
    const placeOptions = POSITIONS.map((position) => ({
        value: String(position),
        label: recurrencePositionWord(position, labels),
    }));
    /** The seven days from the week's first, by their long names; the working day follows apart. */
    const placeWeekdayOptions = Array.from({ length: 7 }, (_, index) => {
        const day = ((firstWeekday + index) % 7) as Weekday;
        return { value: String(day), label: recurrenceWeekdayName(day, { locale }) };
    });
    const monthOptions = Array.from({ length: 12 }, (_, index) => ({
        value: String(index + 1),
        label: recurrenceMonthName(index + 1, { locale }),
    }));
    const placeDescribedBy = offStart ? offStartId : undefined;
    const choosePlace = (next: string) => setPlace(Number(next) as RecurrencePosition);
    const choosePlaceWeekday = (next: string) =>
        setPlaceWeekday(next === 'workday' ? 'workday' : (Number(next) as Weekday));
    const choosePlaceMonth = (next: string) => setPlaceMonth(Number(next));

    const yearlyNote = formatLabel(labels.recurrenceYearlyNote, {
        date: startDate ? formatRecurrenceDate(startDate, { locale, year: false }) : '',
    });

    // --- The dates (`preview`). ---

    const [excluded, setExcluded] = useControllableState<string[]>({
        value: exdates,
        defaultValue: defaultExdates,
        onChange: onExdatesChange,
        latch: true,
    });
    const datesId = useId();
    const datesCountId = useId();
    const [showAll, setShowAll] = useState(false);
    // A new list from the caller is a new list: its first five are shown again.
    const [seenList, setSeenList] = useState(listedDates);
    if (seenList !== listedDates) {
        setSeenList(listedDates);
        setShowAll(false);
    }
    const root = useRef<HTMLDivElement | null>(null);
    const focusAfterMore = useRef(false);
    useEffect(() => {
        if (!showAll || !focusAfterMore.current) return;
        focusAfterMore.current = false;
        root.current
            ?.querySelector<HTMLElement>(`[id="${datesId}-${RECURRENCE_PREVIEW_ROWS}"]`)
            ?.focus();
    }, [showAll, datesId]);
    // "Try again" goes once the caller fetches, so its press moves the focus to the group.
    const [retries, setRetries] = useState(0);
    useLayoutEffect(() => {
        if (retries === 0) return;
        root.current?.querySelector<HTMLElement>('[data-slot="recurrence-field-dates"]')?.focus();
    }, [retries]);

    function retryDates(): void {
        onOccurrencesRetry?.();
        setRetries((count) => count + 1);
    }

    // A rule the field keeps as text, one outside the limits included, lists nothing of its own.
    const expandable =
        preview && listedDates === undefined && editable !== null && startDate !== null;
    const expansion = useMemo(
        () =>
            expandable && editable !== null
                ? expandRecurrence(editable, {
                      start,
                      timeZone,
                      exdates: excluded ?? [],
                      limit: RECURRENCE_OCCURRENCE_LIMIT,
                  })
                : null,
        // The rule is read from `text` and `start`; a new reading each render is the same rule.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [expandable, text, start, timeZone, excluded],
    );
    /** Whether the caller lists the dates: given `occurrences`, for any rule but no repeat. */
    const callerListed = preview && listedDates !== undefined && reading.kind !== 'none';
    /** A caller's date as the field lists its own, excluded when an excluded date names it. */
    const listedOccurrence = (date: RecurrenceListedDate): RecurrenceOccurrence => {
        const occurrence: RecurrenceOccurrence = {
            date: date.date,
            value: date.value,
            excluded: false,
        };
        if (date.time !== undefined) occurrence.time = date.time;
        if (date.instant !== undefined) occurrence.instant = date.instant;
        occurrence.excluded = (excluded ?? []).some((entry) =>
            recurrenceExcludes(entry, occurrence),
        );
        return occurrence;
    };
    const listed: { occurrence: RecurrenceOccurrence; badge?: RecurrenceBadge | null }[] =
        callerListed
            ? listedDates!.map((date) => ({
                  occurrence: listedOccurrence(date),
                  badge: date.badge,
              }))
            : (expansion?.occurrences ?? []).map((occurrence) => ({ occurrence }));
    const occurrences = listed.map((row) => row.occurrence);
    const datesPending = callerListed && occurrencesPending;
    const datesFailed = callerListed && occurrencesError && !occurrencesPending;
    const datesShown = occurrences.length > 0 || datesPending || datesFailed;
    // Only the rows on the screen are worded and badged, so `occurrenceBadge` is asked about the
    // shown dates only: five, then every listed date once the rest is shown. A caller's own badge,
    // `null` included, wins.
    const shownRows = datesFailed
        ? []
        : (showAll ? listed : listed.slice(0, RECURRENCE_PREVIEW_ROWS)).map(
              ({ occurrence, badge }, index) => ({
                  occurrence,
                  key: occurrence.value,
                  id: `${datesId}-${index}`,
                  text: formatRecurrenceOccurrence(occurrence, { locale }),
                  badge: badge !== undefined ? badge : (occurrenceBadge?.(occurrence) ?? null),
              }),
          );
    const hiddenCount = datesFailed ? 0 : occurrences.length - shownRows.length;
    const datesCount = formatLabel(labels.recurrenceDatesKept, {
        kept: occurrences.filter((occurrence) => !occurrence.excluded).length,
        count: occurrences.length,
    });
    const datesLimit =
        !datesFailed && (callerListed ? occurrencesLimited : expansion?.stopped === 'limit')
            ? formatLabel(labels.recurrenceDatesLimit, { count: occurrences.length })
            : null;

    /** Shows the rest, and moves the focus to the first date it shows, since the button goes. */
    function showMore(): void {
        focusAfterMore.current = true;
        setShowAll(true);
    }

    function keepDate(occurrence: RecurrenceOccurrence, kept: boolean): void {
        const others = (excluded ?? []).filter((entry) => !recurrenceExcludes(entry, occurrence));
        setExcluded(kept ? others : [...others, occurrence.value]);
    }

    const weekdaysDescribedBy =
        [noDay ? noDayId : undefined, offStart ? offStartId : undefined]
            .filter(Boolean)
            .join(' ') || undefined;

    return (
        <div
            ref={root}
            data-slot="recurrence-field"
            data-kept={isKept ? '' : undefined}
            className={cn('grid grid-cols-[minmax(0,1fr)] gap-1.5', className)}
            style={style}
        >
            <Select value={chosen} disabled={disabled} onValueChange={choose}>
                <SelectTrigger
                    {...rest}
                    ref={setTrigger}
                    aria-describedby={describedBy}
                    className="w-full"
                >
                    <SelectValue>
                        {isKept ? <span className={RECURRENCE_KEPT}>{shown}</span> : shown}
                    </SelectValue>
                </SelectTrigger>
                <SelectContent>
                    <SelectItem value="none">{labels.recurrenceNone}</SelectItem>
                    {presetRows.map((row) => (
                        <SelectItem key={row.id} value={row.id}>
                            {presetSentence(row.text)}
                        </SelectItem>
                    ))}
                    {chosen === 'current' ? (
                        <SelectItem value="current">
                            {isKept ? <span className={RECURRENCE_KEPT}>{shown}</span> : shown}
                        </SelectItem>
                    ) : null}
                    <SelectSeparator />
                    <SelectItem value="custom">{labels.recurrenceCustom}</SelectItem>
                </SelectContent>
            </Select>
            {isKept ? (
                <p
                    id={keptNoteId}
                    data-slot="recurrence-field-kept-note"
                    className={RECURRENCE_NOTE}
                >
                    <LockIcon aria-hidden="true" />
                    <span>{labels.recurrenceKept}</span>
                </p>
            ) : null}

            {datesShown ? (
                <div
                    role="group"
                    aria-labelledby={datesId}
                    aria-describedby={datesFailed ? undefined : datesCountId}
                    aria-busy={datesPending ? 'true' : undefined}
                    tabIndex={-1}
                    data-slot="recurrence-field-dates"
                    className={RECURRENCE_DATES}
                >
                    <div className={RECURRENCE_DATES_HEAD}>
                        <span id={datesId} className={RECURRENCE_DATES_HEADING}>
                            {labels.recurrenceDates}
                        </span>
                        {datesPending ? (
                            <span
                                id={datesCountId}
                                data-slot="recurrence-field-dates-pending"
                                className={cn(RECURRENCE_DATES_COUNT, RECURRENCE_DATES_PENDING)}
                            >
                                <Spinner size="sm" />
                                <span>{labels.recurrenceDatesUpdating}</span>
                            </span>
                        ) : !datesFailed ? (
                            <span id={datesCountId} className={RECURRENCE_DATES_COUNT}>
                                {datesCount}
                            </span>
                        ) : null}
                    </div>
                    {datesFailed ? (
                        <p
                            data-slot="recurrence-field-dates-error"
                            className={RECURRENCE_DATES_ERROR}
                        >
                            <span className={RECURRENCE_DATES_ERROR_TEXT}>
                                {labels.recurrenceDatesFailed}
                            </span>
                            <button
                                type="button"
                                data-slot="recurrence-field-dates-retry"
                                className={RECURRENCE_DATES_MORE}
                                onClick={retryDates}
                            >
                                {labels.recurrenceDatesRetry}
                            </button>
                        </p>
                    ) : null}
                    {shownRows.length > 0 ? (
                        <ul className={RECURRENCE_DATES_LIST}>
                            {shownRows.map((row) => (
                                <li
                                    key={row.key}
                                    data-slot="recurrence-field-date"
                                    data-excluded={row.occurrence.excluded ? '' : undefined}
                                    className={RECURRENCE_DATE_ROW}
                                >
                                    <Checkbox
                                        id={row.id}
                                        value={!row.occurrence.excluded}
                                        disabled={disabled || datesPending}
                                        onValueChange={(kept) => keepDate(row.occurrence, kept)}
                                    />
                                    <label
                                        htmlFor={row.id}
                                        className={cn(
                                            RECURRENCE_DATE,
                                            row.occurrence.excluded && RECURRENCE_DATE_EXCLUDED,
                                        )}
                                    >
                                        {row.text}
                                    </label>
                                    {row.badge ? (
                                        <Badge
                                            tone={row.badge.tone}
                                            className={RECURRENCE_DATE_BADGE}
                                        >
                                            {row.badge.label}
                                        </Badge>
                                    ) : null}
                                </li>
                            ))}
                        </ul>
                    ) : null}
                    {hiddenCount > 0 ? (
                        <button
                            type="button"
                            data-slot="recurrence-field-dates-more"
                            className={RECURRENCE_DATES_MORE}
                            onClick={showMore}
                        >
                            {formatLabel(labels.recurrenceDatesShowMore, { count: hiddenCount })}
                        </button>
                    ) : null}
                    {datesLimit ? (
                        <p data-slot="recurrence-field-dates-limit" className={RECURRENCE_NOTE}>
                            {datesLimit}
                        </p>
                    ) : null}
                </div>
            ) : null}

            <Dialog
                open={open}
                onOpenChange={setOpen}
                title={labels.recurrenceBuilderTitle}
                size="md"
                sheet={narrow}
                onOpenAutoFocus={focusFrequency}
                onCloseAutoFocus={returnFocus}
                footer={
                    <>
                        <Button type="button" variant="outline" onClick={() => setOpen(false)}>
                            {labels.cancel}
                        </Button>
                        <Button
                            type="button"
                            data-testid="recurrence-field-apply"
                            disabled={!draft}
                            onClick={apply}
                        >
                            {labels.recurrenceApply}
                        </Button>
                    </>
                }
            >
                <div data-slot="recurrence-field-builder" className="grid gap-4">
                    {frequencyOptions.length > 1 ? (
                        <div data-slot="recurrence-field-frequency">
                            <SegmentedChoice
                                value={frequency}
                                options={frequencyOptions}
                                groupLabel={labels.recurrenceFrequency}
                                testidPrefix="recurrence-frequency"
                                onValueChange={setFrequency}
                            />
                        </div>
                    ) : null}

                    <div data-slot="recurrence-field-interval">
                        <FormField label={intervalLabel} error={intervalError}>
                            {({ attrs: field }) => (
                                <Input
                                    {...field}
                                    value={interval}
                                    onValueChange={setIntervalText}
                                    type="number"
                                    inputMode="numeric"
                                    min="1"
                                    max={RECURRENCE_INTERVAL_MAX}
                                    className="w-20"
                                />
                            )}
                        </FormField>
                    </div>

                    {frequency === 'weekly' ? (
                        <div data-slot="recurrence-field-weekdays" className="grid gap-1.5">
                            <div className={RECURRENCE_ROW}>
                                <span id={onId} className={RECURRENCE_ROW_WORD}>
                                    {labels.recurrenceOn}
                                </span>
                                <ChipGroup
                                    aria-labelledby={onId}
                                    aria-describedby={weekdaysDescribedBy}
                                >
                                    {weekdayChips.map((chip) => (
                                        <Chip
                                            key={chip.value}
                                            kind="toggle"
                                            label={chip.label}
                                            aria-label={chip.name}
                                            pressed={weekdays.includes(chip.value)}
                                            data-weekday={chip.value}
                                            onPressedChange={(pressed) =>
                                                toggleWeekday(chip.value, pressed)
                                            }
                                        />
                                    ))}
                                </ChipGroup>
                            </div>
                            {noDay ? (
                                <p
                                    id={noDayId}
                                    data-slot="recurrence-field-error"
                                    className={RECURRENCE_ERROR}
                                >
                                    {labels.recurrenceErrorNoDay}
                                </p>
                            ) : null}
                            {offStart ? (
                                <p
                                    id={offStartId}
                                    data-slot="recurrence-field-note"
                                    className={RECURRENCE_NOTE}
                                >
                                    <TriangleAlertIcon
                                        aria-hidden="true"
                                        className="text-warning"
                                    />
                                    <span>{offStartText}</span>
                                </p>
                            ) : null}
                        </div>
                    ) : null}

                    {frequency === 'monthly' && monthlyOptions.length > 0 ? (
                        <div data-slot="recurrence-field-monthly" className="grid gap-1.5">
                            <div className={cn(RECURRENCE_ROW, 'items-start')}>
                                <span id={`${onId}-monthly`} className={RECURRENCE_ROW_WORD}>
                                    {labels.recurrenceOn}
                                </span>
                                <div>
                                    <RadioGroup
                                        value={monthlyKind}
                                        options={monthlyOptions}
                                        aria-labelledby={`${onId}-monthly`}
                                        aria-describedby={shortMonth ? shortMonthId : undefined}
                                        onValueChange={setMonthlyKind}
                                    />
                                    {monthlyKind === 'place' ? (
                                        <div
                                            role="group"
                                            aria-label={placeSentence}
                                            aria-describedby={placeDescribedBy}
                                            data-slot="recurrence-field-place"
                                            className={RECURRENCE_PLACE}
                                        >
                                            <SelectField
                                                value={String(place)}
                                                options={placeOptions}
                                                aria-label={labels.recurrencePlace}
                                                className="w-auto"
                                                onValueChange={choosePlace}
                                            />
                                            <Select
                                                value={String(placeWeekday)}
                                                onValueChange={choosePlaceWeekday}
                                            >
                                                <SelectTrigger
                                                    aria-label={labels.recurrenceWeekday}
                                                    className="w-auto"
                                                >
                                                    <SelectValue />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {placeWeekdayOptions.map((option) => (
                                                        <SelectItem
                                                            key={option.value}
                                                            value={option.value}
                                                        >
                                                            {option.label}
                                                        </SelectItem>
                                                    ))}
                                                    <SelectSeparator />
                                                    <SelectItem value="workday">
                                                        {labels.recurrenceWorkdayChoice}
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    ) : null}
                                </div>
                            </div>
                            {shortMonth ? (
                                <p
                                    id={shortMonthId}
                                    data-slot="recurrence-field-note"
                                    className={RECURRENCE_NOTE}
                                >
                                    {shortMonth}
                                </p>
                            ) : null}
                            {offStart ? (
                                <p
                                    id={offStartId}
                                    data-slot="recurrence-field-note"
                                    className={RECURRENCE_NOTE}
                                >
                                    <TriangleAlertIcon
                                        aria-hidden="true"
                                        className="text-warning"
                                    />
                                    <span>{offStartText}</span>
                                </p>
                            ) : null}
                        </div>
                    ) : null}

                    {frequency === 'yearly' ? (
                        <div data-slot="recurrence-field-yearly" className="grid gap-1.5">
                            {yearlyOptions.length > 0 ? (
                                <div className={cn(RECURRENCE_ROW, 'items-start')}>
                                    <span id={`${onId}-yearly`} className={RECURRENCE_ROW_WORD}>
                                        {labels.recurrenceOn}
                                    </span>
                                    <div>
                                        <RadioGroup
                                            value={yearlyKind}
                                            options={yearlyOptions}
                                            aria-labelledby={`${onId}-yearly`}
                                            onValueChange={setYearlyKind}
                                        />
                                        {yearlyKind === 'place' ? (
                                            <div
                                                role="group"
                                                aria-label={yearlyPlaceSentence}
                                                aria-describedby={placeDescribedBy}
                                                data-slot="recurrence-field-place"
                                                className={RECURRENCE_PLACE}
                                            >
                                                <SelectField
                                                    value={String(place)}
                                                    options={placeOptions}
                                                    aria-label={labels.recurrencePlace}
                                                    className="w-auto"
                                                    onValueChange={choosePlace}
                                                />
                                                <Select
                                                    value={String(placeWeekday)}
                                                    onValueChange={choosePlaceWeekday}
                                                >
                                                    <SelectTrigger
                                                        aria-label={labels.recurrenceWeekday}
                                                        className="w-auto"
                                                    >
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {placeWeekdayOptions.map((option) => (
                                                            <SelectItem
                                                                key={option.value}
                                                                value={option.value}
                                                            >
                                                                {option.label}
                                                            </SelectItem>
                                                        ))}
                                                        <SelectSeparator />
                                                        <SelectItem value="workday">
                                                            {labels.recurrenceWorkdayChoice}
                                                        </SelectItem>
                                                    </SelectContent>
                                                </Select>
                                                <span aria-hidden="true">
                                                    {labels.recurrenceMonthOf}
                                                </span>
                                                <SelectField
                                                    value={String(placeMonth)}
                                                    options={monthOptions}
                                                    aria-label={labels.recurrenceMonth}
                                                    className="w-auto"
                                                    onValueChange={choosePlaceMonth}
                                                />
                                            </div>
                                        ) : null}
                                    </div>
                                </div>
                            ) : null}
                            {onStartDate ? (
                                <p data-slot="recurrence-field-note" className={RECURRENCE_NOTE}>
                                    {yearlyNote}
                                </p>
                            ) : null}
                            {offStart ? (
                                <p
                                    id={offStartId}
                                    data-slot="recurrence-field-note"
                                    className={RECURRENCE_NOTE}
                                >
                                    <TriangleAlertIcon
                                        aria-hidden="true"
                                        className="text-warning"
                                    />
                                    <span>{offStartText}</span>
                                </p>
                            ) : null}
                        </div>
                    ) : null}

                    {endOptions.length > 1 ? (
                        <div data-slot="recurrence-field-ends" className={RECURRENCE_ROW}>
                            <span className={RECURRENCE_ROW_WORD}>{labels.recurrenceEnds}</span>
                            <SegmentedChoice
                                value={endKind}
                                options={endOptions}
                                groupLabel={labels.recurrenceEnds}
                                testidPrefix="recurrence-end"
                                onValueChange={setEndKind}
                            />
                        </div>
                    ) : null}

                    {endKind === 'after' ? (
                        <div data-slot="recurrence-field-count">
                            <FormField label={labels.recurrenceCount} error={countError}>
                                {({ attrs: field }) => (
                                    <Input
                                        {...field}
                                        value={count}
                                        onValueChange={setCount}
                                        type="number"
                                        inputMode="numeric"
                                        min="1"
                                        max={RECURRENCE_COUNT_MAX}
                                        className="w-24"
                                    />
                                )}
                            </FormField>
                        </div>
                    ) : null}

                    {endKind === 'on' ? (
                        <div data-slot="recurrence-field-until">
                            <FormField label={labels.recurrenceLastDate} error={untilError}>
                                {({ attrs: field }) => (
                                    <DatePicker
                                        {...field}
                                        value={until}
                                        onValueChange={setUntil}
                                        min={startDate ?? ''}
                                        locale={localeProp}
                                        weekStart={weekStart}
                                        className="w-52"
                                    />
                                )}
                            </FormField>
                        </div>
                    ) : null}

                    {draftSentence ? (
                        <>
                            <span id={summaryId} className="sr-only">
                                {labels.recurrenceSummary}
                            </span>
                            <output
                                aria-labelledby={summaryId}
                                aria-live="off"
                                data-slot="recurrence-field-summary"
                                className={RECURRENCE_SUMMARY}
                            >
                                {draftSentence}
                            </output>
                        </>
                    ) : null}
                    <span role="status" aria-live="polite" className="sr-only">
                        {announcement}
                    </span>
                </div>
            </Dialog>
        </div>
    );
}

<script setup lang="ts">
import {
    BREAKPOINTS,
    RECURRENCE_COUNT_MAX,
    RECURRENCE_FIELD_LABELS,
    RECURRENCE_INTERVAL_MAX,
    RECURRENCE_OCCURRENCE_LIMIT,
    describeRecurrence,
    expandRecurrence,
    followStart as followRuleStart,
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
import {
    computed,
    nextTick,
    onBeforeUnmount,
    ref,
    useAttrs,
    useId,
    watch,
    type HTMLAttributes,
} from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import { cn } from '../../lib/cn';
import { latchedModel } from '../../lib/latchedModel';
import { useBreakpoint } from '../../lib/useBreakpoint';
import type { PlainButtonPassThrough } from '../../lib/passThrough';
import { Badge } from '../badge';
import { Button } from '../button';
import { Checkbox } from '../checkbox';
import { Chip, ChipGroup } from '../chip';
import { DatePicker } from '../date-picker';
import { resolveWeekStart } from '../date-picker/CalendarPanel.vue';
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

defineOptions({ inheritAttrs: false });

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
 * changes nothing. `presets: false` lists only no repeat, the current rule and "Custom…".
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
 * named by the date; unticking one writes it into `exdates` (`v-model:exdates`) in the start's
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
 * with "Try again", which emits `occurrences-retry`, in the list's place; pending wins over it, so a
 * retry shows the waiting look. Neither line is live: the caller's own status says the change. A
 * press on "Try again" moves the focus to the group (`tabindex="-1"`), since the button goes, and
 * the group says why while it is `aria-busy`. Pass `[]` with `occurrencesPending` while the first
 * list is fetched, for the waiting look; left `undefined`, the field lists its own dates. A new
 * `occurrences` array shows the first five again, as a new list.
 *
 * A MOVED START: when `start` changes on its own, the parts of the rule that came from the old
 * start follow the new one, and the field writes the rewritten rule (core's `followStart`). It
 * does so from a prop change, which a form does not do itself: never on the first render, never
 * when the value changes in the same tick as the start, and never for a kept rule or a part the
 * person chose differently. `:follow-start="false"` turns it off, for an event that already has a
 * stored rule: a moved start then leaves the rule's text as it is and writes nothing, while the
 * sentence, the dates and the off-start warning still read the rule from the new start.
 *
 * `class` and `style` land on the root; every other attribute (`id`, `aria-*`, listeners) on the
 * trigger, so `v-bind="attrs"` from a `FormField` reaches it. Wording is the label contract's
 * (`recurrence*`, with `cancel`); the language of the weekday names and the dates is `locale`,
 * else the provided language, else the document's once the field has mounted, else the
 * runtime's.
 */
const props = withDefaults(
    defineProps<
        {
            /** The rule's text; `''` is no repeat. Leave it out and the field keeps its own. */
            modelValue?: string;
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
             * The excluded dates (`EXDATE`), which unticking a date writes in the start's kind and
             * its ISO form (`'2027-01-26'`, `'2027-01-26T18:00'` or an instant), not iCalendar's.
             * Leave it out and the field keeps its own.
             */
            exdates?: string[];
            /**
             * A badge at the end of a date's row, in a semantic tone, or `null` for none. Called
             * for the dates shown only: five, then every listed date once the rest is shown.
             */
            occurrenceBadge?: (occurrence: RecurrenceOccurrence) => RecurrenceBadge | null;
            /**
             * The dates to list, in order, from the caller's own service: given, the field expands
             * nothing. A date is excluded when `exdates` names it. Pass `[]` with
             * `occurrencesPending` while the first list is fetched. A new array shows the first
             * five again.
             */
            occurrences?: readonly RecurrenceListedDate[];
            /** The caller stopped listing before the rule did: draws the limit line. */
            occurrencesLimited?: boolean;
            /** The caller is fetching new dates: the old ones stay, their boxes disabled. */
            occurrencesPending?: boolean;
            /**
             * The caller could not list the dates: the error line, with "Try again", whose press
             * moves the focus to the dates' group.
             */
            occurrencesError?: boolean;
            /**
             * Rewrites the rule when `start` moves (core's `followStart`); `false` leaves its text
             * as it is and writes nothing, for an event whose stored rule must keep its days.
             */
            followStart?: boolean;
            /** Greys the field out; nothing opens. */
            disabled?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<PlainButtonPassThrough, 'disabled'>
    >(),
    {
        modelValue: undefined,
        timeZone: undefined,
        locale: undefined,
        weekStart: undefined,
        presets: true,
        frequencies: undefined,
        ends: undefined,
        preview: false,
        exdates: undefined,
        occurrenceBadge: undefined,
        occurrences: undefined,
        occurrencesLimited: false,
        occurrencesPending: false,
        occurrencesError: false,
        followStart: true,
        disabled: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Called with the rule's text a preset, Apply or a moved start writes. */
    (e: 'update:modelValue', value: string): void;
    /** Called with the excluded dates when a date of the list is unticked or ticked again. */
    (e: 'update:exdates', value: string[]): void;
    /** Called when "Try again" is pressed beside the line that says the dates could not be listed. */
    (e: 'occurrences-retry'): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(RECURRENCE_FIELD_LABELS);
const keptNoteId = useId();
const onId = useId();
const summaryId = useId();
const noDayId = useId();
const offStartId = useId();
const shortMonthId = useId();

const model = latchedModel<string>(() => props.modelValue, '');
const value = computed(() => model.current.value ?? '');

function write(next: string): void {
    model.set(next);
    emit('update:modelValue', next);
}

const locale = useLanguageOrRuntime(() => props.locale);
// The week start the date fields take: the prop, else the date defaults, else Monday.
const defaults = useDateDefaults();
const firstWeekday = computed<Weekday>(() =>
    resolveWeekStart(props.weekStart ?? defaults.value.weekStart ?? 'mon', locale.value),
);
const startOptions = computed(() => ({ start: props.start, timeZone: props.timeZone }));
const startDate = computed(() => recurrenceStartDate(props.start, { timeZone: props.timeZone }));

const reading = computed(() => parseRecurrence(value.value, startOptions.value));
const limits = computed(() => ({ frequencies: props.frequencies, ends: props.ends }));
/** The rule the field edits: read, and within the limits. */
const editable = computed(() => {
    const read = reading.value;
    return read.kind === 'rule' && recurrenceWithin(read.rule, limits.value) ? read.rule : null;
});
const isKept = computed(() => reading.value.kind !== 'none' && editable.value === null);

function sentenceOf(rule: RecurrenceRule): string {
    return describeRecurrence(rule, {
        ...startOptions.value,
        locale: locale.value,
        labels: labels.value,
        weekStart: firstWeekday.value,
    });
}

/** The text a rule normalises to, so a rule that is a preset in other words checks it. */
function normalised(text: string): string | null {
    const read = parseRecurrence(text, startOptions.value);
    return read.kind === 'rule'
        ? formatRecurrence(read.rule, { ...startOptions.value, weekStart: firstWeekday.value })
        : null;
}

const presetRows = computed(() =>
    props.presets
        ? recurrencePresets(props.start, { timeZone: props.timeZone }).filter((preset) => {
              if (preset.id === 'none') return false;
              const read = parseRecurrence(preset.text, startOptions.value);
              return read.kind === 'rule' && recurrenceWithin(read.rule, limits.value);
          })
        : [],
);

function presetSentence(text: string): string {
    const read = parseRecurrence(text, startOptions.value);
    return read.kind === 'rule' ? sentenceOf(read.rule) : text;
}

const chosen = computed(() => {
    if (reading.value.kind === 'none') return 'none';
    const own = normalised(value.value);
    const preset = presetRows.value.find((row) => own !== null && row.text === own);
    return preset ? preset.id : 'current';
});

/** What the trigger and the current row show: the sentence, or the kept text. */
const shown = computed(() => {
    const read = reading.value;
    if (read.kind === 'none') return labels.value.recurrenceNone;
    if (read.kind === 'kept') return read.text;
    return editable.value ? sentenceOf(read.rule) : value.value;
});

const triggerAttrs = computed(() => {
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => !['class', 'style'].includes(key)),
    );
    const describedBy =
        [rest['aria-describedby'] as string | undefined, isKept.value ? keptNoteId : undefined]
            .filter(Boolean)
            .join(' ') || undefined;
    return { ...rest, 'aria-describedby': describedBy };
});

function choose(next: unknown): void {
    if (next === 'custom') {
        // The list closes and gives the focus back to the trigger first; the dialog opens after.
        void nextTick(() => {
            if (gone) return;
            clearTimeout(opening);
            opening = setTimeout(openBuilder, 0);
        });
        return;
    }
    if (next === 'current' || next === chosen.value) return;
    if (next === 'none') return write('');
    const preset = presetRows.value.find((row) => row.id === next);
    if (preset) write(preset.text);
}

// --- A moved start (decision 7). ---

watch([() => props.start, value], ([start, now], [before, then]) => {
    if (!props.followStart || start === before || now !== then) return;
    // A rule outside the limits is kept as given, as a rule the field cannot read is.
    const read = parseRecurrence(now, { start: before, timeZone: props.timeZone });
    if (read.kind === 'rule' && !recurrenceWithin(read.rule, limits.value)) return;
    const next = followRuleStart(now, before, start, {
        timeZone: props.timeZone,
        weekStart: firstWeekday.value,
    });
    if (next !== now) write(next);
});

// --- The builder. ---

const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.md - 1}px)`);
const open = ref(false);
const root = ref<HTMLElement | null>(null);

const frequency = ref<RecurrenceFrequency>('weekly');
const interval = ref<string | number>(1);
const weekdays = ref<Weekday[]>([]);
const monthlyKind = ref('day');
const yearlyKind = ref('date');
const place = ref<RecurrencePosition>(1);
const placeWeekday = ref<Weekday | 'workday'>(1);
const placeMonth = ref(1);
const endKind = ref<'never' | 'after' | 'on'>('never');
const count = ref<string | number>(1);
const until = ref('');

const choices = computed(() => recurrenceStartChoices(props.start, { timeZone: props.timeZone }));

function startWeekdays(): Weekday[] {
    const start = startDate.value;
    return start ? [new Date(`${start}T00:00:00Z`).getUTCDay() as Weekday] : [];
}

let opening: ReturnType<typeof setTimeout> | undefined;
let gone = false;
onBeforeUnmount(() => {
    gone = true;
    clearTimeout(opening);
});

/** The allowed frequencies and ends, in the builder's order; every one when not limited. */
const FREQUENCIES: RecurrenceFrequency[] = ['daily', 'weekly', 'monthly', 'yearly'];
const allowedFrequencies = computed(() =>
    props.frequencies && props.frequencies.length > 0
        ? FREQUENCIES.filter((entry) => props.frequencies!.includes(entry))
        : FREQUENCIES,
);
const END_KINDS = { never: 'never', count: 'after', until: 'on' } as const;
const allowedEnds = computed(() =>
    (['never', 'count', 'until'] as const)
        .filter((kind) => !props.ends || props.ends.length === 0 || props.ends.includes(kind))
        .map((kind) => END_KINDS[kind]),
);

function openBuilder(): void {
    if (props.disabled || gone) return;
    const rule = editable.value;
    const frequencies = allowedFrequencies.value;
    frequency.value =
        rule?.frequency ?? (frequencies.includes('weekly') ? 'weekly' : frequencies[0]!);
    interval.value = rule?.interval ?? 1;
    weekdays.value = rule?.weekdays ? [...rule.weekdays] : startWeekdays();
    // The place opens on the rule's, else on the start's own place and weekday.
    const own = choices.value[1];
    const held = rule?.monthly?.kind === 'position' ? rule.monthly : rule?.yearly;
    monthlyKind.value = rule?.monthly?.kind === 'position' ? 'place' : 'day';
    yearlyKind.value = rule?.yearly ? 'place' : 'date';
    place.value = held?.position ?? (own?.kind === 'position' ? own.position : 1);
    placeWeekday.value = held?.weekday ?? (own?.kind === 'position' ? own.weekday : 1);
    placeMonth.value =
        rule?.yearly?.month ?? (startDate.value ? Number(startDate.value.slice(5, 7)) : 1);
    const end = rule?.end;
    endKind.value = end
        ? END_KINDS[end.kind]
        : allowedEnds.value.includes('never')
          ? 'never'
          : allowedEnds.value[0]!;
    count.value = end?.kind === 'count' ? end.count : 1;
    until.value = end?.kind === 'until' ? end.date : '';
    weekStartRead = rule?.weekStart;
    announcement.value = '';
    clearTimeout(pause);
    // The sentence it opens on is on the screen already; only an edit is said (page C8).
    opened = spoken();
    edited = false;
    open.value = true;
}

let weekStartRead: Weekday | undefined;

const whole = (text: string | number, max: number): number | null => {
    const raw = String(text).trim();
    if (!/^\d+$/.test(raw)) return null;
    const number = Number(raw);
    return number >= 1 && number <= max ? number : null;
};

const intervalValue = computed(() => whole(interval.value, RECURRENCE_INTERVAL_MAX));
const countValue = computed(() => whole(count.value, RECURRENCE_COUNT_MAX));
const noDay = computed(() => frequency.value === 'weekly' && weekdays.value.length === 0);
const untilBefore = computed(
    () =>
        endKind.value === 'on' &&
        until.value !== '' &&
        startDate.value !== null &&
        until.value < startDate.value,
);

const draft = computed<RecurrenceRule | null>(() => {
    if (intervalValue.value === null || noDay.value) return null;
    let end: RecurrenceEnd = { kind: 'never' };
    if (endKind.value === 'after') {
        if (countValue.value === null) return null;
        end = { kind: 'count', count: countValue.value };
    } else if (endKind.value === 'on') {
        if (until.value === '' || untilBefore.value) return null;
        end = { kind: 'until', date: until.value };
    }
    const rule: RecurrenceRule = { ...pattern.value, interval: intervalValue.value, end };
    if (weekStartRead !== undefined) rule.weekStart = weekStartRead;
    return rule;
});

/** What the draft falls on, whatever its interval and end say: the off-start note reads it. */
const pattern = computed<RecurrenceRule>(() => {
    const rule: RecurrenceRule = {
        frequency: frequency.value,
        interval: 1,
        end: { kind: 'never' },
    };
    if (frequency.value === 'weekly') rule.weekdays = [...weekdays.value];
    if (frequency.value === 'monthly' && startDate.value) {
        rule.monthly =
            monthlyKind.value === 'place'
                ? { kind: 'position', position: place.value, weekday: placeWeekday.value }
                : { kind: 'day', day: Number(startDate.value.slice(8, 10)) };
    }
    if (frequency.value === 'yearly' && startDate.value && yearlyKind.value === 'place') {
        rule.yearly = {
            month: placeMonth.value,
            position: place.value,
            weekday: placeWeekday.value,
        };
    }
    return rule;
});

const draftSentence = computed(() => (draft.value ? sentenceOf(draft.value) : null));
const wholeError = (max: number) => formatLabel(labels.value.recurrenceErrorWhole, { max });
const intervalError = computed(() =>
    intervalValue.value === null ? wholeError(RECURRENCE_INTERVAL_MAX) : undefined,
);
const countError = computed(() =>
    endKind.value === 'after' && countValue.value === null
        ? wholeError(RECURRENCE_COUNT_MAX)
        : undefined,
);
const longStart = computed(() =>
    startDate.value ? formatRecurrenceDate(startDate.value, { locale: locale.value }) : '',
);
const untilError = computed(() =>
    untilBefore.value
        ? formatLabel(labels.value.recurrenceErrorUntil, { date: longStart.value })
        : undefined,
);
const offStart = computed(
    () =>
        !noDay.value &&
        recurrenceOffStart(pattern.value, props.start, { timeZone: props.timeZone }),
);
const offStartText = computed(() =>
    formatLabel(labels.value.recurrenceOffStart, { date: longStart.value }),
);
const shortMonth = computed(() => {
    const monthly = pattern.value.monthly;
    return frequency.value === 'monthly' && monthly?.kind === 'day' && monthly.day > 28
        ? formatLabel(labels.value.recurrenceSkipsShort, { day: monthly.day })
        : null;
});
const refusal = computed(
    () =>
        intervalError.value ??
        (noDay.value ? labels.value.recurrenceErrorNoDay : undefined) ??
        countError.value ??
        untilError.value,
);

const announcement = ref('');
let pause: ReturnType<typeof setTimeout> | undefined;
let opened = '';
let edited = false;
const spoken = () => draftSentence.value ?? refusal.value ?? '';
watch([draftSentence, refusal], () => {
    if (!open.value) return;
    if (!edited && spoken() === opened) return;
    edited = true;
    announcement.value = '';
    clearTimeout(pause);
    pause = setTimeout(() => {
        announcement.value = spoken();
    }, 700);
});
onBeforeUnmount(() => clearTimeout(pause));

function apply(): void {
    if (!draft.value) return;
    write(formatRecurrence(draft.value, { ...startOptions.value, weekStart: firstWeekday.value }));
    open.value = false;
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
    root.value?.querySelector<HTMLElement>('[data-slot="select-trigger"]')?.focus();
}

const frequencyOptions = computed(() =>
    [
        { value: 'daily' as const, label: labels.value.recurrenceFrequencyDaily },
        { value: 'weekly' as const, label: labels.value.recurrenceFrequencyWeekly },
        { value: 'monthly' as const, label: labels.value.recurrenceFrequencyMonthly },
        { value: 'yearly' as const, label: labels.value.recurrenceFrequencyYearly },
    ].filter((option) => allowedFrequencies.value.includes(option.value)),
);

const intervalLabel = computed(
    () =>
        ({
            daily: labels.value.recurrenceIntervalDays,
            weekly: labels.value.recurrenceIntervalWeeks,
            monthly: labels.value.recurrenceIntervalMonths,
            yearly: labels.value.recurrenceIntervalYears,
        })[frequency.value],
);

const endOptions = computed(() =>
    [
        { value: 'never' as const, label: labels.value.recurrenceEndNever },
        { value: 'after' as const, label: labels.value.recurrenceEndAfter },
        { value: 'on' as const, label: labels.value.recurrenceEndOn },
    ].filter((option) => allowedEnds.value.includes(option.value)),
);

/** The seven days, from the week's first, by their short names, named by their long ones. */
const weekdayChips = computed(() =>
    Array.from({ length: 7 }, (_, index) => {
        const day = ((firstWeekday.value + index) % 7) as Weekday;
        return {
            value: day,
            label: recurrenceWeekdayName(day, { locale: locale.value, width: 'short' }),
            name: recurrenceWeekdayName(day, { locale: locale.value }),
        };
    }),
);

function toggleWeekday(day: Weekday, pressed: boolean): void {
    const others = weekdays.value.filter((entry) => entry !== day);
    weekdays.value = pressed ? [...others, day] : others;
}

/** A place's weekday as the options and the sentence name it. */
function placeWeekdayName(weekday: Weekday | 'workday'): string {
    return weekday === 'workday'
        ? labels.value.recurrenceWorkday
        : recurrenceWeekdayName(weekday, { locale: locale.value });
}

const placeSentence = computed(() =>
    formatLabel(labels.value.recurrenceChoicePosition, {
        position: recurrencePositionWord(place.value, labels.value),
        weekday: placeWeekdayName(placeWeekday.value),
    }),
);

const yearlyPlaceSentence = computed(() =>
    formatLabel(labels.value.recurrenceChoicePositionOfMonth, {
        position: recurrencePositionWord(place.value, labels.value),
        weekday: placeWeekdayName(placeWeekday.value),
        month: recurrenceMonthName(placeMonth.value, { locale: locale.value }),
    }),
);

const monthlyOptions = computed(() =>
    startDate.value
        ? [
              {
                  value: 'day',
                  label: formatLabel(labels.value.recurrenceChoiceMonthDay, {
                      day: Number(startDate.value.slice(8, 10)),
                  }),
              },
              { value: 'place', label: placeSentence.value },
          ]
        : [],
);

const yearlyOptions = computed(() =>
    startDate.value
        ? [
              {
                  value: 'date',
                  label: formatLabel(labels.value.recurrenceChoiceDate, {
                      date: formatRecurrenceDate(startDate.value, {
                          locale: locale.value,
                          year: false,
                      }),
                  }),
              },
              { value: 'place', label: yearlyPlaceSentence.value },
          ]
        : [],
);
const onStartDate = computed(() => yearlyKind.value !== 'place');

const POSITIONS: RecurrencePosition[] = [1, 2, 3, 4, -1];
const placeOptions = computed(() =>
    POSITIONS.map((position) => ({
        value: String(position),
        label: recurrencePositionWord(position, labels.value),
    })),
);
/** The seven days from the week's first, by their long names; the working day follows apart. */
const placeWeekdayOptions = computed(() =>
    Array.from({ length: 7 }, (_, index) => {
        const day = ((firstWeekday.value + index) % 7) as Weekday;
        return { value: String(day), label: recurrenceWeekdayName(day, { locale: locale.value }) };
    }),
);
const monthOptions = computed(() =>
    Array.from({ length: 12 }, (_, index) => ({
        value: String(index + 1),
        label: recurrenceMonthName(index + 1, { locale: locale.value }),
    })),
);
const placeDescribedBy = computed(() => (offStart.value ? offStartId : undefined));

function choosePlace(next: string): void {
    place.value = Number(next) as RecurrencePosition;
}
function choosePlaceWeekday(next: unknown): void {
    placeWeekday.value = next === 'workday' ? 'workday' : (Number(next) as Weekday);
}
function choosePlaceMonth(next: string): void {
    placeMonth.value = Number(next);
}

const yearlyNote = computed(() =>
    formatLabel(labels.value.recurrenceYearlyNote, {
        date: startDate.value
            ? formatRecurrenceDate(startDate.value, { locale: locale.value, year: false })
            : '',
    }),
);

// --- The dates (`preview`). ---

const exdatesModel = latchedModel<string[]>(() => props.exdates, []);
const excluded = computed(() => exdatesModel.current.value ?? []);
const datesId = useId();
const datesCountId = useId();
const showAll = ref(false);
// A new list from the caller is a new list: its first five are shown again.
watch(
    () => props.occurrences,
    () => {
        showAll.value = false;
    },
);

// A rule the field keeps as text, one outside the limits included, lists nothing of its own.
const expansion = computed(() => {
    const rule = editable.value;
    if (!props.preview || props.occurrences !== undefined) return null;
    if (rule === null || startDate.value === null) return null;
    return expandRecurrence(rule, {
        start: props.start,
        timeZone: props.timeZone,
        exdates: excluded.value,
        limit: RECURRENCE_OCCURRENCE_LIMIT,
    });
});

/** Whether the caller lists the dates: given `occurrences`, for any rule but no repeat. */
const callerListed = computed(
    () => props.preview && props.occurrences !== undefined && reading.value.kind !== 'none',
);

/** A caller's date as the field lists its own, excluded when an excluded date names it. */
function listedOccurrence(date: RecurrenceListedDate): RecurrenceOccurrence {
    const occurrence: RecurrenceOccurrence = {
        date: date.date,
        value: date.value,
        excluded: false,
    };
    if (date.time !== undefined) occurrence.time = date.time;
    if (date.instant !== undefined) occurrence.instant = date.instant;
    occurrence.excluded = excluded.value.some((entry) => recurrenceExcludes(entry, occurrence));
    return occurrence;
}

const listed = computed<{ occurrence: RecurrenceOccurrence; badge?: RecurrenceBadge | null }[]>(
    () =>
        callerListed.value
            ? props.occurrences!.map((date) => ({
                  occurrence: listedOccurrence(date),
                  badge: date.badge,
              }))
            : (expansion.value?.occurrences ?? []).map((occurrence) => ({ occurrence })),
);
const listedDates = computed(() => listed.value.map((row) => row.occurrence));
const datesPending = computed(() => callerListed.value && props.occurrencesPending);
const datesFailed = computed(
    () => callerListed.value && props.occurrencesError && !props.occurrencesPending,
);
const datesShown = computed(
    () => listedDates.value.length > 0 || datesPending.value || datesFailed.value,
);
// Only the rows on the screen are worded and badged, so `occurrenceBadge` is asked about the
// shown dates only: five, then every listed date once the rest is shown. A caller's own badge,
// `null` included, wins.
const shownRows = computed(() =>
    datesFailed.value
        ? []
        : (showAll.value ? listed.value : listed.value.slice(0, RECURRENCE_PREVIEW_ROWS)).map(
              ({ occurrence, badge }, index) => ({
                  occurrence,
                  key: occurrence.value,
                  id: `${datesId}-${index}`,
                  text: formatRecurrenceOccurrence(occurrence, { locale: locale.value }),
                  badge:
                      badge !== undefined ? badge : (props.occurrenceBadge?.(occurrence) ?? null),
              }),
          ),
);
const hiddenCount = computed(() =>
    datesFailed.value ? 0 : listedDates.value.length - shownRows.value.length,
);
const datesCount = computed(() =>
    formatLabel(labels.value.recurrenceDatesKept, {
        kept: listedDates.value.filter((occurrence) => !occurrence.excluded).length,
        count: listedDates.value.length,
    }),
);
const datesLimit = computed(() =>
    !datesFailed.value &&
    (callerListed.value ? props.occurrencesLimited : expansion.value?.stopped === 'limit')
        ? formatLabel(labels.value.recurrenceDatesLimit, { count: listedDates.value.length })
        : null,
);

/** Shows the rest, and moves the focus to the first date it shows, since the button goes. */
function showMore(): void {
    showAll.value = true;
    void nextTick(() => {
        root.value
            ?.querySelector<HTMLElement>(`[id="${datesId}-${RECURRENCE_PREVIEW_ROWS}"]`)
            ?.focus();
    });
}

/** Asks the caller again, and moves the focus to the group, since the button goes. */
function retryDates(): void {
    emit('occurrences-retry');
    void nextTick(() => {
        root.value?.querySelector<HTMLElement>('[data-slot="recurrence-field-dates"]')?.focus();
    });
}

function keepDate(occurrence: RecurrenceOccurrence, kept: boolean): void {
    const others = excluded.value.filter((entry) => !recurrenceExcludes(entry, occurrence));
    const next = kept ? others : [...others, occurrence.value];
    exdatesModel.set(next);
    emit('update:exdates', next);
}

const weekdaysDescribedBy = computed(
    () =>
        [noDay.value ? noDayId : undefined, offStart.value ? offStartId : undefined]
            .filter(Boolean)
            .join(' ') || undefined,
);
</script>

<template>
    <div
        ref="root"
        data-slot="recurrence-field"
        :data-kept="isKept ? '' : undefined"
        :class="cn('grid gap-1.5', props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <Select :model-value="chosen" :disabled="props.disabled" @update:model-value="choose">
            <SelectTrigger v-bind="triggerAttrs" class="w-full">
                <SelectValue>
                    <span v-if="isKept" :class="RECURRENCE_KEPT">{{ shown }}</span>
                    <template v-else>{{ shown }}</template>
                </SelectValue>
            </SelectTrigger>
            <SelectContent>
                <SelectItem value="none">{{ labels.recurrenceNone }}</SelectItem>
                <SelectItem v-for="row in presetRows" :key="row.id" :value="row.id">
                    {{ presetSentence(row.text) }}
                </SelectItem>
                <SelectItem v-if="chosen === 'current'" value="current">
                    <span v-if="isKept" :class="RECURRENCE_KEPT">{{ shown }}</span>
                    <template v-else>{{ shown }}</template>
                </SelectItem>
                <SelectSeparator />
                <SelectItem value="custom">{{ labels.recurrenceCustom }}</SelectItem>
            </SelectContent>
        </Select>
        <p
            v-if="isKept"
            :id="keptNoteId"
            data-slot="recurrence-field-kept-note"
            :class="RECURRENCE_NOTE"
        >
            <LockIcon aria-hidden="true" />
            <span>{{ labels.recurrenceKept }}</span>
        </p>

        <div
            v-if="datesShown"
            role="group"
            :aria-labelledby="datesId"
            :aria-describedby="datesFailed ? undefined : datesCountId"
            :aria-busy="datesPending ? 'true' : undefined"
            tabindex="-1"
            data-slot="recurrence-field-dates"
            :class="RECURRENCE_DATES"
        >
            <div :class="RECURRENCE_DATES_HEAD">
                <span :id="datesId" :class="RECURRENCE_DATES_HEADING">{{
                    labels.recurrenceDates
                }}</span>
                <span
                    v-if="datesPending"
                    :id="datesCountId"
                    data-slot="recurrence-field-dates-pending"
                    :class="cn(RECURRENCE_DATES_COUNT, RECURRENCE_DATES_PENDING)"
                >
                    <Spinner size="sm" />
                    <span>{{ labels.recurrenceDatesUpdating }}</span>
                </span>
                <span v-else-if="!datesFailed" :id="datesCountId" :class="RECURRENCE_DATES_COUNT">{{
                    datesCount
                }}</span>
            </div>
            <p
                v-if="datesFailed"
                data-slot="recurrence-field-dates-error"
                :class="RECURRENCE_DATES_ERROR"
            >
                <span :class="RECURRENCE_DATES_ERROR_TEXT">{{ labels.recurrenceDatesFailed }}</span>
                <button
                    type="button"
                    data-slot="recurrence-field-dates-retry"
                    :class="RECURRENCE_DATES_MORE"
                    @click="retryDates"
                >
                    {{ labels.recurrenceDatesRetry }}
                </button>
            </p>
            <ul v-if="shownRows.length > 0" :class="RECURRENCE_DATES_LIST">
                <li
                    v-for="row in shownRows"
                    :key="row.key"
                    data-slot="recurrence-field-date"
                    :data-excluded="row.occurrence.excluded ? '' : undefined"
                    :class="RECURRENCE_DATE_ROW"
                >
                    <Checkbox
                        :id="row.id"
                        :model-value="!row.occurrence.excluded"
                        :disabled="props.disabled || datesPending"
                        @update:model-value="(kept: boolean) => keepDate(row.occurrence, kept)"
                    />
                    <label
                        :for="row.id"
                        :class="
                            cn(RECURRENCE_DATE, row.occurrence.excluded && RECURRENCE_DATE_EXCLUDED)
                        "
                        >{{ row.text }}</label
                    >
                    <Badge v-if="row.badge" :tone="row.badge.tone" :class="RECURRENCE_DATE_BADGE">{{
                        row.badge.label
                    }}</Badge>
                </li>
            </ul>
            <button
                v-if="hiddenCount > 0"
                type="button"
                data-slot="recurrence-field-dates-more"
                :class="RECURRENCE_DATES_MORE"
                @click="showMore"
            >
                {{ formatLabel(labels.recurrenceDatesShowMore, { count: hiddenCount }) }}
            </button>
            <p v-if="datesLimit" data-slot="recurrence-field-dates-limit" :class="RECURRENCE_NOTE">
                {{ datesLimit }}
            </p>
        </div>

        <Dialog
            v-model:open="open"
            :title="labels.recurrenceBuilderTitle"
            size="md"
            :sheet="narrow"
            @open-auto-focus="focusFrequency"
            @close-auto-focus="returnFocus"
        >
            <div data-slot="recurrence-field-builder" class="grid gap-4">
                <div v-if="frequencyOptions.length > 1" data-slot="recurrence-field-frequency">
                    <SegmentedChoice
                        v-model="frequency"
                        :options="frequencyOptions"
                        :group-label="labels.recurrenceFrequency"
                        testid-prefix="recurrence-frequency"
                    />
                </div>

                <div data-slot="recurrence-field-interval">
                    <FormField :label="intervalLabel" :error="intervalError">
                        <template #default="{ attrs: field }">
                            <Input
                                v-bind="field"
                                v-model="interval"
                                type="number"
                                inputmode="numeric"
                                min="1"
                                :max="RECURRENCE_INTERVAL_MAX"
                                class="w-20"
                            />
                        </template>
                    </FormField>
                </div>

                <div
                    v-if="frequency === 'weekly'"
                    data-slot="recurrence-field-weekdays"
                    class="grid gap-1.5"
                >
                    <div :class="RECURRENCE_ROW">
                        <span :id="onId" :class="RECURRENCE_ROW_WORD">{{
                            labels.recurrenceOn
                        }}</span>
                        <ChipGroup :aria-labelledby="onId" :aria-describedby="weekdaysDescribedBy">
                            <Chip
                                v-for="chip in weekdayChips"
                                :key="chip.value"
                                kind="toggle"
                                :label="chip.label"
                                :aria-label="chip.name"
                                :pressed="weekdays.includes(chip.value)"
                                :data-weekday="chip.value"
                                @update:pressed="toggleWeekday(chip.value, $event)"
                            />
                        </ChipGroup>
                    </div>
                    <p
                        v-if="noDay"
                        :id="noDayId"
                        data-slot="recurrence-field-error"
                        :class="RECURRENCE_ERROR"
                    >
                        {{ labels.recurrenceErrorNoDay }}
                    </p>
                    <p
                        v-if="offStart"
                        :id="offStartId"
                        data-slot="recurrence-field-note"
                        :class="RECURRENCE_NOTE"
                    >
                        <TriangleAlertIcon aria-hidden="true" class="text-warning" />
                        <span>{{ offStartText }}</span>
                    </p>
                </div>

                <div
                    v-if="frequency === 'monthly' && monthlyOptions.length > 0"
                    data-slot="recurrence-field-monthly"
                    class="grid gap-1.5"
                >
                    <div :class="cn(RECURRENCE_ROW, 'items-start')">
                        <span :id="`${onId}-monthly`" :class="RECURRENCE_ROW_WORD">{{
                            labels.recurrenceOn
                        }}</span>
                        <div>
                            <RadioGroup
                                v-model="monthlyKind"
                                :options="monthlyOptions"
                                :aria-labelledby="`${onId}-monthly`"
                                :aria-describedby="shortMonth ? shortMonthId : undefined"
                            />
                            <div
                                v-if="monthlyKind === 'place'"
                                role="group"
                                :aria-label="placeSentence"
                                :aria-describedby="placeDescribedBy"
                                data-slot="recurrence-field-place"
                                :class="RECURRENCE_PLACE"
                            >
                                <SelectField
                                    :model-value="String(place)"
                                    :options="placeOptions"
                                    :aria-label="labels.recurrencePlace"
                                    class="w-auto"
                                    @update:model-value="choosePlace"
                                />
                                <Select
                                    :model-value="String(placeWeekday)"
                                    @update:model-value="choosePlaceWeekday"
                                >
                                    <SelectTrigger
                                        :aria-label="labels.recurrenceWeekday"
                                        class="w-auto"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem
                                            v-for="option in placeWeekdayOptions"
                                            :key="option.value"
                                            :value="option.value"
                                            >{{ option.label }}</SelectItem
                                        >
                                        <SelectSeparator />
                                        <SelectItem value="workday">{{
                                            labels.recurrenceWorkdayChoice
                                        }}</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>
                    <p
                        v-if="shortMonth"
                        :id="shortMonthId"
                        data-slot="recurrence-field-note"
                        :class="RECURRENCE_NOTE"
                    >
                        {{ shortMonth }}
                    </p>
                    <p
                        v-if="offStart"
                        :id="offStartId"
                        data-slot="recurrence-field-note"
                        :class="RECURRENCE_NOTE"
                    >
                        <TriangleAlertIcon aria-hidden="true" class="text-warning" />
                        <span>{{ offStartText }}</span>
                    </p>
                </div>

                <div
                    v-if="frequency === 'yearly'"
                    data-slot="recurrence-field-yearly"
                    class="grid gap-1.5"
                >
                    <div v-if="yearlyOptions.length > 0" :class="cn(RECURRENCE_ROW, 'items-start')">
                        <span :id="`${onId}-yearly`" :class="RECURRENCE_ROW_WORD">{{
                            labels.recurrenceOn
                        }}</span>
                        <div>
                            <RadioGroup
                                v-model="yearlyKind"
                                :options="yearlyOptions"
                                :aria-labelledby="`${onId}-yearly`"
                            />
                            <div
                                v-if="yearlyKind === 'place'"
                                role="group"
                                :aria-label="yearlyPlaceSentence"
                                :aria-describedby="placeDescribedBy"
                                data-slot="recurrence-field-place"
                                :class="RECURRENCE_PLACE"
                            >
                                <SelectField
                                    :model-value="String(place)"
                                    :options="placeOptions"
                                    :aria-label="labels.recurrencePlace"
                                    class="w-auto"
                                    @update:model-value="choosePlace"
                                />
                                <Select
                                    :model-value="String(placeWeekday)"
                                    @update:model-value="choosePlaceWeekday"
                                >
                                    <SelectTrigger
                                        :aria-label="labels.recurrenceWeekday"
                                        class="w-auto"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem
                                            v-for="option in placeWeekdayOptions"
                                            :key="option.value"
                                            :value="option.value"
                                            >{{ option.label }}</SelectItem
                                        >
                                        <SelectSeparator />
                                        <SelectItem value="workday">{{
                                            labels.recurrenceWorkdayChoice
                                        }}</SelectItem>
                                    </SelectContent>
                                </Select>
                                <span aria-hidden="true">{{ labels.recurrenceMonthOf }}</span>
                                <SelectField
                                    :model-value="String(placeMonth)"
                                    :options="monthOptions"
                                    :aria-label="labels.recurrenceMonth"
                                    class="w-auto"
                                    @update:model-value="choosePlaceMonth"
                                />
                            </div>
                        </div>
                    </div>
                    <p
                        v-if="onStartDate"
                        data-slot="recurrence-field-note"
                        :class="RECURRENCE_NOTE"
                    >
                        {{ yearlyNote }}
                    </p>
                    <p
                        v-if="offStart"
                        :id="offStartId"
                        data-slot="recurrence-field-note"
                        :class="RECURRENCE_NOTE"
                    >
                        <TriangleAlertIcon aria-hidden="true" class="text-warning" />
                        <span>{{ offStartText }}</span>
                    </p>
                </div>

                <div
                    v-if="endOptions.length > 1"
                    data-slot="recurrence-field-ends"
                    :class="RECURRENCE_ROW"
                >
                    <span :class="RECURRENCE_ROW_WORD">{{ labels.recurrenceEnds }}</span>
                    <SegmentedChoice
                        v-model="endKind"
                        :options="endOptions"
                        :group-label="labels.recurrenceEnds"
                        testid-prefix="recurrence-end"
                    />
                </div>

                <div v-if="endKind === 'after'" data-slot="recurrence-field-count">
                    <FormField :label="labels.recurrenceCount" :error="countError">
                        <template #default="{ attrs: field }">
                            <Input
                                v-bind="field"
                                v-model="count"
                                type="number"
                                inputmode="numeric"
                                min="1"
                                :max="RECURRENCE_COUNT_MAX"
                                class="w-24"
                            />
                        </template>
                    </FormField>
                </div>

                <div v-if="endKind === 'on'" data-slot="recurrence-field-until">
                    <FormField :label="labels.recurrenceLastDate" :error="untilError">
                        <template #default="{ attrs: field }">
                            <DatePicker
                                v-bind="field"
                                v-model="until"
                                :min="startDate ?? ''"
                                :locale="props.locale"
                                :week-start="props.weekStart"
                                class="w-52"
                            />
                        </template>
                    </FormField>
                </div>

                <template v-if="draftSentence">
                    <span :id="summaryId" class="sr-only">{{ labels.recurrenceSummary }}</span>
                    <output
                        :aria-labelledby="summaryId"
                        aria-live="off"
                        data-slot="recurrence-field-summary"
                        :class="RECURRENCE_SUMMARY"
                        >{{ draftSentence }}</output
                    >
                </template>
                <span role="status" aria-live="polite" class="sr-only">{{ announcement }}</span>
            </div>
            <template #footer>
                <Button type="button" variant="outline" @click="open = false">
                    {{ labels.cancel }}
                </Button>
                <Button
                    type="button"
                    data-testid="recurrence-field-apply"
                    :disabled="!draft"
                    @click="apply"
                >
                    {{ labels.recurrenceApply }}
                </Button>
            </template>
        </Dialog>
    </div>
</template>

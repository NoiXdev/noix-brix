<script setup lang="ts">
import {
    BREAKPOINTS,
    RECURRENCE_COUNT_MAX,
    RECURRENCE_FIELD_LABELS,
    RECURRENCE_INTERVAL_MAX,
    describeRecurrence,
    followStart,
    formatLabel,
    formatRecurrence,
    formatRecurrenceDate,
    parseRecurrence,
    recurrenceOffStart,
    recurrencePositionWord,
    recurrencePresets,
    recurrenceStartChoices,
    recurrenceStartDate,
    recurrenceWeekdayName,
    type RecurrenceEnd,
    type RecurrenceFrequency,
    type RecurrenceMonthly,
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
import { Button } from '../button';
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
    SelectTrigger,
    SelectValue,
} from '../select';
import {
    RECURRENCE_ERROR,
    RECURRENCE_KEPT,
    RECURRENCE_NOTE,
    RECURRENCE_ROW,
    RECURRENCE_ROW_WORD,
    RECURRENCE_SUMMARY,
} from './recurrenceFieldClasses';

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
 * monthly choices that follow from the start, the yearly rule's note, how it ends (never, after a
 * number of times, on a last date no earlier than the start), and the sentence, said politely
 * once the edits pause for 700 ms. Apply writes the rule and closes; Cancel and Escape drop the
 * draft; Apply is disabled while the draft is refused. The focus returns to the trigger.
 *
 * A RULE THE FIELD CANNOT EDIT is shown as its text in the monospace face, with a note joined to
 * the trigger's description, and kept: never rewritten, unless the person replaces it by a preset
 * or by the builder, which then opens on the start's defaults.
 *
 * A MOVED START: when `start` changes on its own, the parts of the rule that came from the old
 * start follow the new one, and the field writes the rewritten rule (core's `followStart`). It
 * does so from a prop change, which a form does not do itself: never on the first render, never
 * when the value changes in the same tick as the start, and never for a kept rule or a part the
 * person chose differently.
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
        disabled: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Called with the rule's text a preset, Apply or a moved start writes. */
    (e: 'update:modelValue', value: string): void;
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
const isKept = computed(() => reading.value.kind === 'kept');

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
        ? recurrencePresets(props.start, { timeZone: props.timeZone }).filter(
              (preset) => preset.id !== 'none',
          )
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
    return sentenceOf(read.rule);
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
    if (start === before || now !== then) return;
    const next = followStart(now, before, start, {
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
const monthlyIndex = ref('0');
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

function openBuilder(): void {
    if (props.disabled || gone) return;
    const read = reading.value;
    const rule = read.kind === 'rule' ? read.rule : null;
    frequency.value = rule?.frequency ?? 'weekly';
    interval.value = rule?.interval ?? 1;
    weekdays.value = rule?.weekdays ? [...rule.weekdays] : startWeekdays();
    const found = rule?.monthly
        ? choices.value.findIndex((choice) => sameChoice(choice, rule.monthly!))
        : -1;
    monthlyIndex.value = String(Math.max(0, found));
    const end: RecurrenceEnd = rule?.end ?? { kind: 'never' };
    endKind.value = end.kind === 'count' ? 'after' : end.kind === 'until' ? 'on' : 'never';
    count.value = end.kind === 'count' ? end.count : 1;
    until.value = end.kind === 'until' ? end.date : '';
    weekStartRead = rule?.weekStart;
    announcement.value = '';
    clearTimeout(pause);
    // The sentence it opens on is on the screen already; only an edit is said (page C8).
    opened = spoken();
    edited = false;
    open.value = true;
}

let weekStartRead: Weekday | undefined;

function sameChoice(a: RecurrenceMonthly, b: RecurrenceMonthly): boolean {
    return a.kind === 'day'
        ? b.kind === 'day' && a.day === b.day
        : b.kind === 'position' && a.position === b.position && a.weekday === b.weekday;
}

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
    const rule: RecurrenceRule = { frequency: frequency.value, interval: intervalValue.value, end };
    if (frequency.value === 'weekly') rule.weekdays = [...weekdays.value];
    if (frequency.value === 'monthly') {
        const choice = choices.value[Number(monthlyIndex.value)];
        if (choice) rule.monthly = choice;
    }
    if (weekStartRead !== undefined) rule.weekStart = weekStartRead;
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
        frequency.value === 'weekly' &&
        !noDay.value &&
        recurrenceOffStart(
            { frequency: 'weekly', interval: 1, weekdays: weekdays.value, end: { kind: 'never' } },
            props.start,
            { timeZone: props.timeZone },
        ),
);
const offStartText = computed(() =>
    formatLabel(labels.value.recurrenceOffStart, { date: longStart.value }),
);
const chosenChoice = computed(() => choices.value[Number(monthlyIndex.value)]);
const shortMonth = computed(() =>
    frequency.value === 'monthly' &&
    chosenChoice.value?.kind === 'day' &&
    chosenChoice.value.day > 28
        ? formatLabel(labels.value.recurrenceSkipsShort, { day: chosenChoice.value.day })
        : null,
);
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

const frequencyOptions = computed(() => [
    { value: 'daily' as const, label: labels.value.recurrenceFrequencyDaily },
    { value: 'weekly' as const, label: labels.value.recurrenceFrequencyWeekly },
    { value: 'monthly' as const, label: labels.value.recurrenceFrequencyMonthly },
    { value: 'yearly' as const, label: labels.value.recurrenceFrequencyYearly },
]);

const intervalLabel = computed(
    () =>
        ({
            daily: labels.value.recurrenceIntervalDays,
            weekly: labels.value.recurrenceIntervalWeeks,
            monthly: labels.value.recurrenceIntervalMonths,
            yearly: labels.value.recurrenceIntervalYears,
        })[frequency.value],
);

const endOptions = computed(() => [
    { value: 'never' as const, label: labels.value.recurrenceEndNever },
    { value: 'after' as const, label: labels.value.recurrenceEndAfter },
    { value: 'on' as const, label: labels.value.recurrenceEndOn },
]);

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

const monthlyOptions = computed(() =>
    choices.value.map((choice, index) => ({
        value: String(index),
        label:
            choice.kind === 'day'
                ? formatLabel(labels.value.recurrenceChoiceMonthDay, { day: choice.day })
                : formatLabel(labels.value.recurrenceChoicePosition, {
                      position: recurrencePositionWord(choice.position, labels.value),
                      weekday:
                          choice.weekday === 'workday'
                              ? labels.value.recurrenceWorkday
                              : recurrenceWeekdayName(choice.weekday, { locale: locale.value }),
                  }),
    })),
);

const yearlyNote = computed(() =>
    formatLabel(labels.value.recurrenceYearlyNote, {
        date: startDate.value
            ? formatRecurrenceDate(startDate.value, { locale: locale.value, year: false })
            : '',
    }),
);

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

        <Dialog
            v-model:open="open"
            :title="labels.recurrenceBuilderTitle"
            size="md"
            :sheet="narrow"
            @open-auto-focus="focusFrequency"
            @close-auto-focus="returnFocus"
        >
            <div data-slot="recurrence-field-builder" class="grid gap-4">
                <div data-slot="recurrence-field-frequency">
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
                    v-if="frequency === 'monthly'"
                    data-slot="recurrence-field-monthly"
                    class="grid gap-1.5"
                >
                    <div :class="cn(RECURRENCE_ROW, 'items-start')">
                        <span :id="`${onId}-monthly`" :class="RECURRENCE_ROW_WORD">{{
                            labels.recurrenceOn
                        }}</span>
                        <RadioGroup
                            v-model="monthlyIndex"
                            :options="monthlyOptions"
                            :aria-labelledby="`${onId}-monthly`"
                            :aria-describedby="shortMonth ? shortMonthId : undefined"
                        />
                    </div>
                    <p
                        v-if="shortMonth"
                        :id="shortMonthId"
                        data-slot="recurrence-field-note"
                        :class="RECURRENCE_NOTE"
                    >
                        {{ shortMonth }}
                    </p>
                </div>

                <p
                    v-if="frequency === 'yearly'"
                    data-slot="recurrence-field-note"
                    :class="RECURRENCE_NOTE"
                >
                    {{ yearlyNote }}
                </p>

                <div data-slot="recurrence-field-ends" :class="RECURRENCE_ROW">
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

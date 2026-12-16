<script setup lang="ts">
import {
    CRON_FIELD_LABELS,
    BREAKPOINTS,
    CRON_FIELD_RANGES,
    CRON_PRESET_KINDS,
    CRON_PREVIEW_MAX,
    CRON_SEARCH_YEARS,
    checkCronField,
    cronFieldName,
    cronFromPreset,
    cronPresetOf,
    cronValidity,
    describeCron,
    describeCronError,
    formatCronRun,
    formatLabel,
    isTimeZone,
    nextCronRuns,
    parseCron,
    type CronPreset,
    type CronValidity,
} from '@noix-dev/brix-core';
import { computed, onBeforeUnmount, ref, useAttrs, useId, watch, type HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useLanguageOrRuntime } from '../../lib/pageLanguage';
import { cn } from '../../lib/cn';
import { consumerFirst, type Listener } from '../../lib/consumerFirst';
import { latchedModel } from '../../lib/latchedModel';
import { useBreakpoint } from '../../lib/useBreakpoint';
import { Button } from '../button';
import { Chip, ChipGroup } from '../chip';
import { Dialog } from '../dialog';
import { FormField } from '../form-field';
import { ClockIcon } from '../icon';
import { Input } from '../input';
import { SegmentedChoice } from '../segmented-choice';
import { SelectField } from '../select';
import {
    CRON_BUILDER_EXPRESSION,
    CRON_BUILDER_ROW,
    CRON_FIELD_BOX,
    CRON_FIELD_BUILDER_BUTTON,
    CRON_FIELD_ERROR,
    CRON_FIELD_INPUT,
    CRON_FIELD_NOTE,
    CRON_FIELD_RUNS,
} from './cronFieldClasses';
import type { FieldPassThrough } from '../../lib/passThrough';

defineOptions({ inheritAttrs: false });

/**
 * A text field for a cron expression: the classic five fields (minute, hour, day of the month,
 * month, day of the week) or a shorthand such as `@daily`, read by core's `parseCron`. Its value
 * is the text as typed: the field never rewrites it, except that applying the builder writes the
 * normalised expression.
 *
 * VALIDATION runs while typing, and from the first render when a value is given (an empty field
 * says nothing until something is typed into it). A refusal draws the invalid edge and an error
 * line under the box naming the field and the reason, from the label contract (`Hour: 25 is
 * outside 0 to 23.`), joined to the input's description and said through a polite live region
 * once the typing pauses for 700 ms. `validity` reports `{ valid, error?, normalized? }` for every
 * text the field validates. Seconds, a year field, `L`, `W`, `#`, `?` and `@reboot` are refused
 * with reasons of their own.
 *
 * THREE OPT-IN PARTS, all off by default, which leaves a validated text field:
 * - `describe` draws the schedule in plain words under the box (`describeCron`), joined to the
 *   input's description;
 * - `preview` lists the next `previewCount` runs (5, at most `CRON_PREVIEW_MAX`) in `timeZone`
 *   (the environment's when not given) and `locale`, the zone named in the heading. They are read
 *   from `now` (the moment of the render when not given) and computed again when the expression
 *   changes, never on a timer. A run in another year than `now`, in that zone, names its year;
 * - `builder` draws a button at the end of the box that opens a dialog: a choice of preset (every
 *   minute, hourly, daily, weekly, monthly, custom), each with only its own inputs, custom with one
 *   row per field, its range as the hint and its own error; the expression and its description
 *   live under them, and the next runs with `preview`. Apply writes the normalised expression and
 *   closes, Cancel drops the draft, and Apply is disabled while the draft is refused. An
 *   expression no preset fits opens on custom with its five rows filled. The focus returns to the
 *   button. Below `md` the dialog is the bottom sheet.
 *
 * `disabled` fades the box and its button; `readonly` (an attribute) keeps the text and draws no
 * builder button. `class` and `style` land on the root; every other attribute (`id`, `aria-*`,
 * `readonly`, listeners) on the input, so `v-bind="attrs"` from a `FormField` reaches it, and the
 * builder button is named by its own words and the field's label. A consumer's `input` listener
 * runs before the field's own.
 *
 * Wording is the label contract's (`cron*`, with `cancel` for the dialog's other button); the
 * language of the weekday and month names and of the times is `locale`, else the provided language
 * (`createUiLanguage`), else the document's once the field has mounted, else the runtime's.
 *
 * @slot builder-icon - - The glyph on the builder button, in place of the package's clock.
 */
const props = withDefaults(
    defineProps<
        {
            /** The expression as typed. Leave it out and the field keeps its own. */
            modelValue?: string;
            /** Draws the builder button and its dialog. */
            builder?: boolean;
            /** Draws the schedule in plain words under the box. */
            describe?: boolean;
            /** Lists the next runs under the box. */
            preview?: boolean;
            /** How many runs the preview lists: 5, at most `CRON_PREVIEW_MAX`. */
            previewCount?: number;
            /** The zone the schedule runs in and the preview is drawn in; the environment's when not given. */
            timeZone?: string;
            /**
             * The language of names and times; when not given, the provided one, else the document's.
             */
            locale?: string;
            /** The moment the preview counts from; the moment of the render when not given. */
            now?: Date;
            /** Shown while the field is empty. */
            placeholder?: string;
            /** Greys the field and its button out. */
            disabled?: boolean;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<
            FieldPassThrough,
            'placeholder' | 'disabled' | 'type' | 'autocomplete' | 'spellcheck'
        >
    >(),
    {
        modelValue: undefined,
        builder: false,
        describe: false,
        preview: false,
        previewCount: 5,
        timeZone: undefined,
        locale: undefined,
        now: undefined,
        placeholder: undefined,
        disabled: false,
        class: undefined,
    },
);

const emit = defineEmits<{
    /** Called with the text on every edit, and with the normalised expression the builder applies. */
    (e: 'update:modelValue', value: string): void;
    /** Called with `{ valid, error?, normalized? }` for every text the field validates. */
    (e: 'validity', value: CronValidity): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(CRON_FIELD_LABELS);
const errorId = useId();
const describeId = useId();
const buttonWordsId = useId();
const atId = useId();
const onId = useId();
const expressionId = useId();

const model = latchedModel<string>(() => props.modelValue, '');
const text = ref(model.current.value ?? '');
/** Whether the field shows its verdict: from a given value, or from the first edit. */
const touched = ref(text.value !== '');
const announcement = ref('');
let pause: ReturnType<typeof setTimeout> | undefined;

watch(
    () => model.current.value,
    (value) => {
        const next = value ?? '';
        if (next === text.value) return;
        text.value = next;
        if (next !== '') touched.value = true;
    },
);

onBeforeUnmount(() => clearTimeout(pause));

const parsed = computed(() => parseCron(text.value));
const shownError = computed(() => (touched.value && !parsed.value.ok ? parsed.value.error : null));
const errorText = computed(() =>
    shownError.value ? describeCronError(shownError.value, { labels: labels.value }) : '',
);

let reported: string | null = null;
watch(
    [text, touched],
    () => {
        if (!touched.value || reported === text.value) return;
        reported = text.value;
        emit('validity', cronValidity(text.value));
    },
    { immediate: true },
);

// The provided language, else the document's once the field has mounted, else the runtime's.
const locale = useLanguageOrRuntime(() => props.locale);
const zone = computed(() =>
    props.timeZone && isTimeZone(props.timeZone)
        ? props.timeZone
        : Intl.DateTimeFormat().resolvedOptions().timeZone,
);
const count = computed(() =>
    Math.max(1, Math.min(CRON_PREVIEW_MAX, Math.floor(props.previewCount) || 1)),
);

function describeText(expression: string): string | null {
    const reading = parseCron(expression);
    return reading.ok
        ? describeCron(reading.schedule, { locale: locale.value, labels: labels.value })
        : null;
}

function runsOf(expression: string): { iso: string; text: string }[] {
    const reading = parseCron(expression);
    if (!reading.ok) return [];
    const from = props.now ?? new Date();
    return nextCronRuns(reading.schedule, {
        from,
        count: count.value,
        timeZone: zone.value,
    }).map((date) => ({
        iso: date.toISOString(),
        text: formatCronRun(date, { locale: locale.value, timeZone: zone.value, from }),
    }));
}

const description = computed(() =>
    props.describe && parsed.value.ok ? describeText(text.value) : null,
);
const runs = computed(() => (props.preview && parsed.value.ok ? runsOf(text.value) : null));
const runsHeading = computed(() =>
    formatLabel(labels.value.cronFieldNextRuns, { zone: zone.value }),
);
const noRuns = computed(() =>
    formatLabel(labels.value.cronFieldNoRuns, { years: CRON_SEARCH_YEARS }),
);

function setText(value: string): void {
    text.value = value;
    touched.value = true;
    model.set(value);
    emit('update:modelValue', value);
}

const own: Record<string, Listener> = {
    onInput(event) {
        setText((event.target as HTMLInputElement).value);
        announcement.value = '';
        clearTimeout(pause);
        pause = setTimeout(() => {
            announcement.value = errorText.value;
        }, 700);
    },
};

const readOnly = computed(() => attrs.readonly !== undefined && attrs.readonly !== false);
const isDisabled = computed(
    () => props.disabled || (attrs.disabled !== undefined && attrs.disabled !== false),
);
const showsBuilder = computed(() => props.builder && !readOnly.value);
const invalid = computed(
    () =>
        Boolean(shownError.value) ||
        attrs['aria-invalid'] === 'true' ||
        attrs['aria-invalid'] === true,
);

const inputAttrs = computed(() => {
    const rest = Object.fromEntries(
        Object.entries(attrs).filter(([key]) => !['class', 'style'].includes(key)),
    );
    const describedBy =
        [
            rest['aria-describedby'] as string | undefined,
            shownError.value ? errorId : undefined,
            description.value ? describeId : undefined,
        ]
            .filter(Boolean)
            .join(' ') || undefined;
    return consumerFirst(
        {
            ...rest,
            'aria-describedby': describedBy,
            'aria-invalid': invalid.value ? 'true' : undefined,
            disabled: isDisabled.value ? true : undefined,
        },
        own,
    );
});

/** The button's name: its own words, then the field's label when a `FormField` names one. */
const buttonLabelledBy = computed(() => {
    const field = attrs['aria-labelledby'] as string | undefined;
    return field ? `${buttonWordsId} ${field}` : buttonWordsId;
});

// --- The builder. ---

const narrow = useBreakpoint(`(max-width: ${BREAKPOINTS.md - 1}px)`);
const open = ref(false);
const builderButton = ref<HTMLButtonElement | null>(null);

type Kind = (typeof CRON_PRESET_KINDS)[number];
const kind = ref<Kind>('daily');
const minute = ref(0);
const hour = ref(0);
const day = ref(1);
const weekdays = ref<number[]>([1, 2, 3, 4, 5]);
const fields = ref<string[]>(['0', '0', '*', '*', '*']);

function tokensOf(expression: string): string[] | null {
    const reading = parseCron(expression);
    if (reading.ok) return [...reading.schedule.fields];
    const tokens = expression.trim().split(/\s+/);
    return tokens.length === 5 ? tokens : null;
}

function openBuilder(): void {
    if (isDisabled.value) return;
    const reading = parseCron(text.value);
    const preset: CronPreset = reading.ok
        ? cronPresetOf(reading.schedule)
        : text.value.trim() === ''
          ? { kind: 'daily', hour: 0, minute: 0 }
          : { kind: 'custom' };
    kind.value = preset.kind;
    minute.value = 'minute' in preset ? preset.minute : 0;
    hour.value = 'hour' in preset ? preset.hour : 0;
    day.value = preset.kind === 'monthly' ? preset.day : 1;
    weekdays.value = preset.kind === 'weekly' ? [...preset.weekdays] : [1, 2, 3, 4, 5];
    fields.value = tokensOf(text.value) ?? ['0', '0', '*', '*', '*'];
    open.value = true;
}

const draft = computed(() => {
    switch (kind.value) {
        case 'minutely':
            return cronFromPreset({ kind: 'minutely' });
        case 'hourly':
            return cronFromPreset({ kind: 'hourly', minute: minute.value });
        case 'daily':
            return cronFromPreset({ kind: 'daily', hour: hour.value, minute: minute.value });
        case 'weekly':
            return cronFromPreset({
                kind: 'weekly',
                weekdays: weekdays.value,
                hour: hour.value,
                minute: minute.value,
            });
        case 'monthly':
            return cronFromPreset({
                kind: 'monthly',
                day: day.value,
                hour: hour.value,
                minute: minute.value,
            });
        default:
            return fields.value.map((field) => field.trim()).join(' ');
    }
});

function chooseKind(next: string): void {
    // The custom rows start from the draft as it stands, so switching to them loses nothing.
    if (next === 'custom' && kind.value !== 'custom') {
        fields.value = tokensOf(draft.value) ?? fields.value;
    }
    kind.value = next as Kind;
}

const noDay = computed(() => kind.value === 'weekly' && weekdays.value.length === 0);
const draftParsed = computed(() => parseCron(draft.value));
const draftError = computed(() => {
    if (noDay.value) return labels.value.cronBuilderNoDay;
    if (draftParsed.value.ok) return null;
    // A custom row names its own refusal beside it; this line takes what no row can.
    if (kind.value === 'custom' && rowErrors.value.some(Boolean)) return null;
    return describeCronError(draftParsed.value.error, { labels: labels.value });
});
const draftDescription = computed(() => (noDay.value ? null : describeText(draft.value)));
const draftRuns = computed(() => (props.preview && !noDay.value ? runsOf(draft.value) : null));
const canApply = computed(() => draftParsed.value.ok && !noDay.value);

const rowErrors = computed(() =>
    fields.value.map((field, index) => {
        const error = checkCronField(index, field);
        return error ? describeCronError(error, { labels: labels.value }) : undefined;
    }),
);

function apply(): void {
    if (!draftParsed.value.ok || noDay.value) return;
    setText(draftParsed.value.normalized);
    open.value = false;
}

function returnFocus(): void {
    builderButton.value?.focus();
}

const presetOptions = computed(() => {
    const words: Record<Kind, string> = {
        minutely: labels.value.cronPresetMinutely,
        hourly: labels.value.cronPresetHourly,
        daily: labels.value.cronPresetDaily,
        weekly: labels.value.cronPresetWeekly,
        monthly: labels.value.cronPresetMonthly,
        custom: labels.value.cronPresetCustom,
    };
    return CRON_PRESET_KINDS.map((value) => ({ value, label: words[value] }));
});

const pad = (value: number) => String(value).padStart(2, '0');
const numbers = (from: number, to: number, label: (value: number) => string) =>
    Array.from({ length: to - from + 1 }, (_, index) => ({
        value: String(from + index),
        label: label(from + index),
    }));
const minuteOptions = numbers(0, 59, pad);
const hourOptions = numbers(0, 23, pad);
const dayOptions = numbers(1, 31, String);

/** The days of the week, Monday first, by their short names in the field's language. */
const weekdayChips = computed(() => {
    let format: Intl.DateTimeFormat;
    try {
        format = new Intl.DateTimeFormat(locale.value, { weekday: 'short', timeZone: 'UTC' });
    } catch {
        format = new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' });
    }
    return [1, 2, 3, 4, 5, 6, 0].map((value) => ({
        value,
        label: format.format(new Date(Date.UTC(2001, 0, 7 + value))),
    }));
});

function toggleWeekday(value: number, pressed: boolean): void {
    const others = weekdays.value.filter((entry) => entry !== value);
    weekdays.value = pressed ? [...others, value].sort((a, b) => a - b) : others;
}

function rangeHint(index: number): string {
    const range = CRON_FIELD_RANGES[index]!;
    return formatLabel(labels.value.cronBuilderRange, { min: range.min, max: range.max });
}
</script>

<template>
    <div
        data-slot="cron-field"
        :class="cn('grid gap-1.5', props.class)"
        :style="attrs.style as HTMLAttributes['style']"
    >
        <div data-slot="input" :aria-invalid="invalid ? 'true' : undefined" :class="CRON_FIELD_BOX">
            <input
                v-bind="inputAttrs"
                data-slot="cron-field-input"
                type="text"
                autocomplete="off"
                autocapitalize="off"
                spellcheck="false"
                :value="text"
                :placeholder="props.placeholder"
                :class="CRON_FIELD_INPUT"
            />
            <template v-if="showsBuilder">
                <span :id="buttonWordsId" class="sr-only">{{ labels.cronFieldBuilder }}</span>
                <button
                    ref="builderButton"
                    type="button"
                    data-slot="cron-field-builder"
                    aria-haspopup="dialog"
                    :aria-expanded="open ? 'true' : 'false'"
                    :aria-labelledby="buttonLabelledBy"
                    :disabled="isDisabled"
                    :class="CRON_FIELD_BUILDER_BUTTON"
                    @click="openBuilder"
                >
                    <slot name="builder-icon"><ClockIcon /></slot>
                </button>
            </template>
            <span role="status" aria-live="polite" class="sr-only">{{ announcement }}</span>
        </div>
        <p v-if="shownError" :id="errorId" data-slot="cron-field-error" :class="CRON_FIELD_ERROR">
            {{ errorText }}
        </p>
        <p
            v-if="description"
            :id="describeId"
            data-slot="cron-field-description"
            :class="CRON_FIELD_NOTE"
        >
            {{ description }}
        </p>
        <div v-if="runs" data-slot="cron-field-preview" :class="CRON_FIELD_NOTE">
            <p>{{ runsHeading }}</p>
            <ul v-if="runs.length > 0" :class="CRON_FIELD_RUNS">
                <li v-for="run in runs" :key="run.iso">
                    <time :datetime="run.iso">{{ run.text }}</time>
                </li>
            </ul>
            <p v-else>{{ noRuns }}</p>
        </div>

        <Dialog
            v-if="showsBuilder"
            v-model:open="open"
            :title="labels.cronFieldBuilderTitle"
            size="md"
            :sheet="narrow"
            @close-auto-focus="returnFocus"
        >
            <div data-slot="cron-field-builder-body" class="grid gap-4">
                <SegmentedChoice
                    :model-value="kind"
                    :options="presetOptions"
                    :group-label="labels.cronPresetGroup"
                    testid-prefix="cron-preset"
                    @update:model-value="chooseKind"
                />

                <FormField v-if="kind === 'hourly'" :label="labels.cronBuilderAtMinute">
                    <template #default="{ attrs: field }">
                        <SelectField
                            v-bind="field"
                            :model-value="String(minute)"
                            :options="minuteOptions"
                            class="w-24"
                            @update:model-value="minute = Number($event)"
                        />
                    </template>
                </FormField>

                <div
                    v-if="kind === 'weekly'"
                    data-slot="cron-field-weekdays"
                    :class="CRON_BUILDER_ROW"
                >
                    <span :id="onId">{{ labels.cronBuilderOn }}</span>
                    <ChipGroup :aria-labelledby="onId">
                        <Chip
                            v-for="chip in weekdayChips"
                            :key="chip.value"
                            kind="toggle"
                            :label="chip.label"
                            :pressed="weekdays.includes(chip.value)"
                            :data-weekday="chip.value"
                            @update:pressed="toggleWeekday(chip.value, $event)"
                        />
                    </ChipGroup>
                </div>

                <FormField v-if="kind === 'monthly'" :label="labels.cronBuilderOnDay">
                    <template #default="{ attrs: field }">
                        <SelectField
                            v-bind="field"
                            :model-value="String(day)"
                            :options="dayOptions"
                            class="w-24"
                            @update:model-value="day = Number($event)"
                        />
                    </template>
                </FormField>

                <div
                    v-if="kind === 'daily' || kind === 'weekly' || kind === 'monthly'"
                    role="group"
                    :aria-labelledby="atId"
                    data-slot="cron-field-time"
                    :class="CRON_BUILDER_ROW"
                >
                    <span :id="atId">{{ labels.cronBuilderAt }}</span>
                    <SelectField
                        :model-value="String(hour)"
                        :options="hourOptions"
                        :aria-label="labels.cronFieldHour"
                        class="w-20"
                        @update:model-value="hour = Number($event)"
                    />
                    <span aria-hidden="true">:</span>
                    <SelectField
                        :model-value="String(minute)"
                        :options="minuteOptions"
                        :aria-label="labels.cronFieldMinute"
                        class="w-20"
                        @update:model-value="minute = Number($event)"
                    />
                </div>

                <div v-if="kind === 'custom'" data-slot="cron-field-rows" class="grid gap-3">
                    <FormField
                        v-for="(_, index) in fields"
                        :key="index"
                        :label="cronFieldName(index, labels)"
                        :hint="rangeHint(index)"
                        :error="rowErrors[index]"
                        :data-field="index"
                    >
                        <template #default="{ attrs: field }">
                            <Input
                                v-bind="field"
                                class="font-mono"
                                autocomplete="off"
                                spellcheck="false"
                                :model-value="fields[index]"
                                @update:model-value="fields[index] = String($event)"
                            />
                        </template>
                    </FormField>
                </div>

                <div data-slot="cron-field-draft" class="border-border grid gap-1.5 border-t pt-3">
                    <span :id="expressionId" class="sr-only">{{
                        labels.cronBuilderExpression
                    }}</span>
                    <output
                        :aria-labelledby="expressionId"
                        data-slot="cron-field-draft-expression"
                        :class="CRON_BUILDER_EXPRESSION"
                        >{{ draft }}</output
                    >
                    <p
                        v-if="draftError"
                        data-slot="cron-field-draft-error"
                        :class="CRON_FIELD_ERROR"
                    >
                        {{ draftError }}
                    </p>
                    <p
                        v-else-if="draftDescription"
                        data-slot="cron-field-draft-description"
                        :class="CRON_FIELD_NOTE"
                    >
                        {{ draftDescription }}
                    </p>
                    <div v-if="draftRuns && draftRuns.length > 0" :class="CRON_FIELD_NOTE">
                        <p>{{ runsHeading }}</p>
                        <ul :class="CRON_FIELD_RUNS">
                            <li v-for="run in draftRuns" :key="run.iso">
                                <time :datetime="run.iso">{{ run.text }}</time>
                            </li>
                        </ul>
                    </div>
                </div>
            </div>
            <template #footer>
                <Button type="button" variant="outline" @click="open = false">
                    {{ labels.cancel }}
                </Button>
                <Button
                    type="button"
                    data-testid="cron-field-apply"
                    :disabled="!canApply"
                    @click="apply"
                >
                    {{ labels.cronFieldApply }}
                </Button>
            </template>
        </Dialog>
    </div>
</template>

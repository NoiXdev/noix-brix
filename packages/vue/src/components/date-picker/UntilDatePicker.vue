<script setup lang="ts">
import type { DateFormatPattern, WeekStart } from '@noix-dev/brix-core';
import { DATE_PICKER_LABELS } from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { computed, useAttrs } from 'vue';
import type { HTMLAttributes } from 'vue';
import { cn } from '../../lib/cn';
import { CheckIcon } from '../icon';
import DatePicker from './DatePicker.vue';
import { resolveTodayZone } from './todayZone';
import type { FieldPassThrough } from '../../lib/passThrough';

/**
 * The end of a period that may still be running: a date field with an open-end button
 * attached to its right. Pressed, the period has no end date: the date is emptied and the
 * field shows the `dateToday` label until the button is pressed again. Only the button
 * switches, never the row around it. The button's text is the `dateOpenEnd` label;
 * `openEndLabel` overrides it.
 *
 * Models: `v-model` is the ISO date ('' when empty), `v-model:open-end` the switch. Like
 * `DatePicker`, id / name / data-testid / aria-* land on the inner text input; the button
 * gets the data-testid with `-open-end`, the `dateToday` box with `-today`.
 *
 * Published on `@noix-dev/brix-vue/date-picker` with `DatePicker`, for the same reason (ADR 0014).
 * `locale`, `format`, `week-start` and `time-zone` are passed to the field (see `DatePicker`).
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The date as ISO `'YYYY-MM-DD'`, or `''` for none. */
            modelValue: string;
            /**
             * Whether the period has no end: the field shows the `dateToday` label and the date
             * stays empty.
             */
            openEnd: boolean;
            /** Overrides the `dateOpenEnd` label. */
            openEndLabel?: string;
            /** The earliest date that can be typed or picked, as ISO; no limit when empty. */
            min?: string;
            /** The latest date that can be typed or picked, as ISO; no limit when empty. */
            max?: string;
            /** Greys the field and the open-end button out. */
            disabled?: boolean;
            /** The field's language (see `DatePicker`). */
            locale?: string;
            /** The field's typed and shown format (see `DatePicker`). */
            format?: 'locale' | DateFormatPattern;
            /** The calendar's first column (see `DatePicker`). */
            weekStart?: WeekStart;
            /**
             * The IANA zone whose date is today in the field's calendar (see `DatePicker`); the
             * browser's own when not given or not known, the latter with a development warning.
             */
            timeZone?: string;
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<FieldPassThrough, 'min' | 'max' | 'disabled' | 'placeholder'>
    >(),
    {
        openEndLabel: undefined,
        min: '',
        max: '',
        disabled: false,
        locale: undefined,
        format: undefined,
        weekStart: undefined,
        timeZone: undefined,
        class: undefined,
    },
);

const emit = defineEmits<{
    /**
     * The committed date as ISO `'YYYY-MM-DD'`, or `''` when the field is cleared or the end is
     * opened.
     */
    (e: 'update:modelValue', value: string): void;
    /** The open-end button was pressed: the new state of the switch. */
    (e: 'update:openEnd', value: boolean): void;
}>();

const attrs = useAttrs();
const labels = useFamilyLabels(DATE_PICKER_LABELS);

const testId = computed(() => attrs['data-testid'] as string | undefined);
/** The zone the field is given: a known one, else none (warned about here, under this name). */
const zone = computed(() => resolveTodayZone('UntilDatePicker', props.timeZone));
const buttonLabel = computed(() => props.openEndLabel ?? labels.value.dateOpenEnd);

function toggle(): void {
    const next = !props.openEnd;
    emit('update:openEnd', next);
    if (next && props.modelValue !== '') {
        emit('update:modelValue', '');
    }
}
</script>

<template>
    <div data-slot="until-date-picker" :class="cn('flex w-full min-w-0', props.class)">
        <div
            v-if="props.openEnd"
            data-slot="until-date-picker-label"
            :data-testid="testId ? `${testId}-today` : undefined"
            class="border-input bg-input/50 dark:bg-input/80 text-primary flex h-8 min-w-0 flex-1 items-center rounded-l-lg border px-2.5 text-sm font-semibold"
        >
            {{ labels.dateToday }}
        </div>
        <DatePicker
            v-else
            v-bind="attrs"
            class="min-w-0 flex-1 [&>div]:rounded-r-none"
            :model-value="props.modelValue"
            :min="props.min"
            :max="props.max"
            :disabled="props.disabled"
            :locale="props.locale"
            :format="props.format"
            :week-start="props.weekStart"
            :time-zone="zone"
            @update:model-value="(value) => emit('update:modelValue', value)"
        />
        <button
            type="button"
            data-slot="until-date-picker-toggle"
            :data-testid="testId ? `${testId}-open-end` : undefined"
            :aria-pressed="props.openEnd ? 'true' : 'false'"
            :disabled="props.disabled"
            :class="
                cn(
                    'flex h-8 shrink-0 items-center gap-1 rounded-r-lg border border-l-0 px-2.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset disabled:cursor-not-allowed disabled:opacity-50',
                    props.openEnd
                        ? 'border-primary bg-primary text-primary-foreground focus-visible:ring-primary-foreground hover:opacity-90'
                        : 'border-input bg-muted/50 text-foreground hover:bg-muted',
                )
            "
            @click="toggle"
        >
            <CheckIcon v-if="props.openEnd" aria-hidden="true" class="size-3.5" />
            {{ buttonLabel }}
        </button>
    </div>
</template>

<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import { METER_LABELS, formatLabel, meterShares, readMeter } from '@noix-dev/brix-core';
import { computed, useAttrs, useId } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import type { StateTone } from '../badge';
import {
    METER_BAR_FILL,
    METER_BAR_HEAD,
    METER_BAR_LABEL,
    METER_BAR_READOUT,
    METER_BAR_ROOT,
    METER_BAR_SHARE,
    METER_BAR_SHARE_ALONE,
    meterBarFillClass,
    meterBarTrackClass,
    type MeterBarSize,
} from './meterBarClasses';

/**
 * A meter: one horizontal bar for a value out of a maximum, with a label and a readout of the
 * value and its share, drawn in HTML with the width as an inline percentage.
 *
 * It is output only: it is not a tab stop and has no hover, disabled or invalid state. The share
 * is the value over `max` in tenths of a percent, written with at most one decimal in the locale
 * (`meterShares` and `readMeter` in core); a value above 0 never reads 0% and its fill is never
 * under 4px, and the fill is as long as the share. A value below 0 or not a finite number reads
 * as 0; at 0 no fill is drawn. A `max` of 0 or below draws the empty track and writes no share.
 * Above the maximum the fill stops at the whole track, `aria-valuenow` is clamped to `max`, and
 * the value text and the readout write the true value and share ("44 h, 110%"); the tone stays the
 * caller's. With a `max` of 0 or below the track's `aria-valuemax` is 1 and `aria-valuenow` 0, so
 * the range a reader is given is never empty.
 *
 * The fill is `--primary`, or the badge's dot fill of a state `tone`. `role` names a custom
 * property instead (`--series-2`), wins over `tone`, and is taken only when it is `--` and word
 * characters: anything else is ignored. A role the caller names is theirs to measure against the
 * `--muted` track. Two series roles are under 3:1 there: `--series-1` in graphite dark (2.92) and
 * noix dark (2.99), while kingfisher dark clears it at 3.05, and `--series-5` in every light mode
 * (2.77). The readout writes every value, so the fill is never the only cue for the value. A tone's
 * meaning (that 44 of 40 h is too many, say) is carried by its colour alone, so the caller says it
 * in words, in the label or in the text around the meter.
 *
 * The track is `role="meter"`, named by `label`; without one, a caller's `aria-label` or
 * `aria-labelledby` names the track rather than the root, which takes no ARIA role. A meter needs
 * one of the three: with none it has no accessible name. A `label` wins over a caller's
 * `aria-labelledby`. Without a label the head still holds the readout unless `readout` is `none`. Its
 * `aria-valuetext` is the value and the share (`meterValueText`) whatever `readout` shows, and
 * the visible readout is hidden from assistive technology so nothing is read twice. Nothing moves:
 * a caller who wants a transition puts one on the fill through a class. `class` and every other
 * attribute land on the root.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The value; below 0 or not finite reads as 0, above `max` is written as it is. */
            value: number;
            /** The maximum; 0 or below draws the empty track and writes no share. */
            max?: number;
            /** The name and the head's start; without it a caller names the meter with `aria-label`. */
            label?: string;
            /** What the head's end shows; the value text always carries both. */
            readout?: 'both' | 'value' | 'share' | 'none';
            /** Written after the value, after a no-break space (`h`). */
            unit?: string;
            /** Turns the value into text; the number in `locale` when not given. `unit` still follows. */
            format?: (value: number) => string;
            /**
             * The locale the value and the share are written in; the provided language
             * (`createUiLanguage`) when not given, else the runtime's own.
             */
            locale?: string;
            /** The fill: one of the badge's state tones; `--primary` when not given. */
            tone?: StateTone;
            /** A custom property's name for the fill (`--series-2`); wins over `tone`. */
            role?: string;
            /** `md` draws the track 8px tall, `sm` 4px. */
            size?: MeterBarSize;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    {
        max: 100,
        label: undefined,
        readout: 'both',
        unit: undefined,
        format: undefined,
        locale: undefined,
        tone: undefined,
        role: undefined,
        size: 'md',
        class: undefined,
    },
);

const ROLE = /^--[\w-]+$/;

const attrs = useAttrs();
const labels = useFamilyLabels(METER_LABELS);
const language = useUiLanguage();
const labelId = `meter-${useId()}`;

/**
 * Every attribute but the two that name the track. A function the render calls rather than a
 * `computed`: spreading `attrs` reads no key, so a computed that first ran on no attributes would
 * track nothing and keep that empty object when attributes arrive later.
 */
const rootAttrs = (): Record<string, unknown> => {
    const rest: Record<string, unknown> = { ...attrs };
    for (const key of ['aria-label', 'ariaLabel', 'aria-labelledby', 'ariaLabelledby']) {
        delete rest[key];
    }
    return rest;
};

const callerLabel = computed(() => (attrs['aria-label'] ?? attrs.ariaLabel) as string | undefined);
const callerLabelledBy = computed(
    () => (attrs['aria-labelledby'] ?? attrs.ariaLabelledby) as string | undefined,
);

const reading = computed(() =>
    readMeter({
        value: props.value,
        max: props.max,
        share: meterShares([props.value], props.max)[0] ?? null,
        unit: props.unit,
        format: props.format,
        locale: props.locale ?? language.value,
    }),
);

const spoken = computed(() =>
    reading.value.shareText === null
        ? reading.value.valueText
        : formatLabel(labels.value.meterValueText, {
              value: reading.value.valueText,
              share: reading.value.shareText,
          }),
);

const role = computed(() =>
    props.role !== undefined && ROLE.test(props.role) ? props.role : null,
);
</script>

<template>
    <div v-bind="rootAttrs()" data-slot="meter" :class="cn(METER_BAR_ROOT, props.class)">
        <div
            v-if="props.label || props.readout !== 'none'"
            data-slot="meter-head"
            :class="METER_BAR_HEAD"
        >
            <span
                v-if="props.label"
                :id="labelId"
                data-slot="meter-label"
                :class="METER_BAR_LABEL"
                >{{ props.label }}</span
            >
            <span
                v-if="props.readout !== 'none'"
                data-slot="meter-readout"
                aria-hidden="true"
                :class="METER_BAR_READOUT"
            >
                <template v-if="props.readout === 'both'"
                    >{{ reading.valueText
                    }}<span v-if="reading.shareText !== null" :class="METER_BAR_SHARE">{{
                        reading.shareText
                    }}</span></template
                >
                <template v-else-if="props.readout === 'value'">{{ reading.valueText }}</template>
                <span v-else-if="reading.shareText !== null" :class="METER_BAR_SHARE_ALONE">{{
                    reading.shareText
                }}</span>
                <template v-else>{{ reading.valueText }}</template>
            </span>
        </div>
        <span
            data-slot="meter-track"
            role="meter"
            :class="meterBarTrackClass(props.size)"
            :aria-labelledby="props.label ? labelId : callerLabelledBy"
            :aria-label="callerLabel"
            aria-valuemin="0"
            :aria-valuemax="reading.rangeMax"
            :aria-valuenow="reading.now"
            :aria-valuetext="spoken"
        >
            <span
                v-if="reading.drawn"
                data-slot="meter-fill"
                :class="cn(METER_BAR_FILL, role ? undefined : meterBarFillClass(props.tone))"
                :style="{
                    width: `${reading.width}%`,
                    backgroundColor: role ? `var(${role})` : undefined,
                }"
            />
        </span>
    </div>
</template>

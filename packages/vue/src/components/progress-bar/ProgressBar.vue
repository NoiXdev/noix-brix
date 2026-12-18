<script setup lang="ts">
import {
    PROGRESS_BAR_LABELS,
    announceDue,
    formatLabel,
    formatShare,
    progressPercent,
} from '@noix-dev/brix-core';
import { computed, onMounted, ref, useAttrs, useId, watch } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import type { ElementPassThrough } from '../../lib/passThrough';
import type { StateTone } from '../badge';
import {
    METER_BAR_FILL,
    METER_BAR_HEAD,
    METER_BAR_LABEL,
    METER_BAR_READOUT,
    METER_BAR_SHARE,
    meterBarFillClass,
    meterBarTrackClass,
    type MeterBarSize,
} from '../meter/meterBarClasses';
import {
    PROGRESS_BAR,
    PROGRESS_BAR_DETAIL,
    PROGRESS_BAR_END_READOUT,
    PROGRESS_BAR_END_ROW,
    PROGRESS_BAR_END_TRACK,
    PROGRESS_BAR_STATUS,
    PROGRESS_BAR_SWEEP,
} from './progressBarClasses';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

/**
 * A progress bar for work that is under way: determinate or indeterminate, named, with a readout
 * the caller formats.
 *
 * The track is `role="progressbar"`, named by `label`; without one, a caller's `aria-label` or
 * `aria-labelledby` names the track rather than the root. It needs one of the three, and warns once
 * in development without. With a `value` it is determinate: `aria-valuenow` is the whole percent
 * (`progressPercent` in core) and the fill is the exact share, never under 4px; at 0, or with a
 * `max` of 0 or below, no fill is drawn. Without a value (`null`, the default) it is indeterminate:
 * no `aria-valuenow`, and a third of the track sweeps across it, standing still in the middle under
 * reduced motion.
 *
 * The readout is the caller's text (`9.6 MB of 31 MB`), and `share` follows it in the muted ink;
 * without a readout a determinate bar writes its percent. `aria-valuetext` is the readout and the
 * share joined by a comma, wherever the readout is shown: above the bar after the label (`head`,
 * which is drawn only with a `label`), after the bar (`end`), or not at all (`none`). The visible
 * readout is hidden from assistive technology, so nothing is read twice. `detail` is a second line,
 * cut to one line with its whole text in `title`, outside the name and the value text.
 *
 * With `announce`, a status line speaks the bar's name and value text at each new quarter, at most
 * every ten seconds, and its name and "done" at the end (`announceDue` in core); nothing is spoken
 * when it mounts, while it is indeterminate, or on a server. `class` and every other attribute land
 * on the root.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** How far the work is, out of `max`; `null` (the default) is indeterminate. */
            value?: number | null;
            /** The amount of the whole work; 0 or below draws the empty track. */
            max?: number;
            /** The name, drawn above the bar; without it name the bar with `aria-label`. */
            label?: string;
            /** The caller's readout (`9.6 MB of 31 MB`); the percent when not given. */
            readout?: string;
            /** Written after the readout in the muted ink (`31%`), and in the value text. */
            share?: string;
            /** Where the readout is shown: after the label, after the bar, or not at all. */
            readoutPosition?: 'head' | 'end' | 'none';
            /** A second line under the bar, cut to one line with its whole text in `title`. */
            detail?: string;
            /** The fill: one of the badge's state tones; `--primary` when not given. */
            tone?: StateTone;
            /** `md` draws the track 8px tall, `sm` 4px. */
            size?: MeterBarSize;
            /** Speaks the progress at each quarter, at most every ten seconds, and at the end. */
            announce?: boolean;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    {
        value: null,
        max: 100,
        label: undefined,
        readout: undefined,
        share: undefined,
        readoutPosition: 'head',
        detail: undefined,
        tone: undefined,
        size: 'md',
        announce: false,
        class: undefined,
    },
);

const attrs = useAttrs();
const labels = useFamilyLabels(PROGRESS_BAR_LABELS);
const language = useUiLanguage();
const labelId = `progress-bar-${useId()}`;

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

const callerLabel = (): string | undefined =>
    (attrs['aria-label'] ?? attrs.ariaLabel) as string | undefined;
const callerLabelledBy = (): string | undefined =>
    (attrs['aria-labelledby'] ?? attrs.ariaLabelledby) as string | undefined;

const percent = computed(() => progressPercent(props.value, props.max));

/** The exact share, clamped to 0-100, or `null` while indeterminate or when nothing is drawn. */
const width = computed(() => {
    const value = props.value;
    if (value === null || value === undefined) return null;
    if (!Number.isFinite(props.max) || props.max <= 0) return null;
    if (!Number.isFinite(value) || value <= 0) return null;
    return Math.min(value / props.max, 1) * 100;
});

/** The readout as it is drawn: the caller's, else the percent of a determinate bar. */
const readoutText = computed(() => {
    if (props.readout !== undefined && props.readout !== '') return props.readout;
    return percent.value === null ? undefined : formatShare(percent.value * 10, language.value);
});

const valueText = computed(() => {
    const base = readoutText.value;
    if (base === undefined) return undefined;
    return props.share !== undefined && props.share !== '' ? `${base}, ${props.share}` : base;
});

const headReadout = computed(
    () => props.label && props.readoutPosition === 'head' && readoutText.value !== undefined,
);
const endReadout = computed(
    () => props.readoutPosition === 'end' && readoutText.value !== undefined,
);

const spoken = ref('');
let previous = 0;
let lastAt: number | null = null;

/** The bar's name as it is spoken, read from the document when it comes from another element. */
const spokenName = (): string => {
    if (props.label) return props.label;
    const label = callerLabel();
    if (label) return label;
    const ids = callerLabelledBy();
    if (!ids) return '';
    return ids
        .split(/\s+/)
        .map((id) => document.getElementById(id)?.textContent?.trim() ?? '')
        .filter(Boolean)
        .join(' ');
};

onMounted(() => {
    previous = percent.value ?? 0;
    if (
        process.env.NODE_ENV !== 'production' &&
        !props.label &&
        !callerLabel() &&
        !callerLabelledBy()
    ) {
        console.warn(
            'Warning: `ProgressBar` needs a name: give it `label`, `aria-label` or `aria-labelledby`.',
        );
    }
    watch(
        () => props.announce,
        (on) => {
            if (on) {
                previous = percent.value ?? 0;
                lastAt = null;
            }
        },
    );
    watch(percent, (next) => {
        if (!props.announce) return;
        // A restart (the value falls back under the first quarter, to 0, or goes indeterminate)
        // is a new run, measured from where it went back to. A smaller drop is jitter: it keeps
        // the last announced value and the 10 s window.
        if (next === null || (next < 25 && next < previous)) {
            previous = next ?? 0;
            lastAt = null;
        }
        const now = Date.now();
        const due = announceDue(previous, next, lastAt, now);
        if (due === null || next === null) return;
        previous = next;
        lastAt = now;
        const label = spokenName();
        spoken.value =
            due === 'done'
                ? formatLabel(labels.value.progressBarDone, { label })
                : formatLabel(labels.value.progressBarAnnounce, {
                      label,
                      readout: valueText.value ?? '',
                  });
    });
});
</script>

<template>
    <div v-bind="rootAttrs()" data-slot="progress-bar" :class="cn(PROGRESS_BAR, props.class)">
        <div v-if="props.label" data-slot="progress-bar-head" :class="METER_BAR_HEAD">
            <span :id="labelId" data-slot="progress-bar-label" :class="METER_BAR_LABEL">{{
                props.label
            }}</span>
            <span
                v-if="headReadout"
                data-slot="progress-bar-readout"
                aria-hidden="true"
                :class="METER_BAR_READOUT"
                >{{ readoutText
                }}<span v-if="props.share" :class="METER_BAR_SHARE">{{ props.share }}</span></span
            >
        </div>
        <div v-if="endReadout" :class="PROGRESS_BAR_END_ROW">
            <span
                data-slot="progress-bar-track"
                role="progressbar"
                :class="cn(meterBarTrackClass(props.size), PROGRESS_BAR_END_TRACK)"
                :aria-labelledby="props.label ? labelId : callerLabelledBy()"
                :aria-label="callerLabel()"
                aria-valuemin="0"
                aria-valuemax="100"
                :aria-valuenow="percent ?? undefined"
                :aria-valuetext="valueText"
            >
                <span
                    v-if="percent === null"
                    data-slot="progress-bar-fill"
                    :class="cn(PROGRESS_BAR_SWEEP, meterBarFillClass(props.tone))"
                />
                <span
                    v-else-if="width !== null"
                    data-slot="progress-bar-fill"
                    :class="cn(METER_BAR_FILL, meterBarFillClass(props.tone))"
                    :style="{ width: `${width}%` }"
                />
            </span>
            <span
                data-slot="progress-bar-readout"
                aria-hidden="true"
                :class="PROGRESS_BAR_END_READOUT"
                >{{ readoutText
                }}<span v-if="props.share" :class="METER_BAR_SHARE">{{ props.share }}</span></span
            >
        </div>
        <span
            v-else
            data-slot="progress-bar-track"
            role="progressbar"
            :class="meterBarTrackClass(props.size)"
            :aria-labelledby="props.label ? labelId : callerLabelledBy()"
            :aria-label="callerLabel()"
            aria-valuemin="0"
            aria-valuemax="100"
            :aria-valuenow="percent ?? undefined"
            :aria-valuetext="valueText"
        >
            <span
                v-if="percent === null"
                data-slot="progress-bar-fill"
                :class="cn(PROGRESS_BAR_SWEEP, meterBarFillClass(props.tone))"
            />
            <span
                v-else-if="width !== null"
                data-slot="progress-bar-fill"
                :class="cn(METER_BAR_FILL, meterBarFillClass(props.tone))"
                :style="{ width: `${width}%` }"
            />
        </span>
        <p
            v-if="props.detail"
            data-slot="progress-bar-detail"
            :title="props.detail"
            :class="PROGRESS_BAR_DETAIL"
        >
            {{ props.detail }}
        </p>
        <span
            v-if="props.announce"
            data-slot="progress-bar-status"
            role="status"
            :class="PROGRESS_BAR_STATUS"
            >{{ spoken }}</span
        >
    </div>
</template>

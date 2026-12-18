<script setup lang="ts">
import type { ElementPassThrough } from '../../lib/passThrough';
import {
    METER_LABELS,
    formatLabel,
    leadingIndexes,
    meterShares,
    readMeter,
} from '@noix-dev/brix-core';
import { computed, useAttrs, useId } from 'vue';
import type { HTMLAttributes } from 'vue';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';
import { stateToneDotClasses, type StateTone } from '../badge';
import {
    METER_BAR_FILL,
    METER_BAR_HEAD,
    METER_BAR_READOUT,
    METER_BAR_SHARE,
    METER_BAR_SHARE_ALONE,
    meterBarFillClass,
    meterBarTrackClass,
    type MeterBarSize,
} from './meterBarClasses';
import {
    METER_ITEM_LABEL,
    METER_LEADING,
    METER_LIST_HEAD,
    METER_LIST_INLINE,
    METER_LIST_ITEMS,
    METER_LIST_LABEL,
    METER_LIST_ROOT,
    METER_LIST_STACKED,
    METER_LIST_TOTAL,
    METER_ROW,
    METER_ROW_LABEL,
    METER_ROW_SHARE,
    METER_ROW_TRACK,
    METER_ROW_VALUE,
} from './meterClasses';
import type { MeterItem } from './meterItem';

/**
 * A meter list: the meter's bar option by option, for results counted per option (answers to a
 * question, votes, a count per kind), drawn in the order given.
 *
 * Each share is of the sum by default, by the largest remainder so they add up to exactly 100 %;
 * with `outOf`, each is the count over `outOf` on its own, and they need not add up to 100 %. An
 * `outOf` of 0 or below writes the counts alone. A bar is as long as its share, so the bar and the
 * percent beside it always agree. A count below 0 or not a finite number reads as 0.
 *
 * `layout="stacked"`, the default, draws each option as a meter, its label at 400 and its readout
 * above the bar. `layout="inline"` puts every option on one row of a shared grid, so the bars start
 * and end in one place and the count and the share are columns; under 26rem of the list's own
 * width (a container query, never the viewport's) the rows fall back to the stacked shape.
 *
 * With `markLeading`, every option with the highest count above 0 carries a neutral badge with the
 * word `meterLeading`, which is in that option's name as well. One fill for the list (`tone`, or a
 * custom property `role`, which wins), or an item's own `tone` or `role`, which wins over the
 * list's; `--primary` by default. A role the caller names is theirs to measure against the
 * `--muted` track: `--series-1` reads under 3:1 there in graphite dark and noix dark and
 * `--series-5` in every light mode (the meter's docblock gives the figures). An item's `tone` or
 * `role` that is not a state tone or a custom property's name is ignored, and the list's fill
 * stands. A tone's meaning is carried by its colour alone, so the caller says it in words.
 *
 * The list is a `ul` with `role="list"`, named by `label`, or by a caller's `aria-label` or
 * `aria-labelledby`, which name the list rather than the root; the root takes no ARIA role. A
 * `label` wins over a caller's `aria-labelledby`; with none of the three the list has no name.
 * With nothing counted (and with an `outOf` of 0 or below) each track's `aria-valuemax` is 1. Each
 * item's track is `role="meter"`, named by its label (and the badge's word), with the value and the
 * share as its value text whatever `readout` shows; the visible numbers are hidden from assistive
 * technology. Nothing takes focus and nothing moves. `class` and every other attribute land on the
 * root.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<
        {
            /** The options, drawn in the order given. */
            items: MeterItem[];
            /** The list's name and the head's start, the caller's own text. */
            label?: string;
            /** Text on the head's end side, such as "87 answers". */
            total?: string;
            /** What every share is taken of; the sum of the counts when not given. */
            outOf?: number;
            /** Marks every option with the highest count above 0. */
            markLeading?: boolean;
            /** `stacked`, a meter per option; `inline`, the options on one aligned grid. */
            layout?: 'stacked' | 'inline';
            /** What each option shows beside its bar; the value text always carries both. */
            readout?: 'both' | 'value' | 'share' | 'none';
            /** Written after every count, after a no-break space. */
            unit?: string;
            /** Turns a count into text; the number in `locale` when not given. `unit` still follows. */
            format?: (value: number) => string;
            /**
             * The locale counts and shares are written in; the provided language
             * (`createUiLanguage`) when not given, else the runtime's own.
             */
            locale?: string;
            /** Every option's fill, unless the option names its own: one of the badge's state tones. */
            tone?: StateTone;
            /** A custom property's name for every option's fill; wins over `tone`. */
            role?: string;
            /** `md` draws each track 8px tall, `sm` 4px. */
            size?: MeterBarSize;
            /** Merged over the root's own classes, through `tailwind-merge`. */
            class?: HTMLAttributes['class'];
        } & /* @vue-ignore */ Omit<ElementPassThrough, 'role'>
    >(),
    {
        label: undefined,
        total: undefined,
        outOf: undefined,
        markLeading: false,
        layout: 'stacked',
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
const baseId = `meter-list-${useId()}`;
const headId = `${baseId}-head`;

/**
 * Every attribute but the two that name the list. A function the render calls rather than a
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

const validRole = (role: string | undefined): string | null =>
    role !== undefined && ROLE.test(role) ? role : null;

/** An item's tone when it is one of the five names; anything else is ignored, as a bad role is. */
const validTone = (tone: StateTone | undefined): StateTone | undefined =>
    typeof tone === 'string' && Object.hasOwn(stateToneDotClasses, tone) ? tone : undefined;

const rows = computed(() => {
    const values = props.items.map((item) => item.value);
    const shares = meterShares(values, props.outOf);
    const max =
        props.outOf ??
        values.reduce((sum, value) => sum + (Number.isFinite(value) && value > 0 ? value : 0), 0);
    const leading = new Set(props.markLeading ? leadingIndexes(values) : []);
    const locale = props.locale ?? language.value;
    const listRole = validRole(props.role);
    return props.items.map((item, index) => {
        const reading = readMeter({
            value: item.value,
            max,
            share: shares[index] ?? null,
            unit: props.unit,
            format: props.format,
            locale,
        });
        const itemRole = validRole(item.role);
        const itemTone = validTone(item.tone);
        const role = itemRole ?? (itemTone !== undefined ? null : listRole);
        const labelId = `${baseId}-label-${index}`;
        const leadId = `${baseId}-leading-${index}`;
        const leads = leading.has(index);
        return {
            item,
            reading,
            labelId,
            leadId,
            leads,
            named: leads ? `${labelId} ${leadId}` : labelId,
            spoken:
                reading.shareText === null
                    ? reading.valueText
                    : formatLabel(labels.value.meterValueText, {
                          value: reading.valueText,
                          share: reading.shareText,
                      }),
            fillClass: cn(
                METER_BAR_FILL,
                role ? undefined : meterBarFillClass(itemTone ?? props.tone),
            ),
            style: {
                width: `${reading.width}%`,
                backgroundColor: role ? `var(${role})` : undefined,
            },
            // The inline row's two cells. With `readout="share"` and no share written, the value
            // stands in its cell, as a lone meter's readout writes it.
            valueCell:
                props.readout === 'both' ||
                props.readout === 'value' ||
                (props.readout === 'share' && reading.shareText === null)
                    ? reading.valueText
                    : '',
            shareCell:
                (props.readout === 'both' || props.readout === 'share') &&
                reading.shareText !== null
                    ? reading.shareText
                    : '',
        };
    });
});
</script>

<template>
    <div v-bind="rootAttrs()" data-slot="meter-list" :class="cn(METER_LIST_ROOT, props.class)">
        <div v-if="props.label || props.total" data-slot="meter-list-head" :class="METER_LIST_HEAD">
            <span v-if="props.label" :id="headId" :class="METER_LIST_LABEL">{{ props.label }}</span>
            <span v-if="props.total" data-slot="meter-list-total" :class="METER_LIST_TOTAL">{{
                props.total
            }}</span>
        </div>
        <ul
            data-slot="meter-list-items"
            role="list"
            :class="
                cn(
                    METER_LIST_ITEMS,
                    props.layout === 'inline' ? METER_LIST_INLINE : METER_LIST_STACKED,
                )
            "
            :aria-labelledby="props.label ? headId : callerLabelledBy"
            :aria-label="callerLabel"
        >
            <template v-if="props.layout === 'inline'">
                <li
                    v-for="row in rows"
                    :key="row.item.id"
                    data-slot="meter-item"
                    :class="METER_ROW"
                >
                    <span data-slot="meter-label" :class="METER_ROW_LABEL"
                        ><span :id="row.labelId">{{ row.item.label }}</span
                        ><span
                            v-if="row.leads"
                            :id="row.leadId"
                            data-slot="meter-leading"
                            :class="METER_LEADING"
                            >{{ labels.meterLeading }}</span
                        ></span
                    >
                    <span
                        data-slot="meter-track"
                        role="meter"
                        :class="cn(meterBarTrackClass(props.size), METER_ROW_TRACK)"
                        :aria-labelledby="row.named"
                        aria-valuemin="0"
                        :aria-valuemax="row.reading.rangeMax"
                        :aria-valuenow="row.reading.now"
                        :aria-valuetext="row.spoken"
                    >
                        <span
                            v-if="row.reading.drawn"
                            data-slot="meter-fill"
                            :class="row.fillClass"
                            :style="row.style"
                        />
                    </span>
                    <span data-slot="meter-value" aria-hidden="true" :class="METER_ROW_VALUE">{{
                        row.valueCell
                    }}</span>
                    <span data-slot="meter-share" aria-hidden="true" :class="METER_ROW_SHARE">{{
                        row.shareCell
                    }}</span>
                </li>
            </template>
            <template v-else>
                <li v-for="row in rows" :key="row.item.id" data-slot="meter-item">
                    <div data-slot="meter-head" :class="METER_BAR_HEAD">
                        <span data-slot="meter-label" :class="METER_ITEM_LABEL"
                            ><span :id="row.labelId">{{ row.item.label }}</span
                            ><span
                                v-if="row.leads"
                                :id="row.leadId"
                                data-slot="meter-leading"
                                :class="METER_LEADING"
                                >{{ labels.meterLeading }}</span
                            ></span
                        >
                        <span
                            v-if="props.readout !== 'none'"
                            data-slot="meter-readout"
                            aria-hidden="true"
                            :class="METER_BAR_READOUT"
                        >
                            <template v-if="props.readout === 'both'"
                                >{{ row.reading.valueText
                                }}<span
                                    v-if="row.reading.shareText !== null"
                                    :class="METER_BAR_SHARE"
                                    >{{ row.reading.shareText }}</span
                                ></template
                            >
                            <template v-else-if="props.readout === 'value'">{{
                                row.reading.valueText
                            }}</template>
                            <span
                                v-else-if="row.reading.shareText !== null"
                                :class="METER_BAR_SHARE_ALONE"
                                >{{ row.reading.shareText }}</span
                            >
                            <template v-else>{{ row.reading.valueText }}</template>
                        </span>
                    </div>
                    <span
                        data-slot="meter-track"
                        role="meter"
                        :class="meterBarTrackClass(props.size)"
                        :aria-labelledby="row.named"
                        aria-valuemin="0"
                        :aria-valuemax="row.reading.rangeMax"
                        :aria-valuenow="row.reading.now"
                        :aria-valuetext="row.spoken"
                    >
                        <span
                            v-if="row.reading.drawn"
                            data-slot="meter-fill"
                            :class="row.fillClass"
                            :style="row.style"
                        />
                    </span>
                </li>
            </template>
        </ul>
    </div>
</template>

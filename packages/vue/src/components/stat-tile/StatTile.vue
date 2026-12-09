<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { formatLabel } from '@noix-dev/brix-core';
import { getCurrentInstance, onMounted, ref, useAttrs, watch } from 'vue';
import { cn } from '../../lib/cn';
import { consumerFirst } from '../../lib/consumerFirst';
import { useLinkDoor } from '../../lib/routerLink';
import { useUiLabels } from '../../labels';
import { Badge } from '../badge';
import { ArrowDownRightIcon, ArrowUpRightIcon, CircleAlertIcon, MinusIcon } from '../icon';
import type { StatTileState, StatTileTrend } from './types';

/**
 * A number that matters, with its label: a card with a 28px value in tabular figures, an optional
 * unit, an optional trend and state, and a slot for a chart. The caller formats `value`; `null`
 * or no value draws a dash with the words "No data" for assistive technology.
 *
 * READ AS ONE FACT. A static tile is `div > dl > div > (dt, dd)`: the label (and the state badge)
 * is the `dt`, the value and unit the `dd`, so each tile is a one-pair list. The detail and
 * trend line and the chart come after the `dl`. The value and its unit are separated by a space
 * in the text. A link or a button cannot hold a `dl`, so an interactive tile draws the same
 * parts as spans with the same data-slots and is named by an explicit `aria-label`, built from
 * the same parts in one order that does not depend on layout: "label, value unit, direction
 * trend, detail, state", for example "Bench time, 31.5 h, Up +2, since Monday, Low" (a missing
 * value reads the label contract's no-data word, an error its text). A consumer's own
 * `aria-label` wins.
 *
 * TREND AND STATE. `trend` is an arrow, a hidden direction word and a label in a badge in the
 * tone the caller names (`neutral` by default): the family never decides that up is good. `state`
 * is a dotted badge at the end of the label line; `neutral` is the unknown or stale case.
 *
 * LINK, BUTTON OR STATIC. With `to` the tile is a link: the application's registered `RouterLink`
 * (handed `to`) where there is one, otherwise an anchor (handed `href`), the door `NavItem` uses.
 * A consumer's listeners then fall through to the `RouterLink`, which starts the navigation
 * before them, so a `preventDefault()` there stops nothing. Without `to`, a `press` listener makes
 * the tile a `<button type="button">`; the consumer's own `click` handler runs first and `press`
 * after it. Given both, `to` wins. A tile in `loading` is never interactive.
 *
 * LOADING AND ERROR. A loading tile is the root with two children: a hidden `role="status"`
 * line and the busy block (`aria-busy`) with the three skeleton blocks, so the line is not
 * inside the region it announces for. The line is filled after mount, not born with its text,
 * and names its subject ("Loading Bench time", from the label contract). `error` draws a glyph
 * and the caller's text under the label, or the contract's text when the caller's is empty. On a
 * static tile the error line is `role="alert"`, so one that appears after mount is announced; on
 * a control it is part of the control's name instead, because a button's children are not
 * announced. A static tile with a `retry` listener also draws a "Try again" button; an
 * interactive tile draws none, because a control inside a control is not allowed and pressing
 * the tile is the caller's own action. Nothing is announced when loading ends.
 *
 * LISTENERS. `press` and `retry` are read from the vnode's props at render, because
 * `defineEmits` cannot say whether a listener was given. Vue does not re-render a component for
 * a change in its listeners alone, so a listener that appears or disappears with no other prop
 * changing shows at the tile's next render, not at once.
 *
 * CHART. The `chart` slot is wrapped `aria-hidden`: it is decorative unless `chartDecorative` is
 * `false`, so a chart never lands in a control's name or reads out beside the figure by accident.
 *
 * SIZE. `tile` (default) is the card. `summary` draws no card: a cell of a `StatSummary`, with
 * a 16px value. It draws no chart.
 *
 * The attributes you pass and `class` land on the root.
 *
 * @slot chart - - Drawn under the detail line, in the `tile` size only: a decorative `Sparkline`, or a meter.
 */
defineOptions({ inheritAttrs: false });

const props = withDefaults(
    defineProps<{
        /** What the number is. */
        label: string;
        /** The number, formatted by the caller. `null` or no value draws a dash. */
        value?: string | number | null;
        /** Drawn beside the value: `h`, `%`. */
        unit?: string;
        /** The secondary line, beside the trend. */
        detail?: string;
        /** The change over time. */
        trend?: StatTileTrend;
        /** A dotted badge at the end of the label line. */
        state?: StatTileState;
        /** Draws the skeleton and sets `aria-busy`. */
        loading?: boolean;
        /** The text of the error state. Empty means the label contract's own text. */
        error?: string;
        /** Whether the `chart` slot is decoration (the default). `false` lets assistive technology read it. */
        chartDecorative?: boolean;
        /** `tile` (default) or the card-less `summary`. */
        size?: 'tile' | 'summary';
        /** Makes the tile a link to this destination. */
        to?: string;
        class?: HTMLAttributes['class'];
    }>(),
    { size: 'tile', chartDecorative: true },
);

const emit = defineEmits<{
    /** The button tile was pressed (a tile with this listener and no `to`). */
    press: [event: MouseEvent];
    /** The "Try again" button of a static tile in error was pressed. */
    retry: [];
}>();

const labels = useUiLabels();
const door = useLinkDoor();
const attrs = useAttrs();
const instance = getCurrentInstance();

/** A listener is read from the vnode: `defineEmits` alone cannot say whether one was given. */
function listened(name: 'onPress' | 'onRetry'): boolean {
    const given = instance?.vnode.props;
    return Boolean(given && (given[name] || given[`${name}Once`]));
}

type Kind = 'link' | 'button' | 'static';

function kind(): Kind {
    if (props.loading) return 'static';
    if (props.to) return 'link';
    return listened('onPress') ? 'button' : 'static';
}

const errorText = () => props.error || labels.value.statTileError;

/** The name of a control, in one order: label, value and unit, trend, detail, state. */
function controlName(): string {
    const parts: string[] = [props.label];
    if (props.error !== undefined) {
        parts.push(errorText());
    } else {
        parts.push(
            props.value !== null && props.value !== undefined
                ? props.unit
                    ? `${props.value} ${props.unit}`
                    : String(props.value)
                : labels.value.statTileNoValue,
        );
        if (props.trend) parts.push(`${trendWord()} ${props.trend.label}`);
        if (props.detail) parts.push(props.detail);
        if (props.state) parts.push(props.state.label);
    }
    return parts.join(', ');
}

/** What the loading status line says; empty until the tile is mounted and while it is not loading. */
const announced = ref('');
function announce(): void {
    announced.value = props.loading
        ? formatLabel(labels.value.statTileLoading, { label: props.label })
        : '';
}
onMounted(announce);
watch(() => [props.loading, props.label, labels.value.statTileLoading], announce, {
    flush: 'post',
});

function rootBind(): Record<string, unknown> {
    const k = kind();
    if (k === 'link') return { 'aria-label': controlName(), ...attrs, ...door(props.to!).bind };
    if (k === 'button') {
        return {
            type: 'button',
            'aria-label': controlName(),
            ...consumerFirst(attrs, {
                onClick: (event: Event) => emit('press', event as MouseEvent),
            }),
        };
    }
    return { ...attrs };
}

function rootTag() {
    const k = kind();
    return k === 'link' ? door(props.to!).is : k === 'button' ? 'button' : 'div';
}

const hasValue = () => props.value !== null && props.value !== undefined;
const interactive = () => !props.loading && (!!props.to || listened('onPress'));
/** The parts of a static tile that has a value to read are a definition list; the rest are spans. */
const dlish = () => kind() === 'static' && props.error === undefined;
/** The detail, error and chart lines: blocks in a static tile, spans inside a control. */
const part = () => (kind() === 'static' ? 'div' : 'span');

function trendWord(): string {
    const direction = props.trend?.direction;
    const l = labels.value;
    return direction === 'up'
        ? l.statTileUp
        : direction === 'down'
          ? l.statTileDown
          : l.statTileFlat;
}

const TILE_ROOT =
    'grid h-full min-w-0 content-start gap-1 rounded-xl bg-card px-4 py-3.5 text-start text-card-foreground no-underline ring-1 ring-foreground/10';
const SUMMARY_ROOT =
    'grid min-w-[140px] flex-1 content-start border-s border-border px-3.5 py-2 text-start text-foreground no-underline first:border-s-0';
const INTERACTIVE =
    'hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const LABEL = 'flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground';
const SUMMARY_LABEL =
    'flex items-center justify-between gap-2 text-[11.5px] font-semibold text-muted-foreground';
const VALUE =
    'font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground';
const SUMMARY_VALUE = 'text-base font-bold tabular-nums';
const UNIT = 'text-[13px] font-semibold tracking-normal text-muted-foreground';
const SUMMARY_UNIT = 'text-xs font-semibold text-muted-foreground';
const DETAIL = 'flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground';
const CHART = 'mt-2';
const DL = 'm-0 grid gap-1';
const PAIR = 'grid gap-1';
const TREND = 'inline-flex';
const STATE = 'inline-flex shrink-0';
const TREND_ICON = 'size-[11px]';
// The shape stream A's `Skeleton` ships, restated until that family is on this branch: swap these
// three spans for it then.
const SKELETON = 'block h-2.5 rounded-[5px] bg-muted motion-safe:animate-pulse';
const ERROR = 'flex items-center gap-1.5 text-xs text-destructive';
const RETRY =
    'justify-self-start rounded-[3px] text-xs font-semibold text-primary-on-wash underline underline-offset-[3px] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';

const TREND_ICONS = { up: ArrowUpRightIcon, down: ArrowDownRightIcon, flat: MinusIcon };
</script>

<template>
    <component
        :is="rootTag()"
        v-bind="rootBind()"
        data-slot="stat-tile"
        :data-size="props.size"
        :class="
            cn(
                props.size === 'summary' ? SUMMARY_ROOT : TILE_ROOT,
                interactive() && INTERACTIVE,
                props.class,
            )
        "
    >
        <template v-if="props.loading">
            <span role="status" class="sr-only">{{ announced }}</span>
            <span aria-busy="true" :class="PAIR">
                <span
                    data-slot="stat-tile-skeleton"
                    aria-hidden="true"
                    :class="cn(SKELETON, 'w-[55%]')"
                />
                <span
                    data-slot="stat-tile-skeleton"
                    aria-hidden="true"
                    :class="cn(SKELETON, 'mt-1.5 h-[26px] w-[35%]')"
                />
                <span
                    data-slot="stat-tile-skeleton"
                    aria-hidden="true"
                    :class="cn(SKELETON, 'mt-1.5 w-[70%]')"
                />
            </span>
        </template>
        <template v-else>
            <component :is="dlish() ? 'dl' : 'span'" :class="DL">
                <component :is="dlish() ? 'div' : 'span'" :class="PAIR">
                    <component
                        :is="dlish() ? 'dt' : 'span'"
                        data-slot="stat-tile-label"
                        :class="props.size === 'summary' ? SUMMARY_LABEL : LABEL"
                    >
                        <span>{{ props.label }}</span>
                        <span v-if="props.state" data-slot="stat-tile-state" :class="STATE">
                            <Badge :tone="props.state.tone" dot>{{ props.state.label }}</Badge>
                        </span>
                    </component>
                    <component
                        :is="dlish() ? 'dd' : 'span'"
                        v-if="props.error === undefined"
                        data-slot="stat-tile-value"
                        :class="props.size === 'summary' ? SUMMARY_VALUE : VALUE"
                    >
                        <template v-if="hasValue()"
                            >{{ props.unit ? `${props.value} ` : props.value
                            }}<span
                                v-if="props.unit"
                                data-slot="stat-tile-unit"
                                :class="props.size === 'summary' ? SUMMARY_UNIT : UNIT"
                                >{{ props.unit }}</span
                            ></template
                        >
                        <template v-else
                            ><span aria-hidden="true">—</span
                            ><span class="sr-only">{{ labels.statTileNoValue }}</span></template
                        >
                    </component>
                </component>
            </component>
            <template v-if="props.error !== undefined">
                <component
                    :is="part()"
                    data-slot="stat-tile-error"
                    :role="kind() === 'static' ? 'alert' : undefined"
                    :class="ERROR"
                >
                    <CircleAlertIcon class="size-3.5 shrink-0" />{{ errorText() }}
                </component>
                <button
                    v-if="kind() === 'static' && listened('onRetry')"
                    type="button"
                    data-slot="stat-tile-retry"
                    :class="RETRY"
                    @click="emit('retry')"
                >
                    {{ labels.statTileRetry }}
                </button>
            </template>
            <template v-else>
                <component
                    :is="part()"
                    v-if="props.trend || props.detail"
                    data-slot="stat-tile-detail"
                    :class="DETAIL"
                >
                    <span v-if="props.trend" data-slot="stat-tile-trend" :class="TREND">
                        <Badge :tone="props.trend.tone ?? 'neutral'">
                            <component
                                :is="TREND_ICONS[props.trend.direction]"
                                :class="TREND_ICON"
                                stroke-width="2.6"
                            /><span class="sr-only">{{ trendWord() }}</span
                            >{{ props.trend.label }}
                        </Badge>
                    </span>
                    <span v-if="props.detail">{{ props.detail }}</span>
                </component>
                <component
                    :is="part()"
                    v-if="props.size === 'tile' && $slots.chart"
                    data-slot="stat-tile-chart"
                    :aria-hidden="props.chartDecorative ? 'true' : undefined"
                    :class="CHART"
                >
                    <slot name="chart" />
                </component>
            </template>
        </template>
    </component>
</template>

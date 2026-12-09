<script setup lang="ts">
import type { HTMLAttributes } from 'vue';
import { getCurrentInstance, useAttrs } from 'vue';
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
 * is the `dt`, the value and unit the `dd`, so a row of tiles is a list of facts. The detail and
 * trend line and the chart come after the `dl`. A link or a button cannot hold a `dl`, so an
 * interactive tile draws the same parts as spans with the same data-slots, label first: the
 * control's name reads "label value unit detail".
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
 * LOADING AND ERROR. `loading` sets `aria-busy`, announces "Loading" and draws three skeleton
 * blocks. `error` draws a glyph and the caller's text under the label. A static tile with a
 * `retry` listener also draws a "Try again" button; an interactive tile draws none, because a
 * control inside a control is not allowed and pressing the tile is the caller's own action.
 * Nothing is announced when loading ends.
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
        /** The text of the error state. */
        error?: string;
        /** `tile` (default) or the card-less `summary`. */
        size?: 'tile' | 'summary';
        /** Makes the tile a link to this destination. */
        to?: string;
        class?: HTMLAttributes['class'];
    }>(),
    { size: 'tile' },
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

function rootBind(): Record<string, unknown> {
    const k = kind();
    if (k === 'link') return { ...attrs, ...door(props.to!).bind };
    if (k === 'button') {
        return {
            type: 'button',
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
const UNIT = 'ms-1 text-[13px] font-semibold tracking-normal text-muted-foreground';
const SUMMARY_UNIT = 'ms-[3px] text-xs font-semibold text-muted-foreground';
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
        :aria-busy="props.loading ? 'true' : undefined"
        :class="
            cn(
                props.size === 'summary' ? SUMMARY_ROOT : TILE_ROOT,
                interactive() && INTERACTIVE,
                props.class,
            )
        "
    >
        <template v-if="props.loading">
            <span role="status" class="sr-only">{{ labels.statTileLoading }}</span>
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
                            >{{ props.value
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
                <component :is="part()" data-slot="stat-tile-error" :class="ERROR">
                    <CircleAlertIcon class="size-3.5 shrink-0" />{{ props.error }}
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
                    :class="CHART"
                >
                    <slot name="chart" />
                </component>
            </template>
        </template>
    </component>
</template>

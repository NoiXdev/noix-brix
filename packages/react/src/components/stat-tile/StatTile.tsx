import type { ComponentPropsWithRef, ElementType, MouseEvent, ReactNode, Ref } from 'react';
import { useUiLabels } from '../../labels';
import { cn } from '../../lib/cn';
import { followsInPlace } from '../../lib/linkPress';
import type { LinkNavigate } from '../../lib/linkPress';
import { Badge } from '../badge';
import { ArrowDownRightIcon, ArrowUpRightIcon, CircleAlertIcon, MinusIcon } from '../icon';
import type { StatTileState, StatTileTrend } from './types';

export type StatTileProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onClick' | 'ref'> & {
    /** The root element: a `div`, a link or a button, by what the tile is. */
    ref?: Ref<HTMLElement>;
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
    /**
     * Called for a primary press without modifier keys on a link tile (`to`) that has no `target`
     * other than `_self`, after the consumer's own `onClick` and not when that prevented the
     * default. Cancel the event and route. React-only: the Vue tile is handed to the
     * application's registered `RouterLink` instead.
     */
    onNavigate?: LinkNavigate;
    /** The button tile was pressed (a tile with this callback and no `to`). */
    onPress?: (event: MouseEvent<HTMLElement>) => void;
    /** The "Try again" button of a static tile in error was pressed. */
    onRetry?: () => void;
    /** The consumer's click handler, run before `onPress` or `onNavigate`. */
    onClick?: (event: MouseEvent<HTMLElement>) => void;
    /** Drawn under the detail line, in the `tile` size only: a decorative `Sparkline`, or a meter. */
    chart?: ReactNode;
};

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

/**
 * A number that matters, with its label: a card with a 28px value in tabular figures, an optional
 * unit, an optional trend and state, and a node for a chart. The caller formats `value`; `null`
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
 * LINK, BUTTON OR STATIC. With `to` the tile is a plain anchor handed `href`: this package knows
 * no router, where the Vue tile is handed to the application's registered `RouterLink`. An
 * application routes through `onNavigate`, which is called for a primary press without modifier
 * keys on a link with no `target` other than `_self`, after the consumer's `onClick` and not when
 * that prevented the default. Without `to`, an `onPress` makes the tile a `<button type="button">`;
 * the consumer's `onClick` runs first and `onPress` after it. Given both, `to` wins. A tile in
 * `loading` is never interactive.
 *
 * LOADING AND ERROR. `loading` sets `aria-busy`, announces "Loading" and draws three skeleton
 * blocks. `error` draws a glyph and the caller's text under the label. A static tile with an
 * `onRetry` also draws a "Try again" button; an interactive tile draws none, because a control
 * inside a control is not allowed and pressing the tile is the caller's own action. Nothing is
 * announced when loading ends.
 *
 * SIZE. `tile` (default) is the card. `summary` draws no card: a cell of a `StatSummary`, with a
 * 16px value. It draws no chart.
 *
 * The attributes you pass and `className` land on the root.
 */
export function StatTile({
    label,
    value,
    unit,
    detail,
    trend,
    state,
    loading = false,
    error,
    size = 'tile',
    to,
    onNavigate,
    onPress,
    onRetry,
    onClick,
    chart,
    className,
    ...rest
}: StatTileProps) {
    const labels = useUiLabels();

    const kind = loading ? 'static' : to ? 'link' : onPress ? 'button' : 'static';
    const interactive = kind !== 'static';
    // A static tile that has a value to read draws a definition list; the rest are spans.
    const dlish = kind === 'static' && error === undefined;
    const Root: ElementType<Record<string, unknown>> =
        kind === 'link' ? 'a' : kind === 'button' ? 'button' : 'div';
    const Part: ElementType = kind === 'static' ? 'div' : 'span';
    const List: ElementType = dlish ? 'dl' : 'span';
    const Pair: ElementType = dlish ? 'div' : 'span';
    const Term: ElementType = dlish ? 'dt' : 'span';
    const Definition: ElementType = dlish ? 'dd' : 'span';
    const summary = size === 'summary';

    const own: Record<string, unknown> = {};
    if (kind === 'link') {
        own.href = to;
        own.onClick = (event: MouseEvent<HTMLElement>) => {
            onClick?.(event);
            if (!onNavigate || event.defaultPrevented || !followsInPlace(event)) return;
            onNavigate(to!, event as MouseEvent<HTMLAnchorElement>);
        };
    } else if (kind === 'button') {
        own.type = 'button';
        own.onClick = (event: MouseEvent<HTMLElement>) => {
            onClick?.(event);
            onPress?.(event);
        };
    } else if (onClick) {
        own.onClick = onClick;
    }

    const TrendIcon = trend ? TREND_ICONS[trend.direction] : null;
    const trendWord = trend
        ? trend.direction === 'up'
            ? labels.statTileUp
            : trend.direction === 'down'
              ? labels.statTileDown
              : labels.statTileFlat
        : '';

    return (
        <Root
            {...(rest as Record<string, unknown>)}
            {...own}
            data-slot="stat-tile"
            data-size={size}
            aria-busy={loading ? 'true' : undefined}
            className={cn(
                summary ? SUMMARY_ROOT : TILE_ROOT,
                interactive && INTERACTIVE,
                className,
            )}
        >
            {loading ? (
                <>
                    <span role="status" className="sr-only">
                        {labels.statTileLoading}
                    </span>
                    <span
                        data-slot="stat-tile-skeleton"
                        aria-hidden="true"
                        className={cn(SKELETON, 'w-[55%]')}
                    />
                    <span
                        data-slot="stat-tile-skeleton"
                        aria-hidden="true"
                        className={cn(SKELETON, 'mt-1.5 h-[26px] w-[35%]')}
                    />
                    <span
                        data-slot="stat-tile-skeleton"
                        aria-hidden="true"
                        className={cn(SKELETON, 'mt-1.5 w-[70%]')}
                    />
                </>
            ) : (
                <>
                    <List className={DL}>
                        <Pair className={PAIR}>
                            <Term
                                data-slot="stat-tile-label"
                                className={summary ? SUMMARY_LABEL : LABEL}
                            >
                                <span>{label}</span>
                                {state ? (
                                    <span data-slot="stat-tile-state" className={STATE}>
                                        <Badge tone={state.tone} dot>
                                            {state.label}
                                        </Badge>
                                    </span>
                                ) : null}
                            </Term>
                            {error === undefined ? (
                                <Definition
                                    data-slot="stat-tile-value"
                                    className={summary ? SUMMARY_VALUE : VALUE}
                                >
                                    {value !== null && value !== undefined ? (
                                        <>
                                            {value}
                                            {unit ? (
                                                <span
                                                    data-slot="stat-tile-unit"
                                                    className={summary ? SUMMARY_UNIT : UNIT}
                                                >
                                                    {unit}
                                                </span>
                                            ) : null}
                                        </>
                                    ) : (
                                        <>
                                            <span aria-hidden="true">—</span>
                                            <span className="sr-only">
                                                {labels.statTileNoValue}
                                            </span>
                                        </>
                                    )}
                                </Definition>
                            ) : null}
                        </Pair>
                    </List>
                    {error !== undefined ? (
                        <>
                            <Part data-slot="stat-tile-error" className={ERROR}>
                                <CircleAlertIcon className="size-3.5 shrink-0" />
                                {error}
                            </Part>
                            {kind === 'static' && onRetry ? (
                                <button
                                    type="button"
                                    data-slot="stat-tile-retry"
                                    className={RETRY}
                                    onClick={() => onRetry()}
                                >
                                    {labels.statTileRetry}
                                </button>
                            ) : null}
                        </>
                    ) : (
                        <>
                            {trend || detail ? (
                                <Part data-slot="stat-tile-detail" className={DETAIL}>
                                    {trend && TrendIcon ? (
                                        <span data-slot="stat-tile-trend" className={TREND}>
                                            <Badge tone={trend.tone ?? 'neutral'}>
                                                <TrendIcon
                                                    className={TREND_ICON}
                                                    strokeWidth="2.6"
                                                />
                                                <span className="sr-only">{trendWord}</span>
                                                {trend.label}
                                            </Badge>
                                        </span>
                                    ) : null}
                                    {detail ? <span>{detail}</span> : null}
                                </Part>
                            ) : null}
                            {size === 'tile' && chart ? (
                                <Part data-slot="stat-tile-chart" className={CHART}>
                                    {chart}
                                </Part>
                            ) : null}
                        </>
                    )}
                </>
            )}
        </Root>
    );
}

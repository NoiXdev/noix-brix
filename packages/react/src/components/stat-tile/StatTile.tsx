import { STAT_TILE_LABELS, formatLabel, type LinkTarget } from '@noix-dev/brix-core';
import { useEffect, useRef } from 'react';
import type { ComponentPropsWithRef, ElementType, MouseEvent, ReactNode, Ref } from 'react';
import { useFamilyLabels } from '../../lib/familyLabels';
import { cn } from '../../lib/cn';
import { anchorOptionsOf, useLinkDoor } from '../../lib/linkDoor';
import type { LinkNavigate } from '../../lib/linkPress';
import { Badge, type StateTone } from '../badge';
import { Skeleton } from '../empty-state';
import { ArrowDownRightIcon, ArrowUpRightIcon, CircleAlertIcon, MinusIcon } from '../icon';
import type { StatTileState, StatTileTrend } from './types';

// The bundler replaces `process.env.NODE_ENV`; declared here so that a program without Node's
// types reads this file.
declare const process: { env: { NODE_ENV?: string } };

export type StatTileProps = Omit<ComponentPropsWithRef<'div'>, 'children' | 'onClick' | 'ref'> & {
    /** The root element: a `div`, a link or a button, by what the tile is. */
    ref?: Ref<HTMLElement>;
    /** What the number is. */
    label: string;
    /** The number, formatted by the caller. `null` or no value draws a dash. */
    value?: string | number | null;
    /** Drawn beside the value: `h`, `%`. */
    unit?: string;
    /** The secondary line, beside the trend: a string, or a node such as a `RelativeTime`. */
    detail?: ReactNode;
    /** The words a missing value is read as. Empty means the label contract's own word. */
    noValueLabel?: string;
    /** The change over time. */
    trend?: StatTileTrend;
    /** A dotted badge at the end of the label line. */
    state?: StatTileState;
    /**
     * Inks the value in the state's tone (`neutral` mutes it). Without a state, the card's ink.
     * The `tile` size's only: the `summary` size ignores it, with a development warning.
     */
    valueTone?: boolean;
    /**
     * A 3px edge on the tile's start side in this tone. At the `summary` size, a 3px
     * bar just inside the part, beside its divider. None while loading or in error.
     */
    edge?: StateTone;
    /** Draws the skeleton and sets `aria-busy`. */
    loading?: boolean;
    /** The text of the error state. Empty means the label contract's own text. */
    error?: string;
    /** Whether `chart` is decoration (the default). `false` lets assistive technology read it. */
    chartDecorative?: boolean;
    /** `tile` (default) or the card-less `summary`. */
    size?: 'tile' | 'summary';
    /** Makes the tile a link to this destination, a path or a route object. */
    to?: LinkTarget;
    /**
     * Called for a primary press without modifier keys on a link tile with a string `to` that has
     * no `target` other than `_self`, after the consumer's own `onClick` and not when that
     * prevented the default. Cancel the event and route. It overrides the application's link door
     * for this tile. React-only.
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
    'grid min-w-[140px] flex-1 content-start -ms-px border-s border-border px-3.5 py-2 text-start text-foreground no-underline first:ms-0 first:border-s-0';
const INTERACTIVE =
    'hover:bg-[color-mix(in_oklab,var(--muted)_50%,var(--card))] outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const LABEL = 'flex items-center justify-between gap-2 text-xs font-semibold text-muted-foreground';
const SUMMARY_LABEL =
    'flex items-center justify-between gap-2 text-[11.5px] font-semibold text-muted-foreground';
const VALUE =
    'font-heading text-[28px] leading-[1.15] font-bold tracking-[-0.01em] tabular-nums text-card-foreground';
const SUMMARY_VALUE = 'text-base font-bold tabular-nums';
/** The value's ink under `valueTone`, by the state's tone: each a gated pair plain on `--card`. */
const VALUE_INK = {
    info: 'text-info-on-wash',
    success: 'text-success-on-wash',
    warning: 'text-warning-on-wash',
    danger: 'text-destructive-on-wash',
    neutral: 'text-muted-foreground',
} as const;
/**
 * The edge under `edge`, by its tone: a 3px inline-start border in the tone's dot fill, with the
 * start padding cut by the same 3px. Each fill is held at 3:1 against `--card`.
 */
const TILE_EDGE = {
    info: 'border-s-[3px] border-s-info ps-[13px]',
    success: 'border-s-[3px] border-s-success ps-[13px]',
    warning: 'border-s-[3px] border-s-warning ps-[13px]',
    danger: 'border-s-[3px] border-s-destructive ps-[13px]',
    neutral: 'border-s-[3px] border-s-muted-foreground ps-[13px]',
} as const;
/**
 * The edge at the `summary` size, by its tone: a 3px bar of its own inside the part, 5px in from the
 * start side and 8px short of the top and the bottom, clear of the divider, the text and the
 * strip's round corner. A border and not a fill, so that it prints as the tile's edge does.
 */
const SUMMARY_EDGE = {
    info: 'relative before:absolute before:inset-y-2 before:start-[5px] before:rounded-[2px] before:border-s-[3px] before:border-s-info',
    success:
        'relative before:absolute before:inset-y-2 before:start-[5px] before:rounded-[2px] before:border-s-[3px] before:border-s-success',
    warning:
        'relative before:absolute before:inset-y-2 before:start-[5px] before:rounded-[2px] before:border-s-[3px] before:border-s-warning',
    danger: 'relative before:absolute before:inset-y-2 before:start-[5px] before:rounded-[2px] before:border-s-[3px] before:border-s-destructive',
    neutral:
        'relative before:absolute before:inset-y-2 before:start-[5px] before:rounded-[2px] before:border-s-[3px] before:border-s-muted-foreground',
} as const;
const UNIT = 'text-[13px] font-semibold tracking-normal text-muted-foreground';
const SUMMARY_UNIT = 'text-xs font-semibold text-muted-foreground';
const DETAIL = 'flex flex-wrap items-center gap-x-2 gap-y-1.5 text-xs text-muted-foreground';
const CHART = 'mt-2';
const DL = 'm-0 grid gap-1';
const PAIR = 'grid gap-1';
const TREND = 'inline-flex';
const STATE = 'inline-flex shrink-0';
const TREND_ICON = 'size-[11px]';
// The three loading blocks are `Skeleton` blocks cut to the tile's own shape: a 10px bar with a
// 5px radius (the line's bar, without the line box around it), and the value's block at 26px.
const SKELETON = 'h-2.5 rounded-[5px]';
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
 * A TONED VALUE. With `valueTone` and a `state`, the 28px value takes the state tone's ink, drawn
 * plain on the card: `info` `--info-on-wash` (`--primary-on-wash` in a theme that binds no
 * info role), `success` `--success-on-wash`, `warning` `--warning-on-wash`, `danger`
 * `--destructive-on-wash`, and `neutral` `--muted-foreground`, so a stale reading does not look
 * like a fresh one. Without a state the value keeps the card's ink. The badge stays and carries
 * the word, so the tone is never colour alone. Each ink is a gated
 * pair on `--card`; on an interactive tile's hover ground they read 5.28 at worst (the muted
 * value, kingfisher light), and the value is large text besides. The `summary` size takes no
 * tone: it sits on the page, where none of these inks is measured.
 *
 * AN EDGE. `edge` draws a 3px border on the tile's inline-start side in a state tone's dot fill
 * (`stateToneDotClasses`): `--info`, `--success`, `--warning`, `--destructive` for `danger` and
 * `--muted-foreground` for `neutral`, each held at 3:1 against `--card` by an `indicators` entry.
 * The start padding drops to 13px, so the label and the value keep the start line of an unedged
 * tile beside it. It is a border, so it follows the reading direction and the corner, sits inside
 * the tile's ring and stays at full strength on the hover ground and under focus. A tile that is
 * loading or in error draws none, because there is no value to judge. The tone drives the edge
 * and nothing else: `valueTone` and `state` stay the caller's to set.
 *
 * AN EDGE AT THE SUMMARY SIZE. A part of a `StatSummary` has its divider on the start side, so there
 * `edge` is a 3px bar of its own just inside the part, 5px in and 8px short of the top and the
 * bottom. The divider stays and no text moves, and the bar never meets the strip's round corner, so
 * a first, a middle and a wrapped part look the same. The tones and the rules are the tile's; each
 * fill is held at 3:1 against `--background` as well, where a strip usually sits. The part's words
 * still have to say the state: an edge is colour, and nothing reads it out.
 *
 * THE AGE OF A VALUE. A recipe, not a part: in the detail, the application's own 12px clock
 * glyph (`aria-hidden`) before a `RelativeTime`, both in an `inline-flex items-center gap-1`
 * span, in the detail line's own ink.
 *
 * LINK, BUTTON OR STATIC. With `to` the tile is a link through the application's link door
 * (`LinkDoorProvider`): the door's component, or a plain anchor whose press the door's
 * `navigate` routes; with no door, a plain anchor handed `href`. `to` may be a route object; one
 * no link can be drawn for leaves the tile as it is without `to`. An application may also route
 * through `onNavigate`, which is called for a primary press without modifier keys on a link with
 * a string `to` and no `target` other than `_self`, after the consumer's `onClick` and not when
 * that prevented the default; it overrides the door. Without `to`, an `onPress` makes the tile a
 * `<button type="button">`;
 * the consumer's `onClick` runs first and `onPress` after it. Given both, `to` wins. A tile in
 * `loading` is never interactive.
 *
 * LOADING AND ERROR. A loading tile is the root with two children: a hidden `role="status"`
 * line and the busy block (`aria-busy`) with the three skeleton blocks, so the line is not
 * inside the region it announces for. The line is filled after mount, not born with its text,
 * and names its subject ("Loading Bench time", from the label contract). `error` draws a glyph
 * and the caller's text under the label, or the contract's text when the caller's is empty. On a
 * static tile the error line is `role="alert"`, so one that appears after mount is announced; on
 * a control it is part of the control's name instead, because a button's children are not
 * announced. A static tile with an `onRetry` also draws a "Try again" button; an interactive
 * tile draws none, because a control inside a control is not allowed and pressing the tile is
 * the caller's own action. Nothing is announced when loading ends.
 *
 * CHART. `chart` is wrapped `aria-hidden`: it is decorative unless `chartDecorative` is `false`,
 * so a chart never lands in a control's name or reads out beside the figure by accident.
 * A `Sparkline` follows a toned tile by its `color`: `state.tone` `warning` takes
 * `color="--warning"` and `danger` takes `color="--destructive"`, both lines the contract holds at
 * 3:1 against `--card`.
 *
 * NO VALUE. `noValueLabel` gives the words a missing value is read as, in place of the label
 * contract's "No data": the hidden text beside the dash and the value part of an interactive
 * tile's name. An empty string means the contract's word, and it is not read while the tile has
 * a value, is loading or is in error. The visible reason goes in `detail` ("Waiting for the first
 * reading"); the dash keeps the tile's size.
 *
 * A DETAIL THAT IS A NODE. `detail` takes a node as well as a string, drawn in the same line after
 * the trend: the age of a value, say, as a `RelativeTime`. `null`, `false` and `''` draw no line
 * when there is no trend either. An interactive tile's name is built from strings, so a node
 * detail is left out of it: give the tile your own `aria-label` when the age must be heard.
 * Inside a link or a button a `RelativeTime` must be `focusable={false}`, because a tab stop
 * inside a control is not allowed.
 * The prop's type widened from `string` to `ReactNode` for this: every call that compiled still
 * does, but code that reads the type back and assigns it to a `string`
 * (`ComponentProps<typeof StatTile>['detail']`) no longer compiles. The Vue family takes a node
 * through its `detail` slot and keeps the prop a string.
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
    noValueLabel,
    trend,
    state,
    valueTone = false,
    edge,
    loading = false,
    error,
    size = 'tile',
    to,
    onNavigate,
    onPress,
    onRetry,
    onClick,
    chart,
    chartDecorative = true,
    className,
    ...rest
}: StatTileProps) {
    const labels = useFamilyLabels(STAT_TILE_LABELS);
    const linkDoor = useLinkDoor();
    // The status line is filled after mount, so a live region that already exists announces it.
    // React draws the line empty and the effect writes its text, so the line is never born with it.
    const status = useRef<HTMLSpanElement>(null);
    const loadingText = formatLabel(labels.statTileLoading, { label });
    useEffect(() => {
        if (status.current) status.current.textContent = loading ? loadingText : '';
    }, [loading, loadingText]);

    // Once per mount, as the Vue family's `onMounted`; the ref holds it to one under StrictMode.
    const warned = useRef(false);
    useEffect(() => {
        if (process.env.NODE_ENV === 'production' || warned.current) return;
        warned.current = true;
        if (size !== 'summary' || !valueTone) return;
        console.warn(
            'Warning: `StatTile` takes no `valueTone` at the `summary` size.\n\n' +
                'The summary sits on the page, where no toned ink is measured. Leave `valueTone` out, or use the `tile` size.',
        );
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const link = linkDoor(to, {
        ...anchorOptionsOf(rest as { target?: unknown; download?: unknown }),
        onNavigate,
        addressOnly: true,
    });
    const kind = loading ? 'static' : link ? 'link' : onPress ? 'button' : 'static';
    const interactive = kind !== 'static';
    // A static tile that has a value to read draws a definition list; the rest are spans.
    const dlish = kind === 'static' && error === undefined;
    const Root: ElementType<Record<string, unknown>> =
        kind === 'link' ? link!.as : kind === 'button' ? 'button' : 'div';
    const Part: ElementType = kind === 'static' ? 'div' : 'span';
    const List: ElementType = dlish ? 'dl' : 'span';
    const Pair: ElementType = dlish ? 'div' : 'span';
    const Term: ElementType = dlish ? 'dt' : 'span';
    const Definition: ElementType = dlish ? 'dd' : 'span';
    const summary = size === 'summary';

    const own: Record<string, unknown> = {};
    if (kind === 'link') {
        Object.assign(own, link!.props);
        own.onClick = (event: MouseEvent<HTMLElement>) => {
            onClick?.(event);
            link!.follow(event);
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
    const errorText = error || labels.statTileError;
    const noValueWord = noValueLabel || labels.statTileNoValue;
    const hasDetail = detail !== null && detail !== undefined && detail !== false && detail !== '';

    // The name of a control, in one order: label, value and unit, trend, detail, state.
    if (interactive) {
        const parts: string[] = [label];
        if (error !== undefined) {
            parts.push(errorText);
        } else {
            parts.push(
                value !== null && value !== undefined
                    ? unit
                        ? `${value} ${unit}`
                        : String(value)
                    : noValueWord,
            );
            if (trend) parts.push(`${trendWord} ${trend.label}`);
            // A node is not a string: it is left out of the name.
            if (typeof detail === 'string' && detail) parts.push(detail);
            if (state) parts.push(state.label);
        }
        own['aria-label'] = (rest as Record<string, unknown>)['aria-label'] ?? parts.join(', ');
    }

    return (
        <Root
            {...(rest as Record<string, unknown>)}
            {...own}
            data-slot="stat-tile"
            data-size={size}
            className={cn(
                summary ? SUMMARY_ROOT : TILE_ROOT,
                interactive && INTERACTIVE,
                edge &&
                    !loading &&
                    error === undefined &&
                    (summary ? SUMMARY_EDGE : TILE_EDGE)[edge],
                className,
            )}
        >
            {loading ? (
                <>
                    <span ref={status} role="status" className="sr-only" />
                    <span aria-busy="true" className={PAIR}>
                        <Skeleton shape="block" className={cn(SKELETON, 'w-[55%]')} />
                        <Skeleton
                            shape="block"
                            className={cn(SKELETON, 'mt-1.5 h-[26px] w-[35%]')}
                        />
                        <Skeleton shape="block" className={cn(SKELETON, 'mt-1.5 w-[70%]')} />
                    </span>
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
                                    className={
                                        summary
                                            ? SUMMARY_VALUE
                                            : cn(VALUE, valueTone && state && VALUE_INK[state.tone])
                                    }
                                >
                                    {value !== null && value !== undefined ? (
                                        <>
                                            {unit ? `${value} ` : value}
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
                                            <span className="sr-only">{noValueWord}</span>
                                        </>
                                    )}
                                </Definition>
                            ) : null}
                        </Pair>
                    </List>
                    {error !== undefined ? (
                        <>
                            <Part
                                data-slot="stat-tile-error"
                                role={kind === 'static' ? 'alert' : undefined}
                                className={ERROR}
                            >
                                <CircleAlertIcon className="size-3.5 shrink-0" />
                                {errorText}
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
                            {trend || hasDetail ? (
                                <Part data-slot="stat-tile-detail" className={DETAIL}>
                                    {trend && TrendIcon ? (
                                        <span data-slot="stat-tile-trend" className={TREND}>
                                            <Badge tone={trend.tone ?? 'neutral'}>
                                                <TrendIcon
                                                    className={TREND_ICON}
                                                    strokeWidth="2.6"
                                                />
                                                <span className="sr-only">{`${trendWord} `}</span>
                                                {trend.label}
                                            </Badge>
                                        </span>
                                    ) : null}
                                    {hasDetail ? <span>{detail}</span> : null}
                                </Part>
                            ) : null}
                            {size === 'tile' && chart ? (
                                <Part
                                    data-slot="stat-tile-chart"
                                    aria-hidden={chartDecorative ? 'true' : undefined}
                                    className={CHART}
                                >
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

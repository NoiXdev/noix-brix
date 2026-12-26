import type { ComponentPropsWithRef } from 'react';
import {
    SPARKLINE_LABELS,
    formatLabel,
    sparklineGeometry,
    sparklineRange,
    SPARKLINE_VIEWBOX,
} from '@noix-dev/brix-core';
import { useFamilyLabels } from '../../lib/familyLabels';
import { useUiLanguage } from '../../language';
import { cn } from '../../lib/cn';

export type SparklineProps = Omit<
    ComponentPropsWithRef<'svg'>,
    'children' | 'values' | 'color' | 'aria-label'
> & {
    /** The values, in order. `null` (and `NaN`, `±Infinity`) is a gap. */
    values: (number | null)[];
    /** A fixed `[low, high]` instead of the smallest and largest value. */
    domain?: [number, number];
    /** A custom property name for the line's colour. Default `--series-1`. */
    color?: string;
    /** What the line measures; the summary follows it in the accessible name. */
    label?: string;
    /** Replaces the computed summary ("1 to 5"). */
    summary?: string;
    /** Hide it from assistive technology: no role, no name. */
    decorative?: boolean;
};

/**
 * The number format of the provided language, else the page's, at most two decimals; German when
 * neither is set.
 */
function formatter(provided: string | undefined): Intl.NumberFormat {
    const lang =
        provided || (typeof document !== 'undefined' && document.documentElement.lang) || 'de';
    try {
        return new Intl.NumberFormat(lang, { maximumFractionDigits: 2 });
    } catch {
        return new Intl.NumberFormat('de', { maximumFractionDigits: 2 });
    }
}

const SIZE = 'block h-7 w-full overflow-visible text-(color:--brix-spark-ink)';

/**
 * A word-sized trend line with no axes, drawn as plain SVG. It takes its size from its box (a
 * `className` such as `h-5 w-24` on it) and draws a list of numbers on a `0 0 100 24` box that
 * stretches to fit, with a stroke that stays 1.5px at any size. A `null`, `NaN` or infinite value
 * is a gap and nothing is drawn across it; a value alone between two gaps is a dot. With fewer
 * than two finite values nothing is drawn, and the box is kept so the neighbours line up.
 *
 * The domain is the smallest and largest value, padded so the line never touches the edge. Pass
 * `domain` to fix it (`[0, 100]` for a percentage); a value outside it sits on the edge.
 *
 * COLOUR. `color` names a custom property, by default `--series-1`, a role the contract holds at
 * 3:1 against a card. Any other name works and is yours to measure: `--warning` and
 * `--destructive` against a card are held, the rest are not. A value that is not a custom
 * property name (`--` and word characters) is ignored and the default applies.
 *
 * NAME. Unless `decorative`, the svg is a `role="img"` named by `label`, then a summary, joined
 * with ", ". The summary is `summary` when given (an empty one with no `label` gives way to the
 * computed one, so the img is never unnamed), otherwise computed from the values in the
 * provided language, else the `<html lang>` locale (German when it is empty or a tag `Intl`
 * refuses, the package's one rule for a number or a time format): "1 to 5", "3 throughout" or "no data". Inside a tile whose
 * value already says it, pass `decorative`: the svg is then `aria-hidden` with no role and no
 * name. There is no hover readout; a chart is the place for that.
 *
 * The other props and `className` land on the svg. `aria-label` is not one of them: the name
 * comes from `label` and the summary, where the Vue twin lets a fallthrough `aria-label` win.
 */
export function Sparkline({
    values,
    domain,
    color = '--series-1',
    label,
    summary,
    decorative = false,
    className,
    style,
    ...rest
}: SparklineProps) {
    const labels = useFamilyLabels(SPARKLINE_LABELS);
    const provided = useUiLanguage();
    const ink = /^--[\w-]+$/.test(color) ? color : '--series-1';
    const geometry = sparklineGeometry(values, domain);

    const range = sparklineRange(values);
    let computed: string;
    if (range === null || range.count < 2) computed = labels.sparklineEmpty;
    else {
        const format = formatter(provided);
        computed =
            range.min === range.max
                ? formatLabel(labels.sparklineFlatText, { value: format.format(range.min) })
                : formatLabel(labels.sparklineRangeText, {
                      min: format.format(range.min),
                      max: format.format(range.max),
                  });
    }
    // An empty summary with no label would leave the img unnamed, so the computed one stands in.
    const name = [label, summary ?? computed].filter(Boolean).join(', ') || computed;

    return (
        <svg
            {...rest}
            data-slot="sparkline"
            viewBox={SPARKLINE_VIEWBOX}
            preserveAspectRatio="none"
            role={decorative ? undefined : 'img'}
            aria-label={decorative ? undefined : name}
            aria-hidden={decorative ? 'true' : undefined}
            style={{ ['--brix-spark-ink' as string]: `var(${ink})`, ...style }}
            className={cn(SIZE, className)}
        >
            {geometry.lines.map((points, index) => (
                <polyline
                    key={`line-${index}`}
                    data-slot="sparkline-line"
                    points={points}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
            ))}
            {geometry.dots.map((path, index) => (
                <path
                    key={`dot-${index}`}
                    data-slot="sparkline-dot"
                    d={path}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="3"
                    strokeLinejoin="round"
                    strokeLinecap="round"
                    vectorEffect="non-scaling-stroke"
                />
            ))}
        </svg>
    );
}

// The props types of the family's components, apart from the components so that a module
// that names one never names a `.vue` file for a type.

export interface BarChartProps {
    /** The category of each bar, in order. */
    labels: string[];
    /** The value of each bar, in the order of `labels`. */
    values: number[];
    /**
     * The colour role the bars take, as the custom property's own name (`--primary`). A
     * role and never a value, so the bars follow the theme; a consumer's theme may declare
     * roles brix does not.
     */
    color?: string;
    /**
     * The opaque role the grid is composited over, since a translucent grid colour has
     * nothing to blend with on a canvas. Name what the chart sits on.
     */
    ground?: string;
    /**
     * Text appended to a value in the tooltip and in the computed description, such as a
     * unit; never on a tick. Nothing when not given.
     */
    valueSuffix?: string;
    /**
     * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the
     * runtime's own locale — deliberately, and not `'en-US'` or `'de-DE'`: a consumer who
     * supplies a catalogue in their language should not get American digit grouping
     * beside it. A caller who wants a fixed grouping names it here.
     */
    locale?: string;
    /** The chart's name, written on the canvas. */
    label?: string;
    /** Replaces the computed description, which lists each bar and its value. */
    summary?: string;
    /**
     * Writes a value, for the value axis' ticks, the tooltip and the description. It is
     * called while the chart renders, so it must return a string and must not throw: a throw
     * takes the chart down with it. Without it, a value that is not a finite number is written
     * in the tooltip as `Intl.NumberFormat` writes it, as before; with it, as a dash.
     */
    formatValue?: (value: number) => string;
    /** Which way the bars run: `horizontal` (the default) or upright, `vertical`. */
    orientation?: 'horizontal' | 'vertical';
    /**
     * A colour role per bar, in the order of `labels`, by the custom property's own name;
     * a bar whose entry is missing takes `color`. A role and never a value: an entry must be
     * a colour role the theme declares, and one it does not (a hex value included) throws
     * while the chart renders, as `color` does. Map data to roles through a fixed table.
     */
    colors?: (string | undefined)[];
    /**
     * Takes the height of its parent, 160px at the least, in place of the fixed 256px
     * (`h-64`). The parent needs a definite height, such as a dashboard grid's widget; one
     * sized by its content gives it none, and the chart does not grow. A flex or grid parent
     * that is itself an item needs `min-h-0`, or it is held open at the chart's drawn height.
     * A height in `class`, which lands on the root, is taken
     * instead, never under that floor.
     */
    fill?: boolean;
    /**
     * The least height a chart with `fill` keeps, in pixels, in place of 160: a tile with less
     * room than that passes what it has. A height in `class` is held to it too. Without `fill`
     * it does nothing; 0 is no floor, and a negative value or one that is not finite keeps the
     * 160px.
     */
    minHeight?: number;
    class?: string;
}

export interface StackDataset {
    label: string;
    values: number[];
    /**
     * The colour role this series takes, as the custom property's own name. Left out, the
     * series takes the palette role at its own position: `--series-1` for the first, up to
     * `--series-5`. A role and never a value.
     */
    color?: string;
}

export interface StackedBarChartProps {
    /** The category of each column, in order. */
    labels: string[];
    /**
     * The series stacked in each column, bottom first: a `label`, one value per column and an
     * optional colour role.
     */
    datasets: StackDataset[];
    /** The opaque role the grid is composited over: name what the chart sits on. */
    ground?: string;
    /**
     * Text appended to a value in the readout and in the computed description, such as a
     * unit; never on a tick. Nothing when not given.
     */
    valueSuffix?: string;
    /**
     * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the
     * runtime's own locale, as in the other numeric families.
     */
    locale?: string;
    /** The chart's name, written on the canvas. */
    label?: string;
    /** Replaces the computed description, which lists each column's series and total. */
    summary?: string;
    /**
     * Writes a value, for the value axis' ticks, the readout and the description. It is
     * called while the chart renders, so it must return a string and must not throw: a throw
     * takes the chart down with it. A value that is not a finite number is written as a
     * dash and never reaches it.
     */
    formatValue?: (value: number) => string;
    /**
     * What the readout shows: the segment under the pointer (the default), or the whole
     * `column`, every shown series in series order and their total. With `column` and a
     * `label` the plot is one tab stop: ArrowLeft and ArrowRight step a column, Home and End
     * go to the ends, Escape hides the readout, and a polite status line says it.
     */
    tooltip?: 'segment' | 'column';
    /**
     * Takes the height of its parent, 160px at the least, in place of the fixed 256px
     * (`h-64`). The parent needs a definite height, such as a dashboard grid's widget; one
     * sized by its content gives it none, and the chart does not grow. A flex or grid parent
     * that is itself an item needs `min-h-0`, or it is held open at the chart's drawn height.
     * A height in `class`, which lands on the root, is taken
     * instead, never under that floor.
     */
    fill?: boolean;
    /**
     * The least height a chart with `fill` keeps, in pixels, in place of 160: a tile with less
     * room than that passes what it has. A height in `class` is held to it too. Without `fill`
     * it does nothing; 0 is no floor, and a negative value or one that is not finite keeps the
     * 160px.
     */
    minHeight?: number;
    class?: string;
}

/** One line of a line chart. */
export interface LineSeries {
    /** What the legend and the hidden list know it by. */
    id: string;
    /** Its name in the legend and the readout. */
    label: string;
    /** One value per timestamp; `null` is a gap. A shorter array is padded with gaps. */
    values: (number | null)[];
    /** A colour role by its custom property name, in place of its series role. */
    role?: string;
    /**
     * Fill the series: a 10% wash of its role from its line down to zero. A gap ends the area and a
     * value alone takes none. From the sixth series on it is ignored unless the series names its own
     * `role`. While a shown series has an area and `yDomain` is not given, the value axis includes 0.
     * Ignored while the series draws a `range`.
     */
    area?: boolean;
    /**
     * A band between a low and a high per timestamp, behind the line: a 14% wash of its role, two
     * arrays padded with gaps like `values`. A gap in either ends the band, and a timestamp alone
     * between gaps takes none. From the sixth series on it is ignored unless the series names its
     * own `role`. The readout says the low and the high under the value, and the value axis takes
     * them in.
     */
    range?: { low: (number | null)[]; high: (number | null)[] };
}

/** A level drawn across the chart as a line with a label. */
export interface LineThreshold {
    value: number;
    label: string;
    /**
     * `warning` and `danger` are alert levels in their state tone; `muted` is a reference level
     * (a target, a baseline, the value an alert clears at) in `--muted-foreground`, with no band.
     */
    tone: 'warning' | 'danger' | 'muted';
    /** An 8% band of the tone on the side of the line it names. Ignored for `muted`. */
    band?: 'above' | 'below';
    /**
     * The line's pattern, 1.5px in every style: `dashed` (6 on, 4 off; the default), `dotted`
     * (2 on, 3 off) or `solid`. Any other value is dashed.
     */
    lineStyle?: 'dashed' | 'dotted' | 'solid';
}

export interface LineChartProps {
    /** The x position of every value, shared by every series, ascending. */
    timestamps: (number | string | Date)[];
    /** The lines, in order. */
    series: LineSeries[];
    /** The chart's name. */
    label: string;
    /** Replaces the computed description ("06:00 to 22:00, 3 series"). */
    summary?: string;
    /** The zone the axis and the readout are written in; the runtime's own when not given. */
    timeZone?: string;
    /** The locale of the times and the values; the runtime's own when not given. */
    locale?: string;
    /** The caller's own x ticks, in epoch ms, in place of the computed ones. */
    ticks?: number[];
    /** Writes a time, for the ticks and the readout alike. */
    formatTime?: (ms: number) => string;
    /** Text after every value in the readout, such as a unit. */
    yUnit?: string;
    /** Writes a value, for the y ticks and the readout. */
    formatValue?: (value: number) => string;
    /** A fixed `[low, high]` for the y axis; automatic from the shown series otherwise. */
    yDomain?: [number, number];
    /**
     * Levels drawn across the chart, each a line with a label. A `tone` of `warning` or `danger`
     * is an alert level and can take a band above or below its line; `muted` is a reference
     * level with no band. `lineStyle` is `dashed` (the default), `dotted` or `solid`.
     */
    thresholds?: LineThreshold[];
    /** The ids of the series that are hidden. */
    hiddenSeries?: string[];
    /** Draw the legend of toggle buttons below the plot. */
    legend?: boolean;
    /** The opaque role the chart sits on, which the canvas colours are read against. */
    ground?: string;
    /**
     * Takes the height of its parent, 160px at the least, in place of the fixed 256px
     * (`h-64`). The parent needs a definite height, such as a dashboard grid's widget; one
     * sized by its content gives it none, and the chart does not grow. A flex or grid parent
     * that is itself an item needs `min-h-0`, or it is held open at the chart's drawn height.
     * A height in `class`, which lands on the plot, is taken
     * instead, as far as the box has room for it. On paper the chart is as tall as its
     * content, so a box of a fixed height round it needs `print:h-auto`.
     */
    fill?: boolean;
    /**
     * The least height a chart with `fill` keeps, in pixels, in place of 160: a tile with less
     * room than that passes what it has. A height in `class` is held to it too. Without `fill`
     * it does nothing; 0 is no floor, and a negative value or one that is not finite keeps the
     * 160px. The plot keeps 96px of it, or 72px less than this where that is less, which
     * leaves room for one row of legend; a small box with more than that beside the plot wants
     * `legend` off. The default empty state is about 170px tall, so a smaller box wants an
     * `empty` of its own.
     */
    minHeight?: number;
    class?: string;
}

/** One point of a scatter chart. */
export interface ScatterPoint {
    x: number;
    y: number;
    /**
     * The point's size: given on any point, the chart is a bubble chart, each bubble's area in
     * proportion to its size against the largest drawn. A size that is not a number above 0 is
     * drawn at the smallest bubble and reads as a dash.
     */
    size?: number;
    /** The point's own name, before its series' in the readout, the status line and the table. */
    label?: string;
}

/** One series of a scatter chart. */
export interface ScatterSeries {
    /** What the legend and the hidden list know it by. */
    id: string;
    /** Its name in the legend, the readout and the table. */
    label: string;
    /** Its points; one whose `x` or `y` is not a finite number is left out. */
    points: ScatterPoint[];
    /** A colour role by its custom property name, in place of its series role. */
    role?: string;
}

export interface ScatterChartProps {
    /** The series, in order; only the first five are drawn, one per series colour and shape. */
    series: ScatterSeries[];
    /** The chart's name. */
    label: string;
    /** The horizontal axis' name, under it, in the readout and in the table's head. */
    xLabel: string;
    /** The vertical axis' name, beside it, in the readout and in the table's head. */
    yLabel: string;
    /** A fixed `[low, high]` for the x axis; automatic from the shown points otherwise. */
    xDomain?: [number, number];
    /** A fixed `[low, high]` for the y axis; automatic from the shown points otherwise. */
    yDomain?: [number, number];
    /** Writes an x value, for the ticks, the readout and the table. */
    formatX?: (value: number) => string;
    /** Writes a y value, for the ticks, the readout and the table. */
    formatY?: (value: number) => string;
    /** The size's name in the size key, the readout and the table; "Size" when not given. */
    sizeLabel?: string;
    /** Writes a size, for the size key, the readout and the table. */
    formatSize?: (value: number) => string;
    /** The ids of the series that are hidden (`v-model:hidden-series`). */
    hiddenSeries?: string[];
    /** Draw the legend of toggle buttons below the plot. */
    legend?: boolean;
    /** The opaque role the chart sits on, which the canvas colours are read against. */
    ground?: string;
    /** Replaces the computed description ("Points: 39, series: 3"). */
    summary?: string;
    /** The locale of the values; the runtime's own when not given. */
    locale?: string;
    /** `toggle` adds the Chart and Table choice; the table is always behind the plot. */
    table?: 'hidden' | 'toggle';
    /** Prints the data table under the plot. */
    printTable?: boolean;
    /** Draws the loading look; the chart is busy. */
    loading?: boolean;
    /** Draws the chart's error in its place, the caller's words. */
    error?: string;
    /**
     * Takes the height of its parent, 160px at the least, in place of the fixed 256px
     * (`h-64`). The parent needs a definite height, such as a dashboard grid's widget; one
     * sized by its content gives it none, and the chart does not grow. A flex or grid parent
     * that is itself an item needs `min-h-0`, or it is held open at the chart's drawn height.
     * A height in `class`, which lands on the plot, is taken
     * instead, as far as the box has room for it. On paper the chart is as tall as its
     * content, so a box of a fixed height round it needs `print:h-auto`.
     */
    fill?: boolean;
    /**
     * The least height a chart with `fill` keeps, in pixels, in place of 160: a tile with less
     * room than that passes what it has. A height in `class` is held to it too. Without `fill`
     * it does nothing; 0 is no floor, and a negative value or one that is not finite keeps the
     * 160px. The plot keeps 96px of it, or 72px less than this where that is less, which
     * leaves room for one row of legend; a small box with more than that beside the plot wants
     * `legend` off. The default empty state is about 170px tall, so a smaller box wants an
     * `empty` of its own.
     */
    minHeight?: number;
    class?: string;
}

/** One series of a combo chart: its bars, or its line, over the chart's categories. */
export interface ComboSeries {
    /** What the legend and the hidden list know it by. */
    id: string;
    /** The series' name, in the legend, the readout and the description. */
    label: string;
    /**
     * One value per category, in the order of `labels`. `null` is no value: a bar is left out
     * and a line breaks there, never bridged.
     */
    values: (number | null)[];
    /**
     * The colour role this series takes, as the custom property's own name. Left out, the
     * series takes the palette role at its own position, bars first and then lines: with two
     * bar series and one line, `--series-1`, `--series-2` and `--series-3`. A role and never a
     * value; a series past `--series-5` must name one.
     */
    role?: string;
}

export interface ComboChartProps {
    /** The categories, in order: one group of bars and one point of every line each. */
    labels: string[];
    /** The bar series, drawn side by side in each category, never stacked. */
    bars: ComboSeries[];
    /** The line series, drawn over the bars on the same value axis. */
    lines?: ComboSeries[];
    /**
     * The indexes of the categories whose period is not over yet. Every bar of such a category
     * is drawn as a 10% tint of its role inside a 1.5px edge in it, and the category is said
     * to be incomplete in the readout, the status line and the description; the lines are
     * drawn as they are. An index outside `labels` is ignored.
     */
    incomplete?: number[];
    /** The chart's name: the plot is a tab stop named by it. */
    label: string;
    /** Replaces the computed description, which lists every category with every series. */
    summary?: string;
    /**
     * Writes a value, for the value axis' ticks, the readout and the description. It is called
     * while the chart renders, so it must return a string and must not throw. A value that is
     * not a finite number is written as a dash and never reaches it.
     */
    formatValue?: (value: number) => string;
    /**
     * Text appended to a value in the readout and in the description, such as a unit; never
     * on a tick. Nothing when not given.
     */
    valueSuffix?: string;
    /**
     * The locale the numbers are grouped in. Left out, `Intl.NumberFormat` takes the runtime's
     * own locale, as in the other numeric families.
     */
    locale?: string;
    /** The value axis' range, `[min, max]`. Left out, it is fitted to the values and takes zero in. */
    yDomain?: [number, number];
    /** The ids of the series that are hidden (`v-model:hidden-series`), bars and lines alike. */
    hiddenSeries?: string[];
    /** Draw the legend of toggle buttons below the plot. */
    legend?: boolean;
    /**
     * The opaque role the chart sits on: the grid, the lines' casing and the points' rings are
     * read over it. Name what the chart sits on.
     */
    ground?: string;
    /**
     * Takes the height of its parent, 160px at the least, in place of the fixed 256px
     * (`h-64`). The parent needs a definite height, such as a dashboard grid's widget; one
     * sized by its content gives it none, and the chart does not grow. A flex or grid parent
     * that is itself an item needs `min-h-0`, or it is held open at the chart's drawn height.
     * A height in `class`, which lands on the plot, is taken
     * instead, as far as the box has room for it. On paper the chart is as tall as its
     * content, so a box of a fixed height round it needs `print:h-auto`.
     */
    fill?: boolean;
    /**
     * The least height a chart with `fill` keeps, in pixels, in place of 160: a tile with less
     * room than that passes what it has. A height in `class` is held to it too. Without `fill`
     * it does nothing; 0 is no floor, and a negative value or one that is not finite keeps the
     * 160px. The plot keeps 96px of it, or 72px less than this where that is less, which
     * leaves room for one row of legend; a small box with more than that beside the plot wants
     * `legend` off.
     */
    minHeight?: number;
    /** Lands on the plot, whose height it sets (`h-64` by default). */
    class?: string;
}

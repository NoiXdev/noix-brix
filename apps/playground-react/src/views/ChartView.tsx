import { useEffect, useState } from 'react';
import {
    Button,
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
    Input,
    Label,
    SegmentedChoice,
} from '@noix-dev/brix-react';
import {
    BarChart,
    ComboChart,
    type LineSeries,
    LineChart,
    ScatterChart,
    StackedBarChart,
} from '@noix-dev/brix-react/chart';
import { DemoBlock } from '../components/DemoBlock';
import { FamilyPage } from '../components/FamilyPage';
import {
    BENCH_ZONE,
    bayGlueLimit,
    bayHours,
    bayTemperatures,
    benchCapacity,
    benchHours,
    benchSeries,
    nextCount,
    sevenBenches,
} from '../../../playground/src/fixtures/benchDay';
import {
    benchBills,
    benchBillsPlain,
    formatBill,
    formatHours,
} from '../../../playground/src/fixtures/benchBills';
import {
    type JobStage,
    repairJobs,
    spareParts,
    stageLabels,
} from '../../../playground/src/fixtures/workshop';

/**
 * Both charts paint to a canvas, which the contrast walk cannot read: the page's job is to show
 * them with their legend and tick labels so a person can measure what is drawn, in every theme,
 * mode and density. One chart takes a single series; the stacked one takes five, which is the
 * whole palette.
 *
 * The data is built once, at module scope, from the same fixtures the Vue page reads, so every
 * render hands the charts the same arrays and they redraw only when the appearance moves.
 */
const mechanics = [...new Set(repairJobs.map((job) => job.mechanic))].sort();

const hoursBooked = mechanics.map((name) =>
    repairJobs.filter((job) => job.mechanic === name).reduce((sum, job) => sum + job.hours, 0),
);

// Five stages, one series each. Cancelled jobs are left out: that would be a sixth series.
const stages: JobStage[] = ['intake', 'in-workshop', 'waiting-for-part', 'ready', 'collected'];
const jobsByStage = stages.map((stage) => ({
    label: stageLabels[stage],
    values: mechanics.map(
        (name) => repairJobs.filter((job) => job.mechanic === name && job.stage === stage).length,
    ),
}));

// Upright bars, one tone each: the jobs in three stages, the stage named and toned.
const uprightStages: JobStage[] = ['waiting-for-part', 'in-workshop', 'ready'];
const uprightLabels = ['Waiting for parts', 'On the bench', 'Ready for pickup'];
const uprightValues = uprightStages.map(
    (stage) => repairJobs.filter((job) => job.stage === stage).length,
);
const uprightColors = ['--warning', '--primary', '--success'];

// Parts sold on the jobs, by shelf group, in euros: a caller's formatter, held once.
const partGroups = [...new Set(spareParts.map((part) => part.group))].sort();
const partsSold = partGroups.map(
    (group) =>
        repairJobs
            .flatMap((job) => job.parts)
            .reduce((cents, line) => {
                const part = spareParts.find((item) => item.sku === line.sku);
                return part?.group === group ? cents + part.priceCents * line.quantity : cents;
            }, 0) / 100,
);
const euros = new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR' }).format;

// The workshop's year by month: repairs and parts sold as bars, the service plans as a line on the
// same axis. December is not over yet; no plan figure was booked for August; parts were refunded
// in January.
const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const monthBars = [
    {
        id: 'repairs',
        label: 'Repairs',
        values: [4200, 4800, 6900, 8800, 9600, 9900, 9400, 8100, 9200, 8400, 6100, 3900],
    },
    {
        id: 'parts',
        label: 'Parts sold',
        values: [-300, 1200, 2100, 3100, 3400, 3600, 3300, 2700, 3100, 2600, 1800, 1100],
    },
];
const monthLines = [
    {
        id: 'plans',
        label: 'Service plans',
        values: [3100, 3150, 3300, 3450, 3500, 3550, 3600, null, 3700, 3750, 3800, 3850],
    },
];
const DECEMBER = [11];
/** The first bar series alone, for the narrow tile. */
const REVENUE_ONLY = monthBars.slice(0, 1);
/** The box the filling chart sits in, switched between four heights. */
const FILL_HEIGHTS = [
    { value: '130', label: '130px' },
    { value: '200', label: '200px' },
    { value: '320', label: '320px' },
    { value: '480', label: '480px' },
];

// The bench chart's data with an area under its first series, held once so it stays one array.
const benchArea: LineSeries[] = benchSeries.map((series, index) =>
    index === 0 ? { ...series, area: true } : series,
);

// The front bay alone, with its range: the line chart's band between a low and a high.
const frontBay = bayTemperatures.slice(0, 1);
const BACK_HIDDEN = ['back'];

// The live chart: a count appended every second while it runs, the oldest dropped after thirty.
const MINUTE = 60_000;
const liveStart = Date.parse('2026-12-09T15:00:00+01:00');
const NO_STAMPS: number[] = [];
const NO_SERIES: never[] = [];

export function ChartView() {
    const [week, setWeek] = useState('Week 47');
    const [fillHeight, setFillHeight] = useState('320');
    const [monthHidden, setMonthHidden] = useState<string[]>([]);
    const [hidden, setHidden] = useState<string[]>([]);
    const [live, setLive] = useState({ stamps: [liveStart], counts: [6] });
    const [running, setRunning] = useState(false);
    useEffect(() => {
        if (!running) return;
        const timer = setInterval(() => {
            setLive(({ stamps, counts }) => {
                const at = stamps.length;
                return {
                    stamps: [...stamps, liveStart + at * MINUTE].slice(-30),
                    counts: [...counts, nextCount(counts.at(-1)!, at)].slice(-30),
                };
            });
        }, 1000);
        return () => clearInterval(timer);
    }, [running]);

    return (
        <FamilyPage
            family="chart"
            crumb="Data · Chart"
            title="Chart"
            lead="Two bar charts and a time-series line chart drawn to a canvas, behind their own entry point so an application that
              draws none carries none of the charting library. Every colour is a role read out of the
              stylesheet and resolved to a value the canvas can paint, again whenever the appearance
              changes: the bars take a role by name, the stacked chart takes the series palette by
              position."
            variants={
                <>
                    <DemoBlock
                        title="One series"
                        note="Horizontal bars in the primary role over the card. The tick labels take the muted
                      ink and the grid the border, each composited over the card, because a canvas
                      has nothing to blend a translucent colour with."
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle>Hours booked this week</CardTitle>
                                <CardDescription>
                                    Labour on the jobs on the bench, by mechanic.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <BarChart
                                    label="Hours booked this week"
                                    labels={mechanics}
                                    values={hoursBooked}
                                    valueSuffix=" h"
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Five series, stacked"
                        note="One series per stage, each on its own series role in order, with the legend
                      underneath. Five is the whole palette: a sixth series has to name a role of its
                      own, and one that does not is refused. The readout reads the whole column, by
                      pointer or by the arrow keys once the chart has focus, and its total is the
                      shown series."
                    >
                        <Card className="overflow-visible">
                            <CardHeader>
                                <CardTitle>Jobs by stage</CardTitle>
                                <CardDescription>
                                    Every job in the workshop, by mechanic.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <StackedBarChart
                                    label="Jobs by stage"
                                    labels={mechanics}
                                    datasets={jobsByStage}
                                    tooltip="column"
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Bars and a line, the month not over yet"
                        note='Two bar series side by side and a line over them, on one value axis. December
                      is still running, so its bars are a tint inside an edge and the chart says
                      "Incomplete" in its readout, its key and its description; the line
                      is drawn as it is, and breaks where August has no plan figure. January&apos;s parts
                      went below zero. The readout reads a whole month, by pointer or by the arrow
                      keys once the chart has focus, and Escape hides it. In the narrow tile below not every
                      month has room for its name: the running one keeps it, and the rest are left
                      out from there.'
                    >
                        <Card className="overflow-visible">
                            <CardHeader>
                                <CardTitle>Revenue by month</CardTitle>
                                <CardDescription>
                                    Repairs and parts sold, and the service plans.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <ComboChart
                                    label="Revenue by month"
                                    labels={months}
                                    bars={monthBars}
                                    lines={monthLines}
                                    incomplete={DECEMBER}
                                    formatValue={euros}
                                    hiddenSeries={monthHidden}
                                    onHiddenSeriesChange={setMonthHidden}
                                />
                            </CardContent>
                        </Card>
                        <div
                            data-demo="chart-narrow"
                            className="mt-4 h-[120px] w-[220px] rounded-lg border p-2"
                        >
                            <ComboChart
                                fill
                                minHeight={64}
                                legend={false}
                                label="Revenue by month, in a narrow tile"
                                labels={months}
                                bars={REVENUE_ONLY}
                                incomplete={DECEMBER}
                                formatValue={euros}
                                ground="--background"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Upright bars, one tone each"
                        note="Upright bars take the stacked chart's column look, and each bar names a role of its own. The category names carry the state; the tone is the second cue."
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle>Jobs waiting, on the bench and ready</CardTitle>
                                <CardDescription>Every job in three stages.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <BarChart
                                    label="Jobs waiting, on the bench and ready"
                                    orientation="vertical"
                                    labels={uprightLabels}
                                    values={uprightValues}
                                    colors={uprightColors}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Parts sold, in euros"
                        note="The value axis' ticks, the tooltip and the description the canvas carries all use the caller's formatter."
                    >
                        <Card>
                            <CardHeader>
                                <CardTitle>Parts sold, in euros</CardTitle>
                                <CardDescription>
                                    Parts fitted on the jobs, by shelf group.
                                </CardDescription>
                            </CardHeader>
                            <CardContent>
                                <BarChart
                                    label="Parts sold, in euros"
                                    labels={partGroups}
                                    values={partsSold}
                                    formatValue={euros}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="Line chart"
                        note="A day on a time axis with ticks on the hour in Berlin. Waiting for parts has a gap
                      from 13:00 to 14:00, never bridged; Ready for pick-up has a count alone at 11:00,
                      drawn as a point. The bench capacity is a threshold in the warning role over an 8%
                      band. Focus the chart and use the arrow keys to read a time; press a legend entry
                      to hide its series, and the others keep their colours."
                    >
                        <Card className="overflow-visible">
                            <CardHeader>
                                <CardTitle>Bikes in the workshop, today</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <LineChart
                                    label="Bikes in the workshop, today"
                                    timestamps={benchHours}
                                    series={benchSeries}
                                    thresholds={benchCapacity}
                                    timeZone={BENCH_ZONE}
                                    hiddenSeries={hidden}
                                    onHiddenSeriesChange={setHidden}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="An area under one series"
                        note="The bench chart with an area under On the bench: it fills to zero in a wash of
                      its series role, each line runs in a casing of the card, and each threshold
                      label sits on a plate of its own ground."
                    >
                        <Card className="overflow-visible">
                            <CardHeader>
                                <CardTitle>Bikes on the bench, today</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <LineChart
                                    label="Bikes on the bench, today"
                                    timestamps={benchHours}
                                    series={benchArea}
                                    thresholds={benchCapacity}
                                    timeZone={BENCH_ZONE}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>

                    <DemoBlock
                        title="A range band"
                        note="Each bay's temperature in two-hour buckets: the average is the line and the lowest
                      and highest reading the band behind it, a 14% wash of the series role under the
                      grid. The line runs in a casing of the card, so it reads on the card and not on
                      its band. Focus a chart and use the arrow keys: the readout writes the range under
                      each value and the status line says it. The back bay's sensor was off at 16:00,
                      so its band and its line have a gap there."
                    >
                        <div className="grid gap-4">
                            <Card className="overflow-visible">
                                <CardHeader>
                                    <CardTitle>Front bay temperature</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <LineChart
                                        label="Front bay temperature"
                                        timestamps={bayHours}
                                        series={frontBay}
                                        timeZone={BENCH_ZONE}
                                        yUnit="°C"
                                    />
                                </CardContent>
                            </Card>
                            <Card className="overflow-visible">
                                <CardHeader>
                                    <CardTitle>Bay temperature</CardTitle>
                                    <CardDescription>
                                        Two ranges overlapping, and a warning threshold with its
                                        band above 26 °C.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <LineChart
                                        label="Bay temperature"
                                        timestamps={bayHours}
                                        series={bayTemperatures}
                                        thresholds={bayGlueLimit}
                                        timeZone={BENCH_ZONE}
                                        yUnit="°C"
                                    />
                                </CardContent>
                            </Card>
                            <Card className="overflow-visible">
                                <CardHeader>
                                    <CardTitle>Bay temperature, the back bay hidden</CardTitle>
                                    <CardDescription>
                                        Hidden in the legend, the line of a series and its band go
                                        together.
                                    </CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <LineChart
                                        label="Bay temperature, the back bay hidden"
                                        timestamps={bayHours}
                                        series={bayTemperatures}
                                        thresholds={bayGlueLimit}
                                        timeZone={BENCH_ZONE}
                                        yUnit="°C"
                                        defaultHiddenSeries={BACK_HIDDEN}
                                    />
                                </CardContent>
                            </Card>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Past five series"
                        note="Seven benches: the sixth and seventh repeat the first two series roles, dashed, in
                      the chart and in the legend."
                    >
                        <Card className="overflow-visible">
                            <CardContent>
                                <LineChart
                                    label="Bikes per bench"
                                    timestamps={benchHours}
                                    series={sevenBenches}
                                    timeZone={BENCH_ZONE}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Scatter chart"
                        note="Thirty-nine jobs, a shape for each kind as well as a colour. The plot is one tab
                      stop: the arrows walk the points in x and across the kinds, Escape lets go."
                    >
                        <Card className="overflow-visible">
                            <CardContent>
                                <ScatterChart
                                    label="Bills against time on the bench"
                                    xLabel="Time on the bench"
                                    yLabel="Bill"
                                    series={benchBillsPlain}
                                    formatX={formatHours}
                                    formatY={formatBill}
                                    table="toggle"
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                    <DemoBlock
                        title="Bubbles"
                        note="The same jobs, each bubble's area the parts fitted, the largest drawn first, with
                      a size key under the legend."
                    >
                        <Card className="overflow-visible">
                            <CardContent>
                                <ScatterChart
                                    label="Bills against time, sized by parts"
                                    xLabel="Time on the bench"
                                    yLabel="Bill"
                                    sizeLabel="Parts fitted"
                                    series={benchBills}
                                    formatX={formatHours}
                                    formatY={formatBill}
                                />
                            </CardContent>
                        </Card>
                    </DemoBlock>
                </>
            }
            states={
                <>
                    <DemoBlock
                        title="Live"
                        note="A count appended every second while it runs. A crosshair set by the keys stays on
                      its time as points arrive, and hides when that time leaves the window."
                    >
                        <div className="grid gap-3">
                            <Button
                                variant="outline"
                                className="justify-self-start"
                                onClick={() => setRunning((on) => !on)}
                            >
                                {running ? 'Stop' : 'Start'}
                            </Button>
                            <LineChart
                                label="Bikes on the bench, live"
                                timestamps={live.stamps}
                                series={[
                                    { id: 'bench', label: 'On the bench', values: live.counts },
                                ]}
                                timeZone={BENCH_ZONE}
                                ground="--background"
                                yUnit="bikes"
                                legend={false}
                                className="h-48"
                            />
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="Filling its box"
                        note="The chart takes the height of the box it sits in, 160px at the least (100px
                      here, with minHeight, so that it fits the small box), where
                      it is otherwise 256px: a dashboard widget the user resizes is the case it is
                      for. The legend keeps its own height and the plot takes the rest, so switching
                      the box from 480px to 130px shrinks the plot and redraws it, and back again."
                    >
                        <div className="grid max-w-3xl gap-3">
                            <SegmentedChoice
                                value={fillHeight}
                                onValueChange={setFillHeight}
                                groupLabel="Box height"
                                options={FILL_HEIGHTS}
                            />
                            <div
                                data-demo="chart-fill-box"
                                className="rounded-lg border p-3"
                                style={{ height: `${fillHeight}px` }}
                            >
                                <ComboChart
                                    fill
                                    minHeight={100}
                                    label="Revenue by month, in a box"
                                    labels={months}
                                    bars={monthBars}
                                    lines={monthLines}
                                    incomplete={DECEMBER}
                                    formatValue={euros}
                                    ground="--background"
                                />
                            </div>
                        </div>
                    </DemoBlock>

                    <DemoBlock
                        title="No data"
                        note="Nothing in the window: the empty state in the chart's own box, which keeps its
                      height. No canvas is drawn."
                    >
                        <LineChart
                            label="Bikes in the workshop"
                            timestamps={NO_STAMPS}
                            series={NO_SERIES}
                            ground="--background"
                        />
                    </DemoBlock>

                    <DemoBlock
                        title="On a ground that is not the card"
                        note="The grid is composited over the ground the chart names. A chart that sits on the
                      page, not on a card, says so with `ground`."
                    >
                        <BarChart
                            label="Hours booked this week, on the page"
                            labels={mechanics}
                            values={hoursBooked}
                            color="--series-3"
                            ground="--background"
                            className="h-48"
                        />
                    </DemoBlock>
                </>
            }
            form={
                <DemoBlock
                    title="Beside a form field"
                    note="A chart next to the field that chooses what it shows."
                >
                    <div className="grid max-w-xl gap-3">
                        <div className="grid gap-1.5">
                            <Label htmlFor="chart-week">Week</Label>
                            <Input id="chart-week" value={week} onValueChange={setWeek} />
                        </div>
                        <Card>
                            <CardContent>
                                <BarChart
                                    label="Hours booked in the chosen week"
                                    labels={mechanics}
                                    values={hoursBooked}
                                    valueSuffix=" h"
                                    className="h-40"
                                />
                            </CardContent>
                        </Card>
                    </div>
                </DemoBlock>
            }
            usage={
                <DemoBlock title="Usage">
                    <pre className="bg-muted overflow-auto rounded-lg p-3 text-xs leading-relaxed">
                        <code>
                            {`import { BarChart, ComboChart, LineChart, ScatterChart, StackedBarChart } from '@noix-dev/brix-react/chart';

<BarChart label="Hours booked" labels={names} values={hours} valueSuffix=" h" />
<BarChart label="Parts sold" labels={groups} values={euros} formatValue={formatEuros} />
<StackedBarChart label="Jobs ready" labels={names} datasets={[{ label: 'Ready', values: [2, 1, 3] }]} tooltip="column" />
<ComboChart label="Revenue by month" labels={months} bars={bars} lines={lines} incomplete={[11]} />
<LineChart label="Bikes today" timestamps={hours} series={[{ id: 'bench', label: 'On the bench', values }]} />
<ScatterChart label="Bills" xLabel="Hours" yLabel="Bill" series={[{ id: 'brakes', label: 'Brakes', points }]} />`}
                        </code>
                    </pre>
                </DemoBlock>
            }
        />
    );
}

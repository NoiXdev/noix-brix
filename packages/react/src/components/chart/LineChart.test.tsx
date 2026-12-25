import type { ChartData, ChartOptions } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentProps, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LineChart, type LineSeries } from './LineChart';
import { rangePlugin } from './lineChartPlugins';

// As the bar charts' suites do: `Chart` is replaced module-wide by a class that records what it is
// handed, and what is asserted is what the component HANDS to chart.js — the data, the options and
// the plugins' state.
type LineData = ChartData<'line', { x: number; y: number | null }[]>;
interface Recorded {
    type: string;
    data: LineData;
    options: ChartOptions<'line'>;
    plugins: unknown[];
    canvas: HTMLCanvasElement;
    destroys: number;
}
const { built } = vi.hoisted(() => ({ built: [] as Recorded[] }));
vi.mock('chart.js', async (importOriginal) => {
    const real = await importOriginal<typeof import('chart.js')>();
    class RecordingChart implements Recorded {
        static register = vi.fn();
        type: string;
        data: LineData;
        options: ChartOptions<'line'>;
        plugins: unknown[];
        canvas: HTMLCanvasElement;
        destroys = 0;
        // What the readout asks to place itself: an x scale, the plot area and the width.
        scales = { x: { getPixelForValue: () => 100 } };
        chartArea = { top: 10 };
        width = 400;
        constructor(
            canvas: HTMLCanvasElement,
            config: {
                type: string;
                data: LineData;
                options: ChartOptions<'line'>;
                plugins: unknown[];
            },
        ) {
            this.canvas = canvas;
            this.type = config.type;
            this.data = config.data;
            this.options = config.options;
            this.plugins = config.plugins;
            built.push(this);
        }
        update(): void {}
        destroy(): void {
            this.destroys += 1;
        }
    }
    return { ...real, Chart: RecordingChart };
});

const live = () => built.filter((chart) => chart.destroys === 0);
function only(): Recorded {
    const alive = live();
    if (alive.length !== 1) throw new Error(`expected one live chart, found ${alive.length}`);
    return alive[0]!;
}

const root = document.documentElement;
function declare(roles: Record<string, string>): void {
    for (const [name, value] of Object.entries(roles)) root.style.setProperty(name, value);
}
const PALETTE = {
    '--card': '#ffffff',
    '--border': '#dddddd',
    '--muted-foreground': '#666666',
    '--series-1': '#010101',
    '--series-2': '#020202',
    '--series-3': '#030303',
    '--series-4': '#040404',
    '--series-5': '#050505',
    '--warning': '#aa6600',
    '--warning-on-wash': '#663300',
    '--destructive': '#cc0000',
    '--destructive-on-wash': '#880000',
};

const HOUR = 3_600_000;
const START = Date.parse('2026-12-09T13:00+01:00');
const STAMPS = [START, START + HOUR, START + 2 * HOUR, START + 3 * HOUR];
const SERIES: LineSeries[] = [
    { id: 'bench', label: 'On the bench', values: [6, 7, 8, 7] },
    { id: 'parts', label: 'Waiting for parts', values: [5, null, 4, 4] },
    { id: 'ready', label: 'Ready for pick-up', values: [null, 3, 2, null] },
];

type Props = ComponentProps<typeof LineChart>;
function mountChart(props: Partial<Props> = {}) {
    return render(
        <LineChart
            label="Bikes in the workshop"
            timestamps={STAMPS}
            series={SERIES}
            locale="en-GB"
            timeZone="Europe/Berlin"
            {...props}
        />,
    );
}
const data = () => only().data;
const options = () =>
    only().options as ChartOptions<'line'> & {
        plugins: {
            brixCrosshair: { timestamp: number | null };
            brixThresholds: {
                lines: { label: string; ink: string; line: string; band?: string }[];
            };
        };
    };
const $ = (selector: string) => document.querySelector(selector) as HTMLElement;
const plot = () => $('[data-slot="line-chart-plot"]');
const press = (key: string) => fireEvent.keyDown(plot(), { key });

beforeEach(() => declare(PALETTE));
afterEach(() => {
    cleanup();
    built.splice(0);
    root.removeAttribute('style');
});

describe('LineChart', () => {
    it('builds one line chart with its five plugins, once under StrictMode', () => {
        render(
            <StrictMode>
                <LineChart label="L" timestamps={STAMPS} series={SERIES} />
            </StrictMode>,
        );
        expect(only().type).toBe('line');
        // The range bands, the crosshair, the thresholds, the casing and chart.js's filler,
        // handed to this chart.
        expect(only().plugins).toHaveLength(5);
    });

    it('builds its chart when data arrives after an empty mount', () => {
        const view = render(<LineChart label="L" timestamps={[]} series={[]} />);
        expect(built).toEqual([]);
        view.rerender(<LineChart label="L" timestamps={STAMPS} series={SERIES} />);
        expect(only().canvas).toBe(document.querySelector('canvas'));
        expect(only().data.datasets).toHaveLength(3);
    });

    it('destroys its chart with the canvas and builds one on the new canvas', () => {
        const view = render(<LineChart label="L" timestamps={STAMPS} series={SERIES} />);
        const first = only();
        view.rerender(<LineChart label="L" timestamps={[]} series={[]} />);
        expect(first.destroys).toBe(1);
        expect(live()).toEqual([]);
        view.rerender(<LineChart label="L" timestamps={STAMPS} series={SERIES} />);
        expect(only()).not.toBe(first);
        expect(only().canvas).toBe(document.querySelector('canvas'));
        expect(built.every((chart) => chart.destroys <= 1)).toBe(true);
    });

    it('keeps exactly one chart alive under StrictMode, from empty to data and back', () => {
        const strict = (stamps: number[], series: LineSeries[]) => (
            <StrictMode>
                <LineChart label="L" timestamps={stamps} series={series} />
            </StrictMode>
        );
        const view = render(strict([], []));
        expect(live()).toEqual([]);
        view.rerender(strict(STAMPS, SERIES));
        expect(only().canvas).toBe(document.querySelector('canvas'));
        view.rerender(strict([], []));
        expect(live()).toEqual([]);
        view.rerender(strict(STAMPS, SERIES));
        expect(only().canvas).toBe(document.querySelector('canvas'));
        view.unmount();
        expect(live()).toEqual([]);
    });

    it('passes gaps as gaps', () => {
        mountChart();
        const parts = data().datasets[1]!;
        expect(parts.spanGaps).toBe(false);
        expect(parts.data.map((point) => point.y)).toEqual([5, null, 4, 4]);
        expect(parts.data.map((point) => point.x)).toEqual(STAMPS);
    });

    it('pads a shorter series with gaps', () => {
        mountChart({ series: [{ id: 'a', label: 'A', values: [1, 2] }] });
        expect(data().datasets[0]!.data.map((point) => point.y)).toEqual([1, 2, null, null]);
    });

    it('points an isolated value', () => {
        mountChart({ series: [{ id: 'a', label: 'A', values: [null, 3, null, 1] }] });
        const dataset = data().datasets[0]!;
        expect(dataset.pointRadius).toEqual([0, 3.5, 0, 3.5]);
        expect(dataset.pointBorderColor).toBe('#ffffff');
        expect(dataset.pointBorderWidth).toBe(2);
    });

    it('colours series in order and dashes the second cycle', () => {
        const seven = Array.from({ length: 7 }, (_, i) => ({
            id: `s${i}`,
            label: `Bench ${i + 1}`,
            values: [i, i, i, i],
        }));
        mountChart({ series: seven });
        const datasets = data().datasets;
        expect(datasets.map((dataset) => dataset.borderColor)).toEqual([
            '#010101',
            '#020202',
            '#030303',
            '#040404',
            '#050505',
            '#010101',
            '#020202',
        ]);
        expect(datasets[4]!.borderDash).toEqual([]);
        expect(datasets[5]!.borderDash).toEqual([5, 4]);
    });

    it('takes a series role', () => {
        declare({ '--primary': '#336699' });
        mountChart({ series: [SERIES[0]!, { ...SERIES[1]!, role: '--primary' }, SERIES[2]!] });
        expect(data().datasets.map((dataset) => dataset.borderColor)).toEqual([
            '#010101',
            '#336699',
            '#030303',
        ]);
    });

    it('keeps colours when a series is hidden', () => {
        mountChart({ hiddenSeries: ['parts'] });
        const datasets = data().datasets;
        expect(datasets[1]!.hidden).toBe(true);
        expect(datasets[2]!.borderColor).toBe('#030303');
        expect(datasets[2]!.hidden).toBe(false);
    });

    it('toggles series from the legend, uncontrolled', () => {
        const onHiddenSeriesChange = vi.fn();
        mountChart({ onHiddenSeriesChange });
        const ready = $('[data-series="ready"]');
        expect(ready.getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(ready);
        expect(onHiddenSeriesChange).toHaveBeenCalledWith(['ready']);
        expect(ready.getAttribute('aria-pressed')).toBe('false');
        expect(data().datasets[2]!.hidden).toBe(true);
    });

    it('starts from the default hidden series', () => {
        mountChart({ defaultHiddenSeries: ['bench'] });
        expect($('[data-series="bench"]').getAttribute('aria-pressed')).toBe('false');
    });

    it('toggles series from the legend, controlled', () => {
        const onHiddenSeriesChange = vi.fn();
        const view = mountChart({ hiddenSeries: ['parts'], onHiddenSeriesChange });
        fireEvent.click($('[data-series="parts"]'));
        expect(onHiddenSeriesChange).toHaveBeenCalledWith([]);
        // The parent did not take the change: the series stays hidden.
        expect($('[data-series="parts"]').getAttribute('aria-pressed')).toBe('false');
        view.rerender(
            <LineChart label="L" timestamps={STAMPS} series={SERIES} hiddenSeries={[]} />,
        );
        expect($('[data-series="parts"]').getAttribute('aria-pressed')).toBe('true');
    });

    it('draws a hidden series as a ring', () => {
        mountChart({ hiddenSeries: ['parts'] });
        const shown = $('[data-series="bench"]');
        const hidden = $('[data-series="parts"]');
        expect(shown.querySelector('line')).not.toBeNull();
        expect(shown.querySelector('circle')).toBeNull();
        expect(hidden.querySelector('line')).toBeNull();
        expect(hidden.querySelector('circle')?.getAttribute('class')).toContain(
            'stroke-muted-foreground',
        );
        expect(hidden.className).toContain('aria-[pressed=false]:text-muted-foreground');
    });

    it('is one named image with a summary, and a named group of toggles', () => {
        mountChart();
        const box = plot();
        expect(box.getAttribute('role')).toBe('img');
        expect(box.getAttribute('tabindex')).toBe('0');
        expect(box.getAttribute('aria-label')).toBe('Bikes in the workshop');
        const described = document.getElementById(box.getAttribute('aria-describedby')!);
        expect(described?.textContent).toBe('13:00 to 16:00, 3 series');
        const legend = screen.getByRole('group', { name: 'Series' });
        expect(legend.getAttribute('data-slot')).toBe('line-chart-legend');
        expect(document.querySelectorAll('[data-slot="line-chart-series"]')).toHaveLength(3);
    });

    it('takes a summary of its own', () => {
        mountChart({ summary: 'Today' });
        const id = plot().getAttribute('aria-describedby')!;
        expect(document.getElementById(id)?.textContent).toBe('Today');
    });

    it('draws no legend when asked not to', () => {
        mountChart({ legend: false });
        expect($('[data-slot="line-chart-legend"]')).toBeNull();
    });

    it('moves the crosshair by keys and says the values', () => {
        mountChart({ hiddenSeries: ['bench'] });
        const status = () => $('[data-slot="line-chart-status"]');
        expect(status().getAttribute('aria-live')).toBe('polite');
        expect(status().textContent).toBe('');

        press('ArrowRight');
        press('ArrowRight');
        press('ArrowRight');
        expect(options().plugins.brixCrosshair.timestamp).toBe(STAMPS[2]);
        expect(status().textContent).toBe(
            'Wed 9 Dec, 15:00: Waiting for parts 4, Ready for pick-up 2',
        );
        const readout = $('[data-slot="line-chart-readout"]');
        expect(readout.getAttribute('aria-hidden')).toBe('true');
        expect(readout.textContent).toContain('Wed 9 Dec, 15:00');

        press('End');
        expect(options().plugins.brixCrosshair.timestamp).toBe(STAMPS[3]);
        press('Home');
        expect(options().plugins.brixCrosshair.timestamp).toBe(STAMPS[0]);
        press('ArrowLeft');
        expect(options().plugins.brixCrosshair.timestamp).toBe(STAMPS[0]);

        press('Escape');
        expect(options().plugins.brixCrosshair.timestamp).toBeNull();
        expect($('[data-slot="line-chart-readout"]')).toBeNull();
        expect(status().textContent).toBe('');
    });

    it('keeps the crosshair on its timestamp when points are appended', () => {
        const view = mountChart();
        press('End');
        const next = START + 4 * HOUR;
        view.rerender(
            <LineChart
                label="L"
                timestamps={[...STAMPS, next]}
                series={SERIES.map((series) => ({ ...series, values: [...series.values, 1] }))}
            />,
        );
        expect(options().plugins.brixCrosshair.timestamp).toBe(STAMPS[3]);

        // The window moves on: the crosshair's time has left the data, so it hides.
        view.rerender(
            <LineChart label="L" timestamps={[STAMPS[1]!, STAMPS[2]!]} series={SERIES} />,
        );
        expect(options().plugins.brixCrosshair.timestamp).toBeNull();
    });

    it('formats values with the unit and the formatter', () => {
        mountChart({ yUnit: 'bikes', formatValue: (value) => `#${value}` });
        press('Home');
        expect($('[data-slot="line-chart-status"]').textContent).toBe(
            'Wed 9 Dec, 13:00: On the bench #6 bikes, Waiting for parts #5 bikes, Ready for pick-up –',
        );
        const yTick = (options().scales!.y!.ticks as { callback: (v: number) => string }).callback;
        expect(yTick(4)).toBe('#4');
    });

    it('writes times with the caller formatter, ticks and readout alike', () => {
        mountChart({ formatTime: (ms) => `t${(ms - START) / HOUR}` });
        const xTick = (options().scales!.x!.ticks as { callback: (v: number) => string }).callback;
        expect(xTick(START + HOUR)).toBe('t1');
        press('End');
        expect($('[data-slot="line-chart-status"]').textContent).toMatch(/^t3: /);
    });

    it('puts its x ticks on the half hour, or the caller ticks', () => {
        const ticksOf = () => {
            const scale = { ticks: [] as { value: number }[] };
            (options().scales!.x as { afterBuildTicks: (s: unknown) => void }).afterBuildTicks(
                scale,
            );
            return scale.ticks.map((tick) => tick.value);
        };
        const view = mountChart();
        // Three hours at most six intervals: every half hour, on the half hour.
        expect(ticksOf()).toEqual([0, 1, 2, 3, 4, 5, 6].map((i) => START + (i * HOUR) / 2));
        view.unmount();
        mountChart({ ticks: [STAMPS[1]!] });
        expect(ticksOf()).toEqual([STAMPS[1]]);
    });

    it('fixes the y domain', () => {
        mountChart({ yDomain: [0, 20] });
        const y = options().scales!.y!;
        expect(y.min).toBe(0);
        expect(y.max).toBe(20);
    });

    it('draws thresholds', () => {
        mountChart({
            thresholds: [
                { value: 12, label: 'Bench capacity 12', tone: 'warning', band: 'above' },
                { value: 2, label: 'Too few', tone: 'danger' },
            ],
        });
        expect(options().plugins.brixThresholds.lines).toEqual([
            expect.objectContaining({
                label: 'Bench capacity 12',
                line: '#aa6600',
                ink: '#663300',
                band: 'above',
            }),
            expect.objectContaining({ label: 'Too few', line: '#cc0000', ink: '#880000' }),
        ]);
        // The values run from 2 to 8: the capacity at 12 gets a third of the range 2..12 above
        // it, and the floor at 2 the same below it, stopped at zero.
        const y = options().scales!.y as { suggestedMin: number; suggestedMax: number };
        expect(y.suggestedMax).toBeCloseTo(12 + 10 / 3);
        expect(y.suggestedMin).toBe(0);
    });

    it('ranks a danger threshold before a warning one, so its label keeps its place', () => {
        mountChart({
            thresholds: [
                { value: 12, label: 'Bench capacity 12', tone: 'warning' },
                { value: 11, label: 'Bench over', tone: 'danger' },
            ],
        });
        const lines = options().plugins.brixThresholds.lines as unknown as { rank: number }[];
        expect(lines.map((line) => line.rank)).toEqual([1, 0]);
    });

    it('draws a muted threshold in the muted ink, with no band, ranked after the others', () => {
        mountChart({
            thresholds: [
                {
                    value: 7,
                    label: 'Clears at 7',
                    tone: 'muted',
                    band: 'above',
                    lineStyle: 'dotted',
                },
            ],
        });
        const lines = options().plugins.brixThresholds.lines as unknown as {
            label: string;
            line: string;
            ink: string;
            band?: string;
            dash: number[];
            rank: number;
        }[];
        expect(lines).toHaveLength(1);
        expect(lines[0]).toMatchObject({
            label: 'Clears at 7',
            line: '#666666',
            ink: '#666666',
            dash: [2, 3],
            rank: 2,
        });
        expect(lines[0]!.band).toBeUndefined();
    });

    it('dashes a threshold by default and for a line style it does not know', () => {
        mountChart({
            thresholds: [
                { value: 12, label: 'Default', tone: 'warning' },
                { value: 11, label: 'Solid', tone: 'danger', lineStyle: 'solid' },
                {
                    value: 10,
                    label: 'Unknown',
                    tone: 'warning',
                    lineStyle: 'wavy' as unknown as 'dashed',
                },
            ],
        });
        const lines = options().plugins.brixThresholds.lines as unknown as { dash: number[] }[];
        expect(lines.map((line) => line.dash)).toEqual([[6, 4], [], [6, 4]]);
    });

    it('widens the value axis to a muted level as to any other', () => {
        mountChart({ thresholds: [{ value: 20, label: 'Target 20', tone: 'muted' }] });
        // The values run from 2 to 8: the level at 20 gets a third of the range 2..20 above it.
        expect(options().scales!.y).toMatchObject({ suggestedMax: 26 });
    });

    it('takes the room above a threshold from the shown series only', () => {
        mountChart({
            series: [
                { id: 'low', label: 'Low', values: [0, 4, 10, 6] },
                { id: 'high', label: 'High', values: [30, 30, 30, 30] },
            ],
            hiddenSeries: ['high'],
            thresholds: [{ value: 12, label: 'Bench capacity 12', tone: 'warning', band: 'above' }],
        });
        expect(options().scales!.y).toMatchObject({ suggestedMax: 16 });
    });

    it('draws one timestamp as a point in the middle of a real window', () => {
        const at = Date.parse('2026-12-09T14:32+01:00');
        mountChart({
            timestamps: [at],
            series: [{ id: 'bench', label: 'On the bench', values: [6] }],
        });
        const x = options().scales!.x!;
        expect(x.min).toBe(at - 30_000);
        expect(x.max).toBe(at + 30_000);
        expect(data().datasets[0]!.pointRadius).toEqual([3.5]);
        const scale = { ticks: [] as { value: number }[] };
        (x as { afterBuildTicks: (s: unknown) => void }).afterBuildTicks(scale);
        expect(scale.ticks.map((tick) => tick.value)).toEqual([at]);
    });

    it('dates the summary and the day changes of a window across days', () => {
        const from = Date.parse('2026-12-08T14:00+01:00');
        const stamps = Array.from({ length: 25 }, (_, i) => from + i * HOUR);
        mountChart({
            timestamps: stamps,
            series: [{ id: 'bench', label: 'On the bench', values: stamps.map(() => 5) }],
        });
        const id = plot().getAttribute('aria-describedby')!;
        expect(document.getElementById(id)?.textContent).toBe(
            '8 Dec, 14:00 to 9 Dec, 14:00, 1 series',
        );
        const x = options().scales!.x!;
        const scale = { ticks: [] as { value: number }[] };
        (x as { afterBuildTicks: (s: unknown) => void }).afterBuildTicks(scale);
        const xTick = (x.ticks as { callback: (v: number) => string }).callback;
        expect(scale.ticks.map((tick) => xTick(tick.value))).toEqual([
            '8 Dec, 18:00',
            '9 Dec, 00:00',
            '06:00',
            '12:00',
        ]);
    });

    it('steps through a repeated timestamp by keys', () => {
        mountChart({
            timestamps: [STAMPS[0]!, STAMPS[1]!, STAMPS[1]!, STAMPS[2]!],
            series: [{ id: 'a', label: 'A', values: [1, 2, 3, 4] }],
        });
        const status = () => $('[data-slot="line-chart-status"]').textContent;
        for (let i = 0; i < 4; i += 1) press('ArrowRight');
        expect(status()).toBe('Wed 9 Dec, 15:00: A 4');
        press('ArrowLeft');
        expect(status()).toBe('Wed 9 Dec, 14:00: A 3');
        expect(options().plugins.brixCrosshair).toMatchObject({ index: 2 });
        press('ArrowLeft');
        expect(status()).toBe('Wed 9 Dec, 14:00: A 2');
    });

    it('leaves out a timestamp that is not a time, with its values', () => {
        mountChart({
            timestamps: ['not a time', STAMPS[0]!, STAMPS[1]!],
            series: [{ id: 'a', label: 'A', values: [9, 1, 2] }],
        });
        expect(data().datasets[0]!.data).toEqual([
            { x: STAMPS[0], y: 1 },
            { x: STAMPS[1], y: 2 },
        ]);
        press('ArrowRight');
        press('ArrowRight');
        expect($('[data-slot="line-chart-status"]').textContent).toBe('Wed 9 Dec, 14:00: A 2');
    });

    it('hides a crosshair the keys set when focus leaves the plot', () => {
        mountChart();
        press('Home');
        expect($('[data-slot="line-chart-readout"]')).not.toBeNull();
        fireEvent.blur(plot());
        expect($('[data-slot="line-chart-readout"]')).toBeNull();
        expect(options().plugins.brixCrosshair.timestamp).toBeNull();
        expect($('[data-slot="line-chart-status"]').textContent).toBe('');
    });

    it('repaints on an appearance change', () => {
        mountChart();
        expect(data().datasets[0]!.borderColor).toBe('#010101');
        declare({ '--series-1': '#0000ff', '--border': '#121212' });
        act(() => applyTheme('dark', 'line-chart-test-theme'));
        expect(data().datasets[0]!.borderColor).toBe('#0000ff');
        expect((options().scales!.y!.grid as { color: string }).color).toBe('#121212');
    });

    it('listens to nothing in chart.js and hands it no tooltip', () => {
        mountChart();
        expect(options().events).toEqual([]);
        expect(options().plugins).toMatchObject({ legend: { display: false } });
    });

    it('draws the empty state without a canvas', () => {
        mountChart({ series: [{ id: 'a', label: 'A', values: [null, null] }] });
        expect(document.querySelector('canvas')).toBeNull();
        expect(document.body.textContent).toContain('No data in this window');
        expect(plot().getAttribute('role')).toBe('group');
        expect(plot().getAttribute('aria-label')).toBe('Bikes in the workshop');
        expect(plot().getAttribute('tabindex')).toBeNull();
        expect(plot().className).toContain('h-64');
        expect($('[data-slot="line-chart-legend"]')).toBeNull();
    });

    it('draws the caller empty node', () => {
        mountChart({ timestamps: [], empty: <p>Nothing yet</p> });
        expect(document.body.textContent).toContain('Nothing yet');
        expect(document.body.textContent).not.toContain('No data in this window');
    });

    it('puts the className on the plot and the other props on the root', () => {
        mountChart({ className: 'h-40', id: 'workshop' });
        const rootEl = $('[data-slot="line-chart"]');
        expect(rootEl.id).toBe('workshop');
        expect(plot().className).toContain('h-40');
        expect(plot().className).not.toContain('h-64');
    });

    describe('an area', () => {
        const AREA: LineSeries[] = SERIES.map((series, index) =>
            index === 0 ? { ...series, area: true } : series,
        );
        type Plugins = Record<string, Record<string, unknown> | undefined>;
        const pluginsOf = () => options().plugins as unknown as Plugins;
        /** What chart.js is handed, without the callbacks, which are new for every mount. */
        const handed = () => JSON.parse(JSON.stringify({ data: data(), options: options() }));

        it('fills an area series with its role at 10% to the origin', () => {
            mountChart({ series: AREA });
            const [bench, parts] = data().datasets;
            expect(bench!.fill).toBe('origin');
            expect(bench!.backgroundColor).toBe('rgba(1, 1, 1, 0.1)');
            expect(bench!.pointBackgroundColor).toBe('#010101');
            expect(bench!.borderColor).toBe('#010101');
            expect(parts!.fill).toBe(false);
            expect(parts!.backgroundColor).toBe('#020202');
        });

        it("hands chart.js today's data and options when no series has an area", () => {
            const first = mountChart();
            const today = handed();
            first.unmount();
            mountChart({ series: SERIES.map((series) => ({ ...series, area: false })) });
            expect(handed()).toEqual(today);
            expect(today.data.datasets.map((d: { fill: unknown }) => d.fill)).toEqual([
                false,
                false,
                false,
            ]);
            expect(Object.keys(today.options.plugins)).toEqual([
                'legend',
                'tooltip',
                'brixCrosshair',
                'brixThresholds',
            ]);
            expect(Object.keys(today.options.plugins.brixCrosshair)).toEqual([
                'timestamp',
                'index',
                'color',
                'ground',
            ]);
            expect(Object.keys(today.options.plugins.brixThresholds)).toEqual(['lines']);
            expect(today.options.scales.y).not.toHaveProperty('beginAtZero');
        });

        it('draws the washes before the grid', () => {
            mountChart({ series: AREA });
            expect(pluginsOf().filler).toEqual({ drawTime: 'beforeDraw', propagate: false });
        });

        it('takes zero into the automatic axis while a shown series has an area', () => {
            const y = (props: Partial<Props>) => {
                const view = mountChart({ series: AREA, ...props });
                const scale = options().scales!.y as Record<string, unknown>;
                view.unmount();
                return scale;
            };
            expect(y({}).beginAtZero).toBe(true);
            expect(y({ yDomain: [2, 10] })).not.toHaveProperty('beginAtZero');
            expect(y({ hiddenSeries: ['bench'] })).not.toHaveProperty('beginAtZero');
        });

        it('takes no area past the fifth slot unless the series names its own role', () => {
            const six = Array.from({ length: 6 }, (_, i) => ({
                id: `s${i}`,
                label: `Bench ${i + 1}`,
                values: [1, 2, 3, 4],
                area: true,
            }));
            const first = mountChart({ series: six });
            expect(data().datasets[5]!.fill).toBe(false);
            expect(data().datasets[4]!.fill).toBe('origin');
            first.unmount();
            six[5] = { ...six[5]!, role: '--warning' } as (typeof six)[number];
            mountChart({ series: six });
            const sixth = data().datasets[5]!;
            expect(sixth.fill).toBe('origin');
            expect(sixth.backgroundColor).toBe('rgba(170, 102, 0, 0.1)');
        });

        it('cases the lines, the thresholds and the crosshair only while an area is shown', () => {
            const thresholds = [
                { value: 12, label: 'Bench capacity 12', tone: 'warning' as const },
            ];
            const view = mountChart({ series: AREA, thresholds });
            expect(pluginsOf().brixCasing).toEqual({ color: '#ffffff' });
            expect(pluginsOf().brixThresholds).toMatchObject({ casing: '#ffffff' });
            expect(pluginsOf().brixCrosshair).toMatchObject({ casing: '#ffffff' });

            view.rerender(
                <LineChart
                    label="Bikes in the workshop"
                    timestamps={STAMPS}
                    series={AREA}
                    locale="en-GB"
                    timeZone="Europe/Berlin"
                    thresholds={thresholds}
                    hiddenSeries={['bench']}
                />,
            );
            expect(pluginsOf()).not.toHaveProperty('brixCasing');
            expect(pluginsOf().brixThresholds).not.toHaveProperty('casing');
            expect(pluginsOf().brixCrosshair).not.toHaveProperty('casing');
            // The filler stays: the hidden series still fills when it is shown again.
            expect(pluginsOf().filler).toBeDefined();
        });

        it('leaves the description, the readout and the legend as they are for an area', () => {
            const html = (series: LineSeries[]) => {
                const view = mountChart({ series });
                press('Home');
                const parts = ['line-chart-readout', 'line-chart-legend', 'line-chart-status'].map(
                    (slot) => $(`[data-slot="${slot}"]`).outerHTML,
                );
                parts.push($('.sr-only').textContent ?? '');
                view.unmount();
                return parts;
            };
            expect(html(AREA)).toEqual(html(SERIES));
        });

        it("hands chart.js's filler to the chart and never registers it", async () => {
            const { Chart, Filler } = await import('chart.js');
            mountChart();
            expect(only().plugins).toContain(Filler);
            const calls = (Chart.register as unknown as { mock: { calls: unknown[][] } }).mock
                .calls;
            expect(calls.flat()).not.toContain(Filler);
        });
    });

    describe('a range', () => {
        type Plugins = Record<string, Record<string, unknown> | undefined>;
        const pluginsOf = () => options().plugins as unknown as Plugins;
        type Band = { x: number[]; low: (number | null)[]; high: (number | null)[]; wash: string };
        const bandsOf = () => (pluginsOf().brixRange as { bands: Band[] } | undefined)?.bands;
        const RANGE: LineSeries[] = SERIES.map((series, index) =>
            index === 0 ? { ...series, range: { low: [5, 6, 7, 6], high: [7, 9, 10, 8] } } : series,
        );
        const chartWith = (props: Partial<Props>) => (
            <LineChart
                label="Bikes in the workshop"
                timestamps={STAMPS}
                series={SERIES}
                locale="en-GB"
                timeZone="Europe/Berlin"
                {...props}
            />
        );

        it('hands the plugin a 14% band of the role, padded to the timestamps', () => {
            const first = mountChart({ series: RANGE });
            expect(bandsOf()).toEqual([
                { x: STAMPS, low: [5, 6, 7, 6], high: [7, 9, 10, 8], wash: 'rgba(1, 1, 1, 0.14)' },
            ]);
            expect(only().plugins).toContain(rangePlugin);
            first.unmount();
            mountChart({
                series: [{ ...SERIES[0]!, range: { low: [5, 6, Number.NaN], high: [7, 9] } }],
            });
            expect(bandsOf()![0]!.low).toEqual([5, 6, null, null]);
            expect(bandsOf()![0]!.high).toEqual([7, 9, null, null]);
        });

        it('follows a new low and high, in the band and on the axis', () => {
            const view = mountChart({ series: RANGE });
            const y = () => options().scales!.y as Record<string, number>;
            expect([y().suggestedMin, y().suggestedMax]).toEqual([5, 10]);
            const moved = RANGE.map((series, index) =>
                index === 0
                    ? { ...series, range: { low: [3, 4, 5, 4], high: [12, 13, 14, 12] } }
                    : series,
            );
            view.rerender(chartWith({ series: moved }));
            expect(bandsOf()![0]).toMatchObject({ low: [3, 4, 5, 4], high: [12, 13, 14, 12] });
            expect([y().suggestedMin, y().suggestedMax]).toEqual([3, 14]);
        });

        it('hides its band with its series, and hands no band while none is shown', () => {
            const view = mountChart({ series: RANGE, hiddenSeries: ['bench'] });
            expect(pluginsOf()).not.toHaveProperty('brixRange');
            view.rerender(chartWith({}));
            expect(pluginsOf()).not.toHaveProperty('brixRange');
            // A range with no two places in a row is no band.
            const lone = [
                { ...SERIES[0]!, range: { low: [5, null, 7, null], high: [7, 9, 10, 8] } },
            ];
            view.rerender(chartWith({ series: lone }));
            expect(pluginsOf()).not.toHaveProperty('brixRange');
        });

        it('wins over an area, which is then not drawn', () => {
            mountChart({
                series: RANGE.map((series, index) =>
                    index === 0 ? { ...series, area: true } : series,
                ),
            });
            expect(data().datasets[0]!.fill).toBe(false);
            expect(data().datasets[0]!.backgroundColor).toBe('#010101');
            expect(bandsOf()).toHaveLength(1);
            expect(pluginsOf()).not.toHaveProperty('filler');
        });

        it('takes no range past the fifth slot unless the series names its own role', () => {
            const six = Array.from({ length: 6 }, (_, i) => ({
                id: `s${i}`,
                label: `Bench ${i + 1}`,
                values: [1, 2, 3, 4],
                range: { low: [0, 1, 2, 3], high: [2, 3, 4, 5] },
            }));
            const first = mountChart({ series: six });
            expect(bandsOf()).toHaveLength(5);
            first.unmount();
            six[5] = { ...six[5]!, role: '--warning' } as (typeof six)[number];
            mountChart({ series: six });
            expect(bandsOf()).toHaveLength(6);
            expect(bandsOf()![5]!.wash).toBe('rgba(170, 102, 0, 0.14)');
        });

        it('cases the lines and takes its lows and highs into the axis, and no zero', () => {
            const thresholds = [
                { value: 12, label: 'Bench capacity 12', tone: 'warning' as const },
            ];
            const wide = RANGE.map((series, index) =>
                index === 0
                    ? { ...series, range: { low: [1, 6, 7, 6], high: [7, 9, 20, 8] } }
                    : series,
            );
            const view = mountChart({ series: wide, thresholds });
            expect(pluginsOf().brixCasing).toEqual({ color: '#ffffff' });
            expect(pluginsOf().brixThresholds).toMatchObject({ casing: '#ffffff' });
            expect(pluginsOf().brixCrosshair).toMatchObject({ casing: '#ffffff' });
            const y = () => options().scales!.y as Record<string, number>;
            expect(y()).not.toHaveProperty('beginAtZero');
            // The values run from 2 to 8 and the band from 1 to 20: the capacity at 12 is inside.
            expect(y().suggestedMin).toBe(1);
            expect(y().suggestedMax).toBe(20);

            view.rerender(chartWith({ series: wide, thresholds, hiddenSeries: ['bench'] }));
            expect(pluginsOf()).not.toHaveProperty('brixCasing');
            expect(y().suggestedMax).toBeLessThan(20);

            // With no threshold the band's reach is the axis' own.
            view.rerender(chartWith({ series: wide }));
            expect([y().suggestedMin, y().suggestedMax]).toEqual([1, 20]);
            view.rerender(chartWith({}));
            expect(y()).not.toHaveProperty('suggestedMin');
        });

        it('writes the low and the high under the value, the unit once, and says them', () => {
            mountChart({ series: RANGE, yUnit: 'bikes' });
            press('ArrowRight');
            press('ArrowRight');
            const range = document.querySelectorAll('[data-slot="line-chart-readout-range"]');
            expect(range).toHaveLength(1);
            expect(range[0]!.textContent).toBe('6 to 9 bikes');
            expect(range[0]!.className).toBe(
                'text-muted-foreground col-start-2 col-span-2 -mt-[3px] tabular-nums',
            );
            expect($('[data-slot="line-chart-status"]').textContent).toBe(
                'Wed 9 Dec, 14:00: On the bench 7 bikes, 6 to 9 bikes, Waiting for parts –, Ready for pick-up 3 bikes',
            );
        });

        it('writes no range where its low or its high is a gap', () => {
            mountChart({
                series: [{ ...SERIES[0]!, range: { low: [5, 6, null, 6], high: [7, 9, 10, 8] } }],
            });
            press('ArrowRight');
            press('ArrowRight');
            press('ArrowRight');
            expect($('[data-slot="line-chart-readout-range"]')).toBeNull();
            expect($('[data-slot="line-chart-status"]').textContent).toBe(
                'Wed 9 Dec, 15:00: On the bench 8',
            );
        });

        it('ends the summary with the shown series that have one, in the list format', () => {
            const two = RANGE.map((series, index) =>
                index === 1
                    ? { ...series, range: { low: [4, 4, 3, 3], high: [6, 6, 5, 5] } }
                    : series,
            );
            const view = mountChart({ series: two });
            const summary = () =>
                document.getElementById(plot().getAttribute('aria-describedby')!)!.textContent;
            expect(summary()).toBe(
                '13:00 to 16:00, 3 series; a range is shown for On the bench and Waiting for parts',
            );
            view.rerender(chartWith({ series: two, hiddenSeries: ['parts'] }));
            expect(summary()).toBe('13:00 to 16:00, 3 series; a range is shown for On the bench');
            view.rerender(chartWith({ series: two, summary: 'Own words' }));
            expect(summary()).toBe('Own words');
        });

        it('draws the band behind the line in the legend swatch of a shown series only', () => {
            const view = mountChart({ series: RANGE });
            const swatch = (id: string) =>
                $(`[data-series="${id}"]`).querySelector('[data-slot="line-chart-series-range"]');
            expect(swatch('bench')).not.toBeNull();
            expect(swatch('bench')!.getAttribute('style')).toContain(
                'color-mix(in srgb, var(--series-1) 14%, transparent)',
            );
            expect(swatch('parts')).toBeNull();
            view.rerender(chartWith({ series: RANGE, hiddenSeries: ['bench'] }));
            expect(swatch('bench')).toBeNull();
        });
    });

    describe('without a document', () => {
        afterEach(() => vi.unstubAllGlobals());
        it('draws no canvas and does not throw, even with no role declared', () => {
            root.removeAttribute('style');
            vi.stubGlobal('document', undefined);
            const html = renderToString(
                <LineChart label="L" timestamps={STAMPS} series={SERIES} />,
            );
            expect(html).not.toContain('canvas');
            expect(html).toContain('data-slot="line-chart"');
            expect(built).toEqual([]);
        });
    });

    it('places the readout beside the crosshair', () => {
        mountChart();
        press('Home');
        expect($('[data-slot="line-chart-readout"]').style.left).toBe('114px');
        expect($('[data-slot="line-chart-readout"]').style.top).toBe('18px');
    });
});

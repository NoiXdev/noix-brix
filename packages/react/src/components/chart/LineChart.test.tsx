import type { ChartData, ChartOptions } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { type ComponentProps, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LineChart, type LineSeries } from './LineChart';

// As the bar charts' suites do: `Chart` is replaced module-wide by a class that records what it is
// handed, and what is asserted is what the component HANDS to chart.js — the data, the options and
// the plugins' state.
type LineData = ChartData<'line', { x: number; y: number | null }[]>;
interface Recorded {
    type: string;
    data: LineData;
    options: ChartOptions<'line'>;
    plugins: unknown[];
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
        destroys = 0;
        // What the readout asks to place itself: an x scale, the plot area and the width.
        scales = { x: { getPixelForValue: () => 100 } };
        chartArea = { top: 10 };
        width = 400;
        constructor(
            _canvas: HTMLCanvasElement,
            config: {
                type: string;
                data: LineData;
                options: ChartOptions<'line'>;
                plugins: unknown[];
            },
        ) {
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
    it('builds one line chart with its two plugins, once under StrictMode', () => {
        render(
            <StrictMode>
                <LineChart label="L" timestamps={STAMPS} series={SERIES} />
            </StrictMode>,
        );
        expect(only().type).toBe('line');
        expect(only().plugins).toHaveLength(2);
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
        // The thresholds widen the automatic domain so a level above the data is still drawn.
        expect(options().scales!.y).toMatchObject({ suggestedMin: 2, suggestedMax: 12 });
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
        expect(plot().getAttribute('role')).toBeNull();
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

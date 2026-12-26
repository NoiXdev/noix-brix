import type { ChartData, ChartOptions } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Line as LineStub } from 'vue-chartjs';
import { Filler } from 'chart.js';
import LineChart from './LineChart.vue';
import type { LineSeries } from './props';
import { rangePlugin } from './lineChartPlugins';

// As the bar charts' suites do: `Line` is replaced, and what is asserted is what the component
// HANDS to chart.js — the data, the options and the plugins' state.
vi.mock('vue-chartjs', () => ({
    Line: { name: 'LineStub', props: ['data', 'options', 'plugins'], template: '<canvas />' },
}));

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

type Props = InstanceType<typeof LineChart>['$props'];
const mounted: ReturnType<typeof mount>[] = [];
function mountChart(props: Partial<Props> = {}, slots = {}): ReturnType<typeof mount> {
    const wrapper = mount(LineChart, {
        props: {
            label: 'Bikes in the workshop',
            timestamps: STAMPS,
            series: SERIES,
            locale: 'en-GB',
            timeZone: 'Europe/Berlin',
            ...props,
        } as Props,
        slots,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const stub = (wrapper: ReturnType<typeof mount>) => wrapper.findComponent(LineStub);
const data = (wrapper: ReturnType<typeof mount>) =>
    stub(wrapper).props('data') as ChartData<'line', { x: number; y: number | null }[]>;
const options = (wrapper: ReturnType<typeof mount>) =>
    stub(wrapper).props('options') as ChartOptions<'line'> & {
        plugins: {
            brixCrosshair: { timestamp: number | null };
            brixThresholds: {
                lines: { label: string; ink: string; line: string; band?: string }[];
            };
        };
    };
const plot = (wrapper: ReturnType<typeof mount>) => wrapper.get('[data-slot="line-chart-plot"]');
const press = (wrapper: ReturnType<typeof mount>, key: string) =>
    plot(wrapper).trigger('keydown', { key });

beforeEach(() => declare(PALETTE));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    root.removeAttribute('style');
});

describe('LineChart', () => {
    it('passes gaps as gaps', () => {
        const parts = data(mountChart()).datasets[1]!;
        expect(parts.spanGaps).toBe(false);
        expect(parts.data.map((point) => point.y)).toEqual([5, null, 4, 4]);
        expect(parts.data.map((point) => point.x)).toEqual(STAMPS);
    });

    it('pads a shorter series with gaps', () => {
        const wrapper = mountChart({ series: [{ id: 'a', label: 'A', values: [1, 2] }] });
        expect(data(wrapper).datasets[0]!.data.map((point) => point.y)).toEqual([1, 2, null, null]);
    });

    it('points an isolated value', () => {
        const wrapper = mountChart({
            series: [{ id: 'a', label: 'A', values: [null, 3, null, 1] }],
        });
        const dataset = data(wrapper).datasets[0]!;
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
        const datasets = data(mountChart({ series: seven })).datasets;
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
        const wrapper = mountChart({
            series: [SERIES[0]!, { ...SERIES[1]!, role: '--primary' }, SERIES[2]!],
        });
        expect(data(wrapper).datasets.map((dataset) => dataset.borderColor)).toEqual([
            '#010101',
            '#336699',
            '#030303',
        ]);
    });

    it('keeps colours when a series is hidden', () => {
        const datasets = data(mountChart({ hiddenSeries: ['parts'] })).datasets;
        expect(datasets[1]!.hidden).toBe(true);
        expect(datasets[2]!.borderColor).toBe('#030303');
        expect(datasets[2]!.hidden).toBe(false);
    });

    it('toggles series from the legend, uncontrolled', async () => {
        const wrapper = mountChart();
        const ready = wrapper.get('[data-series="ready"]');
        expect(ready.attributes('aria-pressed')).toBe('true');
        await ready.trigger('click');
        expect(wrapper.emitted('update:hiddenSeries')).toEqual([[['ready']]]);
        expect(ready.attributes('aria-pressed')).toBe('false');
        expect(data(wrapper).datasets[2]!.hidden).toBe(true);
    });

    it('toggles series from the legend, controlled', async () => {
        const wrapper = mountChart({ hiddenSeries: ['parts'] });
        await wrapper.get('[data-series="parts"]').trigger('click');
        expect(wrapper.emitted('update:hiddenSeries')).toEqual([[[]]]);
        // The parent did not take the change: the series stays hidden.
        expect(wrapper.get('[data-series="parts"]').attributes('aria-pressed')).toBe('false');
        await wrapper.setProps({ hiddenSeries: [] });
        expect(wrapper.get('[data-series="parts"]').attributes('aria-pressed')).toBe('true');
    });

    it('draws a hidden series as a ring', () => {
        const wrapper = mountChart({ hiddenSeries: ['parts'] });
        const shown = wrapper.get('[data-series="bench"]');
        const hidden = wrapper.get('[data-series="parts"]');
        expect(shown.find('line').exists()).toBe(true);
        expect(shown.find('circle').exists()).toBe(false);
        expect(hidden.find('line').exists()).toBe(false);
        expect(hidden.get('circle').classes()).toContain('stroke-muted-foreground');
        expect(hidden.classes()).toContain('aria-[pressed=false]:text-muted-foreground');
    });

    it('is one named image with a summary, and a named group of toggles', () => {
        const wrapper = mountChart();
        const box = plot(wrapper);
        expect(box.attributes('role')).toBe('img');
        expect(box.attributes('tabindex')).toBe('0');
        expect(box.attributes('aria-label')).toBe('Bikes in the workshop');
        const described = document.getElementById(box.attributes('aria-describedby')!);
        expect(described?.textContent).toBe('13:00 to 16:00, 3 series');
        const legend = wrapper.get('[data-slot="line-chart-legend"]');
        expect(legend.attributes('role')).toBe('group');
        expect(legend.attributes('aria-label')).toBe('Series');
        expect(wrapper.findAll('[data-slot="line-chart-series"]')).toHaveLength(3);
    });

    it('takes a summary of its own', () => {
        const wrapper = mountChart({ summary: 'Today' });
        const id = plot(wrapper).attributes('aria-describedby')!;
        expect(document.getElementById(id)?.textContent).toBe('Today');
    });

    it('draws no legend when asked not to', () => {
        expect(mountChart({ legend: false }).find('[data-slot="line-chart-legend"]').exists()).toBe(
            false,
        );
    });

    it('moves the crosshair by keys and says the values', async () => {
        const wrapper = mountChart({ hiddenSeries: ['bench'] });
        const status = () => wrapper.get('[data-slot="line-chart-status"]');
        expect(status().attributes('aria-live')).toBe('polite');
        expect(status().text()).toBe('');

        await press(wrapper, 'ArrowRight');
        await press(wrapper, 'ArrowRight');
        await press(wrapper, 'ArrowRight');
        expect(options(wrapper).plugins.brixCrosshair.timestamp).toBe(STAMPS[2]);
        expect(status().text()).toBe('Wed 9 Dec, 15:00: Waiting for parts 4, Ready for pick-up 2');
        const readout = wrapper.get('[data-slot="line-chart-readout"]');
        expect(readout.attributes('aria-hidden')).toBe('true');
        expect(readout.text()).toContain('Wed 9 Dec, 15:00');

        await press(wrapper, 'End');
        expect(options(wrapper).plugins.brixCrosshair.timestamp).toBe(STAMPS[3]);
        await press(wrapper, 'Home');
        expect(options(wrapper).plugins.brixCrosshair.timestamp).toBe(STAMPS[0]);
        await press(wrapper, 'ArrowLeft');
        expect(options(wrapper).plugins.brixCrosshair.timestamp).toBe(STAMPS[0]);

        await press(wrapper, 'Escape');
        expect(options(wrapper).plugins.brixCrosshair.timestamp).toBeNull();
        expect(wrapper.find('[data-slot="line-chart-readout"]').exists()).toBe(false);
        expect(status().text()).toBe('');
    });

    it('keeps the crosshair on its timestamp when points are appended', async () => {
        const wrapper = mountChart();
        await press(wrapper, 'End');
        const next = START + 4 * HOUR;
        await wrapper.setProps({
            timestamps: [...STAMPS, next],
            series: SERIES.map((series) => ({ ...series, values: [...series.values, 1] })),
        });
        expect(options(wrapper).plugins.brixCrosshair.timestamp).toBe(STAMPS[3]);

        // The window moves on: the crosshair's time has left the data, so it hides.
        await wrapper.setProps({ timestamps: [STAMPS[1]!, STAMPS[2]!] });
        expect(options(wrapper).plugins.brixCrosshair.timestamp).toBeNull();
    });

    it('formats values with the unit and the formatter', async () => {
        const wrapper = mountChart({ yUnit: 'bikes', formatValue: (value) => `#${value}` });
        await press(wrapper, 'Home');
        expect(wrapper.get('[data-slot="line-chart-status"]').text()).toBe(
            'Wed 9 Dec, 13:00: On the bench #6\u00a0bikes, Waiting for parts #5\u00a0bikes, Ready for pick-up –',
        );
        const yTick = (options(wrapper).scales!.y!.ticks as { callback: (v: number) => string })
            .callback;
        expect(yTick(4)).toBe('#4');
    });

    it('writes times with the caller formatter, ticks and readout alike', async () => {
        const wrapper = mountChart({ formatTime: (ms) => `t${(ms - START) / HOUR}` });
        const xTick = (options(wrapper).scales!.x!.ticks as { callback: (v: number) => string })
            .callback;
        expect(xTick(START + HOUR)).toBe('t1');
        await press(wrapper, 'End');
        expect(wrapper.get('[data-slot="line-chart-status"]').text()).toMatch(/^t3: /);
    });

    it('puts its x ticks on the half hour, or the caller ticks', () => {
        const ticksOf = (wrapper: ReturnType<typeof mount>) => {
            const scale = { ticks: [] as { value: number }[] };
            (
                options(wrapper).scales!.x as { afterBuildTicks: (s: unknown) => void }
            ).afterBuildTicks(scale);
            return scale.ticks.map((tick) => tick.value);
        };
        // Three hours at most six intervals: every half hour, on the half hour.
        expect(ticksOf(mountChart())).toEqual(
            [0, 1, 2, 3, 4, 5, 6].map((i) => START + (i * HOUR) / 2),
        );
        expect(ticksOf(mountChart({ ticks: [STAMPS[1]!] }))).toEqual([STAMPS[1]]);
    });

    it('fixes the y domain', () => {
        const y = options(mountChart({ yDomain: [0, 20] })).scales!.y!;
        expect(y.min).toBe(0);
        expect(y.max).toBe(20);
    });

    it('draws thresholds', () => {
        const wrapper = mountChart({
            thresholds: [
                { value: 12, label: 'Bench capacity 12', tone: 'warning', band: 'above' },
                { value: 2, label: 'Too few', tone: 'danger' },
            ],
        });
        const { lines } = options(wrapper).plugins.brixThresholds;
        expect(lines).toEqual([
            expect.objectContaining({
                label: 'Bench capacity 12',
                line: '#aa6600',
                ink: '#663300',
                band: 'above',
            }),
            expect.objectContaining({ label: 'Too few', line: '#cc0000', ink: '#880000' }),
        ]);
        // The range bands, the crosshair, the thresholds, the casing and chart.js's filler,
        // handed to this chart.
        expect(stub(wrapper).props('plugins')).toHaveLength(5);
        // The values run from 2 to 8: the capacity at 12 gets a third of the range 2..12 above
        // it, and the floor at 2 the same below it, stopped at zero.
        const y = options(wrapper).scales!.y as { suggestedMin: number; suggestedMax: number };
        expect(y.suggestedMax).toBeCloseTo(12 + 10 / 3);
        expect(y.suggestedMin).toBe(0);
    });

    it('ranks a danger threshold before a warning one, so its label keeps its place', () => {
        const wrapper = mountChart({
            thresholds: [
                { value: 12, label: 'Bench capacity 12', tone: 'warning' },
                { value: 11, label: 'Bench over', tone: 'danger' },
            ],
        });
        const lines = options(wrapper).plugins.brixThresholds.lines as unknown as {
            rank: number;
        }[];
        expect(lines.map((line) => line.rank)).toEqual([1, 0]);
    });

    it('draws a muted threshold in the muted ink, with no band, ranked after the others', () => {
        const wrapper = mountChart({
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
        const lines = options(wrapper).plugins.brixThresholds.lines as unknown as {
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
        const wrapper = mountChart({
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
        const lines = options(wrapper).plugins.brixThresholds.lines as unknown as {
            dash: number[];
        }[];
        expect(lines.map((line) => line.dash)).toEqual([[6, 4], [], [6, 4]]);
    });

    it('widens the value axis to a muted level as to any other', () => {
        const wrapper = mountChart({
            thresholds: [{ value: 20, label: 'Target 20', tone: 'muted' }],
        });
        // The values run from 2 to 8: the level at 20 gets a third of the range 2..20 above it.
        expect(options(wrapper).scales!.y).toMatchObject({ suggestedMax: 26 });
    });

    it('takes the room above a threshold from the shown series only', async () => {
        const wrapper = mountChart({
            series: [
                { id: 'low', label: 'Low', values: [0, 4, 10, 6] },
                { id: 'high', label: 'High', values: [30, 30, 30, 30] },
            ],
            hiddenSeries: ['high'],
            thresholds: [{ value: 12, label: 'Bench capacity 12', tone: 'warning', band: 'above' }],
        });
        expect(options(wrapper).scales!.y).toMatchObject({ suggestedMax: 16 });
    });

    it('draws one timestamp as a point in the middle of a real window', () => {
        const at = Date.parse('2026-12-09T14:32+01:00');
        const wrapper = mountChart({
            timestamps: [at],
            series: [{ id: 'bench', label: 'On the bench', values: [6] }],
        });
        const x = options(wrapper).scales!.x!;
        expect(x.min).toBe(at - 30_000);
        expect(x.max).toBe(at + 30_000);
        expect(data(wrapper).datasets[0]!.pointRadius).toEqual([3.5]);
        const scale = { ticks: [] as { value: number }[] };
        (x as { afterBuildTicks: (s: unknown) => void }).afterBuildTicks(scale);
        expect(scale.ticks.map((tick) => tick.value)).toEqual([at]);
    });

    it('dates the summary and the day changes of a window across days', () => {
        const from = Date.parse('2026-12-08T14:00+01:00');
        const stamps = Array.from({ length: 25 }, (_, i) => from + i * HOUR);
        const wrapper = mountChart({
            timestamps: stamps,
            series: [{ id: 'bench', label: 'On the bench', values: stamps.map(() => 5) }],
        });
        const id = plot(wrapper).attributes('aria-describedby')!;
        expect(document.getElementById(id)?.textContent).toBe(
            '8 Dec, 14:00 to 9 Dec, 14:00, 1 series',
        );
        const x = options(wrapper).scales!.x!;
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

    it('steps through a repeated timestamp by keys', async () => {
        const wrapper = mountChart({
            timestamps: [STAMPS[0]!, STAMPS[1]!, STAMPS[1]!, STAMPS[2]!],
            series: [{ id: 'a', label: 'A', values: [1, 2, 3, 4] }],
        });
        const status = () => wrapper.get('[data-slot="line-chart-status"]').text();
        for (let i = 0; i < 4; i += 1) await press(wrapper, 'ArrowRight');
        expect(status()).toBe('Wed 9 Dec, 15:00: A 4');
        await press(wrapper, 'ArrowLeft');
        expect(status()).toBe('Wed 9 Dec, 14:00: A 3');
        expect(options(wrapper).plugins.brixCrosshair).toMatchObject({ index: 2 });
        await press(wrapper, 'ArrowLeft');
        expect(status()).toBe('Wed 9 Dec, 14:00: A 2');
    });

    it('leaves out a timestamp that is not a time, with its values', async () => {
        const wrapper = mountChart({
            timestamps: ['not a time', STAMPS[0]!, STAMPS[1]!],
            series: [{ id: 'a', label: 'A', values: [9, 1, 2] }],
        });
        const dataset = data(wrapper).datasets[0]!;
        expect(dataset.data).toEqual([
            { x: STAMPS[0], y: 1 },
            { x: STAMPS[1], y: 2 },
        ]);
        await press(wrapper, 'ArrowRight');
        await press(wrapper, 'ArrowRight');
        expect(wrapper.get('[data-slot="line-chart-status"]').text()).toBe('Wed 9 Dec, 14:00: A 2');
    });

    it('hides a crosshair the keys set when focus leaves the plot', async () => {
        const wrapper = mountChart();
        await press(wrapper, 'Home');
        expect(wrapper.find('[data-slot="line-chart-readout"]').exists()).toBe(true);
        await plot(wrapper).trigger('focusout');
        expect(wrapper.find('[data-slot="line-chart-readout"]').exists()).toBe(false);
        expect(options(wrapper).plugins.brixCrosshair.timestamp).toBeNull();
        expect(wrapper.get('[data-slot="line-chart-status"]').text()).toBe('');
    });

    it('repaints on an appearance change', async () => {
        const wrapper = mountChart();
        expect(data(wrapper).datasets[0]!.borderColor).toBe('#010101');
        declare({ '--series-1': '#0000ff', '--border': '#121212' });
        applyTheme('dark', 'line-chart-test-theme');
        await nextTick();
        expect(data(wrapper).datasets[0]!.borderColor).toBe('#0000ff');
        expect((options(wrapper).scales!.y!.grid as { color: string }).color).toBe('#121212');
    });

    it('listens to nothing in chart.js and hands it no tooltip', () => {
        const wrapper = mountChart();
        expect(options(wrapper).events).toEqual([]);
        expect(options(wrapper).plugins).toMatchObject({ legend: { display: false } });
    });

    it('draws the empty state without a canvas', () => {
        const wrapper = mountChart({ series: [{ id: 'a', label: 'A', values: [null, null] }] });
        expect(wrapper.find('canvas').exists()).toBe(false);
        expect(wrapper.text()).toContain('No data in this window');
        expect(plot(wrapper).attributes('role')).toBe('group');
        expect(plot(wrapper).attributes('aria-label')).toBe('Bikes in the workshop');
        expect(plot(wrapper).attributes('tabindex')).toBeUndefined();
        expect(plot(wrapper).classes()).toContain('h-64');
        expect(wrapper.find('[data-slot="line-chart-legend"]').exists()).toBe(false);
    });

    it('draws the caller empty slot', () => {
        const wrapper = mountChart({ timestamps: [] }, { empty: () => h('p', 'Nothing yet') });
        expect(wrapper.text()).toContain('Nothing yet');
        expect(wrapper.text()).not.toContain('No data in this window');
    });

    it('puts the class on the plot and the attributes on the root', () => {
        const wrapper = mount(LineChart, {
            props: { label: 'L', timestamps: STAMPS, series: SERIES, class: 'h-40' },
            attrs: { id: 'workshop' },
        });
        mounted.push(wrapper);
        expect(wrapper.attributes('data-slot')).toBe('line-chart');
        expect(wrapper.attributes('id')).toBe('workshop');
        expect(plot(wrapper).classes()).toContain('h-40');
        expect(plot(wrapper).classes()).not.toContain('h-64');
    });

    describe('an area', () => {
        const AREA: LineSeries[] = SERIES.map((series, index) =>
            index === 0 ? { ...series, area: true } : series,
        );
        type Plugins = Record<string, Record<string, unknown> | undefined>;
        const pluginsOf = (wrapper: ReturnType<typeof mount>) =>
            options(wrapper).plugins as unknown as Plugins;
        /** What chart.js is handed, without the callbacks, which are new for every mount. */
        const handed = (wrapper: ReturnType<typeof mount>) =>
            JSON.parse(JSON.stringify({ data: data(wrapper), options: options(wrapper) }));

        it('fills an area series with its role at 10% to the origin', () => {
            const [bench, parts] = data(mountChart({ series: AREA })).datasets;
            expect(bench!.fill).toBe('origin');
            expect(bench!.backgroundColor).toBe('rgba(1, 1, 1, 0.1)');
            expect(bench!.pointBackgroundColor).toBe('#010101');
            expect(bench!.borderColor).toBe('#010101');
            expect(parts!.fill).toBe(false);
            expect(parts!.backgroundColor).toBe('#020202');
        });

        it("hands chart.js today's data and options when no series has an area", () => {
            const today = handed(mountChart());
            expect(
                handed(mountChart({ series: SERIES.map((s) => ({ ...s, area: false })) })),
            ).toEqual(today);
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
            expect(pluginsOf(mountChart({ series: AREA })).filler).toEqual({
                drawTime: 'beforeDraw',
                propagate: false,
            });
        });

        it('takes zero into the automatic axis while a shown series has an area', () => {
            const y = (props: Partial<Props>) =>
                options(mountChart({ series: AREA, ...props })).scales!.y as Record<
                    string,
                    unknown
                >;
            expect(y({}).beginAtZero).toBe(true);
            expect(y({ yDomain: [2, 10] })).not.toHaveProperty('beginAtZero');
            expect(y({ hiddenSeries: ['bench'] })).not.toHaveProperty('beginAtZero');
        });

        it('takes no area past the fifth slot unless the series names its own role', () => {
            declare({ '--warning': '#aa6600' });
            const six = Array.from({ length: 6 }, (_, i) => ({
                id: `s${i}`,
                label: `Bench ${i + 1}`,
                values: [1, 2, 3, 4],
                area: true,
            }));
            expect(data(mountChart({ series: six })).datasets[5]!.fill).toBe(false);
            expect(data(mountChart({ series: six })).datasets[4]!.fill).toBe('origin');
            six[5] = { ...six[5]!, role: '--warning' } as (typeof six)[number];
            const sixth = data(mountChart({ series: six })).datasets[5]!;
            expect(sixth.fill).toBe('origin');
            expect(sixth.backgroundColor).toBe('rgba(170, 102, 0, 0.1)');
        });

        it('cases the lines, the thresholds and the crosshair only while an area is shown', async () => {
            const thresholds = [
                { value: 12, label: 'Bench capacity 12', tone: 'warning' as const },
            ];
            const wrapper = mountChart({ series: AREA, thresholds });
            expect(pluginsOf(wrapper).brixCasing).toEqual({ color: '#ffffff' });
            expect(pluginsOf(wrapper).brixThresholds).toMatchObject({ casing: '#ffffff' });
            expect(pluginsOf(wrapper).brixCrosshair).toMatchObject({ casing: '#ffffff' });

            await wrapper.setProps({ hiddenSeries: ['bench'] });
            expect(pluginsOf(wrapper)).not.toHaveProperty('brixCasing');
            expect(pluginsOf(wrapper).brixThresholds).not.toHaveProperty('casing');
            expect(pluginsOf(wrapper).brixCrosshair).not.toHaveProperty('casing');
            // The filler stays: the hidden series still fills when it is shown again.
            expect(pluginsOf(wrapper).filler).toBeDefined();
        });

        it('leaves the description, the readout and the legend as they are for an area', async () => {
            const plain = mountChart();
            const area = mountChart({ series: AREA });
            await press(plain, 'Home');
            await press(area, 'Home');
            for (const slot of ['line-chart-readout', 'line-chart-legend', 'line-chart-status']) {
                expect(area.get(`[data-slot="${slot}"]`).html()).toBe(
                    plain.get(`[data-slot="${slot}"]`).html(),
                );
            }
            expect(area.get('.sr-only').text()).toBe(plain.get('.sr-only').text());
        });

        it("hands chart.js's filler to the chart and never registers it", async () => {
            const { registry } = await import('chart.js');
            expect(stub(mountChart()).props('plugins')).toContain(Filler);
            expect(() => registry.getPlugin('filler')).toThrow();
        });
    });

    describe('a range', () => {
        type Plugins = Record<string, Record<string, unknown> | undefined>;
        const pluginsOf = (wrapper: ReturnType<typeof mount>) =>
            options(wrapper).plugins as unknown as Plugins;
        type Band = { x: number[]; low: (number | null)[]; high: (number | null)[]; wash: string };
        const bandsOf = (wrapper: ReturnType<typeof mount>) =>
            (pluginsOf(wrapper).brixRange as { bands: Band[] } | undefined)?.bands;
        const RANGE: LineSeries[] = SERIES.map((series, index) =>
            index === 0 ? { ...series, range: { low: [5, 6, 7, 6], high: [7, 9, 10, 8] } } : series,
        );

        it('hands the plugin a 14% band of the role, padded to the timestamps', () => {
            const bands = bandsOf(mountChart({ series: RANGE }))!;
            expect(bands).toEqual([
                { x: STAMPS, low: [5, 6, 7, 6], high: [7, 9, 10, 8], wash: 'rgba(1, 1, 1, 0.14)' },
            ]);
            const short = bandsOf(
                mountChart({
                    series: [{ ...SERIES[0]!, range: { low: [5, 6, Number.NaN], high: [7, 9] } }],
                }),
            )!;
            expect(short[0]!.low).toEqual([5, 6, null, null]);
            expect(short[0]!.high).toEqual([7, 9, null, null]);
            expect(stub(mountChart()).props('plugins')).toContain(rangePlugin);
        });

        it('follows a new low and high, in the band and on the axis', async () => {
            const wrapper = mountChart({ series: RANGE });
            const y = () => options(wrapper).scales!.y as Record<string, number>;
            expect([y().suggestedMin, y().suggestedMax]).toEqual([5, 10]);
            const moved = RANGE.map((series, index) =>
                index === 0
                    ? { ...series, range: { low: [3, 4, 5, 4], high: [12, 13, 14, 12] } }
                    : series,
            );
            await wrapper.setProps({ series: moved });
            expect(bandsOf(wrapper)![0]).toMatchObject({
                low: [3, 4, 5, 4],
                high: [12, 13, 14, 12],
            });
            expect([y().suggestedMin, y().suggestedMax]).toEqual([3, 14]);
        });

        it('hides its band with its series, and hands no band while none is shown', () => {
            expect(
                pluginsOf(mountChart({ series: RANGE, hiddenSeries: ['bench'] })),
            ).not.toHaveProperty('brixRange');
            expect(pluginsOf(mountChart())).not.toHaveProperty('brixRange');
            // A range with no two places in a row is no band.
            const lone = [
                { ...SERIES[0]!, range: { low: [5, null, 7, null], high: [7, 9, 10, 8] } },
            ];
            expect(pluginsOf(mountChart({ series: lone }))).not.toHaveProperty('brixRange');
        });

        it('wins over an area, which is then not drawn', () => {
            const both = RANGE.map((series, index) =>
                index === 0 ? { ...series, area: true } : series,
            );
            const wrapper = mountChart({ series: both });
            expect(data(wrapper).datasets[0]!.fill).toBe(false);
            expect(data(wrapper).datasets[0]!.backgroundColor).toBe('#010101');
            expect(bandsOf(wrapper)).toHaveLength(1);
            expect(pluginsOf(wrapper)).not.toHaveProperty('filler');
        });

        it('takes no range past the fifth slot unless the series names its own role', () => {
            const six = Array.from({ length: 6 }, (_, i) => ({
                id: `s${i}`,
                label: `Bench ${i + 1}`,
                values: [1, 2, 3, 4],
                range: { low: [0, 1, 2, 3], high: [2, 3, 4, 5] },
            }));
            expect(bandsOf(mountChart({ series: six }))).toHaveLength(5);
            six[5] = { ...six[5]!, role: '--warning' } as (typeof six)[number];
            const bands = bandsOf(mountChart({ series: six }))!;
            expect(bands).toHaveLength(6);
            expect(bands[5]!.wash).toBe('rgba(170, 102, 0, 0.14)');
        });

        it('cases the lines and takes its lows and highs into the axis, and no zero', async () => {
            const thresholds = [
                { value: 12, label: 'Bench capacity 12', tone: 'warning' as const },
            ];
            const wide = RANGE.map((series, index) =>
                index === 0
                    ? { ...series, range: { low: [1, 6, 7, 6], high: [7, 9, 20, 8] } }
                    : series,
            );
            const wrapper = mountChart({ series: wide, thresholds });
            expect(pluginsOf(wrapper).brixCasing).toEqual({ color: '#ffffff' });
            expect(pluginsOf(wrapper).brixThresholds).toMatchObject({ casing: '#ffffff' });
            expect(pluginsOf(wrapper).brixCrosshair).toMatchObject({ casing: '#ffffff' });
            const y = () => options(wrapper).scales!.y as Record<string, number>;
            expect(y()).not.toHaveProperty('beginAtZero');
            // The values run from 2 to 8 and the band from 1 to 20: the capacity at 12 is inside.
            expect(y().suggestedMin).toBe(1);
            expect(y().suggestedMax).toBe(20);

            await wrapper.setProps({ hiddenSeries: ['bench'] });
            expect(pluginsOf(wrapper)).not.toHaveProperty('brixCasing');
            expect(y().suggestedMax).toBeLessThan(20);

            // With no threshold the band's reach is the axis' own.
            const bare = mountChart({ series: wide });
            const bareY = options(bare).scales!.y as Record<string, number>;
            expect([bareY.suggestedMin, bareY.suggestedMax]).toEqual([1, 20]);
            expect(options(mountChart()).scales!.y).not.toHaveProperty('suggestedMin');
        });

        it('writes the low and the high under the value, the unit once, and says them', async () => {
            const wrapper = mountChart({ series: RANGE, yUnit: 'bikes' });
            await press(wrapper, 'ArrowRight');
            await press(wrapper, 'ArrowRight');
            const range = wrapper.findAll('[data-slot="line-chart-readout-range"]');
            expect(range).toHaveLength(1);
            expect(range[0]!.text()).toBe('6 to 9 bikes');
            expect(range[0]!.classes()).toEqual(
                'text-muted-foreground col-start-2 col-span-2 -mt-[3px] tabular-nums'.split(' '),
            );
            expect(wrapper.get('[data-slot="line-chart-status"]').text()).toBe(
                'Wed 9 Dec, 14:00: On the bench 7 bikes, 6 to 9 bikes, Waiting for parts –, Ready for pick-up 3 bikes',
            );
        });

        it('writes no range where its low or its high is a gap', async () => {
            const gap = [{ ...SERIES[0]!, range: { low: [5, 6, null, 6], high: [7, 9, 10, 8] } }];
            const wrapper = mountChart({ series: gap });
            await press(wrapper, 'ArrowRight');
            await press(wrapper, 'ArrowRight');
            await press(wrapper, 'ArrowRight');
            expect(wrapper.find('[data-slot="line-chart-readout-range"]').exists()).toBe(false);
            expect(wrapper.get('[data-slot="line-chart-status"]').text()).toBe(
                'Wed 9 Dec, 15:00: On the bench 8',
            );
        });

        it('ends the summary with the shown series that have one, in the list format', async () => {
            const two = RANGE.map((series, index) =>
                index === 1
                    ? { ...series, range: { low: [4, 4, 3, 3], high: [6, 6, 5, 5] } }
                    : series,
            );
            const wrapper = mountChart({ series: two });
            const summary = () =>
                document.getElementById(plot(wrapper).attributes('aria-describedby')!)!.textContent;
            expect(summary()).toBe(
                '13:00 to 16:00, 3 series; a range is shown for On the bench and Waiting for parts',
            );
            await wrapper.setProps({ hiddenSeries: ['parts'] });
            expect(summary()).toBe('13:00 to 16:00, 3 series; a range is shown for On the bench');
            await wrapper.setProps({ summary: 'Own words' });
            expect(summary()).toBe('Own words');
        });

        it('draws the band behind the line in the legend swatch of a shown series only', async () => {
            const wrapper = mountChart({ series: RANGE });
            const swatch = (id: string) =>
                wrapper.get(`[data-series="${id}"]`).find('[data-slot="line-chart-series-range"]');
            expect(swatch('bench').exists()).toBe(true);
            expect(swatch('bench').attributes('style')).toContain(
                'color-mix(in srgb, var(--series-1) 14%, transparent)',
            );
            expect(swatch('parts').exists()).toBe(false);
            await wrapper.setProps({ hiddenSeries: ['bench'] });
            expect(swatch('bench').exists()).toBe(false);
        });
    });

    describe('without a document', () => {
        afterEach(() => vi.unstubAllGlobals());
        it('draws no canvas and does not throw', async () => {
            root.removeAttribute('style');
            vi.stubGlobal('document', undefined);
            const html = await renderToString(
                createSSRApp({
                    render: () => h(LineChart, { label: 'L', timestamps: STAMPS, series: SERIES }),
                }),
            );
            expect(html).not.toContain('canvas');
        });
    });
});

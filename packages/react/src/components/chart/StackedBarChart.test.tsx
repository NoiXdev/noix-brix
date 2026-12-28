import type { ChartData, ChartOptions } from 'chart.js';
import { Chart } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { type ComponentProps, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { BAR_PLOT } from './chartClasses';
import { READOUT } from '../../lib/chartReadout';
import { StackedBarChart } from './StackedBarChart';

// See BarChart.test.tsx: `Chart` is replaced by a recording class and the colour strings handed
// to chart.js are asserted.
interface Recorded {
    canvas: HTMLCanvasElement;
    type: string;
    data: ChartData<'bar'>;
    options: ChartOptions<'bar'>;
    updates: number;
    destroys: number;
}
const { built } = vi.hoisted(() => ({ built: [] as Recorded[] }));
vi.mock('chart.js', async (importOriginal) => {
    const real = await importOriginal<typeof import('chart.js')>();
    // What the readout asks: three columns 100px apart in a plot from 40 to 340 (their centres at
    // 90, 190 and 290), each series a 20px segment stacked on the one before, 26px wide. The
    // legend's default toggle calls `hide` and `show`.
    class RecordingChart implements Recorded {
        static register = vi.fn();
        chartArea = { left: 40, right: 340, top: 10, bottom: 210 };
        width = 360;
        scales = {
            x: {
                getValueForPixel: (pixel: number) => (pixel - 90) / 100,
                getPixelForValue: (value: number) => 90 + 100 * value,
            },
        };
        hidden = new Set<number>();
        isDatasetVisible(index: number): boolean {
            return !this.hidden.has(index);
        }
        hide(index: number): void {
            this.hidden.add(index);
        }
        show(index: number): void {
            this.hidden.delete(index);
        }
        getDatasetMeta(series: number) {
            return {
                data: (this.data.labels ?? []).map((_, column) => ({
                    inRange: (x: number, y: number) =>
                        Math.abs(x - (90 + 100 * column)) <= 13 &&
                        y <= 210 - 20 * series &&
                        y >= 210 - 20 * (series + 1),
                })),
            };
        }
        canvas: HTMLCanvasElement;
        type: string;
        data: ChartData<'bar'>;
        options: ChartOptions<'bar'>;
        updates = 0;
        destroys = 0;
        constructor(
            canvas: HTMLCanvasElement,
            config: { type: string; data: ChartData<'bar'>; options: ChartOptions<'bar'> },
        ) {
            this.canvas = canvas;
            this.type = config.type;
            this.data = config.data;
            this.options = config.options;
            built.push(this);
        }
        update(): void {
            this.updates += 1;
        }
        destroy(): void {
            this.destroys += 1;
        }
    }
    return { ...real, Chart: RecordingChart };
});

// The real `subscribeAppearance`, wrapped so a test can see which subscriptions are still live.
const { listening } = vi.hoisted(() => ({ listening: new Set<() => void>() }));
vi.mock('@noix-dev/brix-core', async (importOriginal) => {
    const real = await importOriginal<typeof import('@noix-dev/brix-core')>();
    return {
        ...real,
        subscribeAppearance: (listener: () => void) => {
            listening.add(listener);
            const stop = real.subscribeAppearance(listener);
            return () => {
                listening.delete(listener);
                stop();
            };
        },
    };
});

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
};

/** The chart instances still alive, oldest first. */
const live = (): Recorded[] => built.filter((chart) => chart.destroys === 0);
/** The one live chart, or a failure saying how many there are. */
function only(): Recorded {
    const alive = live();
    if (alive.length !== 1) throw new Error(`expected one live chart, found ${alive.length}`);
    return alive[0]!;
}
const chartData = (): ChartData<'bar'> => only().data;
const chartOptions = (): ChartOptions<'bar'> => only().options;
const colours = (chart: Recorded = only()) =>
    chart.data.datasets.map((dataset) => dataset.backgroundColor);

type Props = ComponentProps<typeof StackedBarChart>;
function mountChart(props: Props): ReturnType<typeof render> {
    return render(<StackedBarChart {...props} />);
}
const series = (count: number, color?: string) =>
    Array.from({ length: count }, (_, i) => ({ label: `S${i + 1}`, values: [i + 1], color }));

beforeEach(() => declare(PALETTE));
afterEach(() => {
    cleanup();
    built.splice(0);
    listening.clear();
    root.removeAttribute('style');
    vi.restoreAllMocks();
});

describe('StackedBarChart', () => {
    it('builds one chart.js dataset per input dataset, carrying label and data', () => {
        mountChart({
            labels: ['Jan', 'Feb'],
            datasets: [
                { label: 'Placed', values: [10, 5] },
                { label: 'Open', values: [3, 8] },
            ],
        });

        expect(chartData()).toMatchObject({
            labels: ['Jan', 'Feb'],
            datasets: [
                { label: 'Placed', data: [10, 5] },
                { label: 'Open', data: [3, 8] },
            ],
        });
    });

    it('assigns the same stack key to every dataset so they actually stack', () => {
        mountChart({ labels: ['Jan'], datasets: series(2) });

        expect(chartData().datasets.map((dataset) => dataset.stack)).toEqual(['stack', 'stack']);
    });

    it('marks both scales as stacked and shows a bottom legend', () => {
        mountChart({ labels: ['Jan'], datasets: series(1) });

        expect(only().type).toBe('bar');
        expect(chartOptions()).toMatchObject({
            maintainAspectRatio: false,
            plugins: { legend: { display: true, position: 'bottom' } },
            scales: { x: { stacked: true }, y: { stacked: true } },
        });
    });

    it('draws into the canvas it renders inside its root, and lands attributes on the root', () => {
        const { container } = mountChart({
            labels: ['Jan'],
            datasets: series(1),
            className: 'h-40',
            id: 'stages',
        });

        const rootElement = container.firstElementChild as HTMLElement;
        expect(rootElement.className).toBe('w-full h-40');
        expect(rootElement.id).toBe('stages');
        expect(only().canvas).toBe(rootElement.querySelector('canvas'));
    });

    describe('colour', () => {
        it('defaults the series to the palette roles in order', () => {
            mountChart({ labels: ['Jan'], datasets: series(3) });

            expect(colours()).toEqual(['#010101', '#020202', '#030303']);
        });

        it('takes the role a series names, and keeps the others on their own position', () => {
            declare({ '--accent': '#00aa55' });
            const datasets = series(3);
            datasets[1] = { ...datasets[1]!, color: '--accent' };

            // The unnamed third series keeps --series-3: the default follows the series' place,
            // not how many series are still unnamed.
            mountChart({ labels: ['Jan'], datasets });
            expect(colours()).toEqual(['#010101', '#00aa55', '#030303']);
        });

        it('hands chart.js a hex it can paint, not the oklch it read', () => {
            declare({ '--series-1': 'oklch(0 0 0)', '--series-2': 'oklch(1 0 0)' });
            mountChart({ labels: ['Jan'], datasets: series(2) });

            expect(colours()).toEqual(['#000000', '#ffffff']);
        });

        it('resolves the legend and tick colours from --muted-foreground', () => {
            declare({ '--muted-foreground': '#112233' });
            mountChart({ labels: ['Jan'], datasets: series(1) });
            const options = chartOptions();

            expect(options.plugins?.legend?.labels?.color).toBe('#112233');
            expect((options.scales?.x as { ticks: { color: string } }).ticks.color).toBe('#112233');
        });

        it('composites a translucent grid role over the ground prop', () => {
            declare({ '--border': 'rgb(0 0 0 / 0.2)', '--sheet': '#ff0000' });
            const grid = (props: { ground?: string }): string => {
                const { unmount } = mountChart({ labels: ['Jan'], datasets: series(1), ...props });
                const color = (chartOptions().scales?.y as { grid: { color: string } }).grid.color;
                unmount();
                return color;
            };

            expect(grid({})).toBe('#cccccc');
            expect(grid({ ground: '--sheet' })).toBe('#cc0000');
        });

        // The refusal is thrown while rendering, so it reaches the caller the way a render error
        // does: out of `render` here, and to the nearest error boundary in an application.
        it('refuses a series naming a role no theme declares, and names it', () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(() => mountChart({ labels: ['Jan'], datasets: series(1, '--nobody') })).toThrow(
                /--nobody/,
            );
            expect(built).toEqual([]);
        });

        it('refuses to render before the stylesheet applies', () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            root.removeAttribute('style');

            expect(() => mountChart({ labels: ['Jan'], datasets: series(1) })).toThrow(
                /--series-1/,
            );
        });

        it('refuses more series than the palette has roles, rather than repeat a colour', () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(() => mountChart({ labels: ['Jan'], datasets: series(6) })).toThrow(
                'cannot paint a chart: series 6 names no colour and the palette has 5 roles ' +
                    '(--series-1 to --series-5); give it a role in its color',
            );
            expect(built).toEqual([]);
        });

        it('lets a sixth series through once it names its own role', () => {
            declare({ '--sixth': '#abcdef' });
            const datasets = series(6);
            datasets[5] = { ...datasets[5]!, color: '--sixth' };

            mountChart({ labels: ['Jan'], datasets });
            expect(colours()[5]).toBe('#abcdef');
        });

        it('re-reads its colours when the appearance changes, and redraws the same chart', () => {
            mountChart({ labels: ['Jan'], datasets: series(2) });
            const chart = only();

            declare({ '--series-1': '#aa0000', '--series-2': '#00aa00' });
            act(() => applyTheme('dark', 'chart-test-theme'));

            expect(only()).toBe(chart);
            expect(chart.updates).toBe(1);
            expect(colours(chart)).toEqual(['#aa0000', '#00aa00']);
        });

        // `applyTheme` cannot show a leaked listener: an unmounted component has no effect left
        // to re-run. What can is the subscription itself, counted through a wrapper of the real
        // function, so the case fails when the unsubscribe is never called.
        it('follows the appearance while mounted and stops once unmounted', () => {
            const { unmount } = mountChart({ labels: ['Jan'], datasets: series(1) });
            expect(listening.size).toBe(1);

            unmount();

            expect(listening.size).toBe(0);
        });
    });

    describe('lifetime', () => {
        it('draws the canvas the Vue wrapper draws: an image role with no name, and a fallback', () => {
            const { container } = render(<StackedBarChart labels={['Jan']} datasets={series(1)} />);

            const canvas = container.querySelector('canvas')!;
            expect(canvas.getAttribute('role')).toBe('img');
            expect(canvas.hasAttribute('aria-label')).toBe(false);
            expect(canvas.hasAttribute('aria-describedby')).toBe(false);
            expect(canvas.innerHTML).toBe('<p></p>');
        });

        it("hands chart.js copies of the consumer's arrays, never the arrays themselves", () => {
            const labels = ['Jan'];
            const datasets = series(2);
            const { rerender } = render(<StackedBarChart labels={labels} datasets={datasets} />);

            // The stub keeps what it is handed, so the copy shows as a different array with the
            // same entries; the real library would have instrumented the one it was given.
            const handed = only();
            expect(handed.data.labels).not.toBe(labels);
            expect(handed.data.labels).toEqual(labels);
            handed.data.datasets.forEach((dataset, index) => {
                expect(dataset.data).not.toBe(datasets[index]!.values);
                expect(dataset.data).toEqual(datasets[index]!.values);
            });

            const next = series(1);
            rerender(<StackedBarChart labels={labels} datasets={next} />);
            expect(handed.data.datasets[0]!.data).not.toBe(next[0]!.values);
            expect(handed.data.datasets[0]!.data).toEqual(next[0]!.values);
        });

        it('builds one chart per live mount under StrictMode, and leaves none after unmount', () => {
            const { unmount } = render(
                <StrictMode>
                    <StackedBarChart labels={['Jan']} datasets={series(2)} />
                </StrictMode>,
            );

            // StrictMode runs the effect, its cleanup and the effect again: two built, the first
            // destroyed, one alive, and nothing destroyed twice.
            expect(built).toHaveLength(2);
            expect(built.map((chart) => chart.destroys)).toEqual([1, 0]);
            expect(live()).toEqual([built[1]]);
            expect(listening.size).toBe(1);

            unmount();

            expect(live()).toEqual([]);
            expect(built.map((chart) => chart.destroys)).toEqual([1, 1]);
            expect(listening.size).toBe(0);
        });

        it('redraws the chart it has when a prop changes, rather than build another', () => {
            const { rerender } = mountChart({ labels: ['Jan'], datasets: series(1) });
            const chart = only();

            rerender(<StackedBarChart labels={['Jan', 'Feb']} datasets={series(2)} />);

            expect(built).toHaveLength(1);
            expect(chart.updates).toBe(1);
            expect(chart.data.labels).toEqual(['Jan', 'Feb']);
            expect(colours(chart)).toEqual(['#010101', '#020202']);
        });
    });

    describe('name and description', () => {
        const WEEKS = {
            labels: ['Week 1', 'Week 2'],
            datasets: [
                { label: 'Brakes', values: [3, 2] },
                { label: 'Tyres', values: [5, 1] },
            ],
            locale: 'en-US',
        };
        function canvas(container: HTMLElement): HTMLCanvasElement {
            return container.querySelector('canvas')!;
        }
        function described(container: HTMLElement): string | undefined {
            const id = canvas(container).getAttribute('aria-describedby');
            if (id === null) return undefined;
            const target = container.querySelector(`[id="${id}"]`);
            expect(target?.classList.contains('sr-only')).toBe(true);
            return target?.textContent ?? undefined;
        }

        it('names the canvas by its label and describes each column with its total', () => {
            const { container: wrapper } = mountChart({ ...WEEKS, label: 'Jobs by week' });

            expect(canvas(wrapper).getAttribute('aria-label')).toBe('Jobs by week');
            expect(described(wrapper)).toBe(
                'Week 1: Brakes 3, Tyres 5, Total 8; Week 2: Brakes 2, Tyres 1, Total 3',
            );
        });

        it('lets a summary replace the computed description', () => {
            const named = mountChart({ ...WEEKS, label: 'Jobs by week', summary: 'Two weeks' });
            expect(described(named.container)).toBe('Two weeks');
            named.unmount();

            const unnamed = mountChart({ ...WEEKS, summary: 'Two weeks' });
            expect(described(unnamed.container)).toBe('Two weeks');
            expect(canvas(unnamed.container).hasAttribute('aria-label')).toBe(false);
        });

        it('draws no name and no description element when given neither', () => {
            const { container: wrapper } = mountChart(WEEKS);

            expect(wrapper.querySelector('.sr-only')).toBeNull();
            expect(canvas(wrapper).hasAttribute('aria-label')).toBe(false);
            expect(canvas(wrapper).hasAttribute('aria-describedby')).toBe(false);
            // The rest markup, element for element: the canvas inside its positioned plot box.
            expect(wrapper.innerHTML).toBe(
                `<div class="h-64 w-full"><div data-slot="stacked-bar-chart-plot" class="${BAR_PLOT}">` +
                    '<canvas role="img"><p></p></canvas></div></div>',
            );
        });

        it('writes a dash for a missing value and leaves it out of the total', () => {
            const { container: wrapper } = mountChart({
                labels: ['Week 1'],
                datasets: [
                    { label: 'Brakes', values: [3] },
                    { label: 'Tyres', values: [] },
                ],
                locale: 'en-US',
                valueSuffix: ' h',
                label: 'Hours by week',
            });

            expect(described(wrapper)).toBe('Week 1: Brakes 3 h, Tyres –, Total 3 h');
        });

        it('writes the description with formatValue, the total included', () => {
            const { container } = mountChart({
                ...WEEKS,
                label: 'Parts sold by week',
                formatValue: (value: number) => `€${value.toFixed(2)}`,
            });

            expect(described(container)).toBe(
                'Week 1: Brakes €3.00, Tyres €5.00, Total €8.00; ' +
                    'Week 2: Brakes €2.00, Tyres €1.00, Total €3.00',
            );
        });

        it('adds zero and negative values into the total', () => {
            const { container } = mountChart({
                labels: ['Week 1', 'Week 2'],
                datasets: [
                    { label: 'Brakes', values: [0, -2] },
                    { label: 'Tyres', values: [0, 1] },
                ],
                locale: 'en-US',
                label: 'Stock change by week',
            });

            expect(described(container)).toBe(
                'Week 1: Brakes 0, Tyres 0, Total 0; Week 2: Brakes -2, Tyres 1, Total -1',
            );
        });

        it('keeps a series the legend hides in the description', () => {
            const { container, rerender } = mountChart({ ...WEEKS, label: 'Jobs by week' });
            chartData().datasets[1]!.hidden = true;
            rerender(<StackedBarChart {...WEEKS} label="Jobs by week, tyres hidden" />);

            expect(described(container)).toBe(
                'Week 1: Brakes 3, Tyres 5, Total 8; Week 2: Brakes 2, Tyres 1, Total 3',
            );
        });

        it("takes the total's word from the label contract", () => {
            const { container: wrapper } = render(
                <UiLabelsProvider labels={{ stackedBarChartTotal: 'Sum' }}>
                    <StackedBarChart {...WEEKS} label="Jobs by week" />
                </UiLabelsProvider>,
            );

            expect(described(wrapper)).toBe(
                'Week 1: Brakes 3, Tyres 5, Sum 8; Week 2: Brakes 2, Tyres 1, Sum 3',
            );
        });
    });

    describe('formatValue', () => {
        const euros = (value: number): string => `€${value.toFixed(2)}`;
        type Ticks = {
            ticks: { precision?: number; callback?: (value: number | string) => string };
        };

        it('writes a value with formatValue on the y ticks, and keeps precision 0', () => {
            mountChart({ labels: ['Week 1'], datasets: series(1), formatValue: euros });
            const options = chartOptions();

            expect((options.scales?.y as Ticks).ticks.callback?.(8)).toBe('€8.00');
            expect((options.scales?.y as Ticks).ticks.precision).toBe(0);
        });

        it('redraws for a new formatValue, and not for the same one', () => {
            const labels = ['Week 1'];
            const datasets = series(1);
            const { rerender } = mountChart({ labels, datasets, formatValue: euros });
            const chart = only();

            rerender(<StackedBarChart labels={labels} datasets={datasets} formatValue={euros} />);
            expect(chart.updates).toBe(0);

            rerender(
                <StackedBarChart
                    labels={labels}
                    datasets={datasets}
                    formatValue={(value) => `${value}`}
                />,
            );
            expect(chart.updates).toBe(1);
            expect(built).toHaveLength(1);
        });

        it("keeps chart.js's own tick text and precision when no formatValue is given", () => {
            mountChart({ labels: ['Week 1'], datasets: series(1) });
            const options = chartOptions();

            expect((options.scales?.y as Ticks).ticks).toEqual({ color: '#666666', precision: 0 });
            expect((options.scales?.x as Ticks).ticks).not.toHaveProperty('callback');
        });
    });

    describe('the readout', () => {
        const BENCH = {
            labels: ['Week 1', 'Week 2', 'Week 3'],
            datasets: [
                { label: 'Service', values: [12, 14, 10] },
                { label: 'Brakes', values: [6, 4, 7] },
                { label: 'Tyres', values: [5, 6, 8] },
                { label: 'Wheel builds', values: [3, 2, 5] },
            ],
            valueSuffix: ' h',
            locale: 'en-US',
        };
        const $ = (selector: string) => document.querySelector(selector) as HTMLElement | null;
        const plot = () => $('[data-slot="stacked-bar-chart-plot"]')!;
        const panel = () => $('[data-slot="stacked-bar-chart-readout"]');
        const status = () => $('[data-slot="stacked-bar-chart-status"]');
        /** The readout's rows as text: each row's cells joined by a bar. */
        const rows = () =>
            Array.from<Element>(panel()?.children ?? [])
                .slice(1)
                .map((row) =>
                    Array.from(row.children)
                        .map((cell) => cell.textContent)
                        .join('|'),
                );
        const heading = () => panel()?.children[0]?.textContent;
        /** A pointer event at the middle of a segment, or anywhere in a column without one. */
        function point(
            type: 'pointerMove' | 'pointerLeave' | 'pointerDown',
            column: number,
            series = 0,
            pointerType = 'mouse',
        ): void {
            act(() => {
                fireEvent[type](plot(), {
                    clientX: 90 + 100 * column,
                    clientY: 200 - 20 * series,
                    pointerType,
                });
            });
        }
        function press(key: string, init: Record<string, boolean> = {}): boolean {
            let prevented = false;
            act(() => {
                prevented = !fireEvent.keyDown(plot(), { key, ...init });
            });
            return prevented;
        }
        const columnChart = (props: Partial<Props> = {}) =>
            mountChart({ ...BENCH, tooltip: 'column', label: 'Bench hours', ...props });

        it('hands chart.js no tooltip and no interaction mode of its own', () => {
            for (const tooltip of ['segment', 'column'] as const) {
                const view = mountChart({ ...BENCH, tooltip, label: 'Bench hours' });
                expect(chartOptions().plugins?.tooltip).toEqual({ enabled: false });
                expect(chartOptions().interaction).toBeUndefined();
                view.unmount();
            }
        });

        it('reads one segment by default', () => {
            mountChart({ ...BENCH, label: 'Bench hours' });
            point('pointerMove', 2, 1);

            expect(heading()).toBe('Week 3');
            expect(rows()).toEqual(['|Brakes|7 h']);
            expect(panel()?.getAttribute('aria-hidden')).toBe('true');
            expect(panel()?.className).toBe(READOUT);
            expect(status()).toBeNull();
        });

        it('reads the whole column in series order with its total', () => {
            columnChart();
            point('pointerMove', 2, 3);

            expect(heading()).toBe('Week 3');
            expect(rows()).toEqual([
                '|Service|10 h',
                '|Brakes|7 h',
                '|Tyres|8 h',
                '|Wheel builds|5 h',
                '|Total|30 h',
            ]);
        });

        it('paints each swatch in its series role', () => {
            columnChart();
            point('pointerMove', 0);

            const swatches = Array.from(panel()!.querySelectorAll('span > span:first-child'))
                .slice(0, 4)
                .map((swatch) => (swatch as HTMLElement).style.background);
            expect(swatches).toEqual([
                'var(--series-1)',
                'var(--series-2)',
                'var(--series-3)',
                'var(--series-4)',
            ]);
        });

        it('leaves a hidden series out of the rows and the total', () => {
            const { container } = columnChart();
            (only() as unknown as { hide(index: number): void }).hide(2);
            point('pointerMove', 2);

            expect(rows()).toEqual([
                '|Service|10 h',
                '|Brakes|7 h',
                '|Wheel builds|5 h',
                '|Total|22 h',
            ]);
            expect(container.querySelector('.sr-only')?.textContent).toContain('Tyres 8 h');
        });

        it('writes a missing value as a dash and a negative one with its sign', () => {
            columnChart({
                labels: ['Week 1'],
                datasets: [
                    { label: 'Service', values: [12] },
                    { label: 'Brakes', values: [] },
                    { label: 'Tyres', values: [-3] },
                ],
            });
            point('pointerMove', 0);

            expect(rows()).toEqual(['|Service|12 h', '|Brakes|–', '|Tyres|-3 h', '|Total|9 h']);
        });

        it('writes the readout with formatValue and the suffix', () => {
            mountChart({ ...BENCH, formatValue: (value: number) => value.toFixed(1) });
            point('pointerMove', 0, 0);

            expect(rows()).toEqual(['|Service|12.0 h']);
        });

        it('groups in the locale it is given', () => {
            mountChart({
                labels: ['Week 1'],
                datasets: [{ label: 'Service', values: [1234] }],
                valueSuffix: ' h',
                locale: 'de-DE',
            });
            point('pointerMove', 0, 0);

            expect(rows()).toEqual(['|Service|1.234 h']);
        });

        it('refreshes an open readout when the legend hides a series', () => {
            columnChart();
            point('pointerMove', 1);
            const chart = only() as unknown as { isDatasetVisible(index: number): boolean };
            const onClick = chartOptions().plugins!.legend!.onClick!;
            const legend = { chart } as never;

            act(() => onClick.call(legend, {} as never, { datasetIndex: 1 } as never, legend));

            expect(chart.isDatasetVisible(1)).toBe(false);
            expect(rows()).toEqual([
                '|Service|14 h',
                '|Tyres|6 h',
                '|Wheel builds|2 h',
                '|Total|22 h',
            ]);
        });

        it('places the panel beside the column on the side with more room', () => {
            columnChart();
            point('pointerMove', 0);
            expect(panel()!.style.left).toBe('112px');
            expect(panel()!.style.top).toBe('18px');

            point('pointerMove', 2);
            expect(panel()!.style.right).toBe('92px');
            expect(panel()!.style.left).toBe('');
        });

        it('holds the panel 4px inside the plot where neither side has its 170px', () => {
            // The middle column's centre is at 190 of 360: 168px to its left, 148px to its right.
            columnChart();
            point('pointerMove', 1);
            expect(panel()!.style.left).toBe('4px');
            expect(panel()!.style.right).toBe('');
        });

        it('hides the readout when the mouse leaves, and on a touch press outside the plot', () => {
            columnChart();
            point('pointerMove', 1);
            point('pointerLeave', 1);
            expect(panel()).toBeNull();

            point('pointerDown', 1, 0, 'touch');
            expect(heading()).toBe('Week 2');
            // A touch leaving the plot as the finger lifts keeps it.
            point('pointerLeave', 1, 0, 'touch');
            expect(heading()).toBe('Week 2');

            act(() => {
                document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            });
            expect(panel()).toBeNull();
        });

        it('makes the plot a named tab stop only with column and a label', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const named = columnChart();
            const box = plot();
            expect(box.getAttribute('role')).toBe('img');
            expect(box.getAttribute('tabindex')).toBe('0');
            expect(box.getAttribute('aria-label')).toBe('Bench hours');
            const id = box.getAttribute('aria-describedby');
            expect(document.getElementById(id!)?.textContent).toContain('Week 1:');
            const canvas = box.querySelector('canvas')!;
            expect(canvas.hasAttribute('aria-label')).toBe(false);
            expect(canvas.hasAttribute('aria-describedby')).toBe(false);
            named.unmount();

            const segment = mountChart({ ...BENCH, label: 'Bench hours' });
            expect(plot().hasAttribute('role')).toBe(false);
            expect(plot().hasAttribute('tabindex')).toBe(false);
            expect(plot().querySelector('canvas')!.getAttribute('aria-label')).toBe('Bench hours');
            expect(plot().querySelector('canvas')!.hasAttribute('aria-describedby')).toBe(true);
            expect(warn).not.toHaveBeenCalled();
            segment.unmount();

            render(
                <StrictMode>
                    <StackedBarChart {...BENCH} tooltip="column" />
                </StrictMode>,
            );
            expect(plot().hasAttribute('tabindex')).toBe(false);
            expect(status()).toBeNull();
            expect(press('ArrowRight')).toBe(false);
            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn).toHaveBeenCalledWith(
                'StackedBarChart: tooltip="column" needs a label; without one the plot is not a ' +
                    'tab stop and the column readout is read by pointer only.',
            );
        });

        it('steps the columns with the arrows, Home and End, and hides on Escape', () => {
            columnChart();

            expect(press('ArrowRight')).toBe(true);
            expect(heading()).toBe('Week 1');
            press('ArrowRight');
            expect(heading()).toBe('Week 2');
            press('End');
            expect(heading()).toBe('Week 3');
            press('ArrowRight');
            expect(heading()).toBe('Week 3');
            press('Home');
            expect(heading()).toBe('Week 1');
            press('ArrowLeft');
            expect(heading()).toBe('Week 1');
            press('Escape');
            expect(panel()).toBeNull();
            press('ArrowLeft');
            expect(heading()).toBe('Week 3');
        });

        it('says the shown column in the status line after a key, and nothing for the pointer', () => {
            columnChart();
            point('pointerMove', 1);
            expect(status()?.textContent).toBe('');
            expect(status()?.getAttribute('role')).toBe('status');
            expect(status()?.getAttribute('aria-live')).toBe('polite');

            press('Home');
            press('ArrowRight');
            expect(status()?.textContent).toBe(
                'Week 2: Service 14 h, Brakes 4 h, Tyres 6 h, Wheel builds 2 h, Total 26 h',
            );

            point('pointerMove', 0);
            expect(status()?.textContent).toBe('');
        });

        it('leaves the keys to the browser with Alt, Ctrl or Meta', () => {
            columnChart();
            for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
                expect(press('ArrowRight', { [modifier]: true })).toBe(false);
            }
            expect(panel()).toBeNull();
        });

        it("takes the total's word from the label contract", () => {
            const { container } = render(
                <UiLabelsProvider labels={{ stackedBarChartTotal: 'Sum' }}>
                    <StackedBarChart {...BENCH} tooltip="column" label="Bench hours" />
                </UiLabelsProvider>,
            );
            press('ArrowRight');

            expect(rows().at(-1)).toBe('|Sum|26 h');
            expect(status()?.textContent).toBe(
                'Week 1: Service 12 h, Brakes 6 h, Tyres 5 h, Wheel builds 3 h, Sum 26 h',
            );
            expect(container.querySelector('.sr-only')?.textContent).toContain(
                'Wheel builds 3 h, Sum 26 h;',
            );
        });

        it('hides a keyed readout when focus leaves the plot', () => {
            columnChart();
            press('ArrowRight');
            expect(panel()).not.toBeNull();

            act(() => {
                fireEvent.blur(plot());
            });
            expect(panel()).toBeNull();
            expect(status()?.textContent).toBe('');
        });

        /** The one listener added on the document for an outside press, as the spy saw it. */
        const outsideListener = (add: { mock: { calls: unknown[][] } }) => {
            const calls = add.mock.calls.filter(
                ([type, , capture]) => type === 'pointerdown' && capture === true,
            );
            expect(calls).toHaveLength(1);
            return calls[0]![1];
        };

        it('removes the very listener it added on unmount, and an outside press then does nothing', () => {
            const add = vi.spyOn(document, 'addEventListener');
            const remove = vi.spyOn(document, 'removeEventListener');
            const view = columnChart();
            point('pointerDown', 1, 0, 'touch');
            const listener = outsideListener(add);
            const before = view.container.innerHTML;
            view.unmount();

            expect(remove).toHaveBeenCalledWith('pointerdown', listener, true);
            const after = view.container.innerHTML;
            expect(() =>
                act(() => {
                    document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
                }),
            ).not.toThrow();
            expect(view.container.innerHTML).toBe(after);
            expect(before).not.toBe('');
        });

        it('keeps a tapped readout on a press inside the plot', () => {
            columnChart();
            point('pointerDown', 1, 0, 'touch');
            // A mouse press: the plot's own handler leaves it alone, so only the guard decides.
            act(() => {
                plot()
                    .querySelector('canvas')!
                    .dispatchEvent(
                        new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
                    );
            });
            expect(heading()).toBe('Week 2');
        });

        it('takes its outside-press listener off when the mouse takes the readout over', () => {
            const add = vi.spyOn(document, 'addEventListener');
            const remove = vi.spyOn(document, 'removeEventListener');
            columnChart();
            point('pointerDown', 1, 0, 'touch');
            const listener = outsideListener(add);
            point('pointerLeave', 1);

            expect(panel()).toBeNull();
            expect(remove).toHaveBeenCalledWith('pointerdown', listener, true);
        });

        it('takes its outside-press listener off when the mouse reads a column', () => {
            const add = vi.spyOn(document, 'addEventListener');
            const remove = vi.spyOn(document, 'removeEventListener');
            columnChart();
            point('pointerDown', 1, 0, 'touch');
            const listener = outsideListener(add);
            point('pointerMove', 2);

            expect(heading()).toBe('Week 3');
            expect(remove).toHaveBeenCalledWith('pointerdown', listener, true);
        });
    });

    describe('without a document', () => {
        afterEach(() => vi.unstubAllGlobals());

        it('draws no canvas and does not throw, even with no role declared', () => {
            root.removeAttribute('style');
            vi.stubGlobal('document', undefined);

            const html = renderToString(<StackedBarChart labels={['Jan']} datasets={series(1)} />);

            expect(html).not.toContain('canvas');
            expect(html).toContain('<div');
            expect(built).toEqual([]);
        });

        it('still refuses a missing role once there is a document', () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            root.removeAttribute('style');

            expect(() => mountChart({ labels: ['Jan'], datasets: series(1) })).toThrow(
                /--series-1/,
            );
        });
    });

    it('registers the chart.js controllers once for the module, not once per mount', () => {
        const register = vi.mocked(Chart.register);
        // The module registered its controllers when it was first imported, above.
        expect(register).toHaveBeenCalled();
        register.mockClear();

        mountChart({ labels: ['Jan'], datasets: series(1) });
        mountChart({ labels: ['Jan'], datasets: series(1) });

        expect(register).not.toHaveBeenCalled();
    });
});

import type { ChartData, ChartOptions } from 'chart.js';
import { Chart } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { type ComponentProps, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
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
    class RecordingChart implements Recorded {
        static register = vi.fn();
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

    describe('numbers', () => {
        const tooltip = (chart: Recorded = only()): string => {
            const label = chart.options.plugins?.tooltip?.callbacks?.label;
            return label?.call(
                {} as never,
                { dataset: { label: 'Placed' }, parsed: { y: 1234 } } as never,
            ) as string;
        };

        it('groups in the locale it is given, and appends the suffix', () => {
            const props = { labels: ['Jan'], datasets: series(1), valueSuffix: ' h' };

            const de = mountChart({ ...props, locale: 'de-DE' });
            expect(tooltip()).toBe('Placed: 1.234 h');
            de.unmount();
            mountChart({ ...props, locale: 'en-US' });
            expect(tooltip()).toBe('Placed: 1,234 h');
        });

        it('asks Intl for the runtime locale when none is given', () => {
            const real = Intl.NumberFormat;
            const asked: unknown[] = [];
            vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (...args: unknown[]) {
                asked.push(args[0]);
                return new real('de-DE');
            } as unknown as typeof Intl.NumberFormat);

            mountChart({ labels: ['Jan'], datasets: series(1) });

            expect(tooltip()).toBe('Placed: 1.234');
            expect(asked.length).toBeGreaterThan(0);
            expect(asked.every((locale) => locale === undefined)).toBe(true);
        });
    });

    describe('a value that is not a number', () => {
        const at = (y: number): string => {
            const label = chartOptions().plugins?.tooltip?.callbacks?.label;
            return label?.call(
                {} as never,
                { dataset: { label: 'Placed' }, parsed: { y } } as never,
            ) as string;
        };

        it("keeps today's tooltip text for NaN and Infinity when no formatValue is given", () => {
            mountChart({
                labels: ['Jan'],
                datasets: series(1),
                valueSuffix: ' h',
                locale: 'en-US',
            });

            expect(at(NaN)).toBe('Placed: NaN h');
            expect(at(Infinity)).toBe('Placed: ∞ h');
        });

        it('writes a dash for NaN and Infinity once formatValue is given', () => {
            mountChart({
                labels: ['Jan'],
                datasets: series(1),
                valueSuffix: ' h',
                formatValue: (value: number) => value.toFixed(1),
            });

            expect(at(NaN)).toBe('Placed: –');
            expect(at(Infinity)).toBe('Placed: –');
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
            expect(wrapper.innerHTML).toBe(
                '<div class="h-64 w-full"><canvas role="img"><p></p></canvas></div>',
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

        it("keeps today's one-segment tooltip by default", () => {
            mountChart({ labels: ['Week 1'], datasets: series(2) });
            const options = chartOptions();

            expect(options).not.toHaveProperty('interaction');
            expect(options.plugins?.tooltip?.callbacks).not.toHaveProperty('footer');
        });

        it('writes a value with formatValue on the y ticks and in a segment tooltip', () => {
            mountChart({
                labels: ['Week 1'],
                datasets: series(1),
                formatValue: euros,
                valueSuffix: ' net',
            });
            const options = chartOptions();
            const label = options.plugins?.tooltip?.callbacks?.label;

            expect(
                label?.call(
                    {} as never,
                    { dataset: { label: 'Brakes' }, parsed: { y: 8 } } as never,
                ),
            ).toBe('Brakes: €8.00 net');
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

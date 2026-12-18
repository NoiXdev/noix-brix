import type { ChartData, ChartOptions } from 'chart.js';
import { Chart } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { type ComponentProps, StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BarChart } from './BarChart';

// Chart.js renders to <canvas>, which jsdom cannot paint, so `Chart` is replaced module-wide by a
// class that records what it is handed: the canvas, the data and the options it is built with,
// what is assigned to it later, and every `update` and `destroy`. What is asserted is what the
// component HANDS to chart.js: the colour strings on the data and the options. Whether chart.js
// then paints them is its own affair; that it can parse them is what `canvasColor` and its suite
// hold.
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
    '--primary': '#336699',
    '--border': '#dddddd',
    '--muted-foreground': '#666666',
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

type Props = ComponentProps<typeof BarChart>;
function mountChart(props: Props): ReturnType<typeof render> {
    return render(<BarChart {...props} />);
}

beforeEach(() => declare(PALETTE));
afterEach(() => {
    cleanup();
    built.splice(0);
    listening.clear();
    root.removeAttribute('style');
    vi.restoreAllMocks();
});

describe('BarChart', () => {
    it('carries the labels and values into the chart data', () => {
        mountChart({ labels: ['A', 'B'], values: [10, 5] });

        expect(chartData()).toMatchObject({
            labels: ['A', 'B'],
            datasets: [{ data: [10, 5] }],
        });
    });

    it('renders as a horizontal bar chart with the legend hidden', () => {
        mountChart({ labels: ['A'], values: [1] });

        expect(only().type).toBe('bar');
        expect(chartOptions()).toMatchObject({
            indexAxis: 'y',
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
        });
    });

    it('draws into the canvas it renders inside its root, and nothing else', () => {
        const { container } = mountChart({ labels: ['A'], values: [1], className: 'h-40' });

        const rootElement = container.firstElementChild as HTMLElement;
        expect(rootElement.tagName).toBe('DIV');
        // `h-40` replaces `h-64`: the consumer's class wins its group.
        expect(rootElement.className).toBe('w-full h-40');
        expect(only().canvas).toBe(rootElement.querySelector('canvas'));
    });

    it('lands attributes on the root', () => {
        const { container } = mountChart({
            labels: ['A'],
            values: [1],
            'aria-label': 'Hours',
            id: 'hours',
        } as Props);

        const rootElement = container.firstElementChild as HTMLElement;
        expect(rootElement.getAttribute('aria-label')).toBe('Hours');
        expect(rootElement.id).toBe('hours');
    });

    describe('colour', () => {
        it('defaults the series to --primary', () => {
            declare({ '--series-1': '#ff0000' });
            mountChart({ labels: ['A'], values: [1] });

            expect(chartData().datasets[0]?.backgroundColor).toBe('#336699');
        });

        it('takes the role a series names, never a value', () => {
            declare({ '--accent-bar': '#00aa55' });
            mountChart({ labels: ['A'], values: [1], color: '--accent-bar' });

            expect(chartData().datasets[0]?.backgroundColor).toBe('#00aa55');
        });

        it('hands chart.js a hex it can paint, not the oklch it read', () => {
            declare({ '--primary': 'oklch(0 0 0)', '--border': 'oklch(0.9 0 0)' });
            mountChart({ labels: ['A'], values: [1] });

            // Black is the one oklch value whose hex can be stated without running the maths.
            expect(chartData().datasets[0]?.backgroundColor).toBe('#000000');
            const x = chartOptions().scales?.x as { grid: { color: string } };
            expect(x.grid.color).toMatch(/^#[0-9a-f]{6}$/i);
        });

        it('resolves the tick colour from --muted-foreground on both axes', () => {
            declare({ '--muted-foreground': '#112233' });
            mountChart({ labels: ['A'], values: [1] });
            const scales = chartOptions().scales as Record<string, { ticks: { color: string } }>;

            expect(scales.x?.ticks.color).toBe('#112233');
            expect(scales.y?.ticks.color).toBe('#112233');
        });

        it('composites a translucent grid role over the ground prop', () => {
            declare({ '--border': 'rgb(0 0 0 / 0.2)', '--sheet': '#ff0000' });

            mountChart({ labels: ['A'], values: [1] });
            mountChart({ labels: ['A'], values: [1], ground: '--sheet' });
            const [onCard, onSheet] = live().map((chart) => chart.options);

            // The default ground is --card (white here): 20% black over it is #cccccc. Over the
            // red ground the prop names, the same role is #cc0000.
            expect((onCard!.scales?.x as { grid: { color: string } }).grid.color).toBe('#cccccc');
            expect((onSheet!.scales?.x as { grid: { color: string } }).grid.color).toBe('#cc0000');
        });

        // The refusal is thrown while rendering, so it reaches the caller the way a render error
        // does: out of `render` here, and to the nearest error boundary in an application.
        it('refuses a series naming a role no theme declares, and names it', () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(() => mountChart({ labels: ['A'], values: [1], color: '--nobody' })).toThrow(
                'cannot paint a chart: --nobody is empty, so no active theme declares it ' +
                    'or the stylesheet has not applied yet',
            );
            expect(built).toEqual([]);
        });

        it('refuses to render before the stylesheet applies, rather than draw a stale colour', () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            root.removeAttribute('style');

            expect(() => mountChart({ labels: ['A'], values: [1] })).toThrow(/--primary/);
        });

        it('re-reads its colours when the appearance changes, and redraws the same chart', () => {
            mountChart({ labels: ['A'], values: [1] });
            const chart = only();
            expect(chart.data.datasets[0]?.backgroundColor).toBe('#336699');

            declare({ '--primary': '#aa5500', '--muted-foreground': '#eeeeee' });
            act(() => applyTheme('dark', 'chart-test-theme'));

            expect(only()).toBe(chart);
            expect(chart.updates).toBe(1);
            expect(chart.data.datasets[0]?.backgroundColor).toBe('#aa5500');
            expect((chart.options.scales?.y as { ticks: { color: string } }).ticks.color).toBe(
                '#eeeeee',
            );
        });

        // `applyTheme` cannot show a leaked listener: an unmounted component has no effect left
        // to re-run. What can is the subscription itself, counted through a wrapper of the real
        // function, so the case fails when the unsubscribe is never called.
        it('follows the appearance while mounted and stops once unmounted', () => {
            const { unmount } = mountChart({ labels: ['A'], values: [1] });
            expect(listening.size).toBe(1);

            unmount();

            expect(listening.size).toBe(0);
        });
    });

    describe('lifetime', () => {
        it('draws the canvas the Vue wrapper draws: an image role with no name, and a fallback', () => {
            const { container } = render(<BarChart labels={['A']} values={[1]} />);

            const canvas = container.querySelector('canvas')!;
            expect(canvas.getAttribute('role')).toBe('img');
            expect(canvas.hasAttribute('aria-label')).toBe(false);
            expect(canvas.hasAttribute('aria-describedby')).toBe(false);
            expect(canvas.innerHTML).toBe('<p></p>');
        });

        it("hands chart.js copies of the consumer's arrays, never the arrays themselves", () => {
            const labels = ['A', 'B'];
            const values = [10, 5];
            const { rerender } = render(<BarChart labels={labels} values={values} />);

            // The stub keeps what it is handed, so the copy shows as a different array with the
            // same entries; the real library would have instrumented the one it was given.
            const handed = only();
            expect(handed.data.labels).not.toBe(labels);
            expect(handed.data.labels).toEqual(labels);
            expect(handed.data.datasets[0]!.data).not.toBe(values);
            expect(handed.data.datasets[0]!.data).toEqual(values);

            const next = [3, 4];
            rerender(<BarChart labels={labels} values={next} />);
            expect(handed.data.datasets[0]!.data).not.toBe(next);
            expect(handed.data.datasets[0]!.data).toEqual(next);
        });

        it('builds one chart per live mount under StrictMode, and leaves none after unmount', () => {
            const { unmount } = render(
                <StrictMode>
                    <BarChart labels={['A']} values={[1]} />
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
            const { rerender } = mountChart({ labels: ['A'], values: [1] });
            const chart = only();
            expect(chart.updates).toBe(0);

            rerender(<BarChart labels={['A', 'B']} values={[3, 4]} valueSuffix=" h" />);

            expect(built).toHaveLength(1);
            expect(chart.updates).toBe(1);
            expect(chart.data).toMatchObject({ labels: ['A', 'B'], datasets: [{ data: [3, 4] }] });
        });

        it('does not redraw for a render that changes nothing it draws', () => {
            const labels = ['A'];
            const values = [1];
            const { rerender } = mountChart({ labels, values });

            rerender(<BarChart labels={labels} values={values} />);

            expect(only().updates).toBe(0);
        });
    });

    describe('numbers', () => {
        function tooltip(chart: Recorded = only()): string {
            const label = chart.options.plugins?.tooltip?.callbacks?.label;
            return label?.call({} as never, { parsed: { x: 1234 } } as never) as string;
        }

        it('groups in the locale it is given', () => {
            const de = mountChart({
                labels: ['A'],
                values: [1],
                valueSuffix: ' h',
                locale: 'de-DE',
            });
            expect(tooltip()).toBe('1.234 h');
            de.unmount();

            mountChart({ labels: ['A'], values: [1], valueSuffix: ' h', locale: 'en-US' });
            expect(tooltip()).toBe('1,234 h');
        });

        // Comparing against `new Intl.NumberFormat()` would prove nothing on a runtime whose own
        // locale is en-US. The constructor is spied on instead, and answers with a formatter
        // the runtime default is not, so the output can only come from what the component asked for.
        it('asks Intl for the runtime locale when none is given', () => {
            const real = Intl.NumberFormat;
            const asked: unknown[] = [];
            vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (...args: unknown[]) {
                asked.push(args[0]);
                return new real('de-DE');
            } as unknown as typeof Intl.NumberFormat);

            mountChart({ labels: ['A'], values: [1] });

            expect(tooltip()).toBe('1.234');
            expect(asked.length).toBeGreaterThan(0);
            expect(asked.every((locale) => locale === undefined)).toBe(true);
        });
    });

    describe('a value that is not a number', () => {
        const at = (x: number): string => {
            const label = chartOptions().plugins?.tooltip?.callbacks?.label;
            return label?.call({} as never, { parsed: { x } } as never) as string;
        };

        it("keeps today's tooltip text for NaN and Infinity when no formatValue is given", () => {
            mountChart({ labels: ['A'], values: [1], valueSuffix: ' h', locale: 'en-US' });

            expect(at(NaN)).toBe('NaN h');
            expect(at(Infinity)).toBe('∞ h');
        });

        it('writes a dash for NaN and Infinity once formatValue is given', () => {
            mountChart({
                labels: ['A'],
                values: [1],
                valueSuffix: ' h',
                formatValue: (value: number) => value.toFixed(1),
            });

            expect(at(NaN)).toBe('–');
            expect(at(Infinity)).toBe('–');
        });
    });

    describe('name and description', () => {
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

        it('names the canvas by its label and describes it by the bars', () => {
            const { container } = mountChart({
                labels: ['Anna', 'Ben'],
                values: [12, 7.5],
                locale: 'en-US',
                valueSuffix: ' h',
                label: 'Hours booked',
            });

            expect(canvas(container).getAttribute('aria-label')).toBe('Hours booked');
            expect(described(container)).toBe('Anna: 12 h, Ben: 7.5 h');
        });

        it('lets a summary replace the computed description', () => {
            const named = mountChart({
                labels: ['Anna'],
                values: [12],
                label: 'Hours booked',
                summary: 'Two mechanics',
            });
            expect(described(named.container)).toBe('Two mechanics');
            named.unmount();

            const unnamed = mountChart({
                labels: ['Anna'],
                values: [12],
                summary: 'Two mechanics',
            });
            expect(described(unnamed.container)).toBe('Two mechanics');
            expect(canvas(unnamed.container).hasAttribute('aria-label')).toBe(false);
        });

        it('draws no name and no description element when given neither', () => {
            const { container } = mountChart({ labels: ['Anna'], values: [12] });

            expect(container.querySelector('.sr-only')).toBeNull();
            expect(canvas(container).hasAttribute('aria-label')).toBe(false);
            expect(canvas(container).hasAttribute('aria-describedby')).toBe(false);
            expect(container.innerHTML).toBe(
                '<div class="h-64 w-full"><canvas role="img"><p></p></canvas></div>',
            );
        });

        it('writes a dash for a missing value in the description', () => {
            const { container } = mountChart({
                labels: ['Anna', 'Ben'],
                values: [3],
                locale: 'en-US',
                valueSuffix: ' h',
                label: 'Hours booked',
            });

            expect(described(container)).toBe('Anna: 3 h, Ben: –');
        });
    });

    describe('formatValue', () => {
        const euros = (value: number): string => `€${value.toFixed(2)}`;
        type Ticks = { ticks: { callback?: (value: number | string) => string } };

        it('writes a value with formatValue in the tooltip, the ticks and the description', () => {
            const { container } = mountChart({
                labels: ['Anna'],
                values: [3],
                label: 'Parts sold',
                formatValue: euros,
            });
            const options = chartOptions();
            const label = options.plugins?.tooltip?.callbacks?.label;

            expect(label?.call({} as never, { parsed: { x: 1234.5 } } as never)).toBe('€1234.50');
            expect((options.scales?.x as Ticks).ticks.callback?.(3)).toBe('€3.00');
            const id = container.querySelector('canvas')!.getAttribute('aria-describedby');
            expect(container.querySelector(`[id="${id}"]`)?.textContent).toBe('Anna: €3.00');
        });

        it("keeps chart.js's own tick text when no formatValue is given", () => {
            mountChart({ labels: ['Anna'], values: [3] });
            const options = chartOptions();

            expect((options.scales?.x as Ticks).ticks).not.toHaveProperty('callback');
            expect((options.scales?.y as Ticks).ticks).not.toHaveProperty('callback');
        });

        it('appends valueSuffix after formatValue in the tooltip, never on a tick', () => {
            mountChart({ labels: ['Anna'], values: [3], formatValue: euros, valueSuffix: ' net' });
            const options = chartOptions();
            const label = options.plugins?.tooltip?.callbacks?.label;

            expect(label?.call({} as never, { parsed: { x: 8 } } as never)).toBe('€8.00 net');
            expect((options.scales?.x as Ticks).ticks.callback?.(8)).toBe('€8.00');
        });
    });

    describe('orientation', () => {
        it('runs upright with the value axis on y', () => {
            mountChart({
                labels: ['Anna'],
                values: [3],
                orientation: 'vertical',
                formatValue: (value) => `${value} jobs`,
            });
            const options = chartOptions();
            const scales = options.scales as Record<
                string,
                {
                    beginAtZero?: boolean;
                    grid: { display?: boolean; color?: string };
                    ticks: { callback?: (value: number) => string };
                }
            >;
            const label = options.plugins?.tooltip?.callbacks?.label;

            expect(options.indexAxis).toBe('x');
            expect(scales.x?.grid.display).toBe(false);
            expect(scales.x?.ticks.callback).toBeUndefined();
            expect(scales.y?.beginAtZero).toBe(true);
            expect(scales.y?.grid.color).toBe('#dddddd');
            expect(scales.y?.ticks.callback?.(4)).toBe('4 jobs');
            expect(label?.call({} as never, { parsed: { x: 0, y: 5 } } as never)).toBe('5 jobs');
        });

        it("keeps today's horizontal options when orientation is not given", () => {
            mountChart({ labels: ['Anna'], values: [3] });
            const options = chartOptions();

            expect(options).toMatchObject({
                indexAxis: 'y',
                scales: {
                    x: { grid: { color: '#dddddd' }, ticks: { color: '#666666' } },
                    y: { grid: { display: false }, ticks: { color: '#666666' } },
                },
            });
            expect(options.scales?.x).not.toHaveProperty('beginAtZero');
            expect(Object.keys(options.scales?.x ?? {})).toEqual(['grid', 'ticks']);
            expect(Object.keys(options.scales?.y ?? {})).toEqual(['grid', 'ticks']);
        });
    });

    describe('colors', () => {
        it('paints each bar in the role it names and the rest in color', () => {
            declare({ '--warning': '#aa7700' });
            mountChart({
                labels: ['Anna', 'Ben'],
                values: [1, 2],
                colors: ['--warning', undefined],
            });

            expect(chartData().datasets[0]?.backgroundColor).toEqual(['#aa7700', '#336699']);
        });

        it('reads a role named by several bars once', () => {
            declare({ '--warning': '#aa7700' });
            // Each role is read through `getComputedStyle(root).getPropertyValue`, so the names
            // asked of the declarations it returns are the roles read.
            const real = globalThis.getComputedStyle.bind(globalThis);
            const asked: string[] = [];
            vi.spyOn(globalThis, 'getComputedStyle').mockImplementation((element) => {
                const style = real(element);
                return {
                    getPropertyValue: (name: string) => {
                        asked.push(name);
                        return style.getPropertyValue(name);
                    },
                } as CSSStyleDeclaration;
            });

            mountChart({
                labels: ['Anna', 'Ben', 'Cleo'],
                values: [1, 2, 3],
                colors: ['--warning', '--warning', '--warning'],
            });

            expect(asked.filter((name) => name === '--warning')).toHaveLength(1);
        });

        it('refuses a bar naming a role no theme declares, and names it', () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            expect(() =>
                mountChart({
                    labels: ['Anna', 'Ben'],
                    values: [1, 2],
                    colors: [undefined, '--nope'],
                }),
            ).toThrow(/--nope/);
        });

        it('keeps backgroundColor a single colour when no colors are given', () => {
            mountChart({ labels: ['Anna', 'Ben'], values: [1, 2] });

            expect(chartData().datasets[0]?.backgroundColor).toBe('#336699');
        });

        it('redraws for a new colors array or formatValue, and not for the same ones', () => {
            declare({ '--warning': '#aa7700' });
            const labels = ['Anna'];
            const values = [1];
            const colors = ['--warning'];
            const format = (value: number): string => `${value}`;
            const { rerender } = mountChart({ labels, values, colors, formatValue: format });
            const chart = only();

            rerender(
                <BarChart labels={labels} values={values} colors={colors} formatValue={format} />,
            );
            expect(chart.updates).toBe(0);

            rerender(
                <BarChart
                    labels={labels}
                    values={values}
                    colors={['--warning']}
                    formatValue={format}
                />,
            );
            expect(chart.updates).toBe(1);

            rerender(
                <BarChart
                    labels={labels}
                    values={values}
                    colors={['--warning']}
                    formatValue={(value) => `${value}`}
                />,
            );
            expect(chart.updates).toBe(2);
            expect(built).toHaveLength(1);
        });
    });

    describe('without a document', () => {
        afterEach(() => vi.unstubAllGlobals());

        it('draws no canvas and does not throw, even with no role declared', () => {
            root.removeAttribute('style');
            vi.stubGlobal('document', undefined);

            const html = renderToString(<BarChart labels={['A']} values={[1]} />);

            expect(html).not.toContain('canvas');
            expect(html).toContain('<div');
            expect(built).toEqual([]);
        });

        it('still refuses a missing role once there is a document', () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            root.removeAttribute('style');

            expect(() => mountChart({ labels: ['A'], values: [1] })).toThrow(/--primary/);
        });
    });

    it('registers the chart.js controllers once for the module, not once per mount', () => {
        const register = vi.mocked(Chart.register);
        // The module registered its controllers when it was first imported, above.
        expect(register).toHaveBeenCalled();
        register.mockClear();

        mountChart({ labels: ['A'], values: [1] });
        mountChart({ labels: ['A'], values: [1] });

        expect(register).not.toHaveBeenCalled();
    });
});

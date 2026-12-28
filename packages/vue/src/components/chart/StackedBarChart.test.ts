import type { ChartData, ChartOptions } from 'chart.js';
import { Chart } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Bar as BarStub } from 'vue-chartjs';
import { provideUiLabels } from '../../labels';
import { BAR_PLOT } from './chartClasses';
import { READOUT } from '../../lib/chartReadout';
import StackedBarChart from './StackedBarChart.vue';

// See BarChart.test.ts: `Bar` is replaced and the colour strings handed to chart.js are asserted.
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

/**
 * The live chart the stand-in exposes, as vue-chartjs's `Bar` does: three columns 100px apart in a
 * plot from 40 to 340 (their centres at 90, 190 and 290), each series a 20px segment stacked on the
 * one before, 26px wide. The legend's default toggle calls `hide` and `show`.
 */
const { charts, makeChart } = vi.hoisted(() => {
    const charts: ReturnType<typeof makeChart>[] = [];
    function makeChart(source: () => { labels?: unknown[]; datasets: unknown[] }) {
        const hidden = new Set<number>();
        return {
            chartArea: { left: 40, right: 340, top: 10, bottom: 210 },
            width: 360,
            canvas: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
            scales: {
                x: {
                    getValueForPixel: (pixel: number) => (pixel - 90) / 100,
                    getPixelForValue: (value: number) => 90 + 100 * value,
                },
            },
            get data() {
                return source();
            },
            isDatasetVisible: (index: number) => !hidden.has(index),
            hide: (index: number) => void hidden.add(index),
            show: (index: number) => void hidden.delete(index),
            getDatasetMeta: (series: number) => ({
                data: (source().labels ?? []).map((_, column) => ({
                    inRange: (x: number, y: number) =>
                        Math.abs(x - (90 + 100 * column)) <= 13 &&
                        y <= 210 - 20 * series &&
                        y >= 210 - 20 * (series + 1),
                })),
            }),
        };
    }
    return { charts, makeChart };
});

vi.mock('vue-chartjs', async () => {
    const { defineComponent } = await import('vue');
    return {
        Bar: defineComponent({
            name: 'BarStub',
            props: {
                data: { type: Object, required: true },
                options: { type: Object, default: undefined },
            },
            setup(props, { expose }) {
                const chart = makeChart(
                    () => props.data as { labels?: unknown[]; datasets: unknown[] },
                );
                charts.push(chart);
                expose({ chart });
            },
            template: '<canvas />',
        }),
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

function chartData(wrapper: ReturnType<typeof mount>): ChartData<'bar'> {
    return wrapper.findComponent(BarStub).props('data') as ChartData<'bar'>;
}
function chartOptions(wrapper: ReturnType<typeof mount>): ChartOptions<'bar'> {
    return wrapper.findComponent(BarStub).props('options') as ChartOptions<'bar'>;
}
const colours = (wrapper: ReturnType<typeof mount>) =>
    chartData(wrapper).datasets.map((dataset) => dataset.backgroundColor);

const mounted: ReturnType<typeof mount>[] = [];
function mountChart(
    props: InstanceType<typeof StackedBarChart>['$props'],
): ReturnType<typeof mount> {
    const wrapper = mount(StackedBarChart, { props });
    mounted.push(wrapper);
    return wrapper;
}
const series = (count: number, color?: string) =>
    Array.from({ length: count }, (_, i) => ({ label: `S${i + 1}`, values: [i + 1], color }));

beforeEach(() => declare(PALETTE));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    charts.splice(0);
    listening.clear();
    root.removeAttribute('style');
    vi.restoreAllMocks();
});

describe('StackedBarChart', () => {
    it('builds one chart.js dataset per input dataset, carrying label and data', () => {
        const wrapper = mountChart({
            labels: ['Jan', 'Feb'],
            datasets: [
                { label: 'Placed', values: [10, 5] },
                { label: 'Open', values: [3, 8] },
            ],
        });

        expect(chartData(wrapper)).toMatchObject({
            labels: ['Jan', 'Feb'],
            datasets: [
                { label: 'Placed', data: [10, 5] },
                { label: 'Open', data: [3, 8] },
            ],
        });
    });

    it('assigns the same stack key to every dataset so they actually stack', () => {
        const wrapper = mountChart({ labels: ['Jan'], datasets: series(2) });

        expect(chartData(wrapper).datasets.map((dataset) => dataset.stack)).toEqual([
            'stack',
            'stack',
        ]);
    });

    it('marks both scales as stacked and shows a bottom legend', () => {
        const wrapper = mountChart({ labels: ['Jan'], datasets: series(1) });

        expect(chartOptions(wrapper)).toMatchObject({
            maintainAspectRatio: false,
            plugins: { legend: { display: true, position: 'bottom' } },
            scales: { x: { stacked: true }, y: { stacked: true } },
        });
    });

    describe('colour', () => {
        it('defaults the series to the palette roles in order', () => {
            expect(colours(mountChart({ labels: ['Jan'], datasets: series(3) }))).toEqual([
                '#010101',
                '#020202',
                '#030303',
            ]);
        });

        it('takes the role a series names, and keeps the others on their own position', () => {
            declare({ '--accent': '#00aa55' });
            const datasets = series(3);
            datasets[1] = { ...datasets[1]!, color: '--accent' };

            // The unnamed third series keeps --series-3: the default follows the series' place,
            // not how many series are still unnamed.
            expect(colours(mountChart({ labels: ['Jan'], datasets }))).toEqual([
                '#010101',
                '#00aa55',
                '#030303',
            ]);
        });

        it('hands chart.js a hex it can paint, not the oklch it read', () => {
            declare({ '--series-1': 'oklch(0 0 0)', '--series-2': 'oklch(1 0 0)' });
            const wrapper = mountChart({ labels: ['Jan'], datasets: series(2) });

            expect(colours(wrapper)).toEqual(['#000000', '#ffffff']);
        });

        it('resolves the legend and tick colours from --muted-foreground', () => {
            declare({ '--muted-foreground': '#112233' });
            const options = chartOptions(mountChart({ labels: ['Jan'], datasets: series(1) }));

            expect(options.plugins?.legend?.labels?.color).toBe('#112233');
            expect((options.scales?.x as { ticks: { color: string } }).ticks.color).toBe('#112233');
        });

        it('composites a translucent grid role over the ground prop', () => {
            declare({ '--border': 'rgb(0 0 0 / 0.2)', '--sheet': '#ff0000' });
            const grid = (props: { ground?: string }) =>
                (
                    chartOptions(mountChart({ labels: ['Jan'], datasets: series(1), ...props }))
                        .scales?.y as { grid: { color: string } }
                ).grid.color;

            expect(grid({})).toBe('#cccccc');
            expect(grid({ ground: '--sheet' })).toBe('#cc0000');
        });

        it('refuses a series naming a role no theme declares, and names it', () => {
            expect(() => mountChart({ labels: ['Jan'], datasets: series(1, '--nobody') })).toThrow(
                /--nobody/,
            );
        });

        it('refuses to render before the stylesheet applies', () => {
            root.removeAttribute('style');

            expect(() => mountChart({ labels: ['Jan'], datasets: series(1) })).toThrow(
                /--series-1/,
            );
        });

        it('refuses more series than the palette has roles, rather than repeat a colour', () => {
            expect(() => mountChart({ labels: ['Jan'], datasets: series(6) })).toThrow(
                /series 6.*5/s,
            );
        });

        it('lets a sixth series through once it names its own role', () => {
            declare({ '--sixth': '#abcdef' });
            const datasets = series(6);
            datasets[5] = { ...datasets[5]!, color: '--sixth' };

            expect(colours(mountChart({ labels: ['Jan'], datasets }))[5]).toBe('#abcdef');
        });

        it('re-reads its colours when the appearance changes', async () => {
            const wrapper = mountChart({ labels: ['Jan'], datasets: series(2) });

            declare({ '--series-1': '#aa0000', '--series-2': '#00aa00' });
            applyTheme('dark', 'chart-test-theme');
            await nextTick();

            expect(colours(wrapper)).toEqual(['#aa0000', '#00aa00']);
        });

        // `applyTheme` cannot show a leaked listener: an unmounted component has no effect left
        // to re-run. What can is the subscription itself, counted through a wrapper of the real
        // function, so the case fails when the unsubscribe is never called.
        it('follows the appearance while mounted and stops once unmounted', () => {
            const wrapper = mountChart({ labels: ['Jan'], datasets: series(1) });
            expect(listening.size).toBe(1);

            wrapper.unmount();

            expect(listening.size).toBe(0);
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
        function canvas(wrapper: ReturnType<typeof mount>): Element {
            return wrapper.findComponent(BarStub).element as Element;
        }
        function described(wrapper: ReturnType<typeof mount>): string | undefined {
            const id = canvas(wrapper).getAttribute('aria-describedby');
            if (id === null) return undefined;
            const target = wrapper.element.querySelector(`[id="${id}"]`);
            expect(target?.classList.contains('sr-only')).toBe(true);
            return target?.textContent ?? undefined;
        }

        it('names the canvas by its label and describes each column with its total', () => {
            const wrapper = mountChart({ ...WEEKS, label: 'Jobs by week' });

            expect(canvas(wrapper).getAttribute('aria-label')).toBe('Jobs by week');
            expect(described(wrapper)).toBe(
                'Week 1: Brakes 3, Tyres 5, Total 8; Week 2: Brakes 2, Tyres 1, Total 3',
            );
        });

        it('lets a summary replace the computed description', () => {
            const named = mountChart({ ...WEEKS, label: 'Jobs by week', summary: 'Two weeks' });
            expect(described(named)).toBe('Two weeks');

            const unnamed = mountChart({ ...WEEKS, summary: 'Two weeks' });
            expect(described(unnamed)).toBe('Two weeks');
            expect(canvas(unnamed).hasAttribute('aria-label')).toBe(false);
        });

        it('draws no name and no description element when given neither', () => {
            const wrapper = mountChart(WEEKS);

            expect(wrapper.find('.sr-only').exists()).toBe(false);
            expect(canvas(wrapper).hasAttribute('aria-label')).toBe(false);
            expect(canvas(wrapper).hasAttribute('aria-describedby')).toBe(false);
            // The rest markup, element for element: the canvas inside its positioned plot box.
            // The comments are Vue's anchors for what it does not draw, and hold nothing a reader
            // or a style can reach.
            expect(wrapper.element.outerHTML.replaceAll('<!--v-if-->', '')).toBe(
                `<div class="h-64 w-full"><div data-slot="stacked-bar-chart-plot" class="${BAR_PLOT}">` +
                    '<canvas></canvas></div></div>',
            );
        });

        it('writes a dash for a missing value and leaves it out of the total', () => {
            const wrapper = mountChart({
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
            const wrapper = mountChart({
                ...WEEKS,
                label: 'Parts sold by week',
                formatValue: (value: number) => `€${value.toFixed(2)}`,
            });

            expect(described(wrapper)).toBe(
                'Week 1: Brakes €3.00, Tyres €5.00, Total €8.00; ' +
                    'Week 2: Brakes €2.00, Tyres €1.00, Total €3.00',
            );
        });

        it('adds zero and negative values into the total', () => {
            const wrapper = mountChart({
                labels: ['Week 1', 'Week 2'],
                datasets: [
                    { label: 'Brakes', values: [0, -2] },
                    { label: 'Tyres', values: [0, 1] },
                ],
                locale: 'en-US',
                label: 'Stock change by week',
            });

            expect(described(wrapper)).toBe(
                'Week 1: Brakes 0, Tyres 0, Total 0; Week 2: Brakes -2, Tyres 1, Total -1',
            );
        });

        it('keeps a series the legend hides in the description', async () => {
            const wrapper = mountChart({ ...WEEKS, label: 'Jobs by week' });
            chartData(wrapper).datasets[1]!.hidden = true;
            await wrapper.setProps({ label: 'Jobs by week, tyres hidden' });

            expect(described(wrapper)).toBe(
                'Week 1: Brakes 3, Tyres 5, Total 8; Week 2: Brakes 2, Tyres 1, Total 3',
            );
        });

        it("takes the total's word from the label contract", () => {
            const host = defineComponent({
                setup() {
                    provideUiLabels({ stackedBarChartTotal: 'Sum' });
                    return () => h(StackedBarChart, { ...WEEKS, label: 'Jobs by week' });
                },
            });
            const wrapper = mount(host);
            mounted.push(wrapper);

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
            const options = chartOptions(
                mountChart({ labels: ['Week 1'], datasets: series(1), formatValue: euros }),
            );

            expect((options.scales?.y as Ticks).ticks.callback?.(8)).toBe('€8.00');
            expect((options.scales?.y as Ticks).ticks.precision).toBe(0);
        });

        it("keeps chart.js's own tick text and precision when no formatValue is given", () => {
            const options = chartOptions(mountChart({ labels: ['Week 1'], datasets: series(1) }));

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
        const plot = (wrapper: ReturnType<typeof mount>) =>
            wrapper.get('[data-slot="stacked-bar-chart-plot"]').element as HTMLElement;
        const panel = (wrapper: ReturnType<typeof mount>) =>
            wrapper.element.querySelector('[data-slot="stacked-bar-chart-readout"]');
        const status = (wrapper: ReturnType<typeof mount>) =>
            wrapper.element.querySelector('[data-slot="stacked-bar-chart-status"]');
        /** The readout's rows as text: each row's cells joined by a bar. */
        const rows = (wrapper: ReturnType<typeof mount>) =>
            Array.from<Element>(panel(wrapper)?.children ?? [])
                .slice(1)
                .map((row) =>
                    Array.from(row.children)
                        .map((cell) => cell.textContent)
                        .join('|'),
                );
        const heading = (wrapper: ReturnType<typeof mount>) =>
            panel(wrapper)?.children[0]?.textContent;
        /** A pointer event at the middle of a segment, or anywhere in a column without one. */
        async function point(
            wrapper: ReturnType<typeof mount>,
            type: string,
            column: number,
            series = 0,
            pointerType = 'mouse',
        ): Promise<void> {
            plot(wrapper).dispatchEvent(
                new PointerEvent(type, {
                    bubbles: true,
                    clientX: 90 + 100 * column,
                    clientY: 200 - 20 * series,
                    pointerType,
                }),
            );
            await nextTick();
        }
        async function press(
            wrapper: ReturnType<typeof mount>,
            key: string,
            init: KeyboardEventInit = {},
        ) {
            const event = new KeyboardEvent('keydown', {
                key,
                bubbles: true,
                cancelable: true,
                ...init,
            });
            plot(wrapper).dispatchEvent(event);
            await nextTick();
            return event;
        }
        const columnChart = (props: Record<string, unknown> = {}) =>
            mountChart({ ...BENCH, tooltip: 'column', label: 'Bench hours', ...props });

        it('hands chart.js no tooltip and no interaction mode of its own', () => {
            for (const tooltip of ['segment', 'column'] as const) {
                const options = chartOptions(
                    mountChart({ ...BENCH, tooltip, label: 'Bench hours' }),
                );
                expect(options.plugins?.tooltip).toEqual({ enabled: false });
                expect(options.interaction).toBeUndefined();
            }
        });

        it('reads one segment by default', async () => {
            const wrapper = mountChart({ ...BENCH, label: 'Bench hours' });
            await point(wrapper, 'pointermove', 2, 1);

            expect(heading(wrapper)).toBe('Week 3');
            expect(rows(wrapper)).toEqual(['|Brakes|7 h']);
            expect(panel(wrapper)?.getAttribute('aria-hidden')).toBe('true');
            expect(panel(wrapper)?.className).toBe(READOUT);
            expect(status(wrapper)).toBeNull();
        });

        it('reads the whole column in series order with its total', async () => {
            const wrapper = columnChart();
            await point(wrapper, 'pointermove', 2, 3);

            expect(heading(wrapper)).toBe('Week 3');
            expect(rows(wrapper)).toEqual([
                '|Service|10 h',
                '|Brakes|7 h',
                '|Tyres|8 h',
                '|Wheel builds|5 h',
                '|Total|30 h',
            ]);
        });

        it('paints each swatch in its series role', async () => {
            const wrapper = columnChart();
            await point(wrapper, 'pointermove', 0);

            const swatches = Array.from(panel(wrapper)!.querySelectorAll('span > span:first-child'))
                .slice(0, 4)
                .map((swatch) => (swatch as HTMLElement).style.background);
            expect(swatches).toEqual([
                'var(--series-1)',
                'var(--series-2)',
                'var(--series-3)',
                'var(--series-4)',
            ]);
        });

        it('leaves a hidden series out of the rows and the total', async () => {
            const wrapper = columnChart();
            charts.at(-1)!.hide(2);
            await point(wrapper, 'pointermove', 2);

            expect(rows(wrapper)).toEqual([
                '|Service|10 h',
                '|Brakes|7 h',
                '|Wheel builds|5 h',
                '|Total|22 h',
            ]);
            expect(wrapper.find('.sr-only').text()).toContain('Tyres 8 h');
        });

        it('writes a missing value as a dash and a negative one with its sign', async () => {
            const wrapper = columnChart({
                labels: ['Week 1'],
                datasets: [
                    { label: 'Service', values: [12] },
                    { label: 'Brakes', values: [] },
                    { label: 'Tyres', values: [-3] },
                ],
            });
            await point(wrapper, 'pointermove', 0);

            expect(rows(wrapper)).toEqual([
                '|Service|12 h',
                '|Brakes|–',
                '|Tyres|-3 h',
                '|Total|9 h',
            ]);
        });

        it('writes the readout with formatValue and the suffix', async () => {
            const wrapper = mountChart({
                ...BENCH,
                formatValue: (value: number) => value.toFixed(1),
            });
            await point(wrapper, 'pointermove', 0, 0);

            expect(rows(wrapper)).toEqual(['|Service|12.0 h']);
        });

        it('groups in the locale it is given', async () => {
            const wrapper = mountChart({
                labels: ['Week 1'],
                datasets: [{ label: 'Service', values: [1234] }],
                valueSuffix: ' h',
                locale: 'de-DE',
            });
            await point(wrapper, 'pointermove', 0, 0);

            expect(rows(wrapper)).toEqual(['|Service|1.234 h']);
        });

        it('refreshes an open readout when the legend hides a series', async () => {
            const wrapper = columnChart();
            await point(wrapper, 'pointermove', 1);
            const chart = charts.at(-1)!;
            const onClick = chartOptions(wrapper).plugins!.legend!.onClick!;
            const legend = { chart } as never;

            onClick.call(legend, {} as never, { datasetIndex: 1 } as never, legend);
            await nextTick();

            expect(chart.isDatasetVisible(1)).toBe(false);
            expect(rows(wrapper)).toEqual([
                '|Service|14 h',
                '|Tyres|6 h',
                '|Wheel builds|2 h',
                '|Total|22 h',
            ]);
        });

        it('places the panel beside the column on the side with more room', async () => {
            const wrapper = columnChart();
            await point(wrapper, 'pointermove', 0);
            expect((panel(wrapper) as HTMLElement).style.left).toBe('112px');
            expect((panel(wrapper) as HTMLElement).style.top).toBe('18px');

            await point(wrapper, 'pointermove', 2);
            expect((panel(wrapper) as HTMLElement).style.right).toBe('92px');
            expect((panel(wrapper) as HTMLElement).style.left).toBe('');
        });

        it('holds the panel 4px inside the plot where neither side has its 170px', async () => {
            // The middle column's centre is at 190 of 360: 168px to its left, 148px to its right.
            const wrapper = columnChart();
            await point(wrapper, 'pointermove', 1);
            expect((panel(wrapper) as HTMLElement).style.left).toBe('4px');
            expect((panel(wrapper) as HTMLElement).style.right).toBe('');
        });

        it('hides the readout when the mouse leaves, and on a touch press outside the plot', async () => {
            const wrapper = columnChart();
            await point(wrapper, 'pointermove', 1);
            await point(wrapper, 'pointerleave', 1);
            expect(panel(wrapper)).toBeNull();

            await point(wrapper, 'pointerdown', 1, 0, 'touch');
            expect(heading(wrapper)).toBe('Week 2');
            // A touch leaving the plot as the finger lifts keeps it.
            await point(wrapper, 'pointerleave', 1, 0, 'touch');
            expect(heading(wrapper)).toBe('Week 2');

            document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            await nextTick();
            expect(panel(wrapper)).toBeNull();
        });

        it('makes the plot a named tab stop only with column and a label', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const named = columnChart();
            const box = plot(named);
            expect(box.getAttribute('role')).toBe('img');
            expect(box.getAttribute('tabindex')).toBe('0');
            expect(box.getAttribute('aria-label')).toBe('Bench hours');
            const id = box.getAttribute('aria-describedby');
            expect(named.element.querySelector(`[id="${id}"]`)?.textContent).toContain('Week 1:');
            const canvas = named.findComponent(BarStub).element as Element;
            expect(canvas.hasAttribute('aria-label')).toBe(false);
            expect(canvas.hasAttribute('aria-describedby')).toBe(false);

            const segment = mountChart({ ...BENCH, label: 'Bench hours' });
            expect(plot(segment).hasAttribute('role')).toBe(false);
            expect(plot(segment).hasAttribute('tabindex')).toBe(false);
            const segmentCanvas = segment.findComponent(BarStub).element as Element;
            expect(segmentCanvas.getAttribute('aria-label')).toBe('Bench hours');
            expect(segmentCanvas.hasAttribute('aria-describedby')).toBe(true);
            expect(warn).not.toHaveBeenCalled();

            const unnamed = mountChart({ ...BENCH, tooltip: 'column' });
            expect(plot(unnamed).hasAttribute('tabindex')).toBe(false);
            expect(status(unnamed)).toBeNull();
            expect(await press(unnamed, 'ArrowRight')).toHaveProperty('defaultPrevented', false);
            expect(warn).toHaveBeenCalledTimes(1);
            expect(warn).toHaveBeenCalledWith(
                'StackedBarChart: tooltip="column" needs a label; without one the plot is not a ' +
                    'tab stop and the column readout is read by pointer only.',
            );
        });

        it('steps the columns with the arrows, Home and End, and hides on Escape', async () => {
            const wrapper = columnChart();

            expect((await press(wrapper, 'ArrowRight')).defaultPrevented).toBe(true);
            expect(heading(wrapper)).toBe('Week 1');
            await press(wrapper, 'ArrowRight');
            expect(heading(wrapper)).toBe('Week 2');
            await press(wrapper, 'End');
            expect(heading(wrapper)).toBe('Week 3');
            await press(wrapper, 'ArrowRight');
            expect(heading(wrapper)).toBe('Week 3');
            await press(wrapper, 'Home');
            expect(heading(wrapper)).toBe('Week 1');
            await press(wrapper, 'ArrowLeft');
            expect(heading(wrapper)).toBe('Week 1');
            await press(wrapper, 'Escape');
            expect(panel(wrapper)).toBeNull();
            await press(wrapper, 'ArrowLeft');
            expect(heading(wrapper)).toBe('Week 3');
        });

        it('says the shown column in the status line after a key, and nothing for the pointer', async () => {
            const wrapper = columnChart();
            await point(wrapper, 'pointermove', 1);
            expect(status(wrapper)?.textContent).toBe('');
            expect(status(wrapper)?.getAttribute('role')).toBe('status');
            expect(status(wrapper)?.getAttribute('aria-live')).toBe('polite');

            await press(wrapper, 'Home');
            await press(wrapper, 'ArrowRight');
            expect(status(wrapper)?.textContent).toBe(
                'Week 2: Service 14 h, Brakes 4 h, Tyres 6 h, Wheel builds 2 h, Total 26 h',
            );

            await point(wrapper, 'pointermove', 0);
            expect(status(wrapper)?.textContent).toBe('');
        });

        it('leaves the keys to the browser with Alt, Ctrl or Meta', async () => {
            const wrapper = columnChart();
            for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) {
                const event = await press(wrapper, 'ArrowRight', { [modifier]: true });
                expect(event.defaultPrevented).toBe(false);
            }
            expect(panel(wrapper)).toBeNull();
        });

        it("takes the total's word from the label contract", async () => {
            const host = defineComponent({
                setup() {
                    provideUiLabels({ stackedBarChartTotal: 'Sum' });
                    return () =>
                        h(StackedBarChart, { ...BENCH, tooltip: 'column', label: 'Bench hours' });
                },
            });
            const wrapper = mount(host);
            mounted.push(wrapper);
            await press(wrapper, 'ArrowRight');

            expect(rows(wrapper).at(-1)).toBe('|Sum|26 h');
            expect(status(wrapper)?.textContent).toBe(
                'Week 1: Service 12 h, Brakes 6 h, Tyres 5 h, Wheel builds 3 h, Sum 26 h',
            );
            expect(wrapper.find('.sr-only').text()).toContain('Wheel builds 3 h, Sum 26 h;');
        });

        it('hides a keyed readout when focus leaves the plot', async () => {
            const wrapper = columnChart();
            await press(wrapper, 'ArrowRight');
            expect(panel(wrapper)).not.toBeNull();

            plot(wrapper).dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
            await nextTick();
            expect(panel(wrapper)).toBeNull();
            expect(status(wrapper)?.textContent).toBe('');
        });

        /** The one listener added on the document for an outside press, as the spy saw it. */
        const outsideListener = (add: { mock: { calls: unknown[][] } }) => {
            const calls = add.mock.calls.filter(
                ([type, , capture]) => type === 'pointerdown' && capture === true,
            );
            expect(calls).toHaveLength(1);
            return calls[0]![1];
        };

        it('removes the very listener it added on unmount, and an outside press then does nothing', async () => {
            const add = vi.spyOn(document, 'addEventListener');
            const remove = vi.spyOn(document, 'removeEventListener');
            const wrapper = columnChart();
            await point(wrapper, 'pointerdown', 1, 0, 'touch');
            const listener = outsideListener(add);
            const element = wrapper.element as HTMLElement;
            wrapper.unmount();
            mounted.splice(mounted.indexOf(wrapper), 1);

            expect(remove).toHaveBeenCalledWith('pointerdown', listener, true);
            const before = element.outerHTML;
            expect(() =>
                document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })),
            ).not.toThrow();
            await nextTick();
            expect(element.outerHTML).toBe(before);
        });

        it('keeps a tapped readout on a press inside the plot', async () => {
            const wrapper = columnChart();
            // In the document, so the press reaches the document's listener as a real one does.
            document.body.append(wrapper.element);
            await point(wrapper, 'pointerdown', 1, 0, 'touch');
            const canvas = wrapper.findComponent(BarStub).element as Element;
            // A mouse press: the plot's own handler leaves it alone, so only the guard decides.
            canvas.dispatchEvent(
                new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }),
            );
            await nextTick();
            expect(heading(wrapper)).toBe('Week 2');
            (wrapper.element as Element).remove();
        });

        it('takes its outside-press listener off when the mouse takes the readout over', async () => {
            const add = vi.spyOn(document, 'addEventListener');
            const remove = vi.spyOn(document, 'removeEventListener');
            const wrapper = columnChart();
            await point(wrapper, 'pointerdown', 1, 0, 'touch');
            const listener = outsideListener(add);
            await point(wrapper, 'pointerleave', 1);

            expect(panel(wrapper)).toBeNull();
            expect(remove).toHaveBeenCalledWith('pointerdown', listener, true);
        });

        it('takes its outside-press listener off when the mouse reads a column', async () => {
            const add = vi.spyOn(document, 'addEventListener');
            const remove = vi.spyOn(document, 'removeEventListener');
            const wrapper = columnChart();
            await point(wrapper, 'pointerdown', 1, 0, 'touch');
            const listener = outsideListener(add);
            await point(wrapper, 'pointermove', 2);

            expect(heading(wrapper)).toBe('Week 3');
            expect(remove).toHaveBeenCalledWith('pointerdown', listener, true);
        });
    });

    describe('without a document', () => {
        afterEach(() => vi.unstubAllGlobals());

        it('draws no canvas and does not throw, even with no role declared', async () => {
            root.removeAttribute('style');
            vi.stubGlobal('document', undefined);

            const html = await renderToString(
                createSSRApp({
                    render: () => h(StackedBarChart, { labels: ['Jan'], datasets: series(1) }),
                }),
            );

            expect(html).not.toContain('canvas');
            expect(html).toContain('<div');
        });

        it('still refuses a missing role once there is a document', () => {
            root.removeAttribute('style');

            expect(() => mountChart({ labels: ['Jan'], datasets: series(1) })).toThrow(
                /--series-1/,
            );
        });
    });

    it('registers the chart.js controllers once for the module, not once per mount', () => {
        const register = vi.spyOn(Chart, 'register');

        mountChart({ labels: ['Jan'], datasets: series(1) });
        mountChart({ labels: ['Jan'], datasets: series(1) });

        expect(register).not.toHaveBeenCalled();
    });
});

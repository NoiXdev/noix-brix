import type { ChartData, ChartOptions } from 'chart.js';
import { Chart } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, defineComponent, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Bar as BarStub } from 'vue-chartjs';
import { provideUiLabels } from '../../labels';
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

vi.mock('vue-chartjs', () => ({
    Bar: { name: 'BarStub', props: ['data', 'options'], template: '<canvas />' },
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

    describe('numbers', () => {
        const tooltip = (wrapper: ReturnType<typeof mount>): string => {
            const label = chartOptions(wrapper).plugins?.tooltip?.callbacks?.label;
            return label?.call(
                {} as never,
                { dataset: { label: 'Placed' }, parsed: { y: 1234 } } as never,
            ) as string;
        };

        it('groups in the locale it is given, and appends the suffix', () => {
            const props = { labels: ['Jan'], datasets: series(1), valueSuffix: ' h' };

            expect(tooltip(mountChart({ ...props, locale: 'de-DE' }))).toBe('Placed: 1.234 h');
            expect(tooltip(mountChart({ ...props, locale: 'en-US' }))).toBe('Placed: 1,234 h');
        });

        it('asks Intl for the runtime locale when none is given', () => {
            const real = Intl.NumberFormat;
            const asked: unknown[] = [];
            vi.spyOn(Intl, 'NumberFormat').mockImplementation(function (...args: unknown[]) {
                asked.push(args[0]);
                return new real('de-DE');
            } as unknown as typeof Intl.NumberFormat);

            const wrapper = mountChart({ labels: ['Jan'], datasets: series(1) });

            expect(tooltip(wrapper)).toBe('Placed: 1.234');
            expect(asked.length).toBeGreaterThan(0);
            expect(asked.every((locale) => locale === undefined)).toBe(true);
        });
    });

    describe('a value that is not a number', () => {
        const at = (wrapper: ReturnType<typeof mount>, y: number): string => {
            const label = chartOptions(wrapper).plugins?.tooltip?.callbacks?.label;
            return label?.call(
                {} as never,
                { dataset: { label: 'Placed' }, parsed: { y } } as never,
            ) as string;
        };

        it("keeps today's tooltip text for NaN and Infinity when no formatValue is given", () => {
            const props = { labels: ['Jan'], datasets: series(1), valueSuffix: ' h' };
            const wrapper = mountChart({ ...props, locale: 'en-US' });

            expect(at(wrapper, NaN)).toBe('Placed: NaN h');
            expect(at(wrapper, Infinity)).toBe('Placed: ∞ h');
        });

        it('writes a dash for NaN and Infinity once formatValue is given', () => {
            const wrapper = mountChart({
                labels: ['Jan'],
                datasets: series(1),
                valueSuffix: ' h',
                formatValue: (value: number) => value.toFixed(1),
            });

            expect(at(wrapper, NaN)).toBe('Placed: –');
            expect(at(wrapper, Infinity)).toBe('Placed: –');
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
            // Today's markup, element for element: the one comment is Vue's anchor for the
            // description it does not draw, and holds nothing a reader or a style can reach.
            expect(wrapper.element.outerHTML.replace('<!--v-if-->', '')).toBe(
                '<div class="h-64 w-full"><canvas></canvas></div>',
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

        it("keeps today's one-segment tooltip by default", () => {
            const options = chartOptions(mountChart({ labels: ['Week 1'], datasets: series(2) }));

            expect(options).not.toHaveProperty('interaction');
            expect(options.plugins?.tooltip?.callbacks).not.toHaveProperty('footer');
        });

        it('writes a value with formatValue on the y ticks and in a segment tooltip', () => {
            const options = chartOptions(
                mountChart({
                    labels: ['Week 1'],
                    datasets: series(1),
                    formatValue: euros,
                    valueSuffix: ' net',
                }),
            );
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

        it("keeps chart.js's own tick text and precision when no formatValue is given", () => {
            const options = chartOptions(mountChart({ labels: ['Week 1'], datasets: series(1) }));

            expect((options.scales?.y as Ticks).ticks).toEqual({ color: '#666666', precision: 0 });
            expect((options.scales?.x as Ticks).ticks).not.toHaveProperty('callback');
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

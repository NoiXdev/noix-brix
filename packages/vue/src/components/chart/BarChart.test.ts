import type { ChartData, ChartOptions } from 'chart.js';
import { Chart } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Bar as BarStub } from 'vue-chartjs';
import BarChart from './BarChart.vue';

// Chart.js renders to <canvas>, which jsdom cannot paint, so `Bar` is replaced module-wide and
// what is asserted is what the component HANDS to chart.js: the colour strings on the data and
// the options. Whether chart.js then paints them is its own affair; that it can parse them is
// what `canvasColor` and its suite hold.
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
    '--primary': '#336699',
    '--border': '#dddddd',
    '--muted-foreground': '#666666',
};

function chartData(wrapper: ReturnType<typeof mount>): ChartData<'bar'> {
    return wrapper.findComponent(BarStub).props('data') as ChartData<'bar'>;
}
function chartOptions(wrapper: ReturnType<typeof mount>): ChartOptions<'bar'> {
    return wrapper.findComponent(BarStub).props('options') as ChartOptions<'bar'>;
}

const mounted: ReturnType<typeof mount>[] = [];
function mountChart(props: InstanceType<typeof BarChart>['$props']): ReturnType<typeof mount> {
    const wrapper = mount(BarChart, { props });
    mounted.push(wrapper);
    return wrapper;
}

beforeEach(() => declare(PALETTE));
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    listening.clear();
    root.removeAttribute('style');
    vi.restoreAllMocks();
});

describe('BarChart', () => {
    it('carries the labels and values into the chart data', () => {
        const wrapper = mountChart({ labels: ['A', 'B'], values: [10, 5] });

        expect(chartData(wrapper)).toMatchObject({
            labels: ['A', 'B'],
            datasets: [{ data: [10, 5] }],
        });
    });

    it('renders as a horizontal bar chart with the legend hidden', () => {
        const wrapper = mountChart({ labels: ['A'], values: [1] });

        expect(chartOptions(wrapper)).toMatchObject({
            indexAxis: 'y',
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
        });
    });

    describe('colour', () => {
        it('defaults the series to --primary', () => {
            declare({ '--series-1': '#ff0000' });
            const wrapper = mountChart({ labels: ['A'], values: [1] });

            expect(chartData(wrapper).datasets[0]?.backgroundColor).toBe('#336699');
        });

        it('takes the role a series names, never a value', () => {
            declare({ '--accent-bar': '#00aa55' });
            const wrapper = mountChart({ labels: ['A'], values: [1], color: '--accent-bar' });

            expect(chartData(wrapper).datasets[0]?.backgroundColor).toBe('#00aa55');
        });

        it('hands chart.js a hex it can paint, not the oklch it read', () => {
            declare({ '--primary': 'oklch(0 0 0)', '--border': 'oklch(0.9 0 0)' });
            const wrapper = mountChart({ labels: ['A'], values: [1] });

            // Black is the one oklch value whose hex can be stated without running the maths.
            expect(chartData(wrapper).datasets[0]?.backgroundColor).toBe('#000000');
            const x = chartOptions(wrapper).scales?.x as { grid: { color: string } };
            expect(x.grid.color).toMatch(/^#[0-9a-f]{6}$/i);
        });

        it('resolves the tick colour from --muted-foreground on both axes', () => {
            declare({ '--muted-foreground': '#112233' });
            const scales = chartOptions(mountChart({ labels: ['A'], values: [1] }))
                .scales as Record<string, { ticks: { color: string } }>;

            expect(scales.x?.ticks.color).toBe('#112233');
            expect(scales.y?.ticks.color).toBe('#112233');
        });

        it('composites a translucent grid role over the ground prop', () => {
            declare({ '--border': 'rgb(0 0 0 / 0.2)', '--sheet': '#ff0000' });

            const onCard = chartOptions(mountChart({ labels: ['A'], values: [1] }));
            const onSheet = chartOptions(
                mountChart({ labels: ['A'], values: [1], ground: '--sheet' }),
            );

            // The default ground is --card (white here): 20% black over it is #cccccc. Over the
            // red ground the prop names, the same role is #cc0000.
            expect((onCard.scales?.x as { grid: { color: string } }).grid.color).toBe('#cccccc');
            expect((onSheet.scales?.x as { grid: { color: string } }).grid.color).toBe('#cc0000');
        });

        it('refuses a series naming a role no theme declares, and names it', () => {
            expect(() => mountChart({ labels: ['A'], values: [1], color: '--nobody' })).toThrow(
                /--nobody/,
            );
        });

        it('refuses to render before the stylesheet applies, rather than draw a stale colour', () => {
            root.removeAttribute('style');

            expect(() => mountChart({ labels: ['A'], values: [1] })).toThrow(/--primary/);
        });

        it('re-reads its colours when the appearance changes', async () => {
            const wrapper = mountChart({ labels: ['A'], values: [1] });
            expect(chartData(wrapper).datasets[0]?.backgroundColor).toBe('#336699');

            declare({ '--primary': '#aa5500', '--muted-foreground': '#eeeeee' });
            applyTheme('dark', 'chart-test-theme');
            await nextTick();

            expect(chartData(wrapper).datasets[0]?.backgroundColor).toBe('#aa5500');
            expect(
                (chartOptions(wrapper).scales?.y as { ticks: { color: string } }).ticks.color,
            ).toBe('#eeeeee');
        });

        // `applyTheme` cannot show a leaked listener: an unmounted component has no effect left
        // to re-run. What can is the subscription itself, counted through a wrapper of the real
        // function, so the case fails when the unsubscribe is never called.
        it('follows the appearance while mounted and stops once unmounted', () => {
            const wrapper = mountChart({ labels: ['A'], values: [1] });
            expect(listening.size).toBe(1);

            wrapper.unmount();

            expect(listening.size).toBe(0);
        });
    });

    describe('numbers', () => {
        function tooltip(wrapper: ReturnType<typeof mount>): string {
            const label = chartOptions(wrapper).plugins?.tooltip?.callbacks?.label;
            return label?.call({} as never, { parsed: { x: 1234 } } as never) as string;
        }

        it('groups in the locale it is given', () => {
            const wrapper = mountChart({
                labels: ['A'],
                values: [1],
                valueSuffix: ' h',
                locale: 'de-DE',
            });

            expect(tooltip(wrapper)).toBe('1.234 h');
            expect(
                tooltip(
                    mountChart({ labels: ['A'], values: [1], valueSuffix: ' h', locale: 'en-US' }),
                ),
            ).toBe('1,234 h');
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

            const wrapper = mountChart({ labels: ['A'], values: [1] });

            expect(tooltip(wrapper)).toBe('1.234');
            expect(asked.length).toBeGreaterThan(0);
            expect(asked.every((locale) => locale === undefined)).toBe(true);
        });
    });

    describe('a value that is not a number', () => {
        const at = (wrapper: ReturnType<typeof mount>, x: number): string => {
            const label = chartOptions(wrapper).plugins?.tooltip?.callbacks?.label;
            return label?.call({} as never, { parsed: { x } } as never) as string;
        };

        it("keeps today's tooltip text for NaN and Infinity when no formatValue is given", () => {
            const wrapper = mountChart({
                labels: ['A'],
                values: [1],
                valueSuffix: ' h',
                locale: 'en-US',
            });

            expect(at(wrapper, NaN)).toBe('NaN h');
            expect(at(wrapper, Infinity)).toBe('∞ h');
        });

        it('writes a dash for NaN and Infinity once formatValue is given', () => {
            const wrapper = mountChart({
                labels: ['A'],
                values: [1],
                valueSuffix: ' h',
                formatValue: (value: number) => value.toFixed(1),
            });

            expect(at(wrapper, NaN)).toBe('–');
            expect(at(wrapper, Infinity)).toBe('–');
        });
    });

    describe('name and description', () => {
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

        it('names the canvas by its label and describes it by the bars', () => {
            const wrapper = mountChart({
                labels: ['Anna', 'Ben'],
                values: [12, 7.5],
                locale: 'en-US',
                valueSuffix: ' h',
                label: 'Hours booked',
            });

            expect(canvas(wrapper).getAttribute('aria-label')).toBe('Hours booked');
            expect(described(wrapper)).toBe('Anna: 12 h, Ben: 7.5 h');
        });

        it('lets a summary replace the computed description', () => {
            const named = mountChart({
                labels: ['Anna'],
                values: [12],
                label: 'Hours booked',
                summary: 'Two mechanics',
            });
            expect(described(named)).toBe('Two mechanics');

            const unnamed = mountChart({
                labels: ['Anna'],
                values: [12],
                summary: 'Two mechanics',
            });
            expect(described(unnamed)).toBe('Two mechanics');
            expect(canvas(unnamed).hasAttribute('aria-label')).toBe(false);
        });

        it('draws no name and no description element when given neither', () => {
            const wrapper = mountChart({ labels: ['Anna'], values: [12] });

            expect(wrapper.find('.sr-only').exists()).toBe(false);
            expect(canvas(wrapper).hasAttribute('aria-label')).toBe(false);
            expect(canvas(wrapper).hasAttribute('aria-describedby')).toBe(false);
            // Today's markup, element for element: the one comment is Vue's anchor for the
            // description it does not draw, and holds nothing a reader or a style can reach.
            expect(wrapper.element.outerHTML.replace('<!--v-if-->', '')).toBe(
                '<div class="h-64 w-full"><canvas></canvas></div>',
            );
        });

        it('writes a dash for a missing value in the description', () => {
            const wrapper = mountChart({
                labels: ['Anna', 'Ben'],
                values: [3],
                locale: 'en-US',
                valueSuffix: ' h',
                label: 'Hours booked',
            });

            expect(described(wrapper)).toBe('Anna: 3 h, Ben: –');
        });
    });

    describe('formatValue', () => {
        const euros = (value: number): string => `€${value.toFixed(2)}`;
        type Ticks = { ticks: { callback?: (value: number | string) => string } };

        it('writes a value with formatValue in the tooltip, the ticks and the description', () => {
            const wrapper = mountChart({
                labels: ['Anna'],
                values: [3],
                label: 'Parts sold',
                formatValue: euros,
            });
            const options = chartOptions(wrapper);
            const label = options.plugins?.tooltip?.callbacks?.label;

            expect(label?.call({} as never, { parsed: { x: 1234.5 } } as never)).toBe('€1234.50');
            expect((options.scales?.x as Ticks).ticks.callback?.(3)).toBe('€3.00');
            const id = wrapper.findComponent(BarStub).attributes('aria-describedby');
            expect(wrapper.element.querySelector(`[id="${id}"]`)?.textContent).toBe('Anna: €3.00');
        });

        it("keeps chart.js's own tick text when no formatValue is given", () => {
            const options = chartOptions(mountChart({ labels: ['Anna'], values: [3] }));

            expect((options.scales?.x as Ticks).ticks).not.toHaveProperty('callback');
            expect((options.scales?.y as Ticks).ticks).not.toHaveProperty('callback');
        });

        it('appends valueSuffix after formatValue in the tooltip, never on a tick', () => {
            const options = chartOptions(
                mountChart({
                    labels: ['Anna'],
                    values: [3],
                    formatValue: euros,
                    valueSuffix: ' net',
                }),
            );
            const label = options.plugins?.tooltip?.callbacks?.label;

            expect(label?.call({} as never, { parsed: { x: 8 } } as never)).toBe('€8.00 net');
            expect((options.scales?.x as Ticks).ticks.callback?.(8)).toBe('€8.00');
        });
    });

    describe('orientation', () => {
        it('runs upright with the value axis on y', () => {
            const options = chartOptions(
                mountChart({
                    labels: ['Anna'],
                    values: [3],
                    orientation: 'vertical',
                    formatValue: (value) => `${value} jobs`,
                }),
            );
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
            const options = chartOptions(mountChart({ labels: ['Anna'], values: [3] }));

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
            const wrapper = mountChart({
                labels: ['Anna', 'Ben'],
                values: [1, 2],
                colors: ['--warning', undefined],
            });

            expect(chartData(wrapper).datasets[0]?.backgroundColor).toEqual(['#aa7700', '#336699']);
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
            expect(() =>
                mountChart({
                    labels: ['Anna', 'Ben'],
                    values: [1, 2],
                    colors: [undefined, '--nope'],
                }),
            ).toThrow(/--nope/);
        });

        it('keeps backgroundColor a single colour when no colors are given', () => {
            const wrapper = mountChart({ labels: ['Anna', 'Ben'], values: [1, 2] });

            expect(chartData(wrapper).datasets[0]?.backgroundColor).toBe('#336699');
        });
    });

    describe('without a document', () => {
        afterEach(() => vi.unstubAllGlobals());

        it('draws no canvas and does not throw, even with no role declared', async () => {
            root.removeAttribute('style');
            vi.stubGlobal('document', undefined);

            const html = await renderToString(
                createSSRApp({ render: () => h(BarChart, { labels: ['A'], values: [1] }) }),
            );

            expect(html).not.toContain('canvas');
            expect(html).toContain('<div');
        });

        it('still refuses a missing role once there is a document', () => {
            root.removeAttribute('style');

            expect(() => mountChart({ labels: ['A'], values: [1] })).toThrow(/--primary/);
        });
    });

    it('registers the chart.js controllers once for the module, not once per mount', () => {
        const register = vi.spyOn(Chart, 'register');

        mountChart({ labels: ['A'], values: [1] });
        mountChart({ labels: ['A'], values: [1] });

        expect(register).not.toHaveBeenCalled();
    });
});

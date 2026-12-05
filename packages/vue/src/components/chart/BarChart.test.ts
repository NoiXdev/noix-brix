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

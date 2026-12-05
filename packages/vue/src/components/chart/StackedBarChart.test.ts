import type { ChartData, ChartOptions } from 'chart.js';
import { Chart } from 'chart.js';
import { applyTheme } from '@noix-dev/brix-core';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Bar as BarStub } from 'vue-chartjs';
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

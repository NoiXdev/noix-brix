import type { ChartData, ChartOptions } from 'chart.js';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h, nextTick } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { Scatter as ScatterStub } from 'vue-chartjs';
import ScatterChart from './ScatterChart.vue';
import type { ScatterSeries } from './props';
import type { ScatterPlugin } from './scatterChartPlugins';

// As the line chart's suite does: `Scatter` is replaced, and what is asserted is what the
// component HANDS to chart.js: the data, the options and what its plugin paints. The stub exposes
// a chart with scales and a plot area, as vue-chartjs exposes the live one, so the pointer, the
// readout's place and the redraws can be read; the plugin's drawing has its own suite.
const { fake } = vi.hoisted(() => ({
    fake: {
        draws: 0,
        chart: {
            width: 300,
            chartArea: { left: 0, top: 0, right: 300, bottom: 300 },
            canvas: { getBoundingClientRect: () => ({ left: 0, top: 0 }) },
            scales: {
                x: { getPixelForValue: (value: number) => value * 100 },
                y: { getPixelForValue: (value: number) => 300 - value },
            },
            draw: () => {
                fake.draws += 1;
            },
        },
    },
}));
vi.mock('vue-chartjs', async () => {
    const { defineComponent, h: make } = await vi.importActual<typeof import('vue')>('vue');
    return {
        Scatter: defineComponent({
            name: 'ScatterStub',
            props: {
                data: { type: Object, required: true },
                options: { type: Object, required: true },
                plugins: { type: Array, required: true },
            },
            setup(_props, { expose }) {
                expose({ chart: fake.chart });
                return () => make('canvas');
            },
        }),
    };
});

const root = document.documentElement;
const PALETTE = {
    '--card': '#ffffff',
    '--border': '#dddddd',
    '--muted-foreground': '#666666',
    '--ring': '#0000aa',
    '--series-1': '#010101',
    '--series-2': '#020202',
    '--series-3': '#030303',
    '--series-4': '#040404',
    '--series-5': '#050505',
};

const SERIES: ScatterSeries[] = [
    {
        id: 'tune',
        label: 'Tune-up',
        points: [
            { x: 2, y: 90, label: 'Job 2401' },
            { x: 1, y: 60, label: 'Job 2402' },
        ],
    },
    {
        id: 'brakes',
        label: 'Brakes',
        points: [
            { x: 1.5, y: 120, label: 'Job 2417' },
            { x: Number.NaN, y: 10 },
        ],
    },
];

type Props = InstanceType<typeof ScatterChart>['$props'];
const mounted: ReturnType<typeof mount>[] = [];
function mountChart(props: Partial<Props> = {}, attrs = {}): ReturnType<typeof mount> {
    const wrapper = mount(ScatterChart, {
        props: {
            label: 'Bills against time on the bench',
            xLabel: 'Time on the bench',
            yLabel: 'Bill',
            series: SERIES,
            locale: 'en-GB',
            ...props,
        } as Props,
        attrs,
        attachTo: document.body,
    });
    mounted.push(wrapper);
    return wrapper;
}
const stub = (wrapper: ReturnType<typeof mount>) => wrapper.findComponent(ScatterStub);
const data = (wrapper: ReturnType<typeof mount>) =>
    stub(wrapper).props('data') as ChartData<'scatter', { x: number; y: number }[]>;
const options = (wrapper: ReturnType<typeof mount>) =>
    stub(wrapper).props('options') as ChartOptions<'scatter'>;
const scatter = (wrapper: ReturnType<typeof mount>) =>
    (stub(wrapper).props('plugins') as ScatterPlugin[])[0]!.paint()!;
const plot = (wrapper: ReturnType<typeof mount>) => wrapper.get('[data-slot="scatter-chart-plot"]');
const press = async (wrapper: ReturnType<typeof mount>, key: string) => {
    await plot(wrapper).trigger('keydown', { key });
    await nextTick();
};
const status = (wrapper: ReturnType<typeof mount>) =>
    wrapper.get('[data-slot="scatter-chart-status"]').text();

beforeEach(() => {
    fake.draws = 0;
    for (const [name, value] of Object.entries(PALETTE)) root.style.setProperty(name, value);
});
afterEach(() => {
    for (const wrapper of mounted.splice(0)) wrapper.unmount();
    for (const name of Object.keys(PALETTE)) root.style.removeProperty(name);
});

describe('ScatterChart', () => {
    it('hands chart.js one dataset per series, finite points only, and draws every point itself', () => {
        const wrapper = mountChart();
        expect(data(wrapper).datasets.map((set) => set.data)).toEqual([
            [
                { x: 2, y: 90 },
                { x: 1, y: 60 },
            ],
            [{ x: 1.5, y: 120 }],
        ]);
        expect(data(wrapper).datasets.every((set) => set.pointRadius === 0)).toBe(true);
        const paint = scatter(wrapper);
        expect(paint.marks.map((mark) => [mark.shape, mark.colour, mark.radius])).toEqual([
            ['circle', '#010101', null],
            ['circle', '#010101', null],
            ['square', '#020202', null],
        ]);
        expect(paint.ground).toBe('#ffffff');
        expect(paint.ring).toBe('#0000aa');
        expect(paint.active).toBeNull();
    });

    it('keeps the marks and the held point out of the options, and only repaints when the hold moves', async () => {
        const wrapper = mountChart();
        expect(options(wrapper).plugins).not.toHaveProperty('brixScatter');
        const before = options(wrapper);
        const draws = fake.draws;
        await press(wrapper, 'ArrowRight');
        await press(wrapper, 'ArrowRight');
        expect(scatter(wrapper).active).toBe(0);
        expect(options(wrapper)).toBe(before);
        expect(fake.draws).toBe(draws + 2);
    });

    it('is one tab stop, an image named by its label and described by its summary', () => {
        const wrapper = mountChart();
        const element = plot(wrapper);
        expect(element.attributes('role')).toBe('img');
        expect(element.attributes('tabindex')).toBe('0');
        expect(element.attributes('aria-label')).toBe('Bills against time on the bench');
        const summary = wrapper.get(`#${element.attributes('aria-describedby')}`);
        expect(summary.text()).toBe('Points: 3, series: 2');
    });

    it('walks the points by x, across the series, and says each in the status line', async () => {
        const wrapper = mountChart();
        await press(wrapper, 'ArrowRight');
        expect(scatter(wrapper).active).toBe(1);
        expect(status(wrapper)).toBe('Job 2402, Tune-up: Time on the bench 1, Bill 60');
        expect(wrapper.get('[data-slot="scatter-chart-readout"]').text()).toContain(
            'Job 2402 · Tune-up',
        );
        await press(wrapper, 'ArrowRight');
        expect(scatter(wrapper).active).toBe(0);
        // ArrowDown goes to the next series and ArrowUp to the previous, as on the pie and the radar.
        await press(wrapper, 'ArrowDown');
        expect(scatter(wrapper).active).toBe(2);
        expect(wrapper.get('[data-slot="scatter-chart-readout"]').text()).toContain('Job 2417');
        await press(wrapper, 'ArrowDown');
        expect(scatter(wrapper).active).toBe(2);
        await press(wrapper, 'ArrowUp');
        await press(wrapper, 'Home');
        expect(scatter(wrapper).active).toBe(1);
    });

    it('arrives with ArrowUp on the last point, as a listbox does', async () => {
        const wrapper = mountChart();
        await press(wrapper, 'ArrowUp');
        expect(scatter(wrapper).active).toBe(2);
    });

    it('lets the point go with Escape, and the next Escape is the page’s', async () => {
        const wrapper = mountChart();
        (plot(wrapper).element as HTMLElement).focus();
        await plot(wrapper).trigger('focusin');
        await press(wrapper, 'ArrowRight');
        const escape = () =>
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        const first = escape();
        plot(wrapper).element.dispatchEvent(first);
        await nextTick();
        expect(first.defaultPrevented).toBe(true);
        expect(scatter(wrapper).active).toBeNull();
        expect(status(wrapper)).toBe('');
        const second = escape();
        plot(wrapper).element.dispatchEvent(second);
        expect(second.defaultPrevented).toBe(false);
    });

    it('lets a point the pointer holds go with Escape inside a dialog, and the next Escape is the dialog’s', async () => {
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        try {
            const wrapper = mountChart();
            (plot(wrapper).element as HTMLElement).focus();
            await plot(wrapper).trigger('focusin');
            await plot(wrapper).trigger('pointermove', { clientX: 150, clientY: 180 });
            expect(scatter(wrapper).active).toBe(2);
            expect(status(wrapper)).toBe('');
            const escape = () =>
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
            plot(wrapper).element.dispatchEvent(escape());
            await nextTick();
            expect(heard).toEqual([]);
            expect(wrapper.find('[data-slot="scatter-chart-readout"]').exists()).toBe(false);
            window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
            plot(wrapper).element.dispatchEvent(escape());
            expect(heard).toEqual(['Escape']);
        } finally {
            document.removeEventListener('keydown', dialog, true);
        }
    });

    it('lets a stale hold go when the series change, so the dialog gets the Escape', async () => {
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && !event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        try {
            const wrapper = mountChart();
            (plot(wrapper).element as HTMLElement).focus();
            await plot(wrapper).trigger('focusin');
            await press(wrapper, 'ArrowUp');
            expect(scatter(wrapper).active).toBe(2);
            // A new array that still holds the point keeps the hold on it, wherever it now is.
            await wrapper.setProps({ series: [SERIES[1]!, SERIES[0]!] });
            expect(scatter(wrapper).active).toBe(0);
            expect(wrapper.get('[data-slot="scatter-chart-readout"]').text()).toContain('Job 2417');
            await wrapper.setProps({ series: [SERIES[0]!] });
            expect(scatter(wrapper).active).toBeNull();
            expect(wrapper.find('[data-slot="scatter-chart-readout"]').exists()).toBe(false);
            plot(wrapper).element.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            expect(heard).toEqual(['Escape']);
        } finally {
            document.removeEventListener('keydown', dialog, true);
        }
    });

    it('holds the point nearest the pointer, places the readout on the side with room, and lets it go', async () => {
        const wrapper = mountChart();
        await plot(wrapper).trigger('pointermove', { clientX: 110, clientY: 230 });
        expect(scatter(wrapper).active).toBe(1);
        const readout = () => wrapper.get('[data-slot="scatter-chart-readout"]');
        expect(readout().attributes('style')).toContain('left: 115.6px');
        expect(readout().attributes('style')).toContain('top: 200px');
        await plot(wrapper).trigger('pointermove', { clientX: 210, clientY: 200 });
        expect(scatter(wrapper).active).toBe(0);
        expect(readout().attributes('style')).not.toContain('left');
        expect(readout().attributes('style')).toContain('right: 115.6px');
        await plot(wrapper).trigger('pointerleave');
        expect(scatter(wrapper).active).toBeNull();
    });

    it('lets a point the keys hold go with the focus', async () => {
        const wrapper = mountChart();
        await plot(wrapper).trigger('focusin');
        await press(wrapper, 'ArrowRight');
        expect(scatter(wrapper).active).toBe(1);
        await plot(wrapper).trigger('focusout');
        expect(scatter(wrapper).active).toBeNull();
    });

    it('fixes an axis to a given domain: a point outside it is not drawn, walked or listed', async () => {
        const wrapper = mountChart({ xDomain: [0, 1.8] });
        expect(data(wrapper).datasets.map((set) => set.data)).toEqual([
            [{ x: 1, y: 60 }],
            [{ x: 1.5, y: 120 }],
        ]);
        expect(scatter(wrapper).marks).toHaveLength(2);
        await press(wrapper, 'ArrowRight');
        await press(wrapper, 'ArrowRight');
        expect(scatter(wrapper).marks[scatter(wrapper).active!]!.x).toBe(1);
        expect(wrapper.findAll('tbody tr')).toHaveLength(2);
        expect(options(wrapper).scales!.x!.min).toBe(0);
    });

    it('leaves a key with a modifier, and Enter, to the page', async () => {
        const wrapper = mountChart();
        await plot(wrapper).trigger('keydown', { key: 'ArrowRight', altKey: true });
        await press(wrapper, 'Enter');
        expect(scatter(wrapper).active).toBeNull();
    });

    it('hides a series from the legend, passing over it with the keys', async () => {
        const wrapper = mountChart();
        const buttons = wrapper.findAll('[data-slot="scatter-chart-series"]');
        expect(buttons.map((button) => button.attributes('aria-pressed'))).toEqual([
            'true',
            'true',
        ]);
        await buttons[0]!.trigger('click');
        expect(wrapper.emitted('update:hiddenSeries')).toEqual([[['tune']]]);
        expect(data(wrapper).datasets[0]!.hidden).toBe(true);
        expect(wrapper.get('[data-slot="scatter-chart-summary"]').text()).toBe(
            'Points: 1, series: 1',
        );
        await press(wrapper, 'ArrowRight');
        expect(scatter(wrapper).active).toBe(2);
    });

    it('draws bubbles sized by area with a size key, and reads the size out', async () => {
        const wrapper = mountChart({
            sizeLabel: 'Parts fitted',
            series: [
                {
                    id: 'tune',
                    label: 'Tune-up',
                    points: [
                        { x: 1, y: 40, size: 1 },
                        { x: 2, y: 80, size: 4 },
                    ],
                },
            ],
        });
        const radii = scatter(wrapper).marks.map((mark) => mark.radius);
        expect(radii[1]).toBe(20);
        expect(radii[0]).toBeCloseTo(10);
        const key = wrapper.get('[data-slot="scatter-chart-key"]');
        expect(key.text()).toBe('Parts fitted1 · 4');
        expect(key.attributes('aria-hidden')).toBe('true');
        await press(wrapper, 'End');
        expect(status(wrapper)).toBe('Tune-up: Time on the bench 2, Bill 80, Parts fitted 4');
        expect(wrapper.findAll('th').map((cell) => cell.text())).toEqual([
            'Series',
            'Point',
            'Time on the bench',
            'Bill',
            'Parts fitted',
        ]);
    });

    it('lists every shown point in its hidden table, and draws it with the toggle', async () => {
        const wrapper = mountChart({ table: 'toggle' });
        const rows = wrapper.findAll('tbody tr').map((row) => row.text());
        expect(rows).toEqual(['Tune-upJob 2401290', 'Tune-upJob 2402160', 'BrakesJob 24171.5120']);
        await wrapper
            .get('[data-slot="scatter-chart-head"] [role="radio"]:last-child')
            .trigger('click');
        expect(wrapper.find('[data-slot="scatter-chart-plot"]').exists()).toBe(false);
    });

    it('draws its loading, error and empty states', () => {
        const loading = mountChart({ loading: true });
        expect(loading.get('[data-slot="scatter-chart"]').attributes('aria-busy')).toBe('true');
        const failed = mountChart(
            { error: 'The bills could not be loaded' },
            { onRetry: () => {} },
        );
        expect(failed.get('[role="alert"]').text()).toBe('The bills could not be loadedTry again');
        const quiet = mountChart({ error: 'The bills could not be loaded' });
        expect(quiet.get('[role="alert"]').text()).toBe('The bills could not be loaded');
        const empty = mountChart({ series: [{ id: 'tune', label: 'Tune-up', points: [] }] });
        expect(empty.text()).toContain('No data');
    });

    it('renders its box under a server, with no canvas', async () => {
        const app = createSSRApp({
            render: () =>
                h(ScatterChart, {
                    label: 'Bills',
                    xLabel: 'Time',
                    yLabel: 'Bill',
                    series: SERIES,
                }),
        });
        const html = await renderToString(app);
        expect(html).toContain('data-slot="scatter-chart-plot"');
    });
});

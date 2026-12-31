import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import BarChart from './BarChart.vue';
import ComboChart from './ComboChart.vue';
import LineChart from './LineChart.vue';
import ScatterChart from './ScatterChart.vue';
import StackedBarChart from './StackedBarChart.vue';

// `fill` (#271): every kind of the chart door takes its parent's height, 160px at the least, in
// place of `h-64`. jsdom has no layout, so what is asserted is the class strings each box carries:
// with `fill`, and without it, where every string is pinned as it was before the prop.
vi.mock('vue-chartjs', async () => {
    const { defineComponent, h } = await vi.importActual<typeof import('vue')>('vue');
    const stub = (name: string) =>
        defineComponent({
            name,
            props: {
                data: { type: Object, required: true },
                options: { type: Object, default: undefined },
                plugins: { type: Array, default: () => [] },
            },
            setup(_props, { expose }) {
                expose({ chart: { draw: () => undefined, update: () => undefined } });
                return () => h('canvas');
            },
        });
    return { Bar: stub('BarStub'), Line: stub('LineStub'), Scatter: stub('ScatterStub') };
});

const root = document.documentElement;
const PALETTE: Record<string, string> = {
    '--card': '#ffffff',
    '--background': '#ffffff',
    '--popover': '#ffffff',
    '--primary': '#336699',
    '--border': '#dddddd',
    '--foreground': '#111111',
    '--muted-foreground': '#666666',
    '--ring': '#0000aa',
    '--series-1': '#010101',
    '--series-2': '#020202',
    '--series-3': '#030303',
    '--series-4': '#040404',
    '--series-5': '#050505',
};
beforeEach(() => {
    for (const [name, value] of Object.entries(PALETTE)) root.style.setProperty(name, value);
});

const mounted: ReturnType<typeof mount>[] = [];
afterEach(() => {
    while (mounted.length) mounted.pop()?.unmount();
    for (const name of Object.keys(PALETTE)) root.style.removeProperty(name);
});
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function draw(component: any, props: Record<string, unknown>) {
    const wrapper = mount(component, { props });
    mounted.push(wrapper);
    return wrapper;
}
const classOf = (wrapper: ReturnType<typeof mount>, slot?: string) =>
    (slot === undefined ? wrapper.element : wrapper.get(`[data-slot="${slot}"]`).element).className;

const PLOT_RECIPE =
    'rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background';
const BOX = ['relative', 'h-full', 'min-h-40'];
// A plot beside a legend: the 160px floor is the root's, so the legend stays inside such a box.
const PLOT = ['relative', 'h-full', 'min-h-24'];
const ROOT = ['flex', 'h-full', 'min-h-40', 'flex-col', 'print:block', 'print:h-auto'];
function expectTokens(className: string, present: string[], absent: string[] = ['h-64']) {
    const tokens = className.split(' ');
    for (const token of present) expect(tokens).toContain(token);
    for (const token of absent) expect(tokens).not.toContain(token);
}

const BAR = { label: 'Hours booked', labels: ['Mara', 'Pavel'], values: [12, 7.5] };
const STACKED = {
    label: 'Jobs by stage',
    labels: ['Mara', 'Pavel'],
    datasets: [{ label: 'Ready', values: [2, 1] }],
};
const LINE = {
    label: 'Bikes in the workshop',
    timestamps: [Date.UTC(2026, 0, 5, 8), Date.UTC(2026, 0, 5, 9)],
    series: [{ id: 'bench', label: 'On the bench', values: [3, 5] }],
};
const COMBO = {
    label: 'Revenue by month',
    labels: ['October', 'November'],
    bars: [{ id: 'repairs', label: 'Repairs', values: [9200, 7600] }],
    lines: [{ id: 'plans', label: 'Service plans', values: [3600, 3850] }],
};
const SCATTER = {
    label: 'Bills',
    xLabel: 'Hours',
    yLabel: 'Bill',
    series: [{ id: 'brakes', label: 'Brakes', points: [{ x: 1.5, y: 120 }] }],
};

describe('without fill, every box is as it was', () => {
    it('keeps the bar charts at h-64 on the root', () => {
        expect(classOf(draw(BarChart, BAR))).toBe('h-64 w-full');
        expect(classOf(draw(StackedBarChart, STACKED))).toBe('h-64 w-full');
    });

    it('keeps the line chart root, plot and empty box', () => {
        const line = draw(LineChart, LINE);
        expect(classOf(line)).toBe('w-full');
        expect(classOf(line, 'line-chart-plot')).toBe(`relative h-64 w-full ${PLOT_RECIPE}`);
        const empty = draw(LineChart, { ...LINE, timestamps: [], series: [] });
        expect(classOf(empty, 'line-chart-plot')).toBe(
            'relative h-64 w-full grid place-items-center',
        );
    });

    it('keeps the combo chart root and plot', () => {
        const combo = draw(ComboChart, COMBO);
        expect(classOf(combo)).toBe('w-full');
        expect(classOf(combo, 'combo-chart-plot')).toBe(`relative w-full ${PLOT_RECIPE} h-64`);
    });

    it('keeps the scatter chart root, plot and states', () => {
        const scatter = draw(ScatterChart, SCATTER);
        expect(classOf(scatter)).toBe(
            'w-full print:break-inside-avoid print:[print-color-adjust:exact]',
        );
        expect(classOf(scatter, 'scatter-chart-plot')).toBe(`relative w-full ${PLOT_RECIPE} h-64`);
        expect(
            classOf(draw(ScatterChart, { ...SCATTER, loading: true }), 'scatter-chart-loading'),
        ).toBe('grid h-64 w-full content-center gap-2');
        expect(
            classOf(draw(ScatterChart, { ...SCATTER, error: 'No bills' }), 'scatter-chart-error'),
        ).toBe('flex items-center gap-1.5 text-xs text-destructive');
        expect(classOf(draw(ScatterChart, { ...SCATTER, series: [] }), 'scatter-chart-plot')).toBe(
            'relative grid h-64 w-full place-items-center',
        );
    });
});

describe('with fill', () => {
    it('sizes the bar charts by their root', () => {
        expectTokens(classOf(draw(BarChart, { ...BAR, fill: true })), [...BOX, 'w-full']);
        const stacked = draw(StackedBarChart, { ...STACKED, fill: true });
        expectTokens(classOf(stacked), [...BOX, 'w-full']);
        // The plot inside is the root's height, with the floor of its own a root without a
        // definite height does not give it.
        expectTokens(classOf(stacked, 'stacked-bar-chart-plot'), BOX);
    });

    it('makes the root a column and sizes the plot, the legend kept', () => {
        const line = draw(LineChart, { ...LINE, fill: true });
        expectTokens(classOf(line), ['w-full', ...ROOT]);
        expectTokens(classOf(line, 'line-chart-plot'), PLOT, ['h-64', 'min-h-40']);
        expect(line.find('[data-slot="line-chart-legend"]').exists()).toBe(true);

        const combo = draw(ComboChart, { ...COMBO, fill: true });
        expectTokens(classOf(combo), ['w-full', ...ROOT]);
        expectTokens(classOf(combo, 'combo-chart-plot'), PLOT, ['h-64', 'min-h-40']);

        const scatter = draw(ScatterChart, { ...SCATTER, fill: true });
        expectTokens(classOf(scatter), ['w-full', ...ROOT]);
        expectTokens(classOf(scatter, 'scatter-chart-plot'), PLOT, ['h-64', 'min-h-40']);
    });

    it('gives the empty, loading and error states the same box', () => {
        const empty = draw(LineChart, { ...LINE, timestamps: [], series: [], fill: true });
        expectTokens(classOf(empty, 'line-chart-plot'), BOX);
        expectTokens(
            classOf(
                draw(ScatterChart, { ...SCATTER, loading: true, fill: true }),
                'scatter-chart-loading',
            ),
            BOX,
        );
        expectTokens(
            classOf(
                draw(ScatterChart, { ...SCATTER, error: 'No bills', fill: true }),
                'scatter-chart-error',
            ),
            BOX,
        );
        expectTokens(
            classOf(
                draw(ScatterChart, { ...SCATTER, series: [], fill: true }),
                'scatter-chart-plot',
            ),
            BOX,
        );
    });

    it('lets the table view take the rest of the box', async () => {
        const scatter = draw(ScatterChart, { ...SCATTER, table: 'toggle', fill: true });
        const container = () => classOf(scatter, 'table-container').split(' ');
        expect(container()).not.toContain('flex-1');
        await scatter
            .get('[data-slot="scatter-chart-head"] [role="radio"]:last-child')
            .trigger('click');
        await nextTick();
        expect(container()).toContain('flex-1');
        expect(container()).toContain('min-h-0');
    });

    it('gives way to a height in the class, each floor kept', () => {
        const caller = { fill: true, class: 'h-48' };
        for (const className of [
            classOf(draw(BarChart, { ...BAR, ...caller })),
            classOf(draw(StackedBarChart, { ...STACKED, ...caller })),
            classOf(
                draw(ScatterChart, { ...SCATTER, error: 'No bills', ...caller }),
                'scatter-chart-error',
            ),
        ]) {
            expectTokens(className, ['h-48', 'min-h-40'], ['h-64', 'h-full']);
        }
        for (const className of [
            classOf(draw(LineChart, { ...LINE, ...caller }), 'line-chart-plot'),
            classOf(draw(ComboChart, { ...COMBO, ...caller }), 'combo-chart-plot'),
            classOf(draw(ScatterChart, { ...SCATTER, ...caller }), 'scatter-chart-plot'),
        ]) {
            expectTokens(className, ['h-48', 'min-h-24'], ['h-64', 'h-full']);
        }
    });
});

describe('minHeight, another floor under fill', () => {
    const EMPTY = { ...LINE, timestamps: [], series: [] };
    /** Every box `fill` gives a floor: the chart, its props, the box's slot, and which floor. */
    const BOXES: [unknown, Record<string, unknown>, string | undefined, 'box' | 'plot'][] = [
        [BarChart, BAR, undefined, 'box'],
        [StackedBarChart, STACKED, undefined, 'box'],
        [LineChart, LINE, undefined, 'box'],
        [LineChart, LINE, 'line-chart-plot', 'plot'],
        [LineChart, EMPTY, 'line-chart-plot', 'box'],
        [ComboChart, COMBO, undefined, 'box'],
        [ComboChart, COMBO, 'combo-chart-plot', 'plot'],
        [ScatterChart, SCATTER, undefined, 'box'],
        [ScatterChart, SCATTER, 'scatter-chart-plot', 'plot'],
        [ScatterChart, { ...SCATTER, loading: true }, 'scatter-chart-loading', 'box'],
        [ScatterChart, { ...SCATTER, error: 'No bills' }, 'scatter-chart-error', 'box'],
        [ScatterChart, { ...SCATTER, series: [] }, 'scatter-chart-plot', 'box'],
    ];
    const boxOf = (wrapper: ReturnType<typeof mount>, slot?: string) =>
        (slot === undefined ? wrapper : wrapper.get(`[data-slot="${slot}"]`))
            .element as HTMLElement;

    it('puts the floor on every box, beside a height in the class', () => {
        for (const [chart, props, slot, part] of BOXES) {
            const box = boxOf(
                draw(chart, { ...props, fill: true, minHeight: 100, class: 'h-48' }),
                slot,
            );
            expect(box.style.minHeight, slot).toBe(part === 'box' ? '100px' : '28px');
        }
        // The stacked bars' plot is a box in the root, as tall as it.
        const stacked = draw(StackedBarChart, { ...STACKED, fill: true, minHeight: 100 });
        expect((stacked.element.firstElementChild as HTMLElement).style.minHeight).toBe('100px');
    });

    it('takes 0 as no floor and writes nothing for a value that is no length', () => {
        for (const [chart, props, slot] of BOXES) {
            const none = boxOf(draw(chart, { ...props, fill: true, minHeight: 0 }), slot);
            expect(none.style.minHeight, slot).toBe('0px');
            for (const minHeight of [undefined, Number.NaN, -20, Infinity]) {
                const kept = boxOf(draw(chart, { ...props, fill: true, minHeight }), slot);
                expect(kept.hasAttribute('style'), slot).toBe(false);
            }
        }
    });

    it('does nothing without fill', () => {
        for (const [chart, props, slot] of BOXES) {
            const box = boxOf(draw(chart, { ...props, minHeight: 100 }), slot);
            expect(box.hasAttribute('style'), slot).toBe(false);
        }
    });

    it('keeps a style of the caller on the root, whose own floor wins', () => {
        const chart = draw(BarChart, {
            ...BAR,
            fill: true,
            minHeight: 100,
            style: { minHeight: '4rem', width: '50%' },
        });
        const root = chart.element as HTMLElement;
        expect([root.style.minHeight, root.style.width]).toEqual(['4rem', '50%']);
    });
});

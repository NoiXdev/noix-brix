import { cleanup, fireEvent, render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BarChart } from './BarChart';
import { ComboChart } from './ComboChart';
import { LineChart } from './LineChart';
import { ScatterChart } from './ScatterChart';
import { StackedBarChart } from './StackedBarChart';

// `fill` (#271): every kind of the chart door takes its parent's height, 160px at the least, in
// place of `h-64`. jsdom has no layout, so what is asserted is the class strings each box carries:
// with `fill`, and without it, where every string is pinned as it was before the prop.
vi.mock('chart.js', async (importOriginal) => {
    const real = await importOriginal<typeof import('chart.js')>();
    class QuietChart {
        static register = vi.fn();
        update(): void {}
        draw(): void {}
        destroy(): void {}
    }
    return { ...real, Chart: QuietChart };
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
afterEach(() => {
    cleanup();
    for (const name of Object.keys(PALETTE)) root.style.removeProperty(name);
});

function draw(element: ReactElement) {
    return render(element).container;
}
const classOf = (container: HTMLElement, slot?: string) =>
    (slot === undefined
        ? (container.firstElementChild as HTMLElement)
        : (container.querySelector(`[data-slot="${slot}"]`) as HTMLElement)
    ).className;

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
        expect(classOf(draw(<BarChart {...BAR} />))).toBe('h-64 w-full');
        expect(classOf(draw(<StackedBarChart {...STACKED} />))).toBe('h-64 w-full');
    });

    it('keeps the line chart root, plot and empty box', () => {
        const line = draw(<LineChart {...LINE} />);
        expect(classOf(line)).toBe('w-full');
        expect(classOf(line, 'line-chart-plot')).toBe(`relative h-64 w-full ${PLOT_RECIPE}`);
        const empty = draw(<LineChart {...LINE} timestamps={[]} series={[]} />);
        expect(classOf(empty, 'line-chart-plot')).toBe(
            'relative h-64 w-full grid place-items-center',
        );
    });

    it('keeps the combo chart root and plot', () => {
        const combo = draw(<ComboChart {...COMBO} />);
        expect(classOf(combo)).toBe('w-full');
        expect(classOf(combo, 'combo-chart-plot')).toBe(`relative w-full ${PLOT_RECIPE} h-64`);
    });

    it('keeps the scatter chart root, plot and states', () => {
        const scatter = draw(<ScatterChart {...SCATTER} />);
        expect(classOf(scatter)).toBe(
            'w-full print:break-inside-avoid print:[print-color-adjust:exact]',
        );
        expect(classOf(scatter, 'scatter-chart-plot')).toBe(`relative w-full ${PLOT_RECIPE} h-64`);
        expect(classOf(draw(<ScatterChart {...SCATTER} loading />), 'scatter-chart-loading')).toBe(
            'grid h-64 w-full content-center gap-2',
        );
        expect(
            classOf(draw(<ScatterChart {...SCATTER} error="No bills" />), 'scatter-chart-error'),
        ).toBe('flex items-center gap-1.5 text-xs text-destructive');
        expect(classOf(draw(<ScatterChart {...SCATTER} series={[]} />), 'scatter-chart-plot')).toBe(
            'relative grid h-64 w-full place-items-center',
        );
    });
});

describe('with fill', () => {
    it('sizes the bar charts by their root', () => {
        expectTokens(classOf(draw(<BarChart {...BAR} fill />)), [...BOX, 'w-full']);
        const stacked = draw(<StackedBarChart {...STACKED} fill />);
        expectTokens(classOf(stacked), [...BOX, 'w-full']);
        // The plot inside is the root's height, with the floor of its own a root without a
        // definite height does not give it.
        expectTokens(classOf(stacked, 'stacked-bar-chart-plot'), BOX);
    });

    it('keeps fill off the root as an attribute', () => {
        // React drops a boolean attribute a `div` does not know, so a leaked `true` would leave no
        // trace; a string stands in for it here, which React would write out.
        const fill = 'leaked' as unknown as boolean;
        for (const chart of [
            <BarChart key="BarChart" {...BAR} fill={fill} />,
            <StackedBarChart key="StackedBarChart" {...STACKED} fill={fill} />,
            <LineChart key="LineChart" {...LINE} fill={fill} />,
            <ComboChart key="ComboChart" {...COMBO} fill={fill} />,
            <ScatterChart key="ScatterChart" {...SCATTER} fill={fill} />,
        ]) {
            expect(draw(chart).querySelector('[fill="leaked"]')).toBeNull();
        }
    });

    it('makes the root a column and sizes the plot, the legend kept', () => {
        const line = draw(<LineChart {...LINE} fill />);
        expectTokens(classOf(line), ['w-full', ...ROOT]);
        expectTokens(classOf(line, 'line-chart-plot'), PLOT, ['h-64', 'min-h-40']);
        expect(line.querySelector('[data-slot="line-chart-legend"]')).not.toBeNull();

        const combo = draw(<ComboChart {...COMBO} fill />);
        expectTokens(classOf(combo), ['w-full', ...ROOT]);
        expectTokens(classOf(combo, 'combo-chart-plot'), PLOT, ['h-64', 'min-h-40']);

        const scatter = draw(<ScatterChart {...SCATTER} fill />);
        expectTokens(classOf(scatter), ['w-full', ...ROOT]);
        expectTokens(classOf(scatter, 'scatter-chart-plot'), PLOT, ['h-64', 'min-h-40']);
    });

    it('gives the empty, loading and error states the same box', () => {
        const empty = draw(<LineChart {...LINE} timestamps={[]} series={[]} fill />);
        expectTokens(classOf(empty, 'line-chart-plot'), BOX);
        expectTokens(
            classOf(draw(<ScatterChart {...SCATTER} loading fill />), 'scatter-chart-loading'),
            BOX,
        );
        expectTokens(
            classOf(
                draw(<ScatterChart {...SCATTER} error="No bills" fill />),
                'scatter-chart-error',
            ),
            BOX,
        );
        expectTokens(
            classOf(draw(<ScatterChart {...SCATTER} series={[]} fill />), 'scatter-chart-plot'),
            BOX,
        );
    });

    it('lets the table view take the rest of the box', () => {
        const scatter = draw(<ScatterChart {...SCATTER} table="toggle" fill />);
        const container = () => classOf(scatter, 'table-container').split(' ');
        expect(container()).not.toContain('flex-1');
        const radios = scatter.querySelectorAll('[data-slot="scatter-chart-head"] [role="radio"]');
        fireEvent.click(radios[radios.length - 1] as HTMLElement);
        expect(container()).toContain('flex-1');
        expect(container()).toContain('min-h-0');
    });

    it('gives way to a height in the class, each floor kept', () => {
        for (const className of [
            classOf(draw(<BarChart {...BAR} fill className="h-48" />)),
            classOf(draw(<StackedBarChart {...STACKED} fill className="h-48" />)),
            classOf(
                draw(<ScatterChart {...SCATTER} error="No bills" fill className="h-48" />),
                'scatter-chart-error',
            ),
        ]) {
            expectTokens(className, ['h-48', 'min-h-40'], ['h-64', 'h-full']);
        }
        for (const className of [
            classOf(draw(<LineChart {...LINE} fill className="h-48" />), 'line-chart-plot'),
            classOf(draw(<ComboChart {...COMBO} fill className="h-48" />), 'combo-chart-plot'),
            classOf(
                draw(<ScatterChart {...SCATTER} fill className="h-48" />),
                'scatter-chart-plot',
            ),
        ]) {
            expectTokens(className, ['h-48', 'min-h-24'], ['h-64', 'h-full']);
        }
    });
});

describe('minHeight, another floor under fill', () => {
    interface Fill {
        fill?: boolean;
        minHeight?: number;
        className?: string;
    }
    /** Every box `fill` gives a floor: the chart, the box's slot, and which floor. */
    const BOXES: [(props: Fill) => ReactElement, string | undefined, 'box' | 'plot'][] = [
        [(p) => <BarChart {...BAR} {...p} />, undefined, 'box'],
        [(p) => <StackedBarChart {...STACKED} {...p} />, undefined, 'box'],
        [(p) => <LineChart {...LINE} {...p} />, undefined, 'box'],
        [(p) => <LineChart {...LINE} {...p} />, 'line-chart-plot', 'plot'],
        [
            (p) => <LineChart {...LINE} timestamps={[]} series={[]} {...p} />,
            'line-chart-plot',
            'box',
        ],
        [(p) => <ComboChart {...COMBO} {...p} />, undefined, 'box'],
        [(p) => <ComboChart {...COMBO} {...p} />, 'combo-chart-plot', 'plot'],
        [(p) => <ScatterChart {...SCATTER} {...p} />, undefined, 'box'],
        [(p) => <ScatterChart {...SCATTER} {...p} />, 'scatter-chart-plot', 'plot'],
        [(p) => <ScatterChart {...SCATTER} loading {...p} />, 'scatter-chart-loading', 'box'],
        [
            (p) => <ScatterChart {...SCATTER} error="No bills" {...p} />,
            'scatter-chart-error',
            'box',
        ],
        [(p) => <ScatterChart {...SCATTER} series={[]} {...p} />, 'scatter-chart-plot', 'box'],
    ];
    const boxOf = (container: HTMLElement, slot?: string) =>
        (slot === undefined
            ? container.firstElementChild
            : container.querySelector(`[data-slot="${slot}"]`)) as HTMLElement;

    it('puts the floor on every box, beside a height in the class', () => {
        for (const [chart, slot, part] of BOXES) {
            const box = boxOf(draw(chart({ fill: true, minHeight: 100, className: 'h-48' })), slot);
            expect(box.style.minHeight, slot).toBe(part === 'box' ? '100px' : '28px');
        }
        // The stacked bars' plot is a box in the root, as tall as it.
        const stacked = boxOf(draw(<StackedBarChart {...STACKED} fill minHeight={100} />));
        expect((stacked.firstElementChild as HTMLElement).style.minHeight).toBe('100px');
    });

    it('takes 0 as no floor and writes nothing for a value that is no length', () => {
        for (const [chart, slot] of BOXES) {
            const none = boxOf(draw(chart({ fill: true, minHeight: 0 })), slot);
            expect(none.style.minHeight, slot).toBe('0px');
            for (const minHeight of [undefined, Number.NaN, -20, Infinity]) {
                const kept = boxOf(draw(chart({ fill: true, minHeight })), slot);
                expect(kept.hasAttribute('style'), slot).toBe(false);
            }
        }
    });

    it('does nothing without fill, and is no attribute of the root', () => {
        for (const [chart, slot] of BOXES) {
            const box = boxOf(draw(chart({ minHeight: 100 })), slot);
            expect(box.hasAttribute('style'), slot).toBe(false);
            expect(box.hasAttribute('minheight'), slot).toBe(false);
        }
    });

    it('keeps a style of the caller on the root, whose own floor wins', () => {
        const root = boxOf(
            draw(
                <BarChart
                    {...BAR}
                    fill
                    minHeight={100}
                    style={{ minHeight: '4rem', width: '50%' }}
                />,
            ),
        );
        expect([root.style.minHeight, root.style.width]).toEqual(['4rem', '50%']);
        const plain = boxOf(draw(<BarChart {...BAR} style={{ width: '50%' }} />));
        expect(plain.getAttribute('style')).toBe('width: 50%;');
    });
});

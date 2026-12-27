import type { ChartData, ChartOptions } from 'chart.js';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ScatterChart, type ScatterChartProps, type ScatterSeries } from './ScatterChart';
import type { ScatterPlugin } from './scatterChartPlugins';

// As the line chart's suite does: `Chart` is replaced module-wide by a class that records what it
// is handed, and what is asserted is what the component HANDS to chart.js: the data, the options
// and what its plugin paints. The class has scales and a plot area, so the pointer, the readout's
// place and the redraws can be read; the plugin's drawing has its own suite.
type ScatterData = ChartData<'scatter', { x: number; y: number }[]>;
interface Recorded {
    type: string;
    data: ScatterData;
    options: ChartOptions<'scatter'>;
    plugins: ScatterPlugin[];
    destroys: number;
    draws: number;
    updates: number;
}
const { built } = vi.hoisted(() => ({ built: [] as Recorded[] }));
vi.mock('chart.js', async (importOriginal) => {
    const real = await importOriginal<typeof import('chart.js')>();
    class RecordingChart implements Recorded {
        static register = vi.fn();
        type: string;
        data: ScatterData;
        options: Recorded['options'];
        plugins: ScatterPlugin[];
        canvas: HTMLCanvasElement;
        destroys = 0;
        draws = 0;
        updates = 0;
        scales = {
            x: { getPixelForValue: (value: number) => value * 100 },
            y: { getPixelForValue: (value: number) => 300 - value },
        };
        chartArea = { left: 0, top: 0, right: 300, bottom: 300 };
        width = 300;
        constructor(
            canvas: HTMLCanvasElement,
            config: {
                type: string;
                data: ScatterData;
                options: Recorded['options'];
                plugins: ScatterPlugin[];
            },
        ) {
            this.canvas = canvas;
            this.type = config.type;
            this.data = config.data;
            this.options = config.options;
            this.plugins = config.plugins;
            built.push(this);
        }
        update(): void {
            this.updates += 1;
        }
        draw(): void {
            this.draws += 1;
        }
        destroy(): void {
            this.destroys += 1;
        }
    }
    return { ...real, Chart: RecordingChart };
});

function only(): Recorded {
    const alive = built.filter((chart) => chart.destroys === 0);
    if (alive.length !== 1) throw new Error(`expected one live chart, found ${alive.length}`);
    return alive[0]!;
}
const scatter = () => only().plugins[0]!.paint()!;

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

function draw(props: Partial<ScatterChartProps> = {}) {
    return render(
        <ScatterChart
            label="Bills against time on the bench"
            xLabel="Time on the bench"
            yLabel="Bill"
            series={SERIES}
            locale="en-GB"
            {...props}
        />,
    );
}
const plot = () => document.querySelector<HTMLElement>('[data-slot="scatter-chart-plot"]')!;
const status = () => document.querySelector('[data-slot="scatter-chart-status"]')!.textContent;
const press = (key: string, init: object = {}) => fireEvent.keyDown(plot(), { key, ...init });
const readout = () => document.querySelector<HTMLElement>('[data-slot="scatter-chart-readout"]');
/** A dialog's layer, listening in the document's capture phase as reka's and Radix's do. */
function withDialog(run: (heard: string[]) => void): void {
    const heard: string[] = [];
    const dialog = (event: KeyboardEvent) => {
        if (event.key === 'Escape' && !event.defaultPrevented) heard.push(event.key);
    };
    document.addEventListener('keydown', dialog, true);
    try {
        run(heard);
    } finally {
        document.removeEventListener('keydown', dialog, true);
    }
}
const escape = () => {
    act(() => {
        plot().dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
    });
};

beforeEach(() => {
    built.length = 0;
    for (const [name, value] of Object.entries(PALETTE)) root.style.setProperty(name, value);
});
afterEach(() => {
    cleanup();
    for (const name of Object.keys(PALETTE)) root.style.removeProperty(name);
});

describe('ScatterChart', () => {
    it('builds one scatter chart, finite points only, and draws every point itself', () => {
        render(
            <StrictMode>
                <ScatterChart label="Bills" xLabel="Time" yLabel="Bill" series={SERIES} />
            </StrictMode>,
        );
        expect(only().type).toBe('scatter');
        expect(only().data.datasets.map((set) => set.data)).toEqual([
            [
                { x: 2, y: 90 },
                { x: 1, y: 60 },
            ],
            [{ x: 1.5, y: 120 }],
        ]);
        expect(only().data.datasets.every((set) => set.pointRadius === 0)).toBe(true);
        expect(scatter().marks.map((mark) => [mark.shape, mark.colour, mark.radius])).toEqual([
            ['circle', '#010101', null],
            ['circle', '#010101', null],
            ['square', '#020202', null],
        ]);
        expect(scatter().ground).toBe('#ffffff');
        expect(scatter().ring).toBe('#0000aa');
        expect(scatter().active).toBeNull();
    });

    it('keeps the marks and the held point out of the options, and only repaints when the hold moves', () => {
        draw();
        expect(only().options.plugins).not.toHaveProperty('brixScatter');
        const before = only().options;
        const { draws, updates } = only();
        press('ArrowRight');
        press('ArrowRight');
        expect(scatter().active).toBe(0);
        expect(only().options).toBe(before);
        expect(only().updates).toBe(updates);
        expect(only().draws).toBe(draws + 2);
    });

    it('is one tab stop, an image named by its label and described by its summary', () => {
        draw();
        expect(plot().getAttribute('role')).toBe('img');
        expect(plot().getAttribute('tabindex')).toBe('0');
        expect(plot().getAttribute('aria-label')).toBe('Bills against time on the bench');
        const summary = document.getElementById(plot().getAttribute('aria-describedby')!);
        expect(summary?.textContent).toBe('Points: 3, series: 2');
    });

    it('walks the points by x, across the series, and says each in the status line', () => {
        draw();
        press('ArrowRight');
        expect(scatter().active).toBe(1);
        expect(status()).toBe('Job 2402, Tune-up: Time on the bench 1, Bill 60');
        expect(readout()!.textContent).toContain('Job 2402 · Tune-up');
        press('ArrowRight');
        expect(scatter().active).toBe(0);
        // ArrowDown goes to the next series and ArrowUp to the previous, as on the pie and the radar.
        press('ArrowDown');
        expect(scatter().active).toBe(2);
        expect(readout()!.textContent).toContain('Job 2417');
        press('ArrowDown');
        expect(scatter().active).toBe(2);
        press('ArrowUp');
        press('Home');
        expect(scatter().active).toBe(1);
    });

    it('arrives with ArrowUp on the last point, as a listbox does', () => {
        draw();
        press('ArrowUp');
        expect(scatter().active).toBe(2);
    });

    it('lets the point go with Escape, and the next Escape is the page’s', () => {
        draw();
        act(() => plot().focus());
        press('ArrowRight');
        const escape = () =>
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
        const first = escape();
        act(() => {
            plot().dispatchEvent(first);
        });
        expect(first.defaultPrevented).toBe(true);
        expect(scatter().active).toBeNull();
        expect(status()).toBe('');
        const second = escape();
        act(() => {
            plot().dispatchEvent(second);
        });
        expect(second.defaultPrevented).toBe(false);
    });

    it('lets a point the pointer holds go with Escape inside a dialog, and the next Escape is the dialog’s', () => {
        withDialog((heard) => {
            draw();
            act(() => plot().focus());
            fireEvent.pointerMove(plot(), { clientX: 150, clientY: 180 });
            expect(scatter().active).toBe(2);
            expect(status()).toBe('');
            escape();
            expect(heard).toEqual([]);
            expect(readout()).toBeNull();
            act(() => {
                window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
            });
            escape();
            expect(heard).toEqual(['Escape']);
        });
    });

    it('lets a stale hold go when the series change, so the dialog gets the Escape', () => {
        withDialog((heard) => {
            const view = draw();
            act(() => plot().focus());
            press('ArrowUp');
            expect(scatter().active).toBe(2);
            const again = (series: ScatterSeries[]) =>
                view.rerender(
                    <ScatterChart
                        label="Bills against time on the bench"
                        xLabel="Time on the bench"
                        yLabel="Bill"
                        series={series}
                        locale="en-GB"
                    />,
                );
            // A new array that still holds the point keeps the hold on it, wherever it now is.
            again([SERIES[1]!, SERIES[0]!]);
            expect(scatter().active).toBe(0);
            expect(readout()!.textContent).toContain('Job 2417');
            again([SERIES[0]!]);
            expect(scatter().active).toBeNull();
            expect(readout()).toBeNull();
            escape();
            expect(heard).toEqual(['Escape']);
        });
    });

    it('holds the point nearest the pointer, places the readout on the side with room, and lets it go', () => {
        draw();
        fireEvent.pointerMove(plot(), { clientX: 110, clientY: 230 });
        expect(scatter().active).toBe(1);
        expect(readout()!.style.left).toBe('115.6px');
        expect(readout()!.style.top).toBe('200px');
        fireEvent.pointerMove(plot(), { clientX: 210, clientY: 200 });
        expect(scatter().active).toBe(0);
        expect(readout()!.style.left).toBe('');
        expect(readout()!.style.right).toBe('115.6px');
        fireEvent.pointerLeave(plot());
        expect(scatter().active).toBeNull();
    });

    it('lets a point the keys hold go with the focus', () => {
        draw();
        act(() => plot().focus());
        press('ArrowRight');
        expect(scatter().active).toBe(1);
        act(() => plot().blur());
        expect(scatter().active).toBeNull();
    });

    it('fixes an axis to a given domain: a point outside it is not drawn, walked or listed', () => {
        draw({ xDomain: [0, 1.8] });
        expect(only().data.datasets.map((set) => set.data)).toEqual([
            [{ x: 1, y: 60 }],
            [{ x: 1.5, y: 120 }],
        ]);
        expect(scatter().marks).toHaveLength(2);
        press('ArrowRight');
        press('ArrowRight');
        expect(scatter().marks[scatter().active!]!.x).toBe(1);
        expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
        expect(only().options.scales!.x!.min).toBe(0);
    });

    it('leaves a key with a modifier, and Enter, to the page', () => {
        draw();
        press('ArrowRight', { altKey: true });
        press('Enter');
        expect(scatter().active).toBeNull();
    });

    it('hides a series from the legend, passing over it with the keys', () => {
        const onHiddenSeriesChange = vi.fn();
        draw({ onHiddenSeriesChange });
        const buttons = screen.getAllByRole('button');
        expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual([
            'true',
            'true',
        ]);
        fireEvent.click(buttons[0]!);
        expect(onHiddenSeriesChange).toHaveBeenCalledWith(['tune']);
        expect(only().data.datasets[0]!.hidden).toBe(true);
        expect(document.querySelector('[data-slot="scatter-chart-summary"]')!.textContent).toBe(
            'Points: 1, series: 1',
        );
        press('ArrowRight');
        expect(scatter().active).toBe(2);
    });

    it('draws bubbles sized by area with a size key, and reads the size out', () => {
        draw({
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
        const radii = scatter().marks.map((mark) => mark.radius);
        expect(radii[1]).toBe(20);
        expect(radii[0]).toBeCloseTo(10);
        const key = document.querySelector('[data-slot="scatter-chart-key"]')!;
        expect(key.textContent).toBe('Parts fitted1 · 4');
        expect(key.getAttribute('aria-hidden')).toBe('true');
        press('End');
        expect(status()).toBe('Tune-up: Time on the bench 2, Bill 80, Parts fitted 4');
        expect([...document.querySelectorAll('th')].map((cell) => cell.textContent)).toEqual([
            'Series',
            'Point',
            'Time on the bench',
            'Bill',
            'Parts fitted',
        ]);
    });

    it('lists every shown point in its hidden table, and draws it with the toggle', () => {
        draw({ table: 'toggle' });
        const rows = [...document.querySelectorAll('tbody tr')].map((row) => row.textContent);
        expect(rows).toEqual(['Tune-upJob 2401290', 'Tune-upJob 2402160', 'BrakesJob 24171.5120']);
        fireEvent.click(screen.getByRole('radio', { name: 'Table' }));
        expect(document.querySelector('[data-slot="scatter-chart-plot"]')).toBeNull();
    });

    it('draws its loading, error and empty states', () => {
        draw({ loading: true });
        expect(
            document.querySelector('[data-slot="scatter-chart"]')!.getAttribute('aria-busy'),
        ).toBe('true');
        cleanup();
        draw({ error: 'The bills could not be loaded', onRetry: () => {} });
        expect(screen.getByRole('alert').textContent).toBe(
            'The bills could not be loadedTry again',
        );
        cleanup();
        draw({ error: 'The bills could not be loaded' });
        expect(screen.getByRole('alert').textContent).toBe('The bills could not be loaded');
        cleanup();
        draw({ series: [{ id: 'tune', label: 'Tune-up', points: [] }] });
        expect(document.body.textContent).toContain('No data');
    });

    it('renders its box under a server, with no canvas', () => {
        const html = renderToString(
            <ScatterChart label="Bills" xLabel="Time" yLabel="Bill" series={SERIES} />,
        );
        expect(html).toContain('data-slot="scatter-chart-plot"');
    });
});

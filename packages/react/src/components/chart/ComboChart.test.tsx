import type { ChartData, ChartOptions, ScriptableContext } from 'chart.js';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { type ComponentProps, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BAR_PLOT, COMBO_CHART_KEY, COMBO_CHART_READOUT_NOTE } from './chartClasses';
import { READOUT } from '../../lib/chartReadout';
import { ComboChart } from './ComboChart';
import { casingPlugin } from './lineChartPlugins';

// See BarChart.test.tsx: `Chart` is replaced by a recording class and what is handed to chart.js
// is asserted.
interface Recorded {
    type: string;
    data: ChartData<'bar'>;
    options: ChartOptions<'bar'>;
    plugins: unknown[];
    destroys: number;
}
const { built } = vi.hoisted(() => ({ built: [] as Recorded[] }));
vi.mock('chart.js', async (importOriginal) => {
    const real = await importOriginal<typeof import('chart.js')>();
    // What the readout asks: categories 100px apart in a plot from 40 to 340 (their centres at 90,
    // 190 and 290) on a 360px canvas.
    class RecordingChart implements Recorded {
        static register = vi.fn();
        chartArea = { left: 40, right: 340, top: 10, bottom: 210 };
        width = 360;
        scales = {
            x: {
                getValueForPixel: (pixel: number) => (pixel - 90) / 100,
                getPixelForValue: (value: number) => 90 + 100 * value,
            },
        };
        isDatasetVisible(): boolean {
            return true;
        }
        getDatasetMeta() {
            return { data: [] };
        }
        canvas: HTMLCanvasElement;
        type: string;
        data: ChartData<'bar'>;
        options: ChartOptions<'bar'>;
        plugins: unknown[];
        destroys = 0;
        constructor(
            canvas: HTMLCanvasElement,
            config: {
                type: string;
                data: ChartData<'bar'>;
                options: ChartOptions<'bar'>;
                plugins?: unknown[];
            },
        ) {
            this.canvas = canvas;
            this.type = config.type;
            this.data = config.data;
            this.options = config.options;
            this.plugins = config.plugins ?? [];
            built.push(this);
        }
        update(): void {}
        destroy(): void {
            this.destroys += 1;
        }
    }
    return { ...real, Chart: RecordingChart };
});

const root = document.documentElement;
const PALETTE = {
    '--card': '#ffffff',
    '--popover': '#fefefe',
    '--border': '#dddddd',
    '--muted-foreground': '#666666',
    '--series-1': '#010101',
    '--series-2': '#020202',
    '--series-3': '#030303',
    '--series-4': '#040404',
    '--series-5': '#050505',
};

function only(): Recorded {
    const alive = built.filter((chart) => chart.destroys === 0);
    if (alive.length !== 1) throw new Error(`expected one live chart, found ${alive.length}`);
    return alive[0]!;
}
type Dataset = Record<string, unknown> & { data: (number | null)[] };
const datasets = () => only().data.datasets as unknown as Dataset[];
const options = () => only().options;

/** Three months of a workshop: repairs and parts as bars, service plans as a line. */
const MONTHS = {
    label: 'Revenue by month',
    labels: ['October', 'November', 'December'],
    bars: [
        { id: 'repairs', label: 'Repairs', values: [9200, -400, 7600] },
        { id: 'parts', label: 'Parts', values: [3100, 2800, 1900] },
    ],
    lines: [{ id: 'plans', label: 'Service plans', values: [3600, null, 3850] }],
    incomplete: [2],
};

type Props = Partial<ComponentProps<typeof ComboChart>>;
const draw = (props: Props = {}) => render(<ComboChart {...MONTHS} {...props} />);
const plot = (container: HTMLElement) =>
    container.querySelector<HTMLElement>('[data-slot="combo-chart-plot"]')!;
const status = (container: HTMLElement) =>
    container.querySelector('[data-slot="combo-chart-status"]')!.textContent;
const panel = (container: HTMLElement) =>
    container.querySelector('[data-slot="combo-chart-readout"]');

function press(container: HTMLElement, key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    act(() => {
        plot(container).dispatchEvent(event);
    });
    return event;
}
function point(
    container: HTMLElement,
    type: 'pointerMove' | 'pointerLeave' | 'pointerDown',
    column: number,
    pointerType = 'mouse',
) {
    act(() => {
        fireEvent[type](plot(container), { clientX: 90 + 100 * column, clientY: 100, pointerType });
    });
}

beforeEach(() => {
    for (const [name, value] of Object.entries(PALETTE)) root.style.setProperty(name, value);
});
afterEach(() => {
    cleanup();
    built.splice(0);
    root.removeAttribute('style');
    vi.restoreAllMocks();
});

describe('ComboChart', () => {
    it('draws the bars side by side under the lines, in the series roles bars first', () => {
        draw();
        const [repairs, parts, plans] = datasets();

        expect(only().type).toBe('bar');
        expect(repairs).toMatchObject({ type: 'bar', order: 1, borderColor: '#010101' });
        expect(parts).toMatchObject({ type: 'bar', order: 1, borderColor: '#020202' });
        expect(plans).toMatchObject({ type: 'line', order: 0, borderColor: '#030303' });
        expect(datasets().some((dataset) => 'stack' in dataset)).toBe(false);
        expect(options().scales?.x).not.toHaveProperty('stacked');
        expect(repairs).toMatchObject({ maxBarThickness: 28 });
    });

    it('builds one chart under StrictMode', () => {
        render(
            <StrictMode>
                <ComboChart {...MONTHS} />
            </StrictMode>,
        );
        expect(() => only()).not.toThrow();
    });

    it('takes a role a series names, and refuses a sixth series with none', () => {
        draw({ lines: [{ ...MONTHS.lines[0]!, role: '--series-5' }] });
        expect(datasets()[2]).toMatchObject({ borderColor: '#050505' });
        cleanup();

        vi.spyOn(console, 'error').mockImplementation(() => {});
        const six = Array.from({ length: 6 }, (_, i) => ({
            id: `s${i}`,
            label: `S${i}`,
            values: [1],
        }));
        expect(() => render(<ComboChart label="x" labels={['a']} bars={six} />)).toThrow(
            /series 6 names no role/,
        );
    });

    it('draws an incomplete category as a tint inside a closed edge, and ignores an index outside', () => {
        draw({ incomplete: [2, 7, -1, 0.5] });
        const [repairs] = datasets();

        expect(repairs!.backgroundColor).toEqual(['#010101', '#010101', 'rgba(1, 1, 1, 0.1)']);
        expect(repairs!.borderWidth).toEqual([0, 0, 1.5]);
        const at = (dataIndex: number, raw: number) =>
            ({ dataIndex, raw }) as unknown as ScriptableContext<'bar'>;
        const skipped = repairs!.borderSkipped as (context: ScriptableContext<'bar'>) => unknown;
        const radius = repairs!.borderRadius as (context: ScriptableContext<'bar'>) => unknown;
        expect(skipped(at(2, 7600))).toBe(false);
        expect(skipped(at(0, 9200))).toBe('start');
        expect(radius(at(0, 9200))).toBe(5);
        expect(radius(at(2, 7600))).toEqual({
            topLeft: 5,
            topRight: 5,
            bottomLeft: 0,
            bottomRight: 0,
        });
        expect(datasets()[2]).toMatchObject({ borderColor: '#030303', borderWidth: 2 });
    });

    it('rounds an incomplete bar below zero at its bottom, and keeps zero on the value axis', () => {
        draw({ incomplete: [1] });
        const radius = datasets()[0]!.borderRadius as (context: unknown) => unknown;

        expect(radius({ dataIndex: 1, raw: -400 })).toEqual({
            topLeft: 0,
            topRight: 0,
            bottomLeft: 5,
            bottomRight: 5,
        });
        expect(options().scales?.y).toMatchObject({
            beginAtZero: true,
            grid: { color: '#dddddd' },
        });
        cleanup();
        built.splice(0);
        draw({ yDomain: [-1000, 12000] });
        expect(options().scales?.y).toMatchObject({ min: -1000, max: 12000 });
        expect(options().scales?.y).not.toHaveProperty('beginAtZero');
    });

    it('breaks a line at a null, never bridged, with a ringed point at every value', () => {
        draw();
        const plans = datasets()[2]!;

        expect(plans.data).toEqual([3600, null, 3850]);
        expect(plans).toMatchObject({
            spanGaps: false,
            pointRadius: [3.5, 3.5, 3.5],
            pointBackgroundColor: '#030303',
            pointBorderColor: '#ffffff',
            pointBorderWidth: 2,
        });
    });

    it('cases every line in the ground, and lets chart.js read no event', () => {
        draw();

        expect(only().plugins).toEqual([casingPlugin]);
        expect(options()).toMatchObject({
            animation: false,
            events: [],
            plugins: {
                legend: { display: false },
                tooltip: { enabled: false },
                brixCasing: { color: '#ffffff' },
            },
            scales: { x: { ticks: { maxRotation: 0, autoSkip: true } } },
        });
    });

    it('describes every category with every series, bars first, and the incomplete one in words', () => {
        const { container } = draw({ locale: 'en', hiddenSeries: ['parts'] });
        const described = plot(container).getAttribute('aria-describedby')!;

        expect(plot(container).getAttribute('role')).toBe('img');
        expect(plot(container).getAttribute('aria-label')).toBe('Revenue by month');
        expect(document.getElementById(described)!.textContent).toBe(
            'October: Repairs 9,200, Parts 3,100, Service plans 3,600; ' +
                'November: Repairs -400, Parts 2,800, Service plans –; ' +
                'December (incomplete): Repairs 7,600, Parts 1,900, Service plans 3,850',
        );
        cleanup();
        const summary = draw({ summary: 'A good year' });
        expect(summary.container.querySelector('.sr-only')!.textContent).toBe('A good year');
    });

    describe('the readout', () => {
        it('reads a whole category: its note, a row per shown series with its mark, a dash for none', () => {
            const { container } = draw({
                locale: 'en',
                hiddenSeries: ['parts'],
                valueSuffix: ' €',
            });
            point(container, 'pointerMove', 2);
            const shown = panel(container)!;

            expect(shown.getAttribute('aria-hidden')).toBe('true');
            expect(shown.className).toBe(READOUT);
            expect(shown.querySelector('[data-slot="combo-chart-readout-note"]')!.className).toBe(
                COMBO_CHART_READOUT_NOTE,
            );
            expect(shown.textContent).toContain('December');
            expect(shown.textContent).toContain('Incomplete');
            const rows = [...shown.querySelectorAll('[data-mark]')];
            expect(rows.map((row) => row.getAttribute('data-mark'))).toEqual([
                'incomplete',
                'line',
            ]);
            expect(rows.map((row) => row.textContent)).toEqual([
                'Repairs7,600 €',
                'Service plans3,850 €',
            ]);
            expect(shown.getAttribute('style')).toContain('right: 92px');

            point(container, 'pointerMove', 1);
            expect(container.querySelector('[data-slot="combo-chart-readout-note"]')).toBeNull();
            expect(
                [...container.querySelectorAll('[data-mark]')].map((row) => row.textContent),
            ).toEqual(['Repairs-400 €', 'Service plans–']);
            expect(datasets()[2]!.pointRadius).toEqual([3.5, 4, 3.5]);
            point(container, 'pointerLeave', 1);
            expect(panel(container)).toBeNull();
            expect(status(container)).toBe('');
        });

        it('shows a tapped readout until a press outside the plot', () => {
            const { container } = draw();
            point(container, 'pointerDown', 0, 'touch');
            expect(panel(container)).not.toBeNull();

            act(() => {
                document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            });
            expect(panel(container)).toBeNull();
        });
    });

    describe('the keyboard', () => {
        it('is one tab stop with the plot ring, a category per arrow, clamped, and says it', () => {
            const { container } = draw({ locale: 'en' });
            expect(plot(container).getAttribute('tabindex')).toBe('0');
            const classes = plot(container).className.split(' ');
            for (const token of BAR_PLOT.replace('h-full ', 'h-64 ').split(' ')) {
                expect(classes).toContain(token);
            }

            expect(press(container, 'ArrowRight').defaultPrevented).toBe(true);
            expect(status(container)).toBe(
                'October: Repairs 9,200, Parts 3,100, Service plans 3,600',
            );
            press(container, 'ArrowLeft');
            expect(status(container)).toMatch(/^October:/);
            press(container, 'End');
            expect(status(container)).toBe(
                'December (incomplete): Repairs 7,600, Parts 1,900, Service plans 3,850',
            );
            press(container, 'ArrowRight');
            expect(status(container)).toMatch(/^December/);
            press(container, 'Home');
            expect(status(container)).toMatch(/^October:/);
        });

        it('goes to the last category on ArrowLeft and End from nothing read', () => {
            for (const key of ['ArrowLeft', 'End']) {
                const { container } = draw();
                press(container, key);
                expect(status(container)).toMatch(/^December/);
                cleanup();
                built.splice(0);
            }
        });

        it('leaves an arrow, Home or End with Alt, Ctrl or Meta to the browser', () => {
            const { container } = draw();
            for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
                expect(press(container, 'ArrowRight', init).defaultPrevented).toBe(false);
            }
            expect(status(container)).toBe('');
        });

        it('leaves every key to the page when there is no category to move to', () => {
            const { container } = draw({ labels: [], bars: [], lines: [] });
            for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
                expect(press(container, key).defaultPrevented).toBe(false);
            }
            expect(status(container)).toBe('');
        });

        it('says only the shown series, and lets a readout the keys set go with the focus', () => {
            const { container } = draw({ locale: 'en', hiddenSeries: ['repairs'] });
            press(container, 'Home');
            expect(status(container)).toBe('October: Parts 3,100, Service plans 3,600');

            fireEvent.blur(plot(container));
            expect(status(container)).toBe('');
            expect(panel(container)).toBeNull();
        });

        it('hides the Escape that hides the readout from a dialog around the chart, and no other', () => {
            const { container } = draw();
            const heard: string[] = [];
            const dialog = (event: KeyboardEvent) => {
                if (event.key === 'Escape' && !event.defaultPrevented) heard.push(event.key);
            };
            document.addEventListener('keydown', dialog, true);
            fireEvent.focus(plot(container));
            // With nothing read the Escape is the dialog's.
            press(container, 'Escape');
            expect(heard).toEqual(['Escape']);

            press(container, 'Home');
            press(container, 'Escape');
            expect(heard).toEqual(['Escape']);
            expect(panel(container)).toBeNull();
            act(() => {
                plot(container).dispatchEvent(
                    new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }),
                );
            });
            press(container, 'Escape');
            expect(heard).toEqual(['Escape', 'Escape']);
            document.removeEventListener('keydown', dialog, true);
        });
    });

    describe('the legend', () => {
        it('toggles every series, bars with a square and lines with a glyph, and asks for the list', () => {
            const change = vi.fn();
            const { container } = draw({ onHiddenSeriesChange: change });
            const buttons = () => [
                ...container.querySelectorAll<HTMLElement>('[data-slot="combo-chart-series"]'),
            ];
            expect(
                container
                    .querySelector('[data-slot="combo-chart-legend"]')!
                    .getAttribute('aria-label'),
            ).toBe('Series');
            expect(buttons().map((button) => button.textContent)).toEqual([
                'Repairs',
                'Parts',
                'Service plans',
            ]);
            expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual([
                'true',
                'true',
                'true',
            ]);
            expect(buttons()[0]!.querySelector('svg')).toBeNull();
            expect(buttons()[2]!.querySelector('svg line')).not.toBeNull();

            fireEvent.click(buttons()[1]!);
            expect(change).toHaveBeenCalledWith(['parts']);
            expect(buttons()[1]!.getAttribute('aria-pressed')).toBe('false');
            expect(buttons()[1]!.querySelector('circle')).not.toBeNull();
            expect(datasets()[1]).toMatchObject({ hidden: true });
            cleanup();
            built.splice(0);

            const held = vi.fn();
            const controlled = draw({ hiddenSeries: ['plans'], onHiddenSeriesChange: held });
            fireEvent.click(
                controlled.container.querySelectorAll('[data-slot="combo-chart-series"]')[2]!,
            );
            expect(held).toHaveBeenCalledWith([]);
            // A controlled list waits for its parent.
            expect(datasets()[2]).toMatchObject({ hidden: true });
        });

        it('starts from defaultHiddenSeries uncontrolled, and toggles from there', () => {
            const change = vi.fn();
            const { container } = draw({
                defaultHiddenSeries: ['parts'],
                onHiddenSeriesChange: change,
            });
            const buttons = () => [
                ...container.querySelectorAll<HTMLElement>('[data-slot="combo-chart-series"]'),
            ];
            expect(buttons().map((button) => button.getAttribute('aria-pressed'))).toEqual([
                'true',
                'false',
                'true',
            ]);
            expect(datasets()[1]).toMatchObject({ hidden: true });

            fireEvent.click(buttons()[2]!);
            expect(change).toHaveBeenLastCalledWith(['parts', 'plans']);
            expect(buttons()[2]!.getAttribute('aria-pressed')).toBe('false');
            expect(datasets()[2]).toMatchObject({ hidden: true });

            fireEvent.click(buttons()[1]!);
            expect(change).toHaveBeenLastCalledWith(['plans']);
            expect(buttons()[1]!.getAttribute('aria-pressed')).toBe('true');
            expect(datasets()[1]).toMatchObject({ hidden: false });
        });

        it('keys the incomplete bar only while a drawn category is incomplete and a bar is shown', () => {
            const key = (props: Props) => {
                const found = draw(props).container.querySelector('[data-slot="combo-chart-key"]');
                const result = found
                    ? {
                          className: found.className,
                          text: found.textContent,
                          style: found.querySelector('span')!.getAttribute('style'),
                      }
                    : null;
                cleanup();
                built.splice(0);
                return result;
            };
            const drawn = key({})!;
            expect(drawn.className).toBe(COMBO_CHART_KEY);
            expect(drawn.text).toBe('Incomplete');
            expect(drawn.style).toContain('--series-1');

            expect(key({ incomplete: [] })).toBeNull();
            expect(key({ incomplete: [9] })).toBeNull();
            expect(key({ hiddenSeries: ['repairs', 'parts'] })).toBeNull();
            expect(key({ hiddenSeries: ['repairs'] })!.style).toContain('--series-2');
            const { container } = draw({ legend: false });
            expect(container.querySelector('[data-slot="combo-chart-legend"]')).toBeNull();
        });
    });
});

import type { ChartData, ChartOptions, ScriptableContext } from 'chart.js';
import { mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { nextTick } from 'vue';
import { Bar as BarStub } from 'vue-chartjs';
import { BAR_PLOT, COMBO_CHART_KEY, COMBO_CHART_READOUT_NOTE } from './chartClasses';
import { READOUT } from '../../lib/chartReadout';
import ComboChart from './ComboChart.vue';
import { casingPlugin } from './lineChartPlugins';

/**
 * The live chart the stand-in exposes, as vue-chartjs's `Bar` does: categories 100px apart in a
 * plot from 40 to 340 (their centres at 90, 190 and 290) on a 360px canvas.
 */
const { makeChart } = vi.hoisted(() => {
    function makeChart(source: () => { labels?: unknown[]; datasets: unknown[] }) {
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
            isDatasetVisible: () => true,
            getDatasetMeta: () => ({ data: [] }),
        };
    }
    return { makeChart };
});

vi.mock('vue-chartjs', async () => {
    const { defineComponent } = await import('vue');
    return {
        Bar: defineComponent({
            name: 'BarStub',
            props: {
                data: { type: Object, required: true },
                options: { type: Object, default: undefined },
                plugins: { type: Array, default: () => [] },
            },
            setup(props, { expose }) {
                expose({
                    chart: makeChart(
                        () => props.data as { labels?: unknown[]; datasets: unknown[] },
                    ),
                });
            },
            template: '<canvas />',
        }),
    };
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

type Dataset = Record<string, unknown> & { data: (number | null)[] };
const datasets = (wrapper: ReturnType<typeof mount>) =>
    (wrapper.findComponent(BarStub).props('data') as ChartData<'bar'>)
        .datasets as unknown as Dataset[];
const options = (wrapper: ReturnType<typeof mount>) =>
    wrapper.findComponent(BarStub).props('options') as ChartOptions<'bar'>;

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

const mounted: ReturnType<typeof mount>[] = [];
function draw(props: Record<string, unknown> = {}, attachTo?: HTMLElement) {
    const wrapper = mount(ComboChart, {
        props: { ...MONTHS, ...props } as InstanceType<typeof ComboChart>['$props'],
        attachTo,
    });
    mounted.push(wrapper);
    return wrapper;
}
const plot = (wrapper: ReturnType<typeof mount>) =>
    wrapper.get('[data-slot="combo-chart-plot"]').element as HTMLElement;
const status = (wrapper: ReturnType<typeof mount>) =>
    wrapper.get('[data-slot="combo-chart-status"]').text();

async function press(wrapper: ReturnType<typeof mount>, key: string, init: KeyboardEventInit = {}) {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    plot(wrapper).dispatchEvent(event);
    await nextTick();
    return event;
}
async function point(
    wrapper: ReturnType<typeof mount>,
    type: string,
    column: number,
    pointerType = 'mouse',
) {
    plot(wrapper).dispatchEvent(
        new PointerEvent(type, {
            bubbles: true,
            clientX: 90 + 100 * column,
            clientY: 100,
            pointerType,
        }),
    );
    await nextTick();
}

beforeEach(() => {
    for (const [name, value] of Object.entries(PALETTE)) root.style.setProperty(name, value);
});
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    root.removeAttribute('style');
    vi.restoreAllMocks();
});

describe('ComboChart', () => {
    it('draws the bars side by side under the lines, in the series roles bars first', () => {
        const wrapper = draw();
        const [repairs, parts, plans] = datasets(wrapper);

        expect(repairs).toMatchObject({ type: 'bar', order: 1, borderColor: '#010101' });
        expect(parts).toMatchObject({ type: 'bar', order: 1, borderColor: '#020202' });
        expect(plans).toMatchObject({ type: 'line', order: 0, borderColor: '#030303' });
        // Grouped, never stacked.
        expect(datasets(wrapper).some((dataset) => 'stack' in dataset)).toBe(false);
        expect(options(wrapper).scales?.x).not.toHaveProperty('stacked');
        expect(repairs).toMatchObject({ maxBarThickness: 28 });
    });

    it('takes a role a series names, and refuses a sixth series with none', () => {
        const wrapper = draw({ lines: [{ ...MONTHS.lines[0], role: '--series-5' }] });
        expect(datasets(wrapper)[2]).toMatchObject({ borderColor: '#050505' });

        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const six = Array.from({ length: 6 }, (_, i) => ({
            id: `s${i}`,
            label: `S${i}`,
            values: [1],
        }));
        expect(() =>
            mount(ComboChart, { props: { label: 'x', labels: ['a'], bars: six } }),
        ).toThrow(/series 6 names no role/);
    });

    it('draws an incomplete category as a tint inside a closed edge, and ignores an index outside', () => {
        const wrapper = draw({ incomplete: [2, 7, -1, 0.5] });
        const [repairs] = datasets(wrapper);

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
        // A line is drawn as it is.
        expect(datasets(wrapper)[2]).toMatchObject({ borderColor: '#030303', borderWidth: 2 });
    });

    it('rounds an incomplete bar below zero at its bottom, and keeps zero on the value axis', () => {
        const wrapper = draw({ incomplete: [1] });
        const radius = datasets(wrapper)[0]!.borderRadius as (context: unknown) => unknown;

        expect(radius({ dataIndex: 1, raw: -400 })).toEqual({
            topLeft: 0,
            topRight: 0,
            bottomLeft: 5,
            bottomRight: 5,
        });
        expect(options(wrapper).scales?.y).toMatchObject({ beginAtZero: true });
        expect(options(wrapper).scales?.y).toMatchObject({ grid: { color: '#dddddd' } });
        const domain = draw({ yDomain: [-1000, 12000] });
        expect(options(domain).scales?.y).toMatchObject({ min: -1000, max: 12000 });
        expect(options(domain).scales?.y).not.toHaveProperty('beginAtZero');
    });

    it('breaks a line at a null, never bridged, with a ringed point at every value', () => {
        const wrapper = draw();
        const plans = datasets(wrapper)[2]!;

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
        const wrapper = draw();

        expect(wrapper.findComponent(BarStub).props('plugins')).toEqual([casingPlugin]);
        expect(options(wrapper)).toMatchObject({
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
        const wrapper = draw({ locale: 'en', hiddenSeries: ['parts'] });
        const described = plot(wrapper).getAttribute('aria-describedby')!;

        expect(plot(wrapper).getAttribute('role')).toBe('img');
        expect(plot(wrapper).getAttribute('aria-label')).toBe('Revenue by month');
        expect(wrapper.get(`[id="${described}"]`).text()).toBe(
            'October: Repairs 9,200, Parts 3,100, Service plans 3,600; ' +
                'November: Repairs -400, Parts 2,800, Service plans –; ' +
                'December (incomplete): Repairs 7,600, Parts 1,900, Service plans 3,850',
        );
        const summary = draw({ summary: 'A good year' });
        expect(summary.get('.sr-only').text()).toBe('A good year');
    });

    describe('the readout', () => {
        it('reads a whole category: its note, a row per shown series with its mark, a dash for none', async () => {
            const wrapper = draw({ locale: 'en', hiddenSeries: ['parts'], valueSuffix: ' €' });
            await point(wrapper, 'pointermove', 2);
            const panel = wrapper.get('[data-slot="combo-chart-readout"]');

            expect(panel.attributes('aria-hidden')).toBe('true');
            expect(panel.classes()).toEqual(READOUT.split(' '));
            expect(panel.get('[data-slot="combo-chart-readout-note"]').classes()).toEqual(
                COMBO_CHART_READOUT_NOTE.split(' '),
            );
            expect(panel.text()).toContain('December');
            expect(panel.text()).toContain('Incomplete');
            const rows = panel.findAll('[data-mark]');
            expect(rows.map((row) => row.attributes('data-mark'))).toEqual(['incomplete', 'line']);
            expect(rows.map((row) => row.text())).toEqual([
                'Repairs7,600 €',
                'Service plans3,850 €',
            ]);
            // Beside the column, on the side with more room.
            expect(panel.attributes('style')).toContain('right: 92px');

            await point(wrapper, 'pointermove', 1);
            expect(wrapper.find('[data-slot="combo-chart-readout-note"]').exists()).toBe(false);
            expect(wrapper.findAll('[data-mark]').map((row) => row.text())).toEqual([
                'Repairs-400 €',
                'Service plans–',
            ]);
            // The point of the read category grows to 4px.
            expect(datasets(wrapper)[2]!.pointRadius).toEqual([3.5, 4, 3.5]);
            await point(wrapper, 'pointerleave', 1);
            expect(wrapper.find('[data-slot="combo-chart-readout"]').exists()).toBe(false);
            // The pointer says nothing.
            expect(status(wrapper)).toBe('');
        });

        it('shows a tapped readout until a press outside the plot', async () => {
            const wrapper = draw();
            await point(wrapper, 'pointerdown', 0, 'touch');
            expect(wrapper.find('[data-slot="combo-chart-readout"]').exists()).toBe(true);

            document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
            await nextTick();
            expect(wrapper.find('[data-slot="combo-chart-readout"]').exists()).toBe(false);
        });
    });

    describe('the keyboard', () => {
        it('is one tab stop with the plot ring, a category per arrow, clamped, and says it', async () => {
            const wrapper = draw({ locale: 'en' });
            expect(plot(wrapper).getAttribute('tabindex')).toBe('0');
            // BAR_PLOT's box and ring, at the plot's own height.
            const classes = plot(wrapper).className.split(' ');
            for (const token of BAR_PLOT.replace('h-full ', 'h-64 ').split(' ')) {
                expect(classes).toContain(token);
            }

            expect((await press(wrapper, 'ArrowRight')).defaultPrevented).toBe(true);
            expect(status(wrapper)).toBe(
                'October: Repairs 9,200, Parts 3,100, Service plans 3,600',
            );
            await press(wrapper, 'ArrowLeft');
            expect(status(wrapper)).toMatch(/^October:/);
            await press(wrapper, 'End');
            expect(status(wrapper)).toBe(
                'December (incomplete): Repairs 7,600, Parts 1,900, Service plans 3,850',
            );
            await press(wrapper, 'ArrowRight');
            expect(status(wrapper)).toMatch(/^December/);
            await press(wrapper, 'Home');
            expect(status(wrapper)).toMatch(/^October:/);
        });

        it('goes to the last category on ArrowLeft and End from nothing read', async () => {
            for (const key of ['ArrowLeft', 'End']) {
                const wrapper = draw();
                await press(wrapper, key);
                expect(status(wrapper)).toMatch(/^December/);
            }
        });

        it('leaves an arrow, Home or End with Alt, Ctrl or Meta to the browser', async () => {
            const wrapper = draw();
            for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
                expect((await press(wrapper, 'ArrowRight', init)).defaultPrevented).toBe(false);
            }
            expect(status(wrapper)).toBe('');
        });

        it('leaves every key to the page when there is no category to move to', async () => {
            const wrapper = draw({ labels: [], bars: [], lines: [] });
            for (const key of ['ArrowRight', 'ArrowLeft', 'Home', 'End']) {
                expect((await press(wrapper, key)).defaultPrevented).toBe(false);
            }
            expect(status(wrapper)).toBe('');
        });

        it('says only the shown series, and lets a readout the keys set go with the focus', async () => {
            const wrapper = draw({ locale: 'en', hiddenSeries: ['repairs'] });
            await press(wrapper, 'Home');
            expect(status(wrapper)).toBe('October: Parts 3,100, Service plans 3,600');

            plot(wrapper).dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
            await nextTick();
            expect(status(wrapper)).toBe('');
            expect(wrapper.find('[data-slot="combo-chart-readout"]').exists()).toBe(false);
        });

        it('hides the Escape that hides the readout from a dialog around the chart, and no other', async () => {
            const wrapper = draw({}, document.body);
            const heard: string[] = [];
            const dialog = (event: KeyboardEvent) => {
                if (event.key === 'Escape' && !event.defaultPrevented) heard.push(event.key);
            };
            document.addEventListener('keydown', dialog, true);
            plot(wrapper).focus();
            plot(wrapper).dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
            await nextTick();
            // With nothing read the Escape is the dialog's.
            await press(wrapper, 'Escape');
            expect(heard).toEqual(['Escape']);

            await press(wrapper, 'Home');
            await press(wrapper, 'Escape');
            expect(heard).toEqual(['Escape']);
            expect(wrapper.find('[data-slot="combo-chart-readout"]').exists()).toBe(false);
            plot(wrapper).dispatchEvent(
                new KeyboardEvent('keyup', { key: 'Escape', bubbles: true }),
            );
            await press(wrapper, 'Escape');
            expect(heard).toEqual(['Escape', 'Escape']);
            document.removeEventListener('keydown', dialog, true);
        });
    });

    describe('the legend', () => {
        it('toggles every series, bars with a square and lines with a glyph, and asks for the list', async () => {
            const wrapper = draw();
            const buttons = wrapper.findAll('[data-slot="combo-chart-series"]');
            expect(wrapper.get('[data-slot="combo-chart-legend"]').attributes('aria-label')).toBe(
                'Series',
            );
            expect(buttons.map((button) => button.text())).toEqual([
                'Repairs',
                'Parts',
                'Service plans',
            ]);
            expect(buttons.map((button) => button.attributes('aria-pressed'))).toEqual([
                'true',
                'true',
                'true',
            ]);
            expect(buttons[0]!.find('svg').exists()).toBe(false);
            expect(buttons[2]!.find('svg line').exists()).toBe(true);

            await buttons[1]!.trigger('click');
            expect(wrapper.emitted('update:hiddenSeries')).toEqual([[['parts']]]);
            expect(buttons[1]!.attributes('aria-pressed')).toBe('false');
            expect(buttons[1]!.find('circle').exists()).toBe(true);
            expect(datasets(wrapper)[1]).toMatchObject({ hidden: true });

            const held = draw({ hiddenSeries: ['plans'] });
            await held.findAll('[data-slot="combo-chart-series"]')[2]!.trigger('click');
            expect(held.emitted('update:hiddenSeries')).toEqual([[[]]]);
            // A controlled list waits for its parent.
            expect(datasets(held)[2]).toMatchObject({ hidden: true });
        });

        it('keys the incomplete bar only while a drawn category is incomplete and a bar is shown', () => {
            const key = draw().get('[data-slot="combo-chart-key"]');
            expect(key.classes()).toEqual(COMBO_CHART_KEY.split(' '));
            expect(key.text()).toBe('Incomplete');
            expect(key.get('span').attributes('style')).toContain('--series-1');

            expect(draw({ incomplete: [] }).find('[data-slot="combo-chart-key"]').exists()).toBe(
                false,
            );
            expect(
                draw({ incomplete: [9] })
                    .find('[data-slot="combo-chart-key"]')
                    .exists(),
            ).toBe(false);
            const lineOnly = draw({ hiddenSeries: ['repairs', 'parts'] });
            expect(lineOnly.find('[data-slot="combo-chart-key"]').exists()).toBe(false);
            const second = draw({ hiddenSeries: ['repairs'] }).get(
                '[data-slot="combo-chart-key"] span',
            );
            expect(second.attributes('style')).toContain('--series-2');
            expect(draw({ legend: false }).find('[data-slot="combo-chart-legend"]').exists()).toBe(
                false,
            );
        });
    });
});

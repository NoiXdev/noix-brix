import { mount } from '@vue/test-utils';
import { h, nextTick } from 'vue';
import { describe, expect, it } from 'vitest';
import RadarChart from './RadarChart.vue';
import type { RadarAxis, RadarSeries } from './radarTypes';
import {
    RADAR_CASING,
    RADAR_CHART_LABEL_FOCUS,
    RADAR_CHART_READOUT_BOTTOM,
    RADAR_CHART_READOUT_TOP,
    RADAR_LINE,
    RADAR_POINT,
    RADAR_POINT_CROSS,
    RADAR_RING,
    RADAR_SPOKE,
    RADAR_SPOKE_ACTIVE,
} from './radarChartClasses';

const AXES: RadarAxis[] = [
    { id: 'brakes', label: 'Brakes', max: 5 },
    { id: 'gears', label: 'Gears', max: 5 },
    { id: 'wheels', label: 'Wheels', max: 5 },
    { id: 'frame', label: 'Frame', max: 5 },
    { id: 'lights', label: 'Lights', max: 5 },
    { id: 'tyres', label: 'Tyres', max: 5 },
];
const SERIES: RadarSeries[] = [
    { id: 'before', label: 'Before', values: [2, 3, 4, 5, 1, 2] },
    { id: 'after', label: 'After', values: [5, 4, 5, 5, 4, 5] },
];

const draw = (props: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
    mount(RadarChart, {
        props: { axes: AXES, series: SERIES, label: 'Bench check', locale: 'en', ...props },
        attachTo: document.body,
        ...extra,
    });

const axesOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="radar-chart-axis"]');

const key = (wrapper: ReturnType<typeof draw>, name: string, init: KeyboardEventInit = {}) =>
    wrapper.get('[data-slot="radar-chart-axes"]').trigger('keydown', { key: name, ...init });

describe('RadarChart', () => {
    it('draws five rings, a spoke per axis and every series over its tint, in its casing', () => {
        const wrapper = draw();
        const rings = wrapper.findAll('[data-slot="radar-chart-ring"]');
        expect(rings).toHaveLength(5);
        expect(rings[0]!.classes()).toEqual(RADAR_RING.split(' '));
        const spokes = wrapper.findAll('[data-slot="radar-chart-spoke"]');
        expect(spokes).toHaveLength(6);
        expect(spokes[0]!.classes()).toEqual(RADAR_SPOKE.split(' '));
        const tints = wrapper.findAll('[data-slot="radar-chart-tint"]');
        expect(tints.map((tint) => (tint.element as SVGElement).style.fill)).toEqual([
            'color-mix(in srgb, var(--series-1) 10%, var(--card))',
            'color-mix(in srgb, var(--series-2) 10%, var(--card))',
        ]);
        const series = wrapper.findAll('[data-slot="radar-chart-series"]');
        expect(series).toHaveLength(2);
        const casing = series[0]!.findAll('path')[0]!;
        expect(casing.classes()).toEqual(expect.arrayContaining(RADAR_CASING.split(' ')));
        const line = series[0]!.get('[data-slot="radar-chart-line"]');
        expect(line.classes()).toEqual(expect.arrayContaining(RADAR_LINE.split(' ')));
        expect((line.element as SVGElement).style.stroke).toBe('var(--series-1)');
        expect(series[0]!.findAll('[data-slot="radar-chart-point"]')).toHaveLength(6);
        wrapper.unmount();
    });

    it("draws each series' shape at its points: a circle first, a square second", () => {
        const wrapper = draw();
        const [first, second] = wrapper.findAll('[data-slot="radar-chart-series"]');
        const point = (group: typeof first) =>
            group!.get('[data-slot="radar-chart-point"]').attributes('d');
        expect(point(first)).toContain('A');
        expect(point(second)).toMatch(/H.*V.*H/);
        expect(first!.get('[data-slot="radar-chart-point"]').classes()).toEqual(
            RADAR_POINT.split(' '),
        );
        wrapper.unmount();
    });

    it('strokes the fifth series, the cross, in its role and fills nothing', () => {
        const five = Array.from({ length: 5 }, (_, index) => ({
            id: `s${index}`,
            label: `S${index}`,
            values: [1, 2, 3, 4, 5, 1],
        }));
        const wrapper = draw({ series: five });
        const cross = wrapper
            .findAll('[data-slot="radar-chart-series"]')[4]!
            .get('[data-slot="radar-chart-point"]');
        expect(cross.classes()).toEqual(RADAR_POINT_CROSS.split(' '));
        expect((cross.element as SVGElement).style.stroke).toBe('var(--series-5)');
        wrapper.unmount();
    });

    it('draws at most five series and takes a role a series names', () => {
        const many = Array.from({ length: 7 }, (_, index) => ({
            id: `s${index}`,
            label: `S${index}`,
            values: [1, 1, 1, 1, 1, 1],
            role: index === 0 ? '--warning' : index === 1 ? 'red' : undefined,
        }));
        const wrapper = draw({ series: many });
        const lines = wrapper.findAll('[data-slot="radar-chart-line"]');
        expect(lines).toHaveLength(5);
        expect((lines[0]!.element as SVGElement).style.stroke).toBe('var(--warning)');
        expect((lines[1]!.element as SVGElement).style.stroke).toBe('var(--series-2)');
        expect(wrapper.findAll('[data-slot="radar-chart-legend-series"]')).toHaveLength(5);
        wrapper.unmount();
    });

    it('names the group, describes it by its summary and names every axis in words', () => {
        const wrapper = draw();
        const root = wrapper.get('[data-slot="radar-chart"]');
        expect(root.attributes('role')).toBe('group');
        expect(root.attributes('aria-label')).toBe('Bench check');
        const summary = wrapper.get('[data-slot="radar-chart-summary"]');
        expect(root.attributes('aria-describedby')).toBe(summary.attributes('id'));
        expect(summary.text()).toBe('Axes: 6, series: 2');
        expect(axesOf(wrapper)[4]!.attributes('aria-label')).toBe(
            'Lights: Before 1 of 5, After 4 of 5, 5 of 6',
        );
        wrapper.unmount();
    });

    it("reads a value against its own axis's top, and a value that is not a number as a dash", () => {
        const wrapper = draw({
            axes: [
                { id: 'a', label: 'Brakes', max: 3 },
                { id: 'b', label: 'Gears' },
                { id: 'c', label: 'Wheels', max: 10 },
            ],
            series: [{ id: 's', label: 'Check', values: [2, Number.NaN, 4] }],
        });
        const names = axesOf(wrapper).map((axis) => axis.attributes('aria-label'));
        expect(names).toEqual([
            'Brakes: Check 2 of 3, 1 of 3',
            'Gears: Check – of 10, 2 of 3',
            'Wheels: Check 4 of 10, 3 of 3',
        ]);
        wrapper.unmount();
    });

    it('is one tab stop whose arrows move along the axes and clamp at the ends', async () => {
        const wrapper = draw();
        const axes = axesOf(wrapper);
        expect(axes.map((axis) => axis.attributes('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        (axes[0]!.element as SVGElement).focus();
        await nextTick();
        await key(wrapper, 'ArrowRight');
        await nextTick();
        expect(document.activeElement).toBe(axes[1]!.element);
        await key(wrapper, 'End');
        await key(wrapper, 'ArrowDown');
        await nextTick();
        expect(document.activeElement).toBe(axes[5]!.element);
        await key(wrapper, 'Home');
        await key(wrapper, 'ArrowUp');
        await nextTick();
        expect(document.activeElement).toBe(axes[0]!.element);
        expect(axesOf(wrapper)[0]!.attributes('tabindex')).toBe('0');
        wrapper.unmount();
    });

    it("lights the held axis's spoke, says it, and lists every shown series in the readout", async () => {
        const wrapper = draw();
        (axesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await key(wrapper, 'ArrowRight');
        await nextTick();
        const spoke = wrapper.findAll('[data-slot="radar-chart-spoke"]')[1]!;
        expect(spoke.classes()).toEqual(RADAR_SPOKE_ACTIVE.split(' '));
        // On paper the held spoke is a spoke at rest, as its readout is off paper.
        expect(spoke.classes()).toEqual(
            expect.arrayContaining(['print:stroke-border', 'print:[stroke-width:1]']),
        );
        expect(wrapper.get('[data-slot="radar-chart-status"]').text()).toBe(
            'Gears: Before 3 of 5, After 4 of 5',
        );
        const readout = wrapper.get('[data-slot="radar-chart-readout"]');
        expect(readout.text()).toContain('Gears');
        expect(readout.text()).toContain('Before');
        expect(readout.text()).toContain('3 of 5');
        expect(readout.attributes('aria-hidden')).toBe('true');
        wrapper.unmount();
    });

    it("puts the readout in the corner across from the held axis's name, keys or pointer", async () => {
        // Six axes clockwise from twelve: a name in the upper half sends the readout to the bottom,
        // one that runs to the inline end sends it to the start (core's `radarReadoutPlace`).
        const expected = [
            ['bottom', 'end'],
            ['bottom', 'start'],
            ['top', 'start'],
            ['top', 'end'],
            ['top', 'end'],
            ['bottom', 'end'],
        ];
        const corner = (wrapper: ReturnType<typeof draw>) => {
            const readout = wrapper.get('[data-slot="radar-chart-readout"]');
            const classes = readout.classes();
            const block = classes.includes(RADAR_CHART_READOUT_TOP)
                ? 'top'
                : classes.includes(RADAR_CHART_READOUT_BOTTOM)
                  ? 'bottom'
                  : 'none';
            const style = readout.attributes('style') ?? '';
            const inline = style.includes('inset-inline-start: 0')
                ? 'start'
                : style.includes('inset-inline-end: 0')
                  ? 'end'
                  : 'none';
            return [block, inline];
        };
        const keys = draw();
        for (const [index, place] of expected.entries()) {
            (axesOf(keys)[index]!.element as SVGElement).focus();
            await nextTick();
            expect(corner(keys), `focus ${index}`).toEqual(place);
        }
        keys.unmount();
        const pointer = draw();
        for (const [index, place] of expected.entries()) {
            await axesOf(pointer)[index]!.trigger('pointerenter');
            expect(corner(pointer), `pointer ${index}`).toEqual(place);
        }
        pointer.unmount();
    });

    it('lets the held axis go with Escape, and the next Escape is the page’s', async () => {
        const wrapper = draw();
        (axesOf(wrapper)[2]!.element as SVGElement).focus();
        await nextTick();
        expect(wrapper.find('[data-slot="radar-chart-readout"]').exists()).toBe(true);
        const first = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        axesOf(wrapper)[2]!.element.dispatchEvent(first);
        await nextTick();
        expect(wrapper.find('[data-slot="radar-chart-readout"]').exists()).toBe(false);
        const second = new KeyboardEvent('keydown', {
            key: 'Escape',
            bubbles: true,
            cancelable: true,
        });
        axesOf(wrapper)[2]!.element.dispatchEvent(second);
        expect(second.defaultPrevented).toBe(false);
        wrapper.unmount();
    });

    it('rings the focused axis’s name for the keyboard, never for a pointer, and keeps it after Escape', async () => {
        const wrapper = draw();
        const names = () => wrapper.findAll('[data-slot="radar-chart-axis-name"]');
        const ringed = () =>
            names()
                .map((name, index) => (name.attributes('data-focus') === '' ? index : -1))
                .filter((index) => index >= 0);
        (axesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        expect(ringed()).toEqual([0]);
        expect(names()[0]!.classes()).toEqual(
            expect.arrayContaining(RADAR_CHART_LABEL_FOCUS.split(' ')),
        );
        expect(RADAR_CHART_LABEL_FOCUS).toContain('outline-ring');
        expect(RADAR_CHART_LABEL_FOCUS).toContain('print:outline-none');
        await key(wrapper, 'ArrowRight');
        expect(ringed()).toEqual([1]);
        expect(names()[0]!.classes()).not.toContain('outline-ring');
        await key(wrapper, 'Escape');
        expect(ringed()).toEqual([1]);

        // A pointer that puts the focus on an axis draws no ring, until a key moves it.
        (axesOf(wrapper)[1]!.element as SVGElement).blur();
        await nextTick();
        expect(ringed()).toEqual([]);
        await wrapper.get('[data-slot="radar-chart-axes"]').trigger('pointerdown');
        (axesOf(wrapper)[3]!.element as SVGElement).focus();
        await nextTick();
        expect(ringed()).toEqual([]);
        await key(wrapper, 'ArrowLeft');
        expect(ringed()).toEqual([2]);
        wrapper.unmount();
    });

    it('gives the ring back for a Tab in after a pointer press that left the focus outside', async () => {
        const wrapper = draw();
        const ringed = () =>
            wrapper
                .findAll('[data-slot="radar-chart-axis-name"]')
                .map((name, index) => (name.attributes('data-focus') === '' ? index : -1))
                .filter((index) => index >= 0);
        // A press on the axes that moves no focus there leaves nothing stale behind it.
        await wrapper.get('[data-slot="radar-chart-axes"]').trigger('pointerdown');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        (axesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        expect(ringed()).toEqual([0]);
        wrapper.unmount();
    });

    it('leaves Enter, Space and an arrow with a modifier to the page', async () => {
        const wrapper = draw();
        (axesOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        for (const init of [{ key: 'Enter' }, { key: ' ' }, { key: 'ArrowRight', altKey: true }]) {
            const event = new KeyboardEvent('keydown', {
                ...init,
                bubbles: true,
                cancelable: true,
            });
            axesOf(wrapper)[0]!.element.dispatchEvent(event);
            expect(event.defaultPrevented, init.key).toBe(false);
        }
        wrapper.unmount();
    });

    it('holds the axis a pointer is over', async () => {
        const wrapper = draw();
        await axesOf(wrapper)[3]!.trigger('pointerenter');
        expect(wrapper.get('[data-slot="radar-chart-readout"]').text()).toContain('Frame');
        await wrapper.get('[data-slot="radar-chart-axes"]').trigger('pointerleave');
        expect(wrapper.find('[data-slot="radar-chart-readout"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('lights one spoke while an axis holds the focus: the pointer lights none and moves no readout', async () => {
        const wrapper = draw();
        const lit = () =>
            wrapper
                .findAll('[data-slot="radar-chart-spoke"]')
                .map((spoke, index) => (spoke.attributes('data-active') === '' ? index : -1))
                .filter((index) => index >= 0);
        (axesOf(wrapper)[1]!.element as SVGElement).focus();
        await nextTick();
        expect(lit()).toEqual([1]);
        await axesOf(wrapper)[3]!.trigger('pointerenter');
        expect(lit()).toEqual([1]);
        expect(wrapper.get('[data-slot="radar-chart-readout"]').text()).toContain('Gears');
        expect(wrapper.get('[data-slot="radar-chart-readout"]').text()).not.toContain('Frame');
        await wrapper.get('[data-slot="radar-chart-axes"]').trigger('pointerleave');
        expect(wrapper.get('[data-slot="radar-chart-readout"]').text()).toContain('Gears');
        // After Escape the focused spoke stays the cue, and the pointer still lights nothing.
        axesOf(wrapper)[1]!.element.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await nextTick();
        await axesOf(wrapper)[3]!.trigger('pointerenter');
        expect(lit()).toEqual([1]);
        expect(wrapper.find('[data-slot="radar-chart-readout"]').exists()).toBe(false);
        (axesOf(wrapper)[1]!.element as SVGElement).blur();
        await nextTick();
        await axesOf(wrapper)[3]!.trigger('pointerenter');
        expect(lit()).toEqual([3]);
        wrapper.unmount();
    });

    it('hides and shows a series from the legend, and asks for the hidden list', async () => {
        const wrapper = draw();
        const legend = wrapper.get('[data-slot="radar-chart-legend"]');
        expect(legend.attributes('role')).toBe('group');
        expect(legend.attributes('aria-label')).toBe('Series');
        const before = wrapper.findAll('[data-slot="radar-chart-legend-series"]')[0]!;
        expect(before.attributes('aria-pressed')).toBe('true');
        await before.trigger('click');
        expect(wrapper.emitted('update:hiddenSeries')).toEqual([[['before']]]);
        expect(before.attributes('aria-pressed')).toBe('false');
        expect(wrapper.findAll('[data-slot="radar-chart-line"]')).toHaveLength(1);
        expect(wrapper.get('[data-slot="radar-chart-summary"]').text()).toBe('Axes: 6, series: 1');
        wrapper.unmount();
    });

    it('follows a hiddenSeries the caller holds', async () => {
        const wrapper = draw({ hiddenSeries: ['after'] });
        expect(wrapper.findAll('[data-slot="radar-chart-line"]')).toHaveLength(1);
        await wrapper.findAll('[data-slot="radar-chart-legend-series"]')[0]!.trigger('click');
        expect(wrapper.emitted('update:hiddenSeries')).toEqual([[['after', 'before']]]);
        expect(wrapper.findAll('[data-slot="radar-chart-line"]')).toHaveLength(1);
        wrapper.unmount();
    });

    it('holds the axes and the shown series in a hidden table', () => {
        const wrapper = draw();
        const table = wrapper.get('table');
        expect(table.get('caption').text()).toBe('Bench check: the data');
        expect(table.findAll('th').map((cell) => cell.text())).toEqual(['Axis', 'Before', 'After']);
        const rows = table.findAll('tbody tr');
        expect(rows).toHaveLength(6);
        expect(rows[0]!.findAll('td').map((cell) => cell.text())).toEqual([
            'Brakes',
            '2 of 5',
            '5 of 5',
        ]);
        expect(wrapper.get('[data-slot="table-container"]').classes()).toContain('sr-only');
        wrapper.unmount();
    });

    it('draws the table in the chart’s place with table="toggle", and prints it with printTable', async () => {
        const wrapper = draw({ table: 'toggle', printTable: true });
        expect(wrapper.get('[data-slot="table-container"]').classes()).toContain(
            'print:not-sr-only',
        );
        const choice = wrapper.get('[data-slot="radar-chart-head"]');
        const options = choice.findAll('[role="radio"]');
        await options[1]!.trigger('click');
        expect(wrapper.find('[data-slot="radar-chart-body"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="table-container"]').classes()).not.toContain('sr-only');
        wrapper.unmount();
    });

    it('draws its loading, its error with Try again, and its empty state', async () => {
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="radar-chart"]').attributes('aria-busy')).toBe('true');
        expect(loading.get('[data-slot="radar-chart-loading"]').text()).toBe('Loading the chart');
        loading.unmount();
        const error = draw({ error: 'The checks did not load.' }, { attrs: { onRetry: () => {} } });
        expect(error.get('[data-slot="radar-chart-error"]').text()).toContain('Try again');
        await error.get('button').trigger('click');
        expect(error.emitted('retry')).toHaveLength(1);
        error.unmount();
        const bare = draw({ error: 'The checks did not load.' });
        expect(bare.find('[data-slot="radar-chart-error"] button').exists()).toBe(false);
        bare.unmount();
        const empty = draw({ axes: AXES.slice(0, 2) });
        expect(empty.text()).toContain('No data');
        expect(empty.find('[data-slot="radar-chart-axis"]').exists()).toBe(false);
        empty.unmount();
    });

    it('places the names in the reading direction, with nothing mirrored but the drawing', () => {
        const wrapper = draw();
        const names = wrapper.findAll('[data-slot="radar-chart-axis-name"]');
        expect(names.map((name) => name.text())).toEqual(AXES.map((axis) => axis.label));
        const style = (names[1]!.element as HTMLElement).style;
        expect(style.insetInlineStart).not.toBe('');
        const start = (names[4]!.element as HTMLElement).style;
        expect(start.insetInlineEnd).not.toBe('');
        wrapper.unmount();
    });

    it('lands a consumer attribute and class on the root', () => {
        const wrapper = mount({
            render: () =>
                h(RadarChart, {
                    axes: AXES,
                    series: SERIES,
                    label: 'Bench check',
                    id: 'x',
                    class: 'mt-4',
                }),
        });
        const root = wrapper.get('[data-slot="radar-chart"]');
        expect(root.attributes('id')).toBe('x');
        expect(root.classes()).toContain('mt-4');
        wrapper.unmount();
    });
});

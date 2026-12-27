import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RadarChart } from './RadarChart';
import type { RadarChartProps } from './RadarChart';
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

afterEach(cleanup);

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

const draw = (props: Partial<RadarChartProps> = {}): HTMLElement =>
    render(<RadarChart axes={AXES} series={SERIES} label="Bench check" locale="en" {...props} />)
        .container;

const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) throw new Error(`no ${slot}`);
    return found;
};
const classesOf = (element: Element): string[] => element.getAttribute('class')!.split(' ');

describe('RadarChart', () => {
    it('draws five rings, a spoke per axis and every series over its tint, in its casing', () => {
        const root = draw();
        const rings = all(root, 'radar-chart-ring');
        expect(rings).toHaveLength(5);
        expect(classesOf(rings[0]!)).toEqual(RADAR_RING.split(' '));
        const spokes = all(root, 'radar-chart-spoke');
        expect(spokes).toHaveLength(6);
        expect(classesOf(spokes[0]!)).toEqual(RADAR_SPOKE.split(' '));
        expect(all(root, 'radar-chart-tint').map((tint) => tint.style.fill)).toEqual([
            'color-mix(in srgb, var(--series-1) 10%, var(--card))',
            'color-mix(in srgb, var(--series-2) 10%, var(--card))',
        ]);
        const series = all(root, 'radar-chart-series');
        expect(series).toHaveLength(2);
        expect(classesOf(series[0]!.querySelector('path')!)).toEqual(
            expect.arrayContaining(RADAR_CASING.split(' ')),
        );
        const line = one(series[0]!, 'radar-chart-line');
        expect(classesOf(line)).toEqual(expect.arrayContaining(RADAR_LINE.split(' ')));
        expect(line.style.stroke).toBe('var(--series-1)');
        expect(all(series[0]!, 'radar-chart-point')).toHaveLength(6);
    });

    it("draws each series' shape at its points: a circle first, a square second", () => {
        const root = draw();
        const [first, second] = all(root, 'radar-chart-series');
        expect(one(first!, 'radar-chart-point').getAttribute('d')).toContain('A');
        expect(one(second!, 'radar-chart-point').getAttribute('d')).toMatch(/H.*V.*H/);
        expect(classesOf(one(first!, 'radar-chart-point'))).toEqual(RADAR_POINT.split(' '));
    });

    it('strokes the fifth series, the cross, in its role and fills nothing', () => {
        const five = Array.from({ length: 5 }, (_, index) => ({
            id: `s${index}`,
            label: `S${index}`,
            values: [1, 2, 3, 4, 5, 1],
        }));
        const root = draw({ series: five });
        const cross = one(all(root, 'radar-chart-series')[4]!, 'radar-chart-point');
        expect(classesOf(cross)).toEqual(RADAR_POINT_CROSS.split(' '));
        expect(cross.style.stroke).toBe('var(--series-5)');
    });

    it('draws at most five series and takes a role a series names', () => {
        const many = Array.from({ length: 7 }, (_, index) => ({
            id: `s${index}`,
            label: `S${index}`,
            values: [1, 1, 1, 1, 1, 1],
            role: index === 0 ? '--warning' : index === 1 ? 'red' : undefined,
        }));
        const root = draw({ series: many });
        const lines = all(root, 'radar-chart-line');
        expect(lines).toHaveLength(5);
        expect(lines[0]!.style.stroke).toBe('var(--warning)');
        expect(lines[1]!.style.stroke).toBe('var(--series-2)');
        expect(all(root, 'radar-chart-legend-series')).toHaveLength(5);
    });

    it('names the group, describes it by its summary and names every axis in words', () => {
        const root = draw();
        const group = one(root, 'radar-chart');
        expect(group.getAttribute('role')).toBe('group');
        expect(group.getAttribute('aria-label')).toBe('Bench check');
        const summary = one(root, 'radar-chart-summary');
        expect(group.getAttribute('aria-describedby')).toBe(summary.id);
        expect(summary.textContent).toBe('Axes: 6, series: 2');
        expect(all(root, 'radar-chart-axis')[4]!.getAttribute('aria-label')).toBe(
            'Lights: Before 1 of 5, After 4 of 5, 5 of 6',
        );
    });

    it("reads a value against its own axis's top, and a value that is not a number as a dash", () => {
        const root = draw({
            axes: [
                { id: 'a', label: 'Brakes', max: 3 },
                { id: 'b', label: 'Gears' },
                { id: 'c', label: 'Wheels', max: 10 },
            ],
            series: [{ id: 's', label: 'Check', values: [2, Number.NaN, 4] }],
        });
        expect(
            all(root, 'radar-chart-axis').map((axis) => axis.getAttribute('aria-label')),
        ).toEqual([
            'Brakes: Check 2 of 3, 1 of 3',
            'Gears: Check – of 10, 2 of 3',
            'Wheels: Check 4 of 10, 3 of 3',
        ]);
    });

    it('is one tab stop whose arrows move along the axes and clamp at the ends', () => {
        const root = draw();
        const axes = all(root, 'radar-chart-axis');
        expect(axes.map((axis) => axis.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        act(() => axes[0]!.focus());
        const group = one(root, 'radar-chart-axes');
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(axes[1]);
        fireEvent.keyDown(group, { key: 'End' });
        fireEvent.keyDown(group, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(axes[5]);
        fireEvent.keyDown(group, { key: 'Home' });
        fireEvent.keyDown(group, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(axes[0]);
        expect(axes[0]!.getAttribute('tabindex')).toBe('0');
    });

    it("lights the held axis's spoke, says it, and lists every shown series in the readout", () => {
        const root = draw();
        act(() => all(root, 'radar-chart-axis')[0]!.focus());
        fireEvent.keyDown(one(root, 'radar-chart-axes'), { key: 'ArrowRight' });
        expect(classesOf(all(root, 'radar-chart-spoke')[1]!)).toEqual(
            RADAR_SPOKE_ACTIVE.split(' '),
        );
        // On paper the held spoke is a spoke at rest, as its readout is off paper.
        expect(classesOf(all(root, 'radar-chart-spoke')[1]!)).toEqual(
            expect.arrayContaining(['print:stroke-border', 'print:[stroke-width:1]']),
        );
        expect(one(root, 'radar-chart-status').textContent).toBe(
            'Gears: Before 3 of 5, After 4 of 5',
        );
        const readout = one(root, 'radar-chart-readout');
        expect(readout.textContent).toContain('Gears');
        expect(readout.textContent).toContain('Before');
        expect(readout.textContent).toContain('3 of 5');
        expect(readout.getAttribute('aria-hidden')).toBe('true');
    });

    it('hides the Escape that lets the held axis go from a dialog around it, and no other', () => {
        const root = draw();
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (!event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        const axis = all(root, 'radar-chart-axis')[2]!;
        act(() => axis.focus());
        expect(root.querySelector('[data-slot="radar-chart-readout"]')).not.toBeNull();
        fireEvent.keyDown(axis, { key: 'Escape' });
        expect(heard).toEqual([]);
        expect(root.querySelector('[data-slot="radar-chart-readout"]')).toBeNull();
        fireEvent.keyUp(axis, { key: 'Escape' });
        fireEvent.keyDown(axis, { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', dialog, true);
    });

    it('rings the focused axis’s name for the keyboard, never for a pointer, and keeps it after Escape', () => {
        const root = draw();
        const names = () => all(root, 'radar-chart-axis-name');
        const ringed = () =>
            names()
                .map((name, index) => (name.getAttribute('data-focus') === '' ? index : -1))
                .filter((index) => index >= 0);
        const group = one(root, 'radar-chart-axes');
        act(() => all(root, 'radar-chart-axis')[0]!.focus());
        expect(ringed()).toEqual([0]);
        expect(classesOf(names()[0]!)).toEqual(
            expect.arrayContaining(RADAR_CHART_LABEL_FOCUS.split(' ')),
        );
        expect(RADAR_CHART_LABEL_FOCUS).toContain('outline-ring');
        expect(RADAR_CHART_LABEL_FOCUS).toContain('print:outline-none');
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(ringed()).toEqual([1]);
        expect(classesOf(names()[0]!)).not.toContain('outline-ring');
        fireEvent.keyDown(group, { key: 'Escape' });
        expect(ringed()).toEqual([1]);

        // A pointer that puts the focus on an axis draws no ring, until a key moves it.
        act(() => all(root, 'radar-chart-axis')[1]!.blur());
        expect(ringed()).toEqual([]);
        fireEvent.pointerDown(group);
        act(() => all(root, 'radar-chart-axis')[3]!.focus());
        expect(ringed()).toEqual([]);
        fireEvent.keyDown(group, { key: 'ArrowLeft' });
        expect(ringed()).toEqual([2]);
    });

    it('gives the ring back for a Tab in after a pointer press that left the focus outside', () => {
        const root = draw();
        const ringed = () =>
            all(root, 'radar-chart-axis-name')
                .map((name, index) => (name.getAttribute('data-focus') === '' ? index : -1))
                .filter((index) => index >= 0);
        // A press on the axes that moves no focus there leaves nothing stale behind it.
        fireEvent.pointerDown(one(root, 'radar-chart-axes'));
        fireEvent.keyDown(document.body, { key: 'Tab' });
        act(() => all(root, 'radar-chart-axis')[0]!.focus());
        expect(ringed()).toEqual([0]);
    });

    it('leaves Enter, Space and an arrow with a modifier to the page', () => {
        const root = draw();
        const axis = all(root, 'radar-chart-axis')[0]!;
        act(() => axis.focus());
        for (const init of [{ key: 'Enter' }, { key: ' ' }, { key: 'ArrowRight', altKey: true }]) {
            expect(fireEvent.keyDown(axis, init), init.key).toBe(true);
        }
    });

    it("puts the readout in the corner across from the held axis's name, keys or pointer", () => {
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
        const corner = (root: HTMLElement) => {
            const readout = one(root, 'radar-chart-readout');
            const classes = classesOf(readout);
            const block = classes.includes(RADAR_CHART_READOUT_TOP)
                ? 'top'
                : classes.includes(RADAR_CHART_READOUT_BOTTOM)
                  ? 'bottom'
                  : 'none';
            const style = readout.getAttribute('style') ?? '';
            const inline = style.includes('inset-inline-start: 0')
                ? 'start'
                : style.includes('inset-inline-end: 0')
                  ? 'end'
                  : 'none';
            return [block, inline];
        };
        const keys = draw();
        for (const [index, place] of expected.entries()) {
            act(() => all(keys, 'radar-chart-axis')[index]!.focus());
            expect(corner(keys), `focus ${index}`).toEqual(place);
        }
        cleanup();
        const pointer = draw();
        for (const [index, place] of expected.entries()) {
            fireEvent.pointerEnter(all(pointer, 'radar-chart-axis')[index]!);
            expect(corner(pointer), `pointer ${index}`).toEqual(place);
        }
    });

    it('holds the axis a pointer is over', () => {
        const root = draw();
        fireEvent.pointerEnter(all(root, 'radar-chart-axis')[3]!);
        expect(one(root, 'radar-chart-readout').textContent).toContain('Frame');
        fireEvent.pointerLeave(one(root, 'radar-chart-axes'));
        expect(root.querySelector('[data-slot="radar-chart-readout"]')).toBeNull();
    });

    it('lights one spoke while an axis holds the focus: the pointer lights none and moves no readout', () => {
        const root = draw();
        const lit = () =>
            all(root, 'radar-chart-spoke')
                .map((spoke, index) => (spoke.getAttribute('data-active') === '' ? index : -1))
                .filter((index) => index >= 0);
        const axes = all(root, 'radar-chart-axis');
        act(() => axes[1]!.focus());
        expect(lit()).toEqual([1]);
        fireEvent.pointerEnter(axes[3]!);
        expect(lit()).toEqual([1]);
        expect(one(root, 'radar-chart-readout').textContent).toContain('Gears');
        expect(one(root, 'radar-chart-readout').textContent).not.toContain('Frame');
        fireEvent.pointerLeave(one(root, 'radar-chart-axes'));
        expect(one(root, 'radar-chart-readout').textContent).toContain('Gears');
        // After Escape the focused spoke stays the cue, and the pointer still lights nothing.
        fireEvent.keyDown(axes[1]!, { key: 'Escape' });
        fireEvent.pointerEnter(axes[3]!);
        expect(lit()).toEqual([1]);
        expect(root.querySelector('[data-slot="radar-chart-readout"]')).toBeNull();
        act(() => axes[1]!.blur());
        fireEvent.pointerEnter(axes[3]!);
        expect(lit()).toEqual([3]);
    });

    it('hides and shows a series from the legend, and asks for the hidden list', () => {
        const onHiddenSeriesChange = vi.fn();
        const root = draw({ onHiddenSeriesChange });
        const legend = one(root, 'radar-chart-legend');
        expect(legend.getAttribute('role')).toBe('group');
        expect(legend.getAttribute('aria-label')).toBe('Series');
        const before = all(root, 'radar-chart-legend-series')[0]!;
        expect(before.getAttribute('aria-pressed')).toBe('true');
        fireEvent.click(before);
        expect(onHiddenSeriesChange).toHaveBeenCalledWith(['before']);
        expect(before.getAttribute('aria-pressed')).toBe('false');
        expect(all(root, 'radar-chart-line')).toHaveLength(1);
        expect(one(root, 'radar-chart-summary').textContent).toBe('Axes: 6, series: 1');
    });

    it('follows a hiddenSeries the caller holds', () => {
        const onHiddenSeriesChange = vi.fn();
        const root = draw({ hiddenSeries: ['after'], onHiddenSeriesChange });
        expect(all(root, 'radar-chart-line')).toHaveLength(1);
        fireEvent.click(all(root, 'radar-chart-legend-series')[0]!);
        expect(onHiddenSeriesChange).toHaveBeenCalledWith(['after', 'before']);
        expect(all(root, 'radar-chart-line')).toHaveLength(1);
    });

    it('holds the axes and the shown series in a hidden table', () => {
        const root = draw();
        const table = root.querySelector('table')!;
        expect(table.querySelector('caption')!.textContent).toBe('Bench check: the data');
        expect([...table.querySelectorAll('th')].map((cell) => cell.textContent)).toEqual([
            'Axis',
            'Before',
            'After',
        ]);
        const rows = table.querySelectorAll('tbody tr');
        expect(rows).toHaveLength(6);
        expect([...rows[0]!.querySelectorAll('td')].map((cell) => cell.textContent)).toEqual([
            'Brakes',
            '2 of 5',
            '5 of 5',
        ]);
        expect(classesOf(one(root, 'table-container'))).toContain('sr-only');
    });

    it('draws the table in the chart’s place with table="toggle", and prints it with printTable', () => {
        const root = draw({ table: 'toggle', printTable: true });
        expect(classesOf(one(root, 'table-container'))).toContain('print:not-sr-only');
        const options = one(root, 'radar-chart-head').querySelectorAll('[role="radio"]');
        fireEvent.click(options[1]!);
        expect(root.querySelector('[data-slot="radar-chart-body"]')).toBeNull();
        expect(classesOf(one(root, 'table-container'))).not.toContain('sr-only');
    });

    it('draws its loading, its error with Try again, and its empty state', () => {
        const loading = draw({ loading: true });
        expect(one(loading, 'radar-chart').getAttribute('aria-busy')).toBe('true');
        expect(one(loading, 'radar-chart-loading').textContent).toBe('Loading the chart');
        cleanup();
        const onRetry = vi.fn();
        const error = draw({ error: 'The checks did not load.', onRetry });
        expect(one(error, 'radar-chart-error').textContent).toContain('Try again');
        fireEvent.click(error.querySelector('button')!);
        expect(onRetry).toHaveBeenCalledTimes(1);
        cleanup();
        const bare = draw({ error: 'The checks did not load.' });
        expect(bare.querySelector('[data-slot="radar-chart-error"] button')).toBeNull();
        cleanup();
        const empty = draw({ axes: AXES.slice(0, 2) });
        expect(empty.textContent).toContain('No data');
        expect(empty.querySelector('[data-slot="radar-chart-axis"]')).toBeNull();
    });

    it('places the names in the reading direction, with nothing mirrored but the drawing', () => {
        const root = draw();
        const names = all(root, 'radar-chart-axis-name');
        expect(names.map((name) => name.textContent)).toEqual(AXES.map((axis) => axis.label));
        expect(names[1]!.style.insetInlineStart).not.toBe('');
        expect(names[4]!.style.insetInlineEnd).not.toBe('');
    });

    it('lands a consumer attribute and class on the root', () => {
        const root = draw({ id: 'x', className: 'mt-4' });
        const group = one(root, 'radar-chart');
        expect(group.id).toBe('x');
        expect(classesOf(group)).toContain('mt-4');
    });
});

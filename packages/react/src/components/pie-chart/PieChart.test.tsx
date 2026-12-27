import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import { PieChart } from './PieChart';
import type { PieChartProps } from './PieChart';
import type { PieSlice } from './pieSlice';
import {
    PIE_CENTRE_VALUE,
    PIE_CHART_OTHER_HOLDS,
    PIE_CHART_SWATCH_OTHER,
    PIE_OTHER,
    PIE_SLICE,
} from './pieChartClasses';

afterEach(cleanup);

const JOBS: PieSlice[] = [
    { id: 'tune', label: 'Tune-up', value: 42 },
    { id: 'brakes', label: 'Brakes', value: 28 },
    { id: 'wheels', label: 'Wheels and tyres', value: 23 },
    { id: 'drive', label: 'Drivetrain', value: 17 },
    { id: 'ebike', label: 'E-bike service', value: 11 },
    { id: 'bells', label: 'Bells', value: 5 },
    { id: 'lights', label: 'Lights', value: 4 },
];

const draw = (props: Partial<PieChartProps> = {}): HTMLElement =>
    render(<PieChart slices={JOBS} label="Jobs by type" locale="en" {...props} />).container;

const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) throw new Error(`no ${slot}`);
    return found;
};
const classesOf = (element: Element): string[] => element.getAttribute('class')!.split(' ');
const texts = (root: ParentNode, selector: string): string[] =>
    [...root.querySelectorAll(selector)].map((element) => element.textContent ?? '');

describe('PieChart', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', () => {
        const root = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        fireEvent.pointerDown(one(root, 'pie-chart-slices'));
        fireEvent.keyDown(document.body, { key: 'Tab' });
        act(() => all(root, 'pie-chart-slice')[0]!.focus());
        expect(root.querySelector('[data-slot="pie-chart-focus"]')).not.toBeNull();
    });

    it('draws five coloured slices and a hatched "Other" last, with its inner ring', () => {
        const root = draw();
        const slices = all(root, 'pie-chart-slice');
        expect(slices).toHaveLength(6);
        expect(slices.map((slice) => slice.style.fill)).toEqual([
            'var(--series-1)',
            'var(--series-2)',
            'var(--series-3)',
            'var(--series-4)',
            'var(--series-5)',
            expect.stringMatching(/^url\(#.+-hatch\)$/),
        ]);
        expect(slices[5]!.getAttribute('data-other')).toBe('');
        expect(classesOf(slices[0]!)).toEqual(PIE_SLICE.split(' '));
        expect(classesOf(one(root, 'pie-chart-other-ring'))).toEqual(PIE_OTHER.split(' '));
        const hatch = root.querySelector('pattern')!;
        expect(slices[5]!.getAttribute('style')).toContain(hatch.getAttribute('id'));
    });

    it('takes a role the caller names, and ignores one that is not a custom property', () => {
        const root = draw({
            slices: [
                { id: 'a', label: 'A', value: 1, role: '--warning' },
                { id: 'b', label: 'B', value: 1, role: 'red' },
            ],
        });
        expect(all(root, 'pie-chart-slice').map((slice) => slice.style.fill)).toEqual([
            'var(--warning)',
            'var(--series-2)',
        ]);
    });

    it('names each slice, and summarises the chart with what "Other" holds and what is left out', () => {
        const root = draw({ slices: [...JOBS, { id: 'locks', label: 'Locks', value: 0 }] });
        expect(all(root, 'pie-chart-slice')[1]!.getAttribute('aria-label')).toBe(
            'Brakes: 28, 21.5%, 2 of 6',
        );
        const chart = one(root, 'pie-chart');
        expect(chart.getAttribute('role')).toBe('group');
        expect(chart.getAttribute('aria-label')).toBe('Jobs by type');
        const summary = one(root, 'pie-chart-summary');
        expect(chart.getAttribute('aria-describedby')).toBe(summary.id);
        expect(summary.textContent).toBe(
            'Parts: 6, in all: 130. Other: Bells, Lights. Left out, with no value above zero: Locks',
        );
    });

    it('holds the legend away from assistive technology and the data in a table', () => {
        const root = draw({ formatValue: (value) => `${value} jobs` });
        expect(one(root, 'pie-chart-legend').getAttribute('aria-hidden')).toBe('true');
        const legend = root.querySelectorAll('[data-slot="pie-chart-legend"] li');
        expect(legend[0]!.textContent).toBe('Tune-up42 jobs · 32.3%');
        // "Other" lists what it holds on a second line, in a pie and a donut alike.
        expect(one(legend[5]!, 'pie-chart-other-holds').textContent).toBe('Bells, Lights');
        expect(all(root, 'pie-chart-slice')[5]!.getAttribute('aria-label')).toBe(
            'Other: 9 jobs, 6.9%, 6 of 6. Includes Bells, Lights',
        );
        expect(classesOf(legend[5]!.querySelector('span')!)).toEqual(
            expect.arrayContaining(PIE_CHART_SWATCH_OTHER.split(' ')),
        );
        const table = one(root, 'table-container');
        expect(table.querySelector('caption')!.textContent).toBe('Jobs by type: the data');
        expect(texts(table, 'thead th')).toEqual(['Part', 'Value', 'Share']);
        expect(texts(table, 'tbody tr')[5]).toBe('OtherBells, Lights9 jobs6.9%');
        expect(classesOf(one(table, 'pie-chart-other-holds'))).toEqual(
            PIE_CHART_OTHER_HOLDS.split(' '),
        );
        expect(table.querySelector('tfoot')!.textContent).toBe('Total130 jobs100%');
    });

    it('is one tab stop whose arrows move, clamp, and say the slice in a polite status', () => {
        const root = draw();
        const slices = all(root, 'pie-chart-slice');
        expect(slices.map((slice) => slice.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        act(() => slices[0]!.focus());
        const group = one(root, 'pie-chart-slices');
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(all(root, 'pie-chart-slice')[1]);
        const status = one(root, 'pie-chart-status');
        expect(status.getAttribute('aria-live')).toBe('polite');
        expect(status.textContent).toBe('Brakes: 28, 21.5%, 2 of 6');
        expect(all(root, 'pie-chart-slice')[1]!.getAttribute('tabindex')).toBe('0');
        fireEvent.keyDown(group, { key: 'End' });
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(status.textContent).toBe('Other: 9, 6.9%, 6 of 6. Includes Bells, Lights');
        fireEvent.keyDown(group, { key: 'Home' });
        fireEvent.keyDown(group, { key: 'ArrowLeft' });
        expect(status.textContent).toBe('Tune-up: 42, 32.3%, 1 of 6');
    });

    it('focuses the slice the arrows reach after the slices are put in another order', () => {
        const { container, rerender } = render(
            <PieChart slices={JOBS.slice(0, 3)} label="Jobs by type" locale="en" />,
        );
        rerender(
            <PieChart slices={[JOBS[2]!, JOBS[0]!, JOBS[1]!]} label="Jobs by type" locale="en" />,
        );
        act(() => all(container, 'pie-chart-slice')[0]!.focus());
        fireEvent.keyDown(one(container, 'pie-chart-slices'), { key: 'ArrowRight' });
        expect(document.activeElement!.getAttribute('aria-label')).toBe(
            'Tune-up: 42, 45.2%, 2 of 3',
        );
    });

    it('lifts the held slice and rings it past its gap, and Escape lets it go', () => {
        const root = draw({ hole: true });
        const group = one(root, 'pie-chart-slices');
        act(() => all(root, 'pie-chart-slice')[0]!.focus());
        fireEvent.keyDown(group, { key: 'ArrowDown' });
        const lifted = all(root, 'pie-chart-slice')[1]!.parentElement!;
        expect(lifted.getAttribute('transform')).toMatch(/^translate\(/);
        const ring = one(root, 'pie-chart-focus');
        expect(classesOf(ring)).toEqual([...CHART_MARK_FOCUS.split(' '), 'print:hidden']);
        // One ring, drawn after every slice so no later slice paints over it, lifted with its slice.
        expect(group.lastElementChild).toBe(ring);
        expect(ring.getAttribute('transform')).toBe(lifted.getAttribute('transform'));
        const centre = one(root, 'pie-chart-centre');
        expect(texts(centre, 'text')).toEqual(['21.5%', 'Brakes · 28']);
        fireEvent.keyDown(group, { key: 'Escape' });
        expect(lifted.getAttribute('transform')).toBeNull();
        expect(texts(centre, 'text')).toEqual(['130', 'Total']);
        expect(classesOf(centre.querySelector('text')!)).toEqual(PIE_CENTRE_VALUE.split(' '));
        // The focused slice keeps its ring, unlifted, and the arrows go on from it.
        expect(one(root, 'pie-chart-focus').getAttribute('transform')).toBeNull();
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(one(root, 'pie-chart-status').textContent).toBe(
            'Wheels and tyres: 23, 17.7%, 3 of 6',
        );
    });

    it('keeps the ring on the focused slice while the pointer lifts another', () => {
        const root = draw();
        const slices = all(root, 'pie-chart-slice');
        act(() => slices[0]!.focus());
        const ring = () => one(root, 'pie-chart-focus').getAttribute('d');
        const before = ring();
        fireEvent.pointerEnter(slices[2]!);
        expect(slices[2]!.getAttribute('data-active')).toBe('');
        expect(ring()).toBe(before);
        fireEvent.pointerLeave(one(root, 'pie-chart-slices'));
        expect(slices[0]!.getAttribute('data-active')).toBe('');
    });

    it('hides the Escape that lets a slice go from a dialog around the chart, and no other', () => {
        const root = draw();
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (!event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        const slice = all(root, 'pie-chart-slice')[0]!;
        act(() => slice.focus());
        fireEvent.keyDown(slice, { key: 'Escape' });
        expect(heard).toEqual([]);
        expect(slice.getAttribute('data-active')).toBeNull();
        fireEvent.keyUp(slice, { key: 'Escape' });
        fireEvent.keyDown(slice, { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', dialog, true);
    });

    it('draws no ring for a slice the pointer reached, until the focus leaves and comes back', () => {
        const root = draw();
        fireEvent.pointerDown(one(root, 'pie-chart-slices'));
        act(() => all(root, 'pie-chart-slice')[2]!.focus());
        expect(root.querySelector('[data-slot="pie-chart-focus"]')).toBeNull();
        expect(one(root, 'pie-chart-readout').textContent).toBe('Wheels and tyres23 · 17.7%');
        act(() => all(root, 'pie-chart-slice')[2]!.blur());
        act(() => all(root, 'pie-chart-slice')[2]!.focus());
        expect(root.querySelector('[data-slot="pie-chart-focus"]')).not.toBeNull();
    });

    it('opens the readout away from the pie on the start side, in either direction', () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        const { container } = render(<PieChart slices={JOBS} label="Jobs by type" locale="en" />, {
            container: host,
        });
        // Drivetrain lies on the start side of the drawing.
        fireEvent.pointerEnter(all(container, 'pie-chart-slice')[3]!);
        const readout = one(container, 'pie-chart-readout');
        const style = readout.getAttribute('style')!;
        expect(style).toMatch(/inset-inline-end: [\d.]+%/);
        expect(style).not.toMatch(/inset-inline-start/);
        expect(style).toContain('transform: translateY(-50%)');
        expect(classesOf(readout)).toContain('print:hidden');
        fireEvent.pointerEnter(all(container, 'pie-chart-slice')[0]!);
        expect(one(container, 'pie-chart-readout').getAttribute('style')).toMatch(
            /inset-inline-start: [\d.]+%/,
        );
        host.remove();
    });

    it('lists what "Other" holds in a donut legend, which has no readout', () => {
        const root = draw({ hole: true });
        const legend = root.querySelectorAll('[data-slot="pie-chart-legend"] li');
        expect(classesOf(one(legend[5]!, 'pie-chart-other-holds'))).toEqual(
            PIE_CHART_OTHER_HOLDS.split(' '),
        );
        expect(legend[5]!.textContent).toBe('OtherBells, Lights9 · 6.9%');
    });

    it('acts on the focused slice, not the one the pointer lifted', () => {
        const pressed: unknown[][] = [];
        const root = draw({ onSlicePress: (...args) => pressed.push(args) });
        const group = one(root, 'pie-chart-slices');
        act(() => all(root, 'pie-chart-slice')[0]!.focus());
        fireEvent.pointerEnter(all(root, 'pie-chart-slice')[2]!);
        fireEvent.keyDown(group, { key: 'Enter' });
        expect(pressed).toEqual([[JOBS[0], []]]);
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(one(root, 'pie-chart-status').textContent).toBe('Brakes: 28, 21.5%, 2 of 6');
    });

    it('says what "Other" holds in the readout', () => {
        const root = draw();
        fireEvent.pointerEnter(all(root, 'pie-chart-slice')[5]!);
        expect(one(one(root, 'pie-chart-readout'), 'pie-chart-other-holds').textContent).toBe(
            'Bells, Lights',
        );
    });

    it('calls onSlicePress on Enter and on a click only where it is given', () => {
        const pressed: unknown[][] = [];
        const root = draw({ onSlicePress: (...args) => pressed.push(args) });
        const group = one(root, 'pie-chart-slices');
        act(() => all(root, 'pie-chart-slice')[0]!.focus());
        fireEvent.keyDown(group, { key: 'End' });
        fireEvent.keyDown(group, { key: 'Enter' });
        fireEvent.keyDown(group, { key: 'Enter', repeat: true });
        fireEvent.click(all(root, 'pie-chart-slice')[0]!);
        expect(pressed).toEqual([
            [null, [JOBS[5], JOBS[6]]],
            [JOBS[0], []],
        ]);
        cleanup();
        // Not given, Enter and Space are left to the page.
        const quiet = all(draw(), 'pie-chart-slice')[0]!;
        act(() => quiet.focus());
        for (const key of ['Enter', ' ']) {
            expect(fireEvent.keyDown(quiet, { key })).toBe(true);
        }
    });

    it('takes the centre render function in the hole', () => {
        const root = draw({ hole: 0.7, centre: ({ total }) => <b>{`${total} jobs`}</b> });
        expect(one(root, 'pie-chart-centre-slot').textContent).toBe('130 jobs');
        expect(root.querySelector('[data-slot="pie-chart-centre"] text')).toBeNull();
    });

    it('draws the table in the chart place with table="toggle"', () => {
        const root = draw({ table: 'toggle' });
        expect(one(root, 'table-container').className).toContain('sr-only');
        const options = [...root.querySelectorAll('[data-slot="pie-chart-head"] button')];
        expect(options.map((option) => option.textContent)).toEqual(['Chart', 'Table']);
        fireEvent.click(options[1]!);
        expect(root.querySelector('[data-slot="pie-chart-body"]')).toBeNull();
        expect(one(root, 'table-container').className).not.toContain('sr-only');
    });

    it('prints in its own colours, without the choice, and the table under the drawing', () => {
        const root = draw({ printTable: true, table: 'toggle' });
        expect(classesOf(one(root, 'pie-chart'))).toContain('print:[print-color-adjust:exact]');
        expect(classesOf(one(root, 'pie-chart-head'))).toContain('print:hidden');
        expect(classesOf(one(root, 'pie-chart-body'))).not.toContain('print:hidden');
        expect(one(root, 'table-container').className).toContain('print:not-sr-only');
    });

    it('draws its loading, error and empty states', () => {
        const loading = draw({ loading: true });
        expect(one(loading, 'pie-chart').getAttribute('aria-busy')).toBe('true');
        expect(
            one(loading, 'pie-chart-loading').querySelector('[role="status"]')!.textContent,
        ).toBe('Loading the chart');
        expect(loading.querySelector('[data-slot="pie-chart-slice"]')).toBeNull();
        cleanup();

        const retried: number[] = [];
        const failed = draw({ error: 'The jobs did not load.', onRetry: () => retried.push(1) });
        const error = one(failed, 'pie-chart-error');
        expect(error.getAttribute('role')).toBe('alert');
        fireEvent.click(error.querySelector('button')!);
        expect([error.textContent, retried]).toEqual(['The jobs did not load.Try again', [1]]);
        cleanup();
        const bare = draw({ error: 'The jobs did not load.' });
        expect(one(bare, 'pie-chart-error').querySelector('button')).toBeNull();
        cleanup();

        const empty = draw({ slices: [{ id: 'a', label: 'A', value: 0 }] });
        expect(one(empty, 'empty-state').textContent).toContain('No data');
        expect(one(empty, 'pie-chart').getAttribute('aria-describedby')).toBeNull();
    });

    it('folds into fewer marks with maxCategories, and says the caller summary', () => {
        const root = draw({ maxCategories: 3, summary: 'Mostly tune-ups.' });
        expect(all(root, 'pie-chart-slice')).toHaveLength(3);
        expect(one(root, 'pie-chart-summary').textContent).toBe('Mostly tune-ups.');
    });
});

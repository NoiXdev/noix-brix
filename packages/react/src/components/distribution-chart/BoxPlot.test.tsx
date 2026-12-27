import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import { BoxPlot } from './BoxPlot';
import type { BoxPlotGroup, BoxPlotProps } from './BoxPlot';
import { BOX_BODY, BOX_MEDIAN, BOX_OUTLIER } from './distributionClasses';

afterEach(cleanup);

const JOBS: BoxPlotGroup[] = [
    { id: 'tune', label: 'Tune-up', values: [0.8, 1.1, 1.4, 1.8, 2.6, 3.4, 1.2, 1.3] },
    { id: 'brakes', label: 'Brakes', values: [0.5, 0.9, 1.2, 1.6, 2.2] },
    {
        id: 'drive',
        label: 'Drivetrain',
        summary: { low: 1.2, q1: 1.8, median: 2.3, q3: 3, high: 4.1, outliers: [] },
        role: '--series-3',
    },
    { id: 'none', label: 'Bells', values: [] },
];

const draw = (props: Partial<BoxPlotProps> = {}): HTMLElement =>
    render(<BoxPlot groups={JOBS} label="Time on the bench" unit="h" locale="en" {...props} />)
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

describe('BoxPlot', () => {
    it('draws a box with its median, whiskers and outliers per group, in its series role', () => {
        const root = draw();
        const boxes = all(root, 'box-plot-box');
        expect(boxes).toHaveLength(3);
        expect(classesOf(boxes[0]!)).toEqual(BOX_BODY.split(' '));
        expect(boxes[0]!.style.stroke).toBe('var(--series-1)');
        expect(boxes[2]!.style.stroke).toBe('var(--series-3)');
        expect(classesOf(one(root, 'box-plot-median'))).toEqual(BOX_MEDIAN.split(' '));
        const outliers = all(root, 'box-plot-outlier');
        expect(outliers).toHaveLength(1);
        expect(classesOf(outliers[0]!)).toEqual(BOX_OUTLIER.split(' '));
        expect(outliers[0]!.getAttribute('r')).toBe('3.5');
    });

    it("sorts a caller's five figures given out of order", () => {
        const box = (summary: BoxPlotGroup['summary']) => {
            const root = draw({ groups: [{ id: 'drive', label: 'Drivetrain', summary }] });
            const html = one(root, 'box-plot-group').outerHTML;
            cleanup();
            return html;
        };
        const ordered = box({
            low: 1.2,
            q1: 1.8,
            median: 2.3,
            q3: 3,
            high: 4.1,
            outliers: [5, 4.6],
        });
        const muddled = box({
            low: 4.1,
            q1: 3,
            median: 2.3,
            q3: 1.8,
            high: 1.2,
            outliers: [4.6, 5],
        });
        expect(muddled).toBe(ordered);
        expect(muddled).not.toContain('width="-');
    });

    it('names each group and summarises the chart, with the figures in a table', () => {
        const root = draw();
        const groups = all(root, 'box-plot-group');
        expect(groups).toHaveLength(3);
        expect(groups[2]!.getAttribute('aria-label')).toBe(
            'Drivetrain: median 2.3 h, middle half 1.8 h to 3 h, 3 of 3',
        );
        const chart = one(root, 'box-plot');
        expect(chart.getAttribute('aria-describedby')).toBe(one(root, 'box-plot-summary').id);
        expect(one(root, 'box-plot-summary').textContent).toBe('Groups: 3');
        const rows = [...root.querySelectorAll('tbody tr')].map((row) =>
            [...row.querySelectorAll('td')].map((cell) => cell.textContent),
        );
        expect(rows[2]).toEqual(['Drivetrain', '2.3 h', '1.8 h to 3 h', '1.2 h to 4.1 h', 'none']);
    });

    it('is one tab stop whose arrows move along the groups, clamp and say the group', () => {
        const root = draw();
        const groups = all(root, 'box-plot-group');
        expect(groups.map((group) => group.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
        act(() => groups[0]!.focus());
        const list = one(root, 'box-plot-groups');
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(all(root, 'box-plot-group')[1]);
        const status = one(root, 'box-plot-status');
        expect(status.textContent).toBe('Brakes: median 1.2 h, middle half 0.9 h to 1.6 h, 2 of 3');
        fireEvent.keyDown(list, { key: 'End' });
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        expect(status.textContent).toMatch(/^Drivetrain/);
        fireEvent.keyDown(list, { key: 'ArrowDown' });
        expect(status.textContent).toMatch(/^Drivetrain/);
        fireEvent.keyDown(list, { key: 'Home' });
        expect(status.textContent).toMatch(/^Tune-up/);
    });

    it('moves with ArrowDown when horizontal, and ignores ArrowRight', () => {
        const root = draw({ orientation: 'horizontal' });
        act(() => all(root, 'box-plot-group')[0]!.focus());
        const list = one(root, 'box-plot-groups');
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        expect(one(root, 'box-plot-status').textContent).toBe('');
        fireEvent.keyDown(list, { key: 'ArrowDown' });
        expect(one(root, 'box-plot-status').textContent).toMatch(/^Brakes/);
    });

    it('cuts a long name on a row short with an ellipsis, and names it whole everywhere else', () => {
        const groups = [
            { ...JOBS[0]!, label: 'E-bike service with battery check' },
            ...JOBS.slice(1),
        ];
        const root = draw({ groups, orientation: 'horizontal' });
        const drawn = [...root.querySelectorAll('svg text')].map((text) => text.textContent ?? '');
        const cut = drawn.find((text) => text.startsWith('E-bike'))!;
        expect(cut.endsWith('\u2026')).toBe(true);
        expect(cut.length).toBeLessThan('E-bike service with battery check'.length);
        expect(drawn).not.toContain('E-bike service with battery check');
        expect(all(root, 'box-plot-group')[0]!.getAttribute('aria-label')).toContain(
            'E-bike service with battery check',
        );
        expect(root.querySelector('table')!.textContent).toContain(
            'E-bike service with battery check',
        );
        act(() => all(root, 'box-plot-group')[0]!.focus());
        expect(one(root, 'box-plot-readout').textContent).toContain(
            'E-bike service with battery check',
        );
    });

    it('takes rows and ArrowDown on a phone by itself, unless an orientation is given', () => {
        const measure = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function () {
            return { ...measure.call(this), width: 360 } as DOMRect;
        };
        try {
            const root = draw();
            act(() => all(root, 'box-plot-group')[0]!.focus());
            fireEvent.keyDown(one(root, 'box-plot-groups'), { key: 'ArrowDown' });
            expect(one(root, 'box-plot-status').textContent).toMatch(/^Brakes/);
            // The readout opens under the held row, from the inline start, inside the phone.
            const readout = one(root, 'box-plot-readout');
            expect(readout.style.left).toBe('0px');
            expect(readout.style.top).toMatch(/^calc\(/);
            cleanup();
            const asked = draw({ orientation: 'vertical' });
            act(() => all(asked, 'box-plot-group')[0]!.focus());
            fireEvent.keyDown(one(asked, 'box-plot-groups'), { key: 'ArrowDown' });
            expect(one(asked, 'box-plot-status').textContent).toBe('');
        } finally {
            Element.prototype.getBoundingClientRect = measure;
        }
    });

    it('goes on with ArrowLeft on a right-to-left page, the drawing itself left to right', () => {
        const page = document.body.appendChild(document.createElement('div'));
        page.setAttribute('dir', 'rtl');
        const root = render(
            <BoxPlot groups={JOBS} label="Time on the bench" unit="h" locale="en" />,
            {
                container: page,
            },
        ).container;
        expect(root.querySelector('svg')!.getAttribute('direction')).toBe('ltr');
        act(() => all(root, 'box-plot-group')[0]!.focus());
        const list = one(root, 'box-plot-groups');
        fireEvent.keyDown(list, { key: 'ArrowLeft' });
        expect(one(root, 'box-plot-status').textContent).toMatch(/^Brakes/);
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        expect(one(root, 'box-plot-status').textContent).toMatch(/^Tune-up/);
        cleanup();
        page.remove();
    });

    it('hides the Escape that lets a group go from a dialog round it; the next one is its', () => {
        const root = draw();
        const heard: string[] = [];
        const listen = (event: KeyboardEvent) => heard.push(event.key);
        document.addEventListener('keydown', listen);
        const list = one(root, 'box-plot-groups');
        act(() => all(root, 'box-plot-group')[0]!.focus());
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        heard.length = 0;
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(heard).toEqual([]);
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', listen);
    });

    it('reads the held group out and rings the focused one, and Escape lets it go', () => {
        const root = draw();
        const list = one(root, 'box-plot-groups');
        act(() => all(root, 'box-plot-group')[0]!.focus());
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        const ring = one(root, 'box-plot-focus');
        expect(classesOf(ring)).toEqual([...CHART_MARK_FOCUS.split(' '), 'print:hidden']);
        expect(list.lastElementChild).toBe(ring);
        expect(one(root, 'box-plot-readout').textContent).toBe(
            'BrakesMedian1.2 hMiddle half0.9 h to 1.6 hWhiskers0.5 h to 2.2 hOutliersnone',
        );
        // Each figure is isolated left to right, so a signed amount and its unit keep their order.
        expect(one(root, 'box-plot-readout').querySelectorAll('[dir="ltr"]')).toHaveLength(4);
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(root.querySelector('[data-slot="box-plot-readout"]')).toBeNull();
        expect(root.querySelector('[data-slot="box-plot-focus"]')).not.toBeNull();
    });

    it('draws no ring for a group the pointer reached, and reads the one it moves over', () => {
        const root = draw();
        const list = one(root, 'box-plot-groups');
        fireEvent.pointerDown(list);
        act(() => all(root, 'box-plot-group')[0]!.focus());
        expect(root.querySelector('[data-slot="box-plot-focus"]')).toBeNull();
        fireEvent.pointerEnter(all(root, 'box-plot-group')[2]!);
        expect(all(root, 'box-plot-group')[2]!.getAttribute('data-active')).toBe('');
        fireEvent.pointerLeave(list);
        expect(all(root, 'box-plot-group')[0]!.getAttribute('data-active')).toBe('');
    });

    it('leaves Enter to the page', () => {
        const root = draw();
        act(() => all(root, 'box-plot-group')[0]!.focus());
        expect(fireEvent.keyDown(one(root, 'box-plot-groups'), { key: 'Enter' })).toBe(true);
    });

    it('draws the table in the chart place with table="toggle", and prints it with printTable', () => {
        const root = draw({ table: 'toggle', printTable: true });
        const table = () => one(root, 'table-container');
        expect(table().className).toContain('print:not-sr-only');
        fireEvent.click(one(root, 'box-plot-head').querySelectorAll('button')[1]!);
        expect(root.querySelector('[data-slot="box-plot-plot"]')).toBeNull();
        expect(table().className).not.toContain('sr-only');
    });

    it('draws its loading, error and empty states', () => {
        expect(one(draw({ loading: true }), 'box-plot').getAttribute('aria-busy')).toBe('true');
        cleanup();
        const retried: number[] = [];
        const failed = draw({ error: 'The jobs did not load.', onRetry: () => retried.push(1) });
        fireEvent.click(one(failed, 'box-plot-error').querySelector('button')!);
        expect(retried).toEqual([1]);
        cleanup();
        const empty = draw({ groups: [{ id: 'a', label: 'A', values: [] }] });
        expect(one(empty, 'empty-state').textContent).toContain('No data');
    });
});

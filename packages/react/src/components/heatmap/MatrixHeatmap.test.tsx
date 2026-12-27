import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import { MatrixHeatmap } from './MatrixHeatmap';
import type { MatrixHeatmapProps } from './MatrixHeatmap';
import { HEATMAP_CELL, HEATMAP_PLATE, HEATMAP_RING, HEATMAP_STEP_FILL } from './heatmapClasses';

afterEach(cleanup);

// Bikes checked in, by weekday and hour.
const ROWS = [
    { id: 'mon', label: 'Monday' },
    { id: 'tue', label: 'Tuesday' },
];
const COLUMNS = [
    { id: '9', label: '09' },
    { id: '10', label: '10' },
    { id: '11', label: '11' },
];
const VALUES = [0, 2, 8, null, 6];

const draw = (props: Partial<MatrixHeatmapProps> = {}): HTMLElement =>
    render(
        <MatrixHeatmap
            label="Bikes checked in"
            rows={ROWS}
            columns={COLUMNS}
            values={VALUES}
            locale="en"
            {...props}
        />,
    ).container;

const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) throw new Error(`no ${slot}`);
    return found;
};
const classesOf = (element: Element): string[] => element.getAttribute('class')!.split(' ');

describe('MatrixHeatmap', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', () => {
        const root = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        fireEvent.pointerDown(one(root, 'heatmap-grid'));
        fireEvent.keyDown(document.body, { key: 'Tab' });
        act(() => all(root, 'heatmap-cell')[0]!.focus());
        expect(root.querySelector('[data-slot="heatmap-focus"]')).not.toBeNull();
    });

    it('draws each cell a step of the scale, a missing one zero and a null one hatched', () => {
        const root = draw();
        const cells = all(root, 'heatmap-cell');
        expect(cells.map((cell) => cell.getAttribute('data-step'))).toEqual([
            '0',
            '1',
            '4',
            '-1',
            '3',
            '0',
        ]);
        expect(cells.map((cell) => cell.getAttribute('aria-label'))).toEqual([
            'Monday, 09: 0',
            'Monday, 10: 2',
            'Monday, 11: 8',
            'Tuesday, 09: No data',
            'Tuesday, 10: 6',
            'Tuesday, 11: 0',
        ]);
        expect(classesOf(cells[2]!)).toEqual([
            ...HEATMAP_CELL.split(' '),
            ...HEATMAP_STEP_FILL[4].split(' '),
        ]);
        expect(cells[3]!.getAttribute('style')).toContain(
            root.querySelector('pattern')!.getAttribute('id'),
        );
    });

    it('names the rows and the columns, and summarises the matrix', () => {
        const root = draw();
        const summary = one(root, 'heatmap-summary');
        expect(one(root, 'matrix-heatmap').getAttribute('aria-describedby')).toBe(summary.id);
        expect(summary.textContent).toBe('Rows: 2, columns: 3, the most: 8');
        const names = [...one(root, 'heatmap-row-names').querySelectorAll('span')];
        expect(names.map((name) => name.textContent)).toEqual(['Monday', 'Tuesday']);
        const columns = [...one(root, 'heatmap-plot').querySelectorAll(':scope > span')];
        expect(columns.map((column) => column.textContent)).toEqual(['09', '10', '11']);
        const grid = root.querySelector('[role="grid"]')!;
        expect([grid.getAttribute('aria-rowcount'), grid.getAttribute('aria-colcount')]).toEqual([
            '2',
            '3',
        ]);
    });

    it('prints the values above zero on card plates with showValues, and none without', () => {
        expect(draw().querySelector('[data-slot="heatmap-plate"]')).toBeNull();
        cleanup();
        const root = draw({ showValues: true });
        const plates = all(root, 'heatmap-plate');
        // Zero has no plate: its `--muted` step is its own answer, and so has no data.
        expect(plates.map((plate) => plate.textContent)).toEqual(['2', '8', '6']);
        expect(classesOf(plates[0]!)).toEqual(HEATMAP_PLATE.split(' '));
        // A value wider than its cell is cut with an ellipsis; the readout carries it whole.
        expect(classesOf(plates[0]!)).toContain('truncate');
        expect(one(root, 'heatmap-values').getAttribute('aria-hidden')).toBe('true');
    });

    it("writes a plate in the caller's formatValue, as the readout and the table do", () => {
        const root = draw({ showValues: true, formatValue: (value) => `${value} bikes` });
        expect(all(root, 'heatmap-plate').map((plate) => plate.textContent)).toEqual([
            '2 bikes',
            '8 bikes',
            '6 bikes',
        ]);
    });

    it('draws at the scale --brix-heatmap-scale sets, 1 unless the touch size sets it', () => {
        const root = draw();
        expect(classesOf(one(root, 'matrix-heatmap'))).toContain('[--brix-heatmap-scale:1]');
        expect(one(root, 'heatmap-plot').getAttribute('style')).toContain(
            'width: calc(114px * var(--brix-heatmap-scale, 1))',
        );
    });

    it('draws the table in the chart place with table="toggle", its buttons in the tab order', () => {
        const root = draw({ table: 'toggle', onCellPress: () => undefined });
        const table = () => one(root, 'table-container');
        expect(table().className).toContain('sr-only');
        const options = () => [...one(root, 'heatmap-head').querySelectorAll('button')];
        expect(options().map((option) => option.textContent)).toEqual(['Chart', 'Table']);
        fireEvent.click(options()[1]!);
        expect(root.querySelector('[data-slot="heatmap-box"]')).toBeNull();
        expect(table().className).not.toContain('sr-only');
        const buttons = [...table().querySelectorAll('button')];
        expect(buttons.map((button) => button.getAttribute('tabindex'))).toEqual(
            Array(6).fill(null),
        );
        // The corner over the row names is a plain cell, not a head with no name.
        expect(root.querySelector('thead tr')!.firstElementChild!.tagName).toBe('TD');
        fireEvent.click(options()[0]!);
        expect(root.querySelector('[data-slot="heatmap-box"]')).not.toBeNull();
    });

    it('starts the tab stop on the first cell; the arrows, Home and End move it and clamp', () => {
        const root = draw();
        const cells = all(root, 'heatmap-cell');
        expect(cells.map((cell) => cell.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        act(() => cells[0]!.focus());
        const grid = one(root, 'heatmap-grid');
        const status = one(root, 'heatmap-status');
        fireEvent.keyDown(grid, { key: 'ArrowRight' });
        expect(status.textContent).toBe('Monday, 10: 2');
        expect(document.activeElement).toBe(cells[1]);
        fireEvent.keyDown(grid, { key: 'ArrowDown' });
        fireEvent.keyDown(grid, { key: 'ArrowDown' });
        expect(status.textContent).toBe('Tuesday, 10: 6');
        fireEvent.keyDown(grid, { key: 'End' });
        expect(status.textContent).toBe('Tuesday, 11: 0');
        fireEvent.keyDown(grid, { key: 'Home', ctrlKey: true });
        expect(status.textContent).toBe('Monday, 09: 0');
    });

    it('moves ArrowRight towards the start of the drawing right to left', () => {
        const root = draw();
        const grid = one(root, 'heatmap-grid');
        // The direction is read off the grid as the key goes down; jsdom inherits none.
        grid.style.direction = 'rtl';
        act(() => all(root, 'heatmap-cell')[1]!.focus());
        fireEvent.keyDown(grid, { key: 'ArrowRight' });
        expect(one(root, 'heatmap-status').textContent).toBe('Monday, 09: 0');
    });

    it('reads the held cell out with its step and rings it, and Escape lets it go', () => {
        const root = draw({ valueLabel: 'Bikes checked in' });
        act(() => all(root, 'heatmap-cell')[4]!.focus());
        expect(one(root, 'heatmap-readout').textContent).toBe(
            'Tuesday, 10Bikes checked in6Step: 5 to 6 of 8',
        );
        const ring = one(root, 'heatmap-focus');
        expect(classesOf(ring)).toEqual([
            ...CHART_MARK_FOCUS.split(' '),
            HEATMAP_RING,
            'print:hidden',
        ]);
        expect([ring.getAttribute('width'), ring.getAttribute('height')]).toEqual(['38', '30']);
        // 2px past a 1px gap on the screen at every scale: the edge is 2 screen pixels out.
        expect(ring.getAttribute('style')).toContain(
            'width: calc(34px + 4px / var(--brix-heatmap-scale, 1))',
        );
        fireEvent.keyDown(one(root, 'heatmap-grid'), { key: 'Escape' });
        expect(root.querySelector('[data-slot="heatmap-readout"]')).toBeNull();
    });

    it('calls onCellPress once on Space and on a click, only where it is given', () => {
        const pressed: unknown[][] = [];
        const root = draw({ onCellPress: (...args) => pressed.push(args) });
        const grid = one(root, 'heatmap-grid');
        act(() => all(root, 'heatmap-cell')[3]!.focus());
        fireEvent.keyDown(grid, { key: ' ' });
        fireEvent.keyDown(grid, { key: ' ', repeat: true });
        fireEvent.click(all(root, 'heatmap-cell')[2]!);
        expect(pressed).toEqual([
            [ROWS[1], COLUMNS[0], null],
            [ROWS[0], COLUMNS[2], 8],
        ]);
        const buttons = [...one(root, 'table-container').querySelectorAll('button')];
        expect(buttons.map((button) => button.getAttribute('tabindex'))).toEqual(
            Array(6).fill('-1'),
        );
        cleanup();
        const quiet = draw();
        act(() => all(quiet, 'heatmap-cell')[0]!.focus());
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        all(quiet, 'heatmap-cell')[0]!.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
    });

    it('holds every value in a table, a row per row, behind the drawing', () => {
        const table = one(draw(), 'table-container');
        expect(table.className).toContain('sr-only');
        expect([...table.querySelectorAll('tbody tr')].map((row) => row.textContent)).toEqual([
            'Monday028',
            'TuesdayNo data60',
        ]);
    });

    it('draws its loading, error and empty states', () => {
        const loading = draw({ loading: true, rows: [], columns: [] });
        expect(one(loading, 'matrix-heatmap').getAttribute('aria-busy')).toBe('true');
        expect(one(loading, 'heatmap-loading').querySelectorAll('rect')).toHaveLength(66);
        cleanup();
        expect(one(draw({ error: 'The bikes did not load.' }), 'heatmap-error').textContent).toBe(
            'The bikes did not load.',
        );
        cleanup();
        expect(draw({ columns: [] }).querySelector('[data-slot="empty-state"]')).not.toBeNull();
    });
});

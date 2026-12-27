import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import MatrixHeatmap from './MatrixHeatmap.vue';
import { HEATMAP_CELL, HEATMAP_PLATE, HEATMAP_RING, HEATMAP_STEP_FILL } from './heatmapClasses';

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

const draw = (props: Record<string, unknown> = {}) =>
    mount(MatrixHeatmap, {
        props: {
            label: 'Bikes checked in',
            rows: ROWS,
            columns: COLUMNS,
            values: VALUES,
            locale: 'en',
            ...props,
        },
        attachTo: document.body,
    });

const cellsOf = (wrapper: ReturnType<typeof draw>) => wrapper.findAll('[data-slot="heatmap-cell"]');

describe('MatrixHeatmap', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', async () => {
        const wrapper = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        await wrapper.get('[data-slot="heatmap-grid"]').trigger('pointerdown');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        await wrapper.findAll('[data-slot="heatmap-cell"]')[0]!.trigger('focus');
        expect(wrapper.find('[data-slot="heatmap-focus"]').exists()).toBe(true);
        wrapper.unmount();
    });

    it('draws each cell a step of the scale, a missing one zero and a null one hatched', () => {
        const wrapper = draw();
        const cells = cellsOf(wrapper);
        expect(cells.map((cell) => cell.attributes('data-step'))).toEqual([
            '0',
            '1',
            '4',
            '-1',
            '3',
            '0',
        ]);
        expect(cells.map((cell) => cell.attributes('aria-label'))).toEqual([
            'Monday, 09: 0',
            'Monday, 10: 2',
            'Monday, 11: 8',
            'Tuesday, 09: No data',
            'Tuesday, 10: 6',
            'Tuesday, 11: 0',
        ]);
        expect(cells[2]!.classes()).toEqual([
            ...HEATMAP_CELL.split(' '),
            ...HEATMAP_STEP_FILL[4].split(' '),
        ]);
        expect(cells[3]!.attributes('style')).toContain(wrapper.get('pattern').attributes('id'));
        wrapper.unmount();
    });

    it('names the rows and the columns, and summarises the matrix', () => {
        const wrapper = draw();
        const root = wrapper.get('[data-slot="matrix-heatmap"]');
        const summary = wrapper.get('[data-slot="heatmap-summary"]');
        expect(root.attributes('aria-describedby')).toBe(summary.attributes('id'));
        expect(summary.text()).toBe('Rows: 2, columns: 3, the most: 8');
        const names = wrapper.findAll('[data-slot="heatmap-row-names"] span');
        expect(names.map((name) => name.text())).toEqual(['Monday', 'Tuesday']);
        const columns = wrapper.findAll('[data-slot="heatmap-plot"] > span');
        expect(columns.map((column) => column.text())).toEqual(['09', '10', '11']);
        const grid = wrapper.get('[role="grid"]');
        expect([grid.attributes('aria-rowcount'), grid.attributes('aria-colcount')]).toEqual([
            '2',
            '3',
        ]);
        expect(cellsOf(wrapper)[4]!.attributes('aria-colindex')).toBe('2');
        wrapper.unmount();
    });

    it('prints the values above zero on card plates with showValues, and none without', () => {
        const plain = draw();
        expect(plain.find('[data-slot="heatmap-plate"]').exists()).toBe(false);
        plain.unmount();
        const wrapper = draw({ showValues: true });
        const plates = wrapper.findAll('[data-slot="heatmap-plate"]');
        // Zero has no plate: its `--muted` step is its own answer, and so has no data.
        expect(plates.map((plate) => plate.text())).toEqual(['2', '8', '6']);
        expect(plates[0]!.classes()).toEqual(HEATMAP_PLATE.split(' '));
        // A value wider than its cell is cut with an ellipsis; the readout carries it whole.
        expect(plates[0]!.classes()).toContain('truncate');
        expect(wrapper.get('[data-slot="heatmap-values"]').attributes('aria-hidden')).toBe('true');
        wrapper.unmount();
    });

    it("writes a plate in the caller's formatValue, as the readout and the table do", () => {
        const wrapper = draw({
            showValues: true,
            formatValue: (value: number) => `${value} bikes`,
        });
        const plates = wrapper.findAll('[data-slot="heatmap-plate"]');
        expect(plates.map((plate) => plate.text())).toEqual(['2 bikes', '8 bikes', '6 bikes']);
        wrapper.unmount();
    });

    it('draws at the scale --brix-heatmap-scale sets, 1 unless the touch size sets it', () => {
        const wrapper = draw();
        expect(wrapper.get('[data-slot="matrix-heatmap"]').classes()).toContain(
            '[--brix-heatmap-scale:1]',
        );
        const plot = wrapper.get('[data-slot="heatmap-plot"]').attributes('style');
        expect(plot).toContain('width: calc(114px * var(--brix-heatmap-scale, 1))');
        wrapper.unmount();
    });

    it('draws the table in the chart place with table="toggle", its buttons in the tab order', async () => {
        const wrapper = draw({ table: 'toggle', onCellPress: () => undefined });
        const table = () => wrapper.get('[data-slot="table-container"]').element;
        expect(table().className).toContain('sr-only');
        const options = wrapper.findAll('[data-slot="heatmap-head"] button');
        expect(options.map((option) => option.text())).toEqual(['Chart', 'Table']);
        await options[1]!.trigger('click');
        expect(wrapper.find('[data-slot="heatmap-box"]').exists()).toBe(false);
        expect(table().className).not.toContain('sr-only');
        const buttons = wrapper.findAll('[data-slot="table-container"] button');
        expect(buttons.map((button) => button.attributes('tabindex'))).toEqual(
            Array(6).fill(undefined),
        );
        // The corner over the row names is a plain cell, not a head with no name.
        expect(wrapper.get('thead tr').element.firstElementChild!.tagName).toBe('TD');
        await options[0]!.trigger('click');
        expect(wrapper.find('[data-slot="heatmap-box"]').exists()).toBe(true);
        wrapper.unmount();
    });

    it('starts the tab stop on the first cell; the arrows, Home and End move it and clamp', async () => {
        const wrapper = draw();
        const cells = cellsOf(wrapper);
        expect(cells.map((cell) => cell.attributes('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        (cells[0]!.element as SVGElement).focus();
        await cells[0]!.trigger('focus');
        const grid = wrapper.get('[data-slot="heatmap-grid"]');
        const status = wrapper.get('[data-slot="heatmap-status"]');
        await grid.trigger('keydown', { key: 'ArrowRight' });
        await wrapper.vm.$nextTick();
        expect(status.text()).toBe('Monday, 10: 2');
        expect(document.activeElement).toBe(cells[1]!.element);
        await grid.trigger('keydown', { key: 'ArrowDown' });
        expect(status.text()).toBe('Tuesday, 10: 6');
        await grid.trigger('keydown', { key: 'ArrowDown' });
        expect(status.text()).toBe('Tuesday, 10: 6');
        await grid.trigger('keydown', { key: 'End' });
        expect(status.text()).toBe('Tuesday, 11: 0');
        await grid.trigger('keydown', { key: 'Home', ctrlKey: true });
        expect(status.text()).toBe('Monday, 09: 0');
        wrapper.unmount();
    });

    it('moves ArrowRight towards the start of the drawing right to left', async () => {
        const wrapper = draw();
        const grid = wrapper.get('[data-slot="heatmap-grid"]');
        // The direction is read off the grid as the key goes down; jsdom inherits none.
        (grid.element as SVGElement).style.direction = 'rtl';
        await cellsOf(wrapper)[1]!.trigger('focus');
        await grid.trigger('keydown', { key: 'ArrowRight' });
        expect(wrapper.get('[data-slot="heatmap-status"]').text()).toBe('Monday, 09: 0');
        wrapper.unmount();
    });

    it('reads the held cell out with its step and rings it, and Escape lets it go', async () => {
        const wrapper = draw({ valueLabel: 'Bikes checked in' });
        await cellsOf(wrapper)[4]!.trigger('focus');
        expect(wrapper.get('[data-slot="heatmap-readout"]').text()).toBe(
            'Tuesday, 10Bikes checked in6Step: 5 to 6 of 8',
        );
        const ring = wrapper.get('[data-slot="heatmap-focus"]');
        expect(ring.classes()).toEqual([
            ...CHART_MARK_FOCUS.split(' '),
            HEATMAP_RING,
            'print:hidden',
        ]);
        expect([ring.attributes('width'), ring.attributes('height')]).toEqual(['38', '30']);
        // 2px past a 1px gap on the screen at every scale: the edge is 2 screen pixels out.
        expect(ring.attributes('style')).toContain(
            'width: calc(34px + 4px / var(--brix-heatmap-scale, 1))',
        );
        await wrapper.get('[data-slot="heatmap-grid"]').trigger('keydown', { key: 'Escape' });
        expect(wrapper.find('[data-slot="heatmap-readout"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('calls cell-press once on Enter and on a click, only where it is listened for', async () => {
        const pressed: unknown[][] = [];
        const wrapper = draw({ onCellPress: (...args: unknown[]) => pressed.push(args) });
        const grid = wrapper.get('[data-slot="heatmap-grid"]');
        await cellsOf(wrapper)[3]!.trigger('focus');
        await grid.trigger('keydown', { key: ' ' });
        await grid.trigger('keydown', { key: ' ', repeat: true });
        await cellsOf(wrapper)[2]!.trigger('click');
        expect(pressed).toEqual([
            [ROWS[1], COLUMNS[0], null],
            [ROWS[0], COLUMNS[2], 8],
        ]);
        const buttons = wrapper.findAll('[data-slot="table-container"] button');
        expect(buttons.map((button) => button.attributes('tabindex'))).toEqual(Array(6).fill('-1'));
        wrapper.unmount();
        const quiet = draw();
        await cellsOf(quiet)[0]!.trigger('focus');
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            bubbles: true,
            cancelable: true,
        });
        cellsOf(quiet)[0]!.element.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        quiet.unmount();
    });

    it('holds every value in a table, a row per row, behind the drawing', () => {
        const wrapper = draw();
        const table = wrapper.get('[data-slot="table-container"]');
        expect(table.element.className).toContain('sr-only');
        expect(table.findAll('tbody tr').map((row) => row.text())).toEqual([
            'Monday028',
            'TuesdayNo data60',
        ]);
        wrapper.unmount();
    });

    it('draws its loading, error and empty states', () => {
        const loading = draw({ loading: true, rows: [], columns: [] });
        expect(loading.get('[data-slot="matrix-heatmap"]').attributes('aria-busy')).toBe('true');
        expect(loading.findAll('[data-slot="heatmap-loading"] rect')).toHaveLength(66);
        loading.unmount();
        const failed = draw({ error: 'The bikes did not load.' });
        expect(failed.get('[data-slot="heatmap-error"]').text()).toBe('The bikes did not load.');
        failed.unmount();
        const empty = draw({ columns: [] });
        expect(empty.find('[data-slot="empty-state"]').exists()).toBe(true);
        empty.unmount();
    });
});

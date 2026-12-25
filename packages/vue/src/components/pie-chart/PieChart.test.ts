import { mount } from '@vue/test-utils';
import { h } from 'vue';
import { describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import PieChart from './PieChart.vue';
import type { PieSlice } from './pieSlice';
import { PIE_CENTRE_VALUE, PIE_CHART_SWATCH_OTHER, PIE_OTHER, PIE_SLICE } from './pieChartClasses';

const JOBS: PieSlice[] = [
    { id: 'tune', label: 'Tune-up', value: 42 },
    { id: 'brakes', label: 'Brakes', value: 28 },
    { id: 'wheels', label: 'Wheels and tyres', value: 23 },
    { id: 'drive', label: 'Drivetrain', value: 17 },
    { id: 'ebike', label: 'E-bike service', value: 11 },
    { id: 'bells', label: 'Bells', value: 5 },
    { id: 'lights', label: 'Lights', value: 4 },
];

const draw = (props: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
    mount(PieChart, {
        props: { slices: JOBS, label: 'Jobs by type', locale: 'en', ...props },
        attachTo: document.body,
        ...extra,
    });

const slicesOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="pie-chart-slice"]');

describe('PieChart', () => {
    it('draws five coloured slices and a hatched "Other" last, with its inner ring', () => {
        const wrapper = draw();
        const slices = slicesOf(wrapper);
        expect(slices).toHaveLength(6);
        expect(slices.map((slice) => (slice.element as SVGElement).style.fill)).toEqual([
            'var(--series-1)',
            'var(--series-2)',
            'var(--series-3)',
            'var(--series-4)',
            'var(--series-5)',
            expect.stringMatching(/^url\(#.+-hatch\)$/),
        ]);
        expect(slices[5]!.attributes('data-other')).toBe('');
        expect(slices[0]!.classes()).toEqual(PIE_SLICE.split(' '));
        const ring = wrapper.get('[data-slot="pie-chart-other-ring"]');
        expect(ring.classes()).toEqual(PIE_OTHER.split(' '));
        const hatch = wrapper.get('pattern');
        expect(slices[5]!.attributes('style')).toContain(hatch.attributes('id'));
        wrapper.unmount();
    });

    it('takes a role the caller names, and ignores one that is not a custom property', () => {
        const wrapper = draw({
            slices: [
                { id: 'a', label: 'A', value: 1, role: '--warning' },
                { id: 'b', label: 'B', value: 1, role: 'red' },
            ],
        });
        const fills = slicesOf(wrapper).map((slice) => (slice.element as SVGElement).style.fill);
        expect(fills).toEqual(['var(--warning)', 'var(--series-2)']);
        wrapper.unmount();
    });

    it('names each slice, and summarises the chart with what "Other" holds and what is left out', () => {
        const wrapper = draw({
            slices: [...JOBS, { id: 'locks', label: 'Locks', value: 0 }],
        });
        expect(slicesOf(wrapper)[1]!.attributes('aria-label')).toBe('Brakes: 28, 21.5%, 2 of 6');
        const root = wrapper.get('[data-slot="pie-chart"]');
        expect(root.attributes('role')).toBe('group');
        expect(root.attributes('aria-label')).toBe('Jobs by type');
        const summary = wrapper.get('[data-slot="pie-chart-summary"]');
        expect(root.attributes('aria-describedby')).toBe(summary.attributes('id'));
        expect(summary.text()).toBe(
            'Parts: 6, in all: 130. Other: Bells, Lights. Left out, with no value above zero: Locks',
        );
        wrapper.unmount();
    });

    it('holds the legend away from assistive technology and the data in a table', () => {
        const wrapper = draw({ formatValue: (value: number) => `${value} jobs` });
        expect(wrapper.get('[data-slot="pie-chart-legend"]').attributes('aria-hidden')).toBe(
            'true',
        );
        const legend = wrapper.findAll('[data-slot="pie-chart-legend"] li');
        expect(legend[0]!.text()).toBe('Tune-up42 jobs · 32.3%');
        expect(legend[5]!.find('span').classes()).toEqual(
            expect.arrayContaining(PIE_CHART_SWATCH_OTHER.split(' ')),
        );
        const table = wrapper.get('[data-slot="table-container"]');
        expect(table.get('caption').text()).toBe('Jobs by type: the data');
        expect(table.findAll('thead th').map((cell) => cell.text())).toEqual([
            'Part',
            'Value',
            'Share',
        ]);
        expect(table.findAll('tbody tr')[5]!.text()).toBe('Other9 jobs6.9%');
        expect(table.get('tfoot').text()).toBe('Total130 jobs100%');
        wrapper.unmount();
    });

    it('is one tab stop whose arrows move, clamp, and say the slice in a polite status', async () => {
        const wrapper = draw();
        const slices = slicesOf(wrapper);
        expect(slices.map((slice) => slice.attributes('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        (slices[0]!.element as SVGElement).focus();
        await slices[0]!.trigger('focus');
        const group = wrapper.get('[data-slot="pie-chart-slices"]');
        await group.trigger('keydown', { key: 'ArrowRight' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(slices[1]!.element);
        const status = wrapper.get('[data-slot="pie-chart-status"]');
        expect(status.attributes('aria-live')).toBe('polite');
        expect(status.text()).toBe('Brakes: 28, 21.5%, 2 of 6');
        expect(slicesOf(wrapper)[1]!.attributes('tabindex')).toBe('0');
        await group.trigger('keydown', { key: 'End' });
        await group.trigger('keydown', { key: 'ArrowRight' });
        expect(status.text()).toBe('Other: 9, 6.9%, 6 of 6');
        await group.trigger('keydown', { key: 'Home' });
        await group.trigger('keydown', { key: 'ArrowLeft' });
        expect(status.text()).toBe('Tune-up: 42, 32.3%, 1 of 6');
        wrapper.unmount();
    });

    it('focuses the slice the arrows reach after the slices are put in another order', async () => {
        const wrapper = draw({ slices: JOBS.slice(0, 3) });
        await wrapper.setProps({ slices: [JOBS[2]!, JOBS[0]!, JOBS[1]!] });
        (slicesOf(wrapper)[0]!.element as SVGElement).focus();
        await slicesOf(wrapper)[0]!.trigger('focus');
        await wrapper
            .get('[data-slot="pie-chart-slices"]')
            .trigger('keydown', { key: 'ArrowRight' });
        await wrapper.vm.$nextTick();
        expect((document.activeElement as Element).getAttribute('aria-label')).toBe(
            'Tune-up: 42, 45.2%, 2 of 3',
        );
        wrapper.unmount();
    });

    it('lifts the held slice and rings it past its gap, and Escape lets it go', async () => {
        const wrapper = draw({ hole: true });
        const group = wrapper.get('[data-slot="pie-chart-slices"]');
        await slicesOf(wrapper)[0]!.trigger('focus');
        await group.trigger('keydown', { key: 'ArrowDown' });
        const lifted = slicesOf(wrapper)[1]!.element.parentElement!;
        expect(lifted.getAttribute('transform')).toMatch(/^translate\(/);
        const ring = wrapper.get('[data-slot="pie-chart-focus"]');
        expect(ring.classes()).toEqual(CHART_MARK_FOCUS.split(' '));
        const centre = wrapper.get('[data-slot="pie-chart-centre"]');
        expect(centre.findAll('text').map((text) => text.text())).toEqual(['21.5%', 'Brakes · 28']);
        await group.trigger('keydown', { key: 'Escape' });
        expect(wrapper.find('[data-slot="pie-chart-focus"]').exists()).toBe(false);
        expect(centre.findAll('text').map((text) => text.text())).toEqual(['130', 'Total']);
        expect(centre.get('text').classes()).toEqual(PIE_CENTRE_VALUE.split(' '));
        wrapper.unmount();
    });

    it('draws no ring for a slice the pointer reached', async () => {
        const wrapper = draw();
        const group = wrapper.get('[data-slot="pie-chart-slices"]');
        await group.trigger('pointerdown');
        await slicesOf(wrapper)[2]!.trigger('focus');
        expect(wrapper.find('[data-slot="pie-chart-focus"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="pie-chart-readout"]').text()).toBe(
            'Wheels and tyres23 · 17.7%',
        );
        wrapper.unmount();
    });

    it('calls slice-press on Enter and on a click only where it is listened for', async () => {
        const pressed: unknown[][] = [];
        const wrapper = draw({ onSlicePress: (...args: unknown[]) => pressed.push(args) });
        const group = wrapper.get('[data-slot="pie-chart-slices"]');
        await slicesOf(wrapper)[0]!.trigger('focus');
        await group.trigger('keydown', { key: 'End' });
        await group.trigger('keydown', { key: 'Enter' });
        await group.trigger('keydown', { key: 'Enter', repeat: true });
        await slicesOf(wrapper)[0]!.trigger('click');
        expect(pressed).toEqual([
            [null, [JOBS[5], JOBS[6]]],
            [JOBS[0], []],
        ]);
        wrapper.unmount();
        const quiet = draw();
        await slicesOf(quiet)[0]!.trigger('click');
        expect(quiet.emitted('slice-press')).toBeUndefined();
        quiet.unmount();
    });

    it('takes the centre slot in the hole', () => {
        const wrapper = draw(
            { hole: 0.7 },
            { slots: { centre: ({ total }: { total: string }) => h('b', `${total} jobs`) } },
        );
        expect(wrapper.get('[data-slot="pie-chart-centre-slot"]').text()).toBe('130 jobs');
        expect(wrapper.find('[data-slot="pie-chart-centre"] text').exists()).toBe(false);
        wrapper.unmount();
    });

    it('draws the table in the chart place with table="toggle"', async () => {
        const wrapper = draw({ table: 'toggle' });
        const table = () => wrapper.get('[data-slot="table-container"]').element;
        expect(table().className).toContain('sr-only');
        const options = wrapper.findAll('[data-slot="pie-chart-head"] button');
        expect(options.map((option) => option.text())).toEqual(['Chart', 'Table']);
        await options[1]!.trigger('click');
        expect(wrapper.find('[data-slot="pie-chart-body"]').exists()).toBe(false);
        expect(table().className).not.toContain('sr-only');
        wrapper.unmount();
    });

    it('prints the table instead of the drawing with printTable', () => {
        const wrapper = draw({ printTable: true });
        expect(wrapper.get('[data-slot="pie-chart-body"]').classes()).toContain('print:hidden');
        expect(wrapper.get('[data-slot="table-container"]').element.className).toContain(
            'print:not-sr-only',
        );
        wrapper.unmount();
    });

    it('draws its loading, error and empty states', async () => {
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="pie-chart"]').attributes('aria-busy')).toBe('true');
        expect(loading.get('[data-slot="pie-chart-loading"] [role="status"]').text()).toBe(
            'Loading the chart',
        );
        expect(loading.find('[data-slot="pie-chart-slice"]').exists()).toBe(false);
        loading.unmount();

        const retried: number[] = [];
        const failed = draw({ error: 'The jobs did not load.', onRetry: () => retried.push(1) });
        const error = failed.get('[data-slot="pie-chart-error"]');
        expect(error.attributes('role')).toBe('alert');
        await error.get('button').trigger('click');
        expect([error.text(), retried]).toEqual(['The jobs did not load.Try again', [1]]);
        failed.unmount();
        const bare = draw({ error: 'The jobs did not load.' });
        expect(bare.find('[data-slot="pie-chart-error"] button').exists()).toBe(false);
        bare.unmount();

        const empty = draw({ slices: [{ id: 'a', label: 'A', value: 0 }] });
        expect(empty.get('[data-slot="empty-state"]').text()).toContain('No data');
        expect(empty.get('[data-slot="pie-chart"]').attributes('aria-describedby')).toBeUndefined();
        empty.unmount();
    });

    it('folds into fewer marks with maxCategories, and says the caller summary', () => {
        const wrapper = draw({ maxCategories: 3, summary: 'Mostly tune-ups.' });
        expect(slicesOf(wrapper)).toHaveLength(3);
        expect(wrapper.get('[data-slot="pie-chart-summary"]').text()).toBe('Mostly tune-ups.');
        wrapper.unmount();
    });
});

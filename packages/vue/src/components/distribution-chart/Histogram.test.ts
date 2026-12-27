import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import Histogram from './Histogram.vue';
import { HISTOGRAM_BAND, HISTOGRAM_BAR } from './distributionClasses';

const BILLS = [12, 18, 22, 25, 31, 34, 38, 41, 44, 47, 52, 58, 63, 71, 88, 104];

const draw = (props: Record<string, unknown> = {}) =>
    mount(Histogram, {
        props: {
            values: BILLS,
            bins: [0, 25, 50, 75, 100, 125],
            label: 'Bill amounts',
            locale: 'en',
            ...props,
        },
        attachTo: document.body,
    });

const binsOf = (wrapper: ReturnType<typeof draw>) => wrapper.findAll('[data-slot="histogram-bin"]');

describe('Histogram', () => {
    it('draws a --primary bar per bin and names each with its range, count and share', () => {
        const wrapper = draw();
        const bars = wrapper.findAll('[data-slot="histogram-bar"]');
        expect(bars).toHaveLength(5);
        expect(bars[0]!.classes()).toEqual(HISTOGRAM_BAR.split(' '));
        expect(binsOf(wrapper)[0]!.attributes('aria-label')).toBe(
            '0 to 25: count 3, 18.8%, 1 of 5',
        );
        expect(wrapper.get('[data-slot="histogram-summary"]').text()).toBe('Values: 16, bins: 5');
        const rows = wrapper
            .findAll('tbody tr')
            .map((row) => row.findAll('td').map((cell) => cell.text()));
        expect(rows[4]).toEqual(['100 to 125', '1', '6.2%']);
        wrapper.unmount();
    });

    it('formats the edges with formatBin, else formatValue, else the number and unit', () => {
        const unit = draw({ unit: 'EUR' });
        expect(binsOf(unit)[1]!.attributes('aria-label')).toMatch(/^25 EUR to 50 EUR/);
        unit.unmount();
        const bins = draw({
            formatValue: (v: number) => `v${v}`,
            formatBin: (v: number) => `b${v}`,
        });
        expect(binsOf(bins)[1]!.attributes('aria-label')).toMatch(/^b25 to b50/);
        bins.unmount();
    });

    it('moves along the bins, bands and reads out the held one, and rings the focused one', async () => {
        const wrapper = draw();
        await binsOf(wrapper)[0]!.trigger('focus');
        const group = wrapper.get('[data-slot="histogram-bins"]');
        await group.trigger('keydown', { key: 'ArrowRight' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(binsOf(wrapper)[1]!.element);
        await binsOf(wrapper)[1]!.trigger('focus');
        expect(wrapper.get('[data-slot="histogram-status"]').text()).toBe(
            '25 to 50: count 7, 43.8%, 2 of 5',
        );
        expect(wrapper.get('[data-slot="histogram-band"]').classes()).toEqual([
            ...HISTOGRAM_BAND.split(' '),
            'print:hidden',
        ]);
        expect(wrapper.get('[data-slot="histogram-readout"]').text()).toBe(
            '25 to 50Count7Share43.8%',
        );
        // Each figure is isolated left to right, so a signed amount and its unit keep their order.
        expect(
            wrapper
                .get('[data-slot="histogram-readout"]')
                .findAll('[dir="ltr"]')
                .map((figure) => figure.text()),
        ).toHaveLength(3);
        const ring = wrapper.get('[data-slot="histogram-focus"]');
        expect(ring.classes()).toEqual([...CHART_MARK_FOCUS.split(' '), 'print:hidden']);
        await group.trigger('keydown', { key: 'Escape' });
        expect(wrapper.find('[data-slot="histogram-band"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('goes on with ArrowLeft on a right-to-left page, the drawing itself left to right', async () => {
        const page = document.createElement('div');
        page.setAttribute('dir', 'rtl');
        page.style.direction = 'rtl';
        document.body.append(page);
        const wrapper = mount(Histogram, {
            props: { values: BILLS, bins: 3, label: 'Bill amounts', locale: 'en' },
            attachTo: page,
        });
        await wrapper.vm.$nextTick();
        expect(wrapper.get('svg').attributes('direction')).toBe('ltr');
        await binsOf(wrapper)[0]!.trigger('focus');
        const group = wrapper.get('[data-slot="histogram-bins"]');
        await group.trigger('keydown', { key: 'ArrowLeft' });
        expect(wrapper.get('[data-slot="histogram-status"]').text()).toMatch(/2 of 3$/);
        await group.trigger('keydown', { key: 'ArrowRight' });
        expect(wrapper.get('[data-slot="histogram-status"]').text()).toMatch(/1 of 3$/);
        wrapper.unmount();
        page.remove();
    });

    it('draws its loading, error and empty states', () => {
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="histogram"]').attributes('aria-busy')).toBe('true');
        loading.unmount();
        const failed = draw({ error: 'The bills did not load.' });
        expect(failed.get('[data-slot="histogram-error"]').attributes('role')).toBe('alert');
        expect(failed.find('[data-slot="histogram-error"] button').exists()).toBe(false);
        failed.unmount();
        const empty = draw({ values: [] });
        expect(empty.get('[data-slot="empty-state"]').text()).toContain('No data');
        empty.unmount();
    });
});

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import PieChartView from './PieChartView.vue';

enableAutoUnmount(afterEach);

class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => {
    vi.stubGlobal('ResizeObserver', Observer);
    vi.stubGlobal('IntersectionObserver', Observer);
});
afterEach(() => {
    vi.unstubAllGlobals();
});

describe('the pie chart page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(PieChartView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('pie-chart');
        const text = page.text();
        for (const title of [
            'A donut',
            'A pie',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Your own empty state',
            'No jobs booked yet',
            'Chart or table, and a press',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the donut with Other, the pie without the part at 0, and the states', async () => {
        const page = mount(PieChartView, { attachTo: document.body });
        await flushPromises();

        const donut = page.get('[data-testid="pie-chart-donut"]');
        expect(donut.findAll('[data-slot="pie-chart-slice"]')).toHaveLength(6);
        expect(donut.get('[data-slot="pie-chart-centre"]').text()).toContain('130 jobs');
        const pie = page.get('[data-testid="pie-chart-pie"]');
        expect(pie.findAll('[data-slot="pie-chart-slice"]')).toHaveLength(3);
        expect(pie.get('[data-slot="pie-chart-summary"]').text()).toContain('Tandems');
        expect(page.get('[data-testid="pie-chart-error"]').text()).toContain('Try again');
    });

    it('says which slice was pressed', async () => {
        const page = mount(PieChartView, { attachTo: document.body });
        await flushPromises();

        const chart = page.get('[data-testid="pie-chart-toggle"]');
        await chart.findAll('[data-slot="pie-chart-slice"]')[5]!.trigger('click');
        expect(page.get('[data-testid="pie-chart-pressed"]').text()).toBe(
            'Pressed Other: Bells, Lights.',
        );
    });
});

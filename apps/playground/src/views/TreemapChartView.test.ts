import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TreemapChartView from './TreemapChartView.vue';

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

describe('the treemap and sunburst page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(TreemapChartView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('treemap-chart');
        for (const title of [
            'A treemap',
            'A sunburst',
            'Chart or table, by value',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Usage',
        ]) {
            expect(page.text()).toContain(title);
        }
        expect(page.get('[data-testid="treemap-chart-error"]').text()).toContain('Try again');
    });

    it('drills into a tile and back up the trail', async () => {
        const page = mount(TreemapChartView, { attachTo: document.body });
        await flushPromises();

        const chart = page.get('[data-testid="treemap-chart-group"]');
        expect(chart.findAll('[data-slot="treemap-chart-tile"]')).toHaveLength(6);
        await chart.findAll('[data-slot="treemap-chart-tile"]')[0]!.trigger('click');
        expect(page.get('[data-testid="treemap-chart-pressed"]').text()).toContain(
            'Shown: drivetrain.',
        );
        await chart.findAll('[data-slot="treemap-chart-tile"]')[0]!.trigger('click');
        expect(page.get('[data-testid="treemap-chart-pressed"]').text()).toContain(
            'Pressed Chains.',
        );
        await chart.get('[data-slot="treemap-chart-crumb"] button').trigger('click');
        expect(page.get('[data-testid="treemap-chart-pressed"]').text()).toContain(
            'the whole shelf',
        );
        expect(
            page.get('[data-testid="sunburst-chart"]').findAll('[data-slot="sunburst-chart-arc"]')
                .length,
        ).toBeGreaterThan(6);
    });
});

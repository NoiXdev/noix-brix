import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import DistributionChartView from './DistributionChartView.vue';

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

describe('the distribution chart page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(DistributionChartView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('distribution-chart');
        const text = page.text();
        for (const title of [
            'A box plot',
            'Lying down',
            'A histogram',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws a box per group, the bins and the states', async () => {
        const page = mount(DistributionChartView, { attachTo: document.body });
        await flushPromises();

        const vertical = page.get('[data-testid="box-plot-vertical"]');
        expect(vertical.findAll('[data-slot="box-plot-box"]')).toHaveLength(5);
        expect(vertical.findAll('[data-slot="box-plot-outlier"]').length).toBeGreaterThan(0);
        const horizontal = page.get('[data-testid="box-plot-horizontal"]');
        expect(horizontal.findAll('[data-slot="box-plot-group"]')).toHaveLength(5);
        const toggle = page.get('[data-testid="histogram-toggle"]');
        expect(toggle.findAll('[data-slot="histogram-bar"]')).toHaveLength(6);
        expect(page.get('[data-testid="histogram-error"]').text()).toContain('Try again');
    });
});

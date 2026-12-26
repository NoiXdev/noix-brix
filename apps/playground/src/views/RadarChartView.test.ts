import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import RadarChartView from './RadarChartView.vue';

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

describe('the radar chart page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(RadarChartView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('radar-chart');
        const text = page.text();
        for (const title of [
            'Before and after',
            'Five series',
            'Axes with tops of their own',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the pair, the five with one hidden, the tops and the states', async () => {
        const page = mount(RadarChartView, { attachTo: document.body });
        await flushPromises();

        const pair = page.get('[data-testid="radar-chart-pair"]');
        expect(pair.findAll('[data-slot="radar-chart-line"]')).toHaveLength(2);
        const five = page.get('[data-testid="radar-chart-five"]');
        expect(five.findAll('[data-slot="radar-chart-line"]')).toHaveLength(4);
        const tops = page.get('[data-testid="radar-chart-tops"]');
        expect(tops.findAll('[data-slot="radar-chart-axis"]')[2]!.attributes('aria-label')).toBe(
            'Returns: This week 2 of 10, Last week 5 of 10, 3 of 4',
        );
        expect(page.get('[data-testid="radar-chart-error"]').text()).toContain('Try again');
    });

    it('shows a hidden series from its legend toggle', async () => {
        const page = mount(RadarChartView, { attachTo: document.body });
        await flushPromises();

        const five = page.get('[data-testid="radar-chart-five"]');
        await five
            .get('[data-series="city"][data-slot="radar-chart-legend-series"]')
            .trigger('click');
        expect(page.get('[data-testid="radar-chart-hidden"]').text()).toBe('Hidden: none');
        expect(five.findAll('[data-slot="radar-chart-line"]')).toHaveLength(5);
    });
});

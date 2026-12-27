import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import WaterfallChartView from './WaterfallChartView.vue';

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

describe('the waterfall chart page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(WaterfallChartView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('waterfall-chart');
        const text = page.text();
        for (const title of [
            'A waterfall',
            'On a phone',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws a bar per step with its sign and the states', async () => {
        const page = mount(WaterfallChartView, { attachTo: document.body });
        await flushPromises();

        const waterfall = page.get('[data-testid="waterfall"]');
        expect(waterfall.findAll('[data-slot="waterfall-chart-bar"]')).toHaveLength(6);
        expect(waterfall.findAll('[data-slot="waterfall-chart-value"]')[2]!.text()).toBe(
            '▼ −30 EUR',
        );
        expect(page.get('[data-testid="waterfall-error"]').text()).toContain('Try again');
    });
});

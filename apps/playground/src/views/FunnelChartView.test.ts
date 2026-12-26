import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import FunnelChartView from './FunnelChartView.vue';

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

describe('the funnel chart page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(FunnelChartView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('funnel-chart');
        const text = page.text();
        for (const title of [
            'A funnel',
            'On a phone',
            'A step larger than the one before',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws a bar per step, presses one and draws the states', async () => {
        const page = mount(FunnelChartView, { attachTo: document.body });
        await flushPromises();

        const funnel = page.get('[data-testid="funnel"]');
        expect(funnel.findAll('[data-slot="funnel-chart-bar"]')).toHaveLength(5);
        await funnel.findAll('[data-slot="funnel-chart-step"]')[2]!.trigger('click');
        expect(page.get('[data-testid="funnel-pressed"]').text()).toContain('Bike dropped off');
        expect(
            page.get('[data-testid="funnel-larger"] [data-slot="funnel-chart-summary"]').text(),
        ).toContain('larger than the one before');
        expect(page.get('[data-testid="funnel-error"]').text()).toContain('Try again');
    });
});

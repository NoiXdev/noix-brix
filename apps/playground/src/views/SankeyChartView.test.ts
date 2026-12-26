import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SankeyChartView from './SankeyChartView.vue';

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

describe('the sankey chart page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SankeyChartView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('sankey-chart');
        const text = page.text();
        for (const title of [
            'Where the parts went',
            'A link that loops back',
            'Past five groups',
            'On a phone',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table, and a press',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the flows, leaves the loop out, and draws the states', async () => {
        const page = mount(SankeyChartView, { attachTo: document.body });
        await flushPromises();

        const parts = page.get('[data-testid="sankey-chart-parts"]');
        expect(parts.findAll('[data-slot="sankey-chart-node"]')).toHaveLength(8);
        expect(parts.findAll('[data-slot="sankey-chart-link"]')).toHaveLength(8);
        const loop = page.get('[data-testid="sankey-chart-loop"]');
        expect(loop.get('[data-slot="sankey-chart-summary"]').text()).toContain('loops back');
        expect(loop.find('[data-slot="sankey-chart-other-ring"]').exists()).toBe(false);
        const other = page.get('[data-testid="sankey-chart-other"]');
        expect(other.findAll('[data-slot="sankey-chart-other-ring"]')).toHaveLength(3);
        expect(page.get('[data-testid="sankey-chart-error"]').text()).toContain('Try again');
    });

    it('says which node was pressed', async () => {
        const page = mount(SankeyChartView, { attachTo: document.body });
        await flushPromises();

        const chart = page.get('[data-testid="sankey-chart-toggle"]');
        const fitted = chart
            .findAll('[data-slot="sankey-chart-node"]')
            .find((node) => node.attributes('aria-label')!.startsWith('Fitted'))!;
        await fitted.trigger('click');
        expect(page.get('[data-testid="sankey-chart-pressed"]').text()).toBe(
            'Pressed Fitted to a bike.',
        );
    });
});

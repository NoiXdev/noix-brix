import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import StatTileView from './StatTileView.vue';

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

describe('the stat tile page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(StatTileView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('stat-tile');
        const text = page.text();
        expect(text).toContain('A row of four');
        expect(text).toContain('States');
        expect(text).toContain('The tile as a link, and as a button');
        expect(text).toContain('The summary size');
        expect(text).toContain("A summary strip above a job's parts");
        expect(text).toContain('Usage');
    });

    it('draws a chart in the row of four and a dash for a missing value', async () => {
        const page = mount(StatTileView, { attachTo: document.body });
        await flushPromises();

        expect(page.findAll('[data-slot="stat-tile-chart"]').length).toBe(4);
        expect(page.find('[data-slot="stat-tile"] [aria-busy="true"]').exists()).toBe(true);
        expect(page.text()).toContain('No data');
    });

    it('retries, presses and follows the totals', async () => {
        const page = mount(StatTileView, { attachTo: document.body });
        await flushPromises();

        await page.get('[data-slot="stat-tile-retry"]').trigger('click');
        expect(page.get('[data-testid="stat-tile-retries"]').text()).toBe('Retried 1 times');

        const totals = () => page.get('[data-testid="stat-tile-totals"]').text();
        expect(totals()).toContain('72.40');
        const hours = page.findAll('form input')[0]!;
        await hours.setValue('4');
        expect(totals()).toContain('77.40');
    });
});

import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import HeatmapView from './HeatmapView.vue';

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

describe('the heatmap page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(HeatmapView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('heatmap');
        const text = page.text();
        for (const title of [
            'A calendar',
            'A matrix with its values',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table, and a press',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws every day of the range, the hatched days and the plates', async () => {
        const page = mount(HeatmapView, { attachTo: document.body });
        await flushPromises();

        const calendar = page.get('[data-testid="heatmap-calendar"]');
        expect(calendar.findAll('[data-slot="heatmap-cell"]')).toHaveLength(175);
        expect(calendar.findAll('[data-step="-1"]')).toHaveLength(2);
        const matrix = page.get('[data-testid="heatmap-matrix"]');
        expect(matrix.findAll('[data-slot="heatmap-cell"]')).toHaveLength(66);
        expect(matrix.findAll('[data-slot="heatmap-plate"]').length).toBeGreaterThan(30);
        expect(page.get('[data-testid="heatmap-error"]').text()).toContain('Try again');
    });

    it('says which day and which cell was pressed', async () => {
        const page = mount(HeatmapView, { attachTo: document.body });
        await flushPromises();

        const calendar = page.get('[data-testid="heatmap-toggle"]');
        const last = calendar
            .findAll('[data-slot="heatmap-cell"]')
            .find((day) => day.attributes('aria-label')!.startsWith('Tuesday, 22 December'))!;
        await last.trigger('click');
        expect(page.get('[data-testid="heatmap-pressed"]').text()).toMatch(
            /^Pressed 2026-12-22: \d+\.$/,
        );
        await page.get('[data-testid="heatmap-press"] [data-slot="heatmap-cell"]').trigger('click');
        expect(page.get('[data-testid="heatmap-pressed"]').text()).toMatch(
            /^Pressed Monday 08: \d+\.$/,
        );
    });
});

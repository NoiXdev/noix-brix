import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SparklineView from './SparklineView.vue';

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

describe('the sparkline page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SparklineView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('sparkline');
        const text = page.text();
        expect(text).toContain('In a tile-sized box');
        expect(text).toContain('In a table of parts');
        expect(text).toContain('A gap, a lone point, fewer than two points');
        expect(text).toContain('Beside a window select');
        expect(text).toContain('Usage');
    });

    it('draws a line in the tiles, a dot in the table and keeps the empty box', async () => {
        const page = mount(SparklineView, { attachTo: document.body });
        await flushPromises();

        expect(page.findAll('[data-slot="sparkline-line"]').length).toBeGreaterThan(5);
        expect(page.findAll('[data-slot="sparkline-dot"]').length).toBeGreaterThan(0);
        const empty = page
            .findAll('svg[data-slot="sparkline"]')
            .filter((svg) => svg.element.children.length === 0);
        expect(empty.length).toBeGreaterThanOrEqual(2);
        expect(page.get('[data-testid="sparkline-usage"]').attributes('aria-label')).toContain(
            'last 14 days',
        );
    });
});

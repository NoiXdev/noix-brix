import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import BreadcrumbsView from './BreadcrumbsView.vue';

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

describe('the breadcrumbs page', () => {
    it('renders its four sections and the family it takes its facts from', async () => {
        const page = mount(BreadcrumbsView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('breadcrumbs');
        const text = page.text();
        expect(text).toContain('The full trail in a top bar');
        expect(text).toContain('Through a link door');
        expect(text).toContain('Folded, cut, one level and narrow');
        expect(text).toContain("Above a record form's title");
        expect(text).toContain('Usage');
    });

    it('draws a trail in each frame and folds one by maxItems', async () => {
        const page = mount(BreadcrumbsView, { attachTo: document.body });
        await flushPromises();
        expect(page.findAll('nav[data-slot="breadcrumbs"]').length).toBeGreaterThanOrEqual(6);
        const folded = page.get('[data-testid="bc-folded"]');
        expect(folded.find('[data-slot="breadcrumbs-more"]').attributes('aria-label')).toBe(
            'More levels: 2',
        );
    });

    it('draws the door demo through the stand-in link component', async () => {
        const page = mount(BreadcrumbsView, { attachTo: document.body });
        await flushPromises();
        const links = page.get('[data-testid="bc-door"]').findAll('[data-bench-link]');
        expect(links.map((link) => link.text())).toEqual(['Workshop', 'Parts shelf']);
        expect(links[0]!.attributes('href')).toBe('/breadcrumbs');
    });
});

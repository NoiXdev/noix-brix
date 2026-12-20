import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SegmentedBarView from './SegmentedBarView.vue';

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

describe('the segmented bar page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SegmentedBarView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('segmented-bar');
        const text = page.text();
        for (const title of [
            'Phases of a repair',
            'Steps of one role',
            'A share of a whole',
            'Jobs by state',
            'In a table cell',
            'Nothing yet',
            'Beside a palette select',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the tiny share, the table images and the empty row', async () => {
        const page = mount(SegmentedBarView, { attachTo: document.body });
        await flushPromises();

        expect(page.text()).toContain('0.6%');
        const images = page.findAll('[data-slot="segmented-bar-track"][role="img"]');
        expect(images).toHaveLength(3);
        expect(images[0]!.attributes('aria-label')).toContain('Labour on job #1042, Diagnosis');
        const empty = page
            .findAll('[data-slot="segmented-bar-track"]')
            .filter((track) => track.element.children.length === 0);
        expect(empty).toHaveLength(1);
        const steps = page
            .findAll('[data-slot="segmented-bar-part"]')
            .map((part) => part.classes());
        expect(steps.some((names) => names.includes('bg-primary'))).toBe(true);
    });

    it('draws the jobs by state in tones beside status dots in the same tones', async () => {
        const page = mount(SegmentedBarView, { attachTo: document.body });
        await flushPromises();

        const bar = page.get('[data-testid="segmented-bar-tones"]');
        const parts = bar.findAll('[data-slot="segmented-bar-part"]').map((part) => part.classes());
        expect(parts[0]).toContain('bg-success');
        expect(parts[1]).toContain('bg-info');
        expect(parts[2]).toContain('bg-destructive');
        expect(parts[3]!.some((name) => name.startsWith('bg-[repeating-linear-gradient'))).toBe(
            true,
        );
        const dots = page.get('[data-testid="segmented-bar-tone-dots"]');
        expect(dots.findAll('[data-slot="status-dot"]')).toHaveLength(4);
        expect(dots.text()).toContain('Waiting for parts');
    });
});

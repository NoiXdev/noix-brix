import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TimelineView from './TimelineView.vue';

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
afterEach(() => vi.unstubAllGlobals());

describe('the timeline page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(TimelineView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('timeline');
        const text = page.text();
        for (const title of [
            'Activity on a job',
            'Compact, in a side panel',
            'Tones',
            'Loading',
            'Empty',
            'Caller order',
            'Under a note field',
        ])
            expect(text).toContain(title);
        // The job (6), the side panel (5), the tones (6), the caller order (4) and the notes (1).
        expect(page.findAll('[data-slot="timeline-entry"]')).toHaveLength(22);
        expect(page.find('[data-density="compact"]').exists()).toBe(true);
        expect(page.find('[data-tone="custom"]').exists()).toBe(true);
        expect(page.text()).toContain('No activity yet');
    });

    it('appends a page of older entries on request', async () => {
        vi.useFakeTimers();
        const page = mount(TimelineView, { attachTo: document.body });
        await page.get('[data-slot="timeline-more"] button').trigger('click');
        vi.advanceTimersByTime(500);
        await flushPromises();
        expect(page.findAll('[data-slot="timeline-entry"]')).toHaveLength(25);
        vi.useRealTimers();
    });
});

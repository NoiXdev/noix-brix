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
            'Entries that belong together',
            'Entries that belong together, compact',
            'Tones',
            'Loading',
            'Empty',
            'Caller order',
            'Under a note field',
        ])
            expect(text).toContain(title);
        // The job (6), the side panel (5), the two grouped blocks (3 each, their groups shut), the
        // tones (6), the caller order (4) and the notes (1).
        expect(page.findAll('[data-slot="timeline-entry"]')).toHaveLength(28);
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
        expect(page.findAll('[data-slot="timeline-entry"]')).toHaveLength(31);
        vi.useRealTimers();
    });
});

describe('the grouped blocks', () => {
    it('opens a group, and loads the parts the first time their group opens', async () => {
        vi.useFakeTimers();
        const page = mount(TimelineView, { attachTo: document.body });
        const toggles = () => page.findAll('[data-slot="timeline-toggle"]');
        expect(toggles()).toHaveLength(4);
        expect(toggles()[0]!.text()).toContain('Show entries: 4');
        await toggles()[0]!.trigger('click');
        expect(page.findAll('[data-slot="timeline-child"]')).toHaveLength(4);
        expect(page.text()).toContain('Open job');
        expect(page.findAll('[data-slot="timeline-actions"]')).toHaveLength(2);
        await toggles()[1]!.trigger('click');
        expect(page.find('[data-slot="timeline-children"][aria-busy="true"]').exists()).toBe(true);
        vi.advanceTimersByTime(600);
        await flushPromises();
        expect(page.findAll('[data-slot="timeline-child"]')).toHaveLength(7);
        vi.useRealTimers();
    });
});

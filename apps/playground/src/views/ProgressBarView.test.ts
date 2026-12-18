import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import ProgressBarView from './ProgressBarView.vue';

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
    vi.useRealTimers();
});

describe('the progress bar page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(ProgressBarView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('progress-bar');
        const text = page.text();
        for (const title of [
            'Running, on a card',
            'The tones, and an outcome keeps its bar',
            'Where the readout goes, and the small size',
            'In a popover',
            'In a table cell',
            'In a list row',
            'Indeterminate, and under reduced motion',
            'A bar that announces',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('names each table bar by its job cell', async () => {
        const page = mount(ProgressBarView, { attachTo: document.body });
        await flushPromises();
        const track = page
            .find('#job-1042')
            .element.parentElement!.querySelector('[data-slot="progress-bar-track"]')!;
        expect(track.getAttribute('aria-labelledby')).toBe('job-1042');
    });

    it('advances the announcing bar from the button', async () => {
        vi.useFakeTimers();
        const page = mount(ProgressBarView, { attachTo: document.body });
        await page.find('[data-testid="progress-start"]').trigger('click');
        vi.advanceTimersByTime(800 * 3);
        await flushPromises();
        const tracks = page.findAll('[data-slot="progress-bar-track"]');
        const last = tracks[tracks.length - 1]!;
        expect(last.attributes('aria-valuenow')).toBe('30');
    });
});

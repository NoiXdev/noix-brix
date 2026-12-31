import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import LogViewerView from './LogViewerView.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.useRealTimers());

describe('the log viewer page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(LogViewerView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('log-viewer');
        const text = page.text();
        for (const title of [
            'Following',
            'Paused',
            'Tones and headings',
            'What changed',
            'ANSI',
            'A long log',
            'Without actions',
        ])
            expect(text).toContain(title);
        expect(page.findAll('[data-slot="log-viewer"]')).toHaveLength(9);
        // The long log is windowed.
        expect(page.findAll('[data-slot="log-viewer-line"]').length).toBeLessThan(1000);
    });

    it('stops the live import when the page unmounts', async () => {
        vi.useFakeTimers();
        const cleared = vi.spyOn(globalThis, 'clearInterval');
        const page = mount(LogViewerView, { attachTo: document.body });
        await page.get('button').trigger('click');
        vi.advanceTimersByTime(1300);
        page.unmount();
        expect(cleared).toHaveBeenCalled();
    });
});

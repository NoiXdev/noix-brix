import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import MonthNavigatorView from './MonthNavigatorView.vue';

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

describe('the month navigator page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(MonthNavigatorView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('month-navigator');
        const text = page.text();
        for (const title of [
            'With marks',
            'Week numbers',
            'Large',
            'Bounded',
            'No day selected',
            'In a navigation column',
            'Beside the calendar view',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(page.findAll('[data-slot="month-navigator"]')).toHaveLength(7);
    });

    it('marks the bench days and bands the week the calendar view shows', async () => {
        const page = mount(MonthNavigatorView, { attachTo: document.body });
        await flushPromises();

        const marked = page.get('[data-testid="month-navigator-marks"]');
        expect(marked.findAll('[data-slot="month-navigator-mark"]').length).toBeGreaterThan(0);
        const paired = page.get('[data-testid="month-navigator-paired"]');
        const band = paired
            .findAll('[data-slot="month-navigator-day"]')
            .filter((day) => day.classes().includes('bg-muted'))
            .map((day) => day.attributes('data-day'));
        // The selected day keeps its fill inside the band.
        expect(band).toEqual([
            '2026-12-07',
            '2026-12-08',
            '2026-12-10',
            '2026-12-11',
            '2026-12-12',
            '2026-12-13',
        ]);
        await paired.get('[data-day="2026-12-16"]').trigger('click');
        await flushPromises();
        expect(
            paired
                .findAll('[data-slot="month-navigator-day"]')
                .filter((day) => day.classes().includes('bg-muted'))[0]!
                .attributes('data-day'),
        ).toBe('2026-12-14');
    });
});

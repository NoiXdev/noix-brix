import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import AvailabilityGridView from './AvailabilityGridView.vue';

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

describe('the availability grid page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(AvailabilityGridView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('availability-grid');
        const text = page.text();
        for (const title of [
            'One day',
            'Several days',
            'On a phone',
            'Rows that show no blocks',
            'Read-only, disabled and invalid',
            'No one added yet',
            'Beside a subject field',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(page.findAll('[data-slot="availability-grid"]')).toHaveLength(9);
    });

    it('prints the summary and moves the range to the suggestion', async () => {
        const page = mount(AvailabilityGridView, { attachTo: document.body });
        await flushPromises();

        const day = page.get('[data-testid="availability-grid-day"]');
        expect(day.get('[data-slot="availability-grid-summary"]').text()).toContain(
            '2 free, 1 busy, 1 tentative, 1 not shown',
        );
        const use = day.findAll('button').find((button) => button.text() === 'Use this time')!;
        await use.trigger('click');
        await flushPromises();
        expect(day.get('[data-slot="availability-grid-band"]').text()).toBe('13:00–14:00');
        expect(day.get('[data-slot="availability-grid-summary"]').text()).toContain(
            '4 free, 0 busy, 0 tentative, 1 not shown',
        );
        expect(page.text()).toContain('Suggestion used: 2026-12-10T13:00:00+01:00');
    });

    it('draws three days, the phone and the rows that show no blocks', async () => {
        const page = mount(AvailabilityGridView, { attachTo: document.body });
        await flushPromises();

        const days = page.get('[data-testid="availability-grid-days"]');
        expect(days.get('[data-slot="availability-grid-title"]').text()).toBe(
            'Thursday, 10 December 2026 – Saturday, 12 December 2026',
        );
        const phone = page.get('[data-testid="availability-grid-phone"]');
        expect(phone.attributes('data-layout')).toBe('compact');
        expect(phone.find('[data-slot="availability-grid-controls"]').exists()).toBe(true);
        const states = page.get('[data-testid="availability-grid-states"]');
        expect(
            states
                .findAll('[data-slot="availability-grid-row"]')
                .map((row) => row.attributes('data-access')),
        ).toEqual(['loading', 'error', 'no-permission']);
        await states
            .findAll('button')
            .find((button) => button.text() === 'Try again')!
            .trigger('click');
        expect(page.text()).toContain('Last retry: lea');
        const readOnly = page.get('[data-testid="availability-grid-read-only"]');
        expect(readOnly.find('[data-slot="availability-grid-draft"]').exists()).toBe(false);
    });
});

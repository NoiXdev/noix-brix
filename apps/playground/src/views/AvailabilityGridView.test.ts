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
            'A wider hour',
            'Without its toolbar',
            'Benches, a closed morning and an overlap',
            'A month in day columns',
            'A month with labels and marks',
            'A week that opens at today',
            'A month under a row of notices',
            'On a phone',
            'Rows that show no blocks',
            'Read-only, disabled and invalid',
            'No one added yet',
            'Beside a subject field',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(page.findAll('[data-slot="availability-grid"]')).toHaveLength(19);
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
        const labelled = page.get('[data-testid="availability-grid-month-labelled"]');
        const marked = labelled.findAll('[role="gridcell"]');
        // The respray's second day prints cont.; the 15th fits its four bookings in four places.
        expect(marked[8]!.text()).toContain('cont.');
        expect(marked[14]!.findAll('[data-slot="availability-grid-day-entry"]')).toHaveLength(4);
        expect(marked[16]!.find('[data-slot="availability-grid-day-mark"]').exists()).toBe(true);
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

    it('marks the overlap, says a press on a bench and draws the month', async () => {
        const page = mount(AvailabilityGridView, { attachTo: document.body });
        await flushPromises();

        const benches = page.get('[data-testid="availability-grid-benches"]');
        expect(benches.get('[data-slot="availability-grid-conflict"]').text()).toBe(
            'Overlaps Frame alignment #1041 (Bench 1) and more: 1',
        );
        expect(benches.findAll('[data-slot="availability-grid-closure"]')).toHaveLength(1);
        const month = page.get('[data-testid="availability-grid-month"]');
        expect(month.get('[data-slot="availability-grid-title"]').text()).toBe('December 2026');
        const days = month.findAll('[role="gridcell"]');
        expect(days).toHaveLength(62);
        expect(days[23]!.attributes('data-state')).toBe('closed');
        expect(days[13]!.attributes('data-state')).toBe('busy');
        await days[9]!.trigger('click');
        expect(page.text()).toContain('Created: bench-1 at 2026-12-10T08:00:00+01:00');
        // The 15th holds three bookings: its first and +2.
        expect(days[14]!.findAll('[data-slot="availability-grid-day-entry"]')).toHaveLength(1);
        expect(days[14]!.get('[data-slot="availability-grid-day-more"]').text()).toBe('+2');
        await days[9]!.get('[data-slot="availability-grid-day-entry"]').trigger('click');
        expect(page.text()).toContain(
            'Opened: Bench 1, 2026-12-10T10:00:00+01:00 to 2026-12-10T11:00:00+01:00',
        );
        const phone = page.get('[data-testid="availability-grid-phone"]');
        const bars = phone.findAll('[data-slot="availability-grid-block"]');
        expect(bars.every((bar) => bar.element.tagName === 'BUTTON')).toBe(true);
        expect(bars.filter((bar) => bar.attributes('tabindex') === '0')).toHaveLength(1);
    });
});

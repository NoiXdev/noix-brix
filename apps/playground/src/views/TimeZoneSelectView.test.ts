import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import TimeZoneSelectView from './TimeZoneSelectView.vue';

enableAutoUnmount(afterEach);

describe('the time zone select page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(TimeZoneSelectView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('time-zone-select');
        for (const title of [
            'Every zone the browser knows',
            'A few zones, in winter and in summer',
            'A stored zone the list does not hold',
            'In a form',
        ])
            expect(page.text()).toContain(title);
    });

    it('reads Lisbon for the date given, and marks the lost zone', async () => {
        const page = mount(TimeZoneSelectView, { attachTo: document.body });
        await flushPromises();
        const triggers = page.findAll('[data-testid="search-select-trigger"]').map((t) => t.text());
        expect(triggers.some((t) => t.includes('Lisbon') && t.includes('UTC+00:00'))).toBe(true);
        expect(triggers.some((t) => t.includes('Lisbon') && t.includes('UTC+01:00'))).toBe(true);
        expect(
            triggers.some((t) => t.includes('Atlantis/Harbour') && t.includes('Unavailable')),
        ).toBe(true);
    });
});

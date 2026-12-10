import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SearchSelectView from './SearchSelectView.vue';

enableAutoUnmount(afterEach);

const mounted = async () => {
    const page = mount(SearchSelectView, { attachTo: document.body });
    await flushPromises();
    return page;
};

function triggerWith(page: Awaited<ReturnType<typeof mounted>>, text: string) {
    const found = page.findAll('[role="combobox"]').find((b) => b.text().includes(text));
    if (!found) throw new Error(`no trigger showing "${text}"`);
    return found;
}

describe('the search select page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = await mounted();
        expect(page.findComponent(FamilyPage).props('family')).toBe('search-select');
        const text = page.text();
        for (const title of [
            'Descriptions and hints',
            'Groups',
            'A tree of places',
            'A mark before the label',
            'An unavailable value',
            'A kept value',
            'Search from open',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the grouped shelf under its three headings', async () => {
        const page = await mounted();
        await page.get('#search-select-shelf').trigger('click');
        const headings = page
            .findAll('[data-slot="search-select-group-heading"]')
            .map((h) => h.text());
        expect(headings).toEqual(['Brakes', 'Drivetrain', 'Wheels']);
    });

    it('shows the kept customer with the caller text', async () => {
        const page = await mounted();
        expect(triggerWith(page, 'Former customer (removed)').exists()).toBe(true);
    });

    it('loads the first page when the search-from-open list opens', async () => {
        vi.useFakeTimers();
        try {
            const page = await mounted();
            await triggerWith(page, 'Open to load the customer book').trigger('click');
            expect(page.text()).toContain('Loading');
            vi.advanceTimersByTime(500);
            await flushPromises();
            expect(page.findAll('[data-testid^="search-select-option-"]').length).toBe(10);
        } finally {
            vi.useRealTimers();
        }
    });

    it('marks the status with a dot and the kept mechanic as unavailable', async () => {
        const page = await mounted();
        const status = triggerWith(page, 'Waiting for parts');
        expect(status.find('[data-slot="search-select-mark"]').exists()).toBe(true);
        const mechanic = triggerWith(page, 'Jonas Brandt');
        expect(mechanic.find('[data-slot="search-select-unavailable"]').text()).toBe('Unavailable');
    });
});

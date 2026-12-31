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
            'More match than are listed',
            'Descriptions and hints',
            'Groups',
            'A none row',
            'A tree of places',
            'A mark before the label',
            'An unavailable value',
            'A kept value',
            'Search from open',
            'The compact size, for a filter bar',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the compact filter bar and the trigger states at sm', async () => {
        const page = await mounted();
        const bar = page.get('[data-testid="compact-filter-bar"]');
        expect(bar.find('input[data-slot="input"][data-size="sm"].h-7').exists()).toBe(true);
        expect(bar.findAll('[role="combobox"][data-size="sm"].h-7')).toHaveLength(3);
        expect(bar.findAll('[data-slot="button"][data-size="sm"]')).toHaveLength(2);
        const triggers = page
            .get('[data-testid="compact-trigger-states"]')
            .findAll('[role="combobox"]');
        expect(triggers.map((t) => t.attributes('data-size'))).toEqual(['sm', 'sm', 'sm', 'sm']);
        expect(triggers[2]!.attributes('aria-invalid')).toBe('true');
        expect(triggers[3]!.attributes('disabled')).toBeDefined();
        expect(
            page
                .get('[data-testid="compact-trigger-states"]')
                .find('[data-slot="search-select-clear"]')
                .classes(),
        ).toContain('right-[26px]');
    });

    it('says that more match under a first page, and not under a whole answer', async () => {
        const page = await mounted();
        await page.get('#search-select-first-page').trigger('click');
        const panel = () => page.get('[data-testid="search-select-panel"]');
        expect(panel().findAll('[data-testid^="search-select-option-"]')).toHaveLength(4);
        expect(panel().get('[data-slot="search-select-more"]').text()).toContain('More match');
        await panel().get('[data-testid="search-select-search"]').setValue('okafor');
        await new Promise((resolve) => setTimeout(resolve, 300));
        await flushPromises();
        expect(panel().findAll('[data-testid^="search-select-option-"]')).toHaveLength(1);
        expect(panel().find('[data-slot="search-select-more"]').exists()).toBe(false);
    });

    it('draws the grouped shelf under its three headings', async () => {
        const page = await mounted();
        await page.get('#search-select-shelf').trigger('click');
        const headings = page
            .findAll('[data-slot="search-select-group-heading"]')
            .map((h) => h.text());
        expect(headings).toEqual(['Brakes', 'Drivetrain', 'Wheels']);
    });

    it('chooses a mechanic and then no mechanic from the none row', async () => {
        const page = await mounted();
        const trigger = page.get('#search-select-none-row');
        expect(trigger.text()).toContain('Assign a mechanic');
        await trigger.trigger('click');
        expect(page.get('[data-slot="search-select-none"]').attributes('aria-selected')).toBe(
            'true',
        );
        await page.get('[data-testid="search-select-option-3"]').trigger('click');
        expect(trigger.text()).toContain('Priya Nair');

        await trigger.trigger('click');
        const none = page.get('[data-slot="search-select-none"]');
        expect(none.text()).toBe('No mechanic yet');
        await none.trigger('click');
        expect(trigger.text()).toContain('Assign a mechanic');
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

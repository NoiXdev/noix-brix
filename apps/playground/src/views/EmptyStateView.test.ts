import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import EmptyStateView from './EmptyStateView.vue';

enableAutoUnmount(afterEach);

const mounted = async () => {
    const page = mount(EmptyStateView, { attachTo: document.body });
    await flushPromises();
    return page;
};

describe('the empty state page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = await mounted();
        expect(page.findComponent(FamilyPage).props('family')).toBe('empty-state');
        const text = page.text();
        for (const title of ['Inside a card', 'Loading', 'As a whole page area', 'Usage']) {
            expect(text).toContain(title);
        }
    });

    it('draws every variant and both sizes', async () => {
        const page = await mounted();
        const states = page.findAll('[data-slot="empty-state"]');
        const variants = states.map((el) => el.attributes('data-variant'));
        for (const variant of ['empty', 'no-results', 'error', 'no-access', 'not-found']) {
            expect(variants).toContain(variant);
        }
        const sizes = states.map((el) => el.attributes('data-size'));
        expect(sizes).toContain('block');
        expect(sizes).toContain('page');
    });

    it('draws one state without a title inside a card', async () => {
        const page = await mounted();
        const state = page
            .findAll('[data-slot="empty-state"]')
            .find((el) => el.text().includes('No parts are on order'))!;
        expect(state.find('[data-slot="empty-state-title"]').exists()).toBe(false);
        expect(state.find('h1, h2, h3, h4, h5, h6').exists()).toBe(false);
    });

    it('counts a reset and a retry the page listens for', async () => {
        const page = await mounted();
        const reset = page.findAll('button').find((b) => b.text() === 'Reset filters')!;
        await reset.trigger('click');
        expect(page.text()).toContain('Reset pressed 1 times');
        const retry = page.findAll('button').find((b) => b.text() === 'Try again')!;
        await retry.trigger('click');
        expect(page.text()).toContain('Try again pressed 1 times');
    });

    it('announces the loading group once, through a status line that is already mounted', async () => {
        const page = await mounted();
        const group = page.find('[data-slot="skeleton-group"]');
        const busy = group.find('[data-slot="skeleton-group-busy"]');
        expect(busy.attributes('aria-busy')).toBe('true');
        expect(busy.findAll('[data-slot="skeleton"]').length).toBeGreaterThan(3);
        expect(busy.find('[role="status"]').exists()).toBe(false);
        await new Promise((resolve) => setTimeout(resolve, 20));
        expect(page.findAll('[data-slot="skeleton-group-status"]')).toHaveLength(1);
        expect(group.find('[role="status"]').text()).toBe('Loading jobs');
    });

    it('keeps a skeleton beside text in a real table row', async () => {
        const page = await mounted();
        const row = page.findAll('tbody tr')[0]!;
        expect(row.find('[data-slot="skeleton"]').exists()).toBe(true);
        expect(row.text()).toContain('#1042');
    });

    it('draws no more than one h1, so a page of demos is not three pages', async () => {
        const page = await mounted();
        expect(page.findAll('h1').length).toBeLessThanOrEqual(1);
    });
});

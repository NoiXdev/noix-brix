import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SplitButtonView from './SplitButtonView.vue';

enableAutoUnmount(afterEach);
afterEach(() => vi.useRealTimers());

describe('the split button page', () => {
    it('renders its busy block and the family it takes its facts from', async () => {
        const page = mount(SplitButtonView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('split-button');
        expect(page.text()).toContain('Busy');
        expect(page.text()).toContain('Save and close');
    });

    it('busies the main part for two seconds after a press, with the arrow shut', async () => {
        vi.useFakeTimers();
        const page = mount(SplitButtonView, { attachTo: document.body });
        await flushPromises();

        const main = page.get('[data-testid="split-busy"]');
        const arrow = page.get('[data-testid="split-busy-menu"]');
        expect(main.attributes('aria-busy')).toBeUndefined();
        await main.trigger('click');
        expect(main.attributes('aria-busy')).toBe('true');
        expect(arrow.attributes('aria-disabled')).toBe('true');
        vi.advanceTimersByTime(2000);
        await flushPromises();
        expect(main.attributes('aria-busy')).toBeUndefined();
        expect(arrow.attributes('aria-disabled')).toBeUndefined();
    });
});

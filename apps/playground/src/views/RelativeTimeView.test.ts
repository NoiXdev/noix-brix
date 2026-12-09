import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import RelativeTimeView from './RelativeTimeView.vue';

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

describe('the relative time page', () => {
    it('renders its four sections and the family it takes its facts from', async () => {
        const page = mount(RelativeTimeView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('relative-time');
        const text = page.text();
        expect(text).toContain('In a table');
        expect(text).toContain('In a sentence');
        expect(text).toContain('Locale and time zone');
        expect(text).toContain('Usage');
    });

    it('reads the same on every visit in the table, with no tab stop in a cell', async () => {
        const page = mount(RelativeTimeView, { attachTo: document.body });
        await flushPromises();

        const cells = page.findAll('tbody time');
        expect(cells.map((cell) => cell.text())).toEqual([
            '5 min. ago',
            '3 hr. ago',
            'yesterday',
            'Nov 29, 2026',
            'in 2 hr.',
        ]);
        expect(cells.every((cell) => !cell.attributes('tabindex'))).toBe(true);
    });

    it('declares no open state: the family has no prop to hold its tooltip open with', async () => {
        const page = mount(RelativeTimeView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('openStates')).toBeUndefined();
    });
});

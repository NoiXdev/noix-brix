import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import MeterView from './MeterView.vue';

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

describe('the meter page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(MeterView, { attachTo: document.body });
        await flushPromises();

        expect(page.findComponent(FamilyPage).props('family')).toBe('meter');
        const text = page.text();
        for (const title of [
            'One meter, on a card',
            'Edges of the range',
            'The readout and the small size',
            'In a popover',
            'The list, stacked',
            'The list, inline',
            'Several answers allowed',
            'A tie, and nothing counted yet',
            'Colours',
            'At phone width',
            'Beside an hours field',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the survey with four options in both layouts', async () => {
        const page = mount(MeterView, { attachTo: document.body });
        await flushPromises();

        const lists = page.findAll('[data-slot="meter-list"]');
        const surveys = lists.filter((list) => list.text().includes('Saturday opening hours'));
        const stacked = surveys.find((list) =>
            list.find('[data-slot="meter-list-items"]').classes().includes('gap-3'),
        )!;
        const inline = surveys.find((list) =>
            list
                .find('[data-slot="meter-list-items"]')
                .classes()
                .includes('grid-cols-[minmax(0,13rem)_minmax(6rem,1fr)_auto_4rem]'),
        )!;
        expect(stacked.findAll('[data-slot="meter-item"]')).toHaveLength(4);
        expect(inline.findAll('[data-slot="meter-item"]')).toHaveLength(4);
    });
});

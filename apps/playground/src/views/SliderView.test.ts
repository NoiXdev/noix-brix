import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import FamilyPage from '../components/FamilyPage.vue';
import SliderView from './SliderView.vue';

enableAutoUnmount(afterEach);

/** jsdom has no `ResizeObserver`, which the slider engine measures each thumb with. */
class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => vi.unstubAllGlobals());

describe('the slider page', () => {
    it('renders its sections and the family it takes its facts from', async () => {
        const page = mount(SliderView, { attachTo: document.body });
        await flushPromises();
        expect(page.findComponent(FamilyPage).props('family')).toBe('slider');
        const text = page.text();
        for (const title of [
            'One thumb, two, and a marker',
            'Focus, invalid, disabled',
            'In a form field',
            'Editable value',
        ])
            expect(text).toContain(title);
    });

    it('draws one thumb, a range, a marker, ticks and the field value', async () => {
        const page = mount(SliderView, { attachTo: document.body });
        await flushPromises();
        expect(page.findAll('[data-slot="slider"][role="group"]').length).toBeGreaterThanOrEqual(3);
        expect(page.find('[data-slot="slider-marker"]').exists()).toBe(true);
        expect(page.findAll('[data-slot="slider-tick"]')).toHaveLength(11);
        const ends = page.findAll('[data-slot="form-field-label-end"]').map((end) => end.text());
        expect(ends).toEqual(['12 months', '2 – 5 days']);
    });

    it('draws the editable sliders with their number fields', async () => {
        const page = mount(SliderView, { attachTo: document.body });
        await flushPromises();
        const fields = page.findAll('[data-slot="slider-field-input"]');
        expect(fields.map((field) => (field.element as HTMLInputElement).value)).toEqual([
            '4',
            '300',
            '1200',
        ]);
        expect(page.findAll('[data-slot="slider-field-unit"]').map((u) => u.text())).toEqual([
            'bar',
            'EUR',
            'EUR',
        ]);
    });
});

import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SliderView } from './SliderView';

/** jsdom has no `ResizeObserver`, which the slider engine measures each thumb with. */
class Observer {
    observe(): void {}
    unobserve(): void {}
    disconnect(): void {}
}

beforeEach(() => vi.stubGlobal('ResizeObserver', Observer));
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

describe('the slider page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<SliderView />);
        const text = container.textContent ?? '';
        for (const title of ['One thumb, two, and a marker', 'Focus, invalid, disabled'])
            expect(text).toContain(title);
        expect(text).toContain('In a form field');
        expect(text).toContain('Editable value');
    });

    it('draws one thumb, a range, a marker, ticks and the field value', () => {
        const { container } = render(<SliderView />);
        const ranges = container.querySelectorAll('[data-slot="slider"][role="group"]');
        expect(ranges.length).toBeGreaterThanOrEqual(3);
        expect(container.querySelector('[data-slot="slider-marker"]')).not.toBeNull();
        expect(container.querySelectorAll('[data-slot="slider-tick"]')).toHaveLength(11);
        const ends = [...container.querySelectorAll('[data-slot="form-field-label-end"]')];
        expect(ends.map((end) => end.textContent)).toEqual(['12 months', '2 – 5 days']);
    });

    it('draws the editable sliders with their number fields', () => {
        const { container } = render(<SliderView />);
        const fields = [
            ...container.querySelectorAll<HTMLInputElement>('[data-slot="slider-field-input"]'),
        ];
        expect(fields.map((field) => field.value)).toEqual(['4', '300', '1200']);
        const units = [...container.querySelectorAll('[data-slot="slider-field-unit"]')];
        expect(units.map((unit) => unit.textContent)).toEqual(['bar', 'EUR', 'EUR']);
    });
});

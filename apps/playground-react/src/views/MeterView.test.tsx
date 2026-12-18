import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MeterView } from './MeterView';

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
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

describe('the meter page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<MeterView />);
        const text = container.textContent ?? '';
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

    it('draws the survey with four options in both layouts', () => {
        const { container } = render(<MeterView />);
        const surveys = [...container.querySelectorAll('[data-slot="meter-list"]')].filter((list) =>
            list.textContent?.includes('Saturday opening hours'),
        );
        const itemsOf = (list: Element) => list.querySelector('[data-slot="meter-list-items"]')!;
        const stacked = surveys.find((list) => itemsOf(list).classList.contains('gap-3'))!;
        const inline = surveys.find((list) =>
            itemsOf(list).classList.contains(
                'grid-cols-[minmax(0,13rem)_minmax(6rem,1fr)_auto_4rem]',
            ),
        )!;
        expect(stacked.querySelectorAll('[data-slot="meter-item"]')).toHaveLength(4);
        expect(inline.querySelectorAll('[data-slot="meter-item"]')).toHaveLength(4);
    });
});

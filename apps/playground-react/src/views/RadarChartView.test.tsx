import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RadarChartView } from './RadarChartView';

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

const get = (root: ParentNode, selector: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(selector);
    if (!found) throw new Error(`no ${selector}`);
    return found;
};

describe('the radar chart page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<RadarChartView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Before and after',
            'Five series',
            'Axes with tops of their own',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the pair, the five with one hidden, the tops and the states', () => {
        const { container } = render(<RadarChartView />);
        const lines = (id: string) =>
            get(container, `[data-testid="${id}"]`).querySelectorAll(
                '[data-slot="radar-chart-line"]',
            );
        expect(lines('radar-chart-pair')).toHaveLength(2);
        expect(lines('radar-chart-five')).toHaveLength(4);
        const tops = get(container, '[data-testid="radar-chart-tops"]');
        expect(
            tops.querySelectorAll('[data-slot="radar-chart-axis"]')[2]!.getAttribute('aria-label'),
        ).toBe('Returns: This week 2 of 10, Last week 5 of 10, 3 of 4');
        expect(get(container, '[data-testid="radar-chart-error"]').textContent).toContain(
            'Try again',
        );
    });

    it('shows a hidden series from its legend toggle', () => {
        const { container } = render(<RadarChartView />);
        const five = get(container, '[data-testid="radar-chart-five"]');
        fireEvent.click(get(five, '[data-series="city"][data-slot="radar-chart-legend-series"]'));
        expect(get(container, '[data-testid="radar-chart-hidden"]').textContent).toBe(
            'Hidden: none',
        );
        expect(five.querySelectorAll('[data-slot="radar-chart-line"]')).toHaveLength(5);
    });
});

import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WaterfallChartView } from './WaterfallChartView';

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

describe('the waterfall chart page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<WaterfallChartView />);
        const text = container.textContent ?? '';
        for (const title of [
            'A waterfall',
            'On a phone',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws a bar per step with its sign and the states', () => {
        const { container } = render(<WaterfallChartView />);
        const waterfall = get(container, '[data-testid="waterfall"]');
        expect(waterfall.querySelectorAll('[data-slot="waterfall-chart-bar"]')).toHaveLength(6);
        expect(
            waterfall.querySelectorAll('[data-slot="waterfall-chart-value"]')[2]!.textContent,
        ).toBe('▼ −30 EUR');
        expect(get(container, '[data-testid="waterfall-error"]').textContent).toContain(
            'Try again',
        );
    });
});

import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DistributionChartView } from './DistributionChartView';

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

describe('the distribution chart page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<DistributionChartView />);
        const text = container.textContent ?? '';
        for (const title of [
            'A box plot',
            'Lying down',
            'A histogram',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws a box per group, the bins and the states', () => {
        const { container } = render(<DistributionChartView />);
        const vertical = get(container, '[data-testid="box-plot-vertical"]');
        expect(vertical.querySelectorAll('[data-slot="box-plot-box"]')).toHaveLength(5);
        const horizontal = get(container, '[data-testid="box-plot-horizontal"]');
        expect(horizontal.querySelectorAll('[data-slot="box-plot-group"]')).toHaveLength(5);
        const toggle = get(container, '[data-testid="histogram-toggle"]');
        expect(toggle.querySelectorAll('[data-slot="histogram-bar"]')).toHaveLength(6);
        expect(get(container, '[data-testid="histogram-error"]').textContent).toContain(
            'Try again',
        );
    });
});

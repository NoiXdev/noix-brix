import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SankeyChartView } from './SankeyChartView';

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

describe('the sankey chart page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<SankeyChartView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Where the parts went',
            'A link that loops back',
            'Past five groups',
            'On a phone',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table, and a press',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the flows, leaves the loop out, and draws the states', () => {
        const { container } = render(<SankeyChartView />);
        const parts = get(container, '[data-testid="sankey-chart-parts"]');
        expect(parts.querySelectorAll('[data-slot="sankey-chart-node"]')).toHaveLength(8);
        expect(parts.querySelectorAll('[data-slot="sankey-chart-link"]')).toHaveLength(8);
        const loop = get(container, '[data-testid="sankey-chart-loop"]');
        expect(get(loop, '[data-slot="sankey-chart-summary"]').textContent).toContain('loops back');
        expect(loop.querySelector('[data-slot="sankey-chart-other-ring"]')).toBeNull();
        const other = get(container, '[data-testid="sankey-chart-other"]');
        expect(other.querySelectorAll('[data-slot="sankey-chart-other-ring"]')).toHaveLength(3);
        expect(get(container, '[data-testid="sankey-chart-error"]').textContent).toContain(
            'Try again',
        );
    });

    it('says which node was pressed', () => {
        const { container } = render(<SankeyChartView />);
        const chart = get(container, '[data-testid="sankey-chart-toggle"]');
        const fitted = [
            ...chart.querySelectorAll<HTMLElement>('[data-slot="sankey-chart-node"]'),
        ].find((node) => node.getAttribute('aria-label')!.startsWith('Fitted'))!;
        fireEvent.click(fitted);
        expect(get(container, '[data-testid="sankey-chart-pressed"]').textContent).toBe(
            'Pressed Fitted to a bike.',
        );
    });
});

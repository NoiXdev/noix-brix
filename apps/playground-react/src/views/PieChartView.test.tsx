import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PieChartView } from './PieChartView';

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

describe('the pie chart page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<PieChartView />);
        const text = container.textContent ?? '';
        for (const title of [
            'A donut',
            'A pie',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Your own empty state',
            'No jobs booked yet',
            'Chart or table, and a press',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the donut with Other, the pie without the part at 0, and the states', () => {
        const { container } = render(<PieChartView />);
        const donut = get(container, '[data-testid="pie-chart-donut"]');
        expect(donut.querySelectorAll('[data-slot="pie-chart-slice"]')).toHaveLength(6);
        expect(get(donut, '[data-slot="pie-chart-centre"]').textContent).toContain('130 jobs');
        const pie = get(container, '[data-testid="pie-chart-pie"]');
        expect(pie.querySelectorAll('[data-slot="pie-chart-slice"]')).toHaveLength(3);
        expect(get(pie, '[data-slot="pie-chart-summary"]').textContent).toContain('Tandems');
        expect(get(container, '[data-testid="pie-chart-error"]').textContent).toContain(
            'Try again',
        );
    });

    it('says which slice was pressed', () => {
        const { container } = render(<PieChartView />);
        const chart = get(container, '[data-testid="pie-chart-toggle"]');
        fireEvent.click(chart.querySelectorAll('[data-slot="pie-chart-slice"]')[5]!);
        expect(get(container, '[data-testid="pie-chart-pressed"]').textContent).toBe(
            'Pressed Other: Bells, Lights.',
        );
    });
});

import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TreemapChartView } from './TreemapChartView';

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

describe('the treemap and sunburst page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<TreemapChartView />);
        const text = container.textContent ?? '';
        for (const title of [
            'A treemap',
            'A sunburst',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table, by value',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
        expect(get(container, '[data-testid="treemap-chart-error"]').textContent).toContain(
            'Try again',
        );
    });

    it('drills into a tile and back up the trail', () => {
        const { container } = render(<TreemapChartView />);
        const chart = get(container, '[data-testid="treemap-chart-group"]');
        const tiles = () => chart.querySelectorAll<HTMLElement>('[data-slot="treemap-chart-tile"]');
        const said = () => get(container, '[data-testid="treemap-chart-pressed"]').textContent;
        expect(tiles()).toHaveLength(6);
        fireEvent.click(tiles()[0]!);
        expect(said()).toContain('Shown: drivetrain.');
        fireEvent.click(tiles()[0]!);
        expect(said()).toContain('Pressed Chains.');
        fireEvent.click(get(chart, '[data-slot="treemap-chart-crumb"] button'));
        expect(said()).toContain('the whole shelf');
        const sunburst = get(container, '[data-testid="sunburst-chart"]');
        expect(
            sunburst.querySelectorAll('[data-slot="sunburst-chart-arc"]').length,
        ).toBeGreaterThan(6);
    });
});

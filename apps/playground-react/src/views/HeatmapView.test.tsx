import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HeatmapView } from './HeatmapView';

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

describe('the heatmap page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<HeatmapView />);
        const text = container.textContent ?? '';
        for (const title of [
            'A calendar',
            'A matrix with its values',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table, and a press',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws every day of the range, the hatched days and the plates', () => {
        const { container } = render(<HeatmapView />);
        const calendar = get(container, '[data-testid="heatmap-calendar"]');
        expect(calendar.querySelectorAll('[data-slot="heatmap-cell"]')).toHaveLength(175);
        expect(calendar.querySelectorAll('[data-step="-1"]')).toHaveLength(2);
        const matrix = get(container, '[data-testid="heatmap-matrix"]');
        expect(matrix.querySelectorAll('[data-slot="heatmap-cell"]')).toHaveLength(66);
        expect(matrix.querySelectorAll('[data-slot="heatmap-plate"]').length).toBeGreaterThan(30);
        expect(get(container, '[data-testid="heatmap-error"]').textContent).toContain('Try again');
    });

    it('says which day and which cell was pressed', () => {
        const { container } = render(<HeatmapView />);
        const calendar = get(container, '[data-testid="heatmap-toggle"]');
        const last = [...calendar.querySelectorAll('[data-slot="heatmap-cell"]')].find((day) =>
            day.getAttribute('aria-label')!.startsWith('Tuesday, 22 December'),
        )!;
        fireEvent.click(last);
        expect(get(container, '[data-testid="heatmap-pressed"]').textContent).toMatch(
            /^Pressed 2026-12-22: \d+\.$/,
        );
        fireEvent.click(get(container, '[data-testid="heatmap-press"] [data-slot="heatmap-cell"]'));
        expect(get(container, '[data-testid="heatmap-pressed"]').textContent).toMatch(
            /^Pressed Monday 08: \d+\.$/,
        );
    });
});

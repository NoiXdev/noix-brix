import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SparklineView } from './SparklineView';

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

describe('the sparkline page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<SparklineView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('In a tile-sized box');
        expect(text).toContain('In a table of parts');
        expect(text).toContain('A gap, a lone point, fewer than two points');
        expect(text).toContain('Beside a window select');
        expect(text).toContain('Usage');
    });

    it('draws a line in the tiles, a dot in the table and keeps the empty box', () => {
        const { container } = render(<SparklineView />);

        expect(container.querySelectorAll('[data-slot="sparkline-line"]').length).toBeGreaterThan(
            5,
        );
        expect(container.querySelectorAll('[data-slot="sparkline-dot"]').length).toBeGreaterThan(0);
        const empty = [...container.querySelectorAll('svg[data-slot="sparkline"]')].filter(
            (svg) => svg.children.length === 0,
        );
        expect(empty.length).toBeGreaterThanOrEqual(2);
        expect(
            container.querySelector('[data-testid="sparkline-usage"]')!.getAttribute('aria-label'),
        ).toContain('last 14 days');
    });
});

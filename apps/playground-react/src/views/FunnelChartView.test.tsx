import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FunnelChartView } from './FunnelChartView';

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

describe('the funnel chart page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<FunnelChartView />);
        const text = container.textContent ?? '';
        for (const title of [
            'A funnel',
            'On a phone',
            'A step larger than the one before',
            'Loading',
            'Could not load',
            'Nothing to draw',
            'Chart or table',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws a bar per step, presses one and draws the states', () => {
        const { container } = render(<FunnelChartView />);
        const funnel = get(container, '[data-testid="funnel"]');
        expect(funnel.querySelectorAll('[data-slot="funnel-chart-bar"]')).toHaveLength(5);
        fireEvent.click(funnel.querySelectorAll('[data-slot="funnel-chart-step"]')[2]!);
        expect(get(container, '[data-testid="funnel-pressed"]').textContent).toContain(
            'Bike dropped off',
        );
        expect(get(container, '[data-testid="funnel-error"]').textContent).toContain('Try again');
    });
});

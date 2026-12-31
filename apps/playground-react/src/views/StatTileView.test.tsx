import { cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StatTileView } from './StatTileView';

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

describe('the stat tile page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<StatTileView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        expect(text).toContain('A row of four');
        expect(text).toContain('States');
        expect(text).toContain('The tile as a link, and as a button');
        expect(text).toContain('The summary size');
        expect(text).toContain('An edge in a summary strip');
        expect(text).toContain("A summary strip above a job's parts");
        expect(text).toContain('Usage');
    });

    it('draws a chart in the row of four and a dash for a missing value', () => {
        const { container } = render(<StatTileView />);

        // Four in the row, and the warning tile beside the stale value.
        expect(container.querySelectorAll('[data-slot="stat-tile-chart"]').length).toBe(5);
        expect(
            container.querySelector('[data-slot="stat-tile"] [aria-busy="true"]'),
        ).not.toBeNull();
        expect(container.textContent).toContain('No data');
    });

    it('retries and follows the totals', () => {
        const { container } = render(<StatTileView />);

        fireEvent.click(container.querySelector('[data-slot="stat-tile-retry"]')!);
        expect(container.querySelector('[data-testid="stat-tile-retries"]')!.textContent).toBe(
            'Retried 1 times',
        );

        const totals = () =>
            container.querySelector('[data-testid="stat-tile-totals"]')!.textContent;
        expect(totals()).toContain('72.40');
        fireEvent.change(container.querySelectorAll('form input')[0]!, { target: { value: '4' } });
        expect(totals()).toContain('77.40');
    });

    it('words the missing reading and draws the age of a stale value', () => {
        const { container } = render(<StatTileView />);
        const missing = container.querySelector('[data-demo="no-reading"]')!;
        expect(missing.querySelector('[data-slot="stat-tile-value"]')!.textContent).toBe(
            '—Not reported yet',
        );
        expect(missing.textContent).toContain('Waiting for the first reading');
        const stale = container.querySelector('[data-demo="stale"]')!;
        expect(stale.querySelector('[data-slot="stat-tile-detail"] time')).not.toBeNull();
        expect(stale.textContent).toContain('Stale');
    });

    it("inks the toned values in their state's ink", () => {
        const { container } = render(<StatTileView />);
        const ink = (demo: string) =>
            container.querySelector(`[data-demo="${demo}"] [data-slot="stat-tile-value"]`)!
                .className;
        expect(ink('toned-danger')).toContain('text-destructive-on-wash');
        expect(ink('toned-warning')).toContain('text-warning-on-wash');
        expect(ink('toned-stale')).toContain('text-muted-foreground');
        expect(container.querySelector('[data-demo="toned-stale"] time')).not.toBeNull();
    });
});

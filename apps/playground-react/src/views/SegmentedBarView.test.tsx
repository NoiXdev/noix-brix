import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SegmentedBarView } from './SegmentedBarView';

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

describe('the segmented bar page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<SegmentedBarView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Phases of a repair',
            'Steps of one role',
            'A share of a whole',
            'Jobs by state',
            'In a table cell',
            'Nothing yet',
            'Beside a palette select',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws the tiny share, the table images and the empty row', () => {
        const { container } = render(<SegmentedBarView />);
        expect(container.textContent).toContain('0.6%');
        const images = [
            ...container.querySelectorAll('[data-slot="segmented-bar-track"][role="img"]'),
        ];
        expect(images).toHaveLength(3);
        expect(images[0]!.getAttribute('aria-label')).toContain('Labour on job #1042, Diagnosis');
        const empty = [...container.querySelectorAll('[data-slot="segmented-bar-track"]')].filter(
            (track) => track.children.length === 0,
        );
        expect(empty).toHaveLength(1);
        const steps = [...container.querySelectorAll('[data-slot="segmented-bar-part"]')];
        expect(steps.some((part) => part.classList.contains('bg-primary'))).toBe(true);
    });

    it('draws the jobs by state in tones beside status dots in the same tones', () => {
        const { container } = render(<SegmentedBarView />);
        const bar = container.querySelector('[data-testid="segmented-bar-tones"]')!;
        const parts = [...bar.querySelectorAll('[data-slot="segmented-bar-part"]')].map((part) => [
            ...part.classList,
        ]);
        expect(parts[0]).toContain('bg-success');
        expect(parts[1]).toContain('bg-info');
        expect(parts[2]).toContain('bg-destructive');
        expect(parts[3]!.some((name) => name.startsWith('bg-[repeating-linear-gradient'))).toBe(
            true,
        );
        const dots = container.querySelector('[data-testid="segmented-bar-tone-dots"]')!;
        expect(dots.querySelectorAll('[data-slot="status-dot"]')).toHaveLength(4);
        expect(dots.textContent).toContain('Waiting for parts');
    });
});

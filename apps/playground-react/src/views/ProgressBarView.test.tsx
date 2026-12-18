import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ProgressBarView } from './ProgressBarView';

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
    vi.useRealTimers();
    document.body.innerHTML = '';
});

describe('the progress bar page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<ProgressBarView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Running, on a card',
            'The tones, and an outcome keeps its bar',
            'Where the readout goes, and the small size',
            'In a popover',
            'In a table cell',
            'In a list row',
            'Indeterminate, and under reduced motion',
            'A bar that announces',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('names each table bar by its job cell', () => {
        const { container } = render(<ProgressBarView />);
        const cell = container.querySelector('#job-1042')!;
        const track = cell.parentElement!.querySelector('[data-slot="progress-bar-track"]')!;
        expect(track.getAttribute('aria-labelledby')).toBe('job-1042');
    });

    it('advances the announcing bar from the button', () => {
        vi.useFakeTimers();
        const { container } = render(<ProgressBarView />);
        fireEvent.click(screen.getByTestId('progress-start'));
        act(() => {
            vi.advanceTimersByTime(800 * 3);
        });
        const tracks = container.querySelectorAll('[data-slot="progress-bar-track"]');
        expect(tracks[tracks.length - 1]!.getAttribute('aria-valuenow')).toBe('30');
    });
});

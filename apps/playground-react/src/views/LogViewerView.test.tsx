import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LogViewerView } from './LogViewerView';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('the log viewer page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<LogViewerView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Following',
            'Paused',
            'Tones and headings',
            'What changed',
            'ANSI',
            'A long log',
            'Without actions',
        ])
            expect(text).toContain(title);
        expect(container.querySelectorAll('[data-slot="log-viewer"]')).toHaveLength(9);
        expect(container.querySelectorAll('[data-slot="log-viewer-line"]').length).toBeLessThan(
            1000,
        );
    });

    it('appends while the import runs and stops when the page unmounts', () => {
        vi.useFakeTimers();
        const cleared = vi.spyOn(globalThis, 'clearInterval');
        const { container, unmount } = render(<LogViewerView />);
        const first = container.querySelector('[data-slot="log-viewer-log"]')!;
        const before = first.querySelectorAll('[data-slot="log-viewer-line"]').length;
        fireEvent.click(container.querySelector('button')!);
        act(() => {
            vi.advanceTimersByTime(1300);
        });
        expect(first.querySelectorAll('[data-slot="log-viewer-line"]').length).toBe(before + 2);
        unmount();
        expect(cleared).toHaveBeenCalled();
    });
});

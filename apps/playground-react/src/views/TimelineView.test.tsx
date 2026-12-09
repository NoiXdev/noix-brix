import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TimelineView } from './TimelineView';

afterEach(() => {
    cleanup();
    vi.useRealTimers();
});

describe('the timeline page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        const { container } = render(<TimelineView />);

        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const text = container.textContent ?? '';
        for (const title of [
            'Activity on a job',
            'Compact, in a side panel',
            'Tones',
            'Loading',
            'Empty',
            'Caller order',
            'Under a note field',
        ])
            expect(text).toContain(title);
        // The job (6), the side panel (5), the tones (6), the caller order (4) and the notes (1).
        expect(container.querySelectorAll('[data-slot="timeline-entry"]')).toHaveLength(22);
        expect(container.querySelector('[data-density="compact"]')).not.toBeNull();
        expect(container.querySelector('[data-tone="custom"]')).not.toBeNull();
        expect(text).toContain('No activity yet');
    });

    it('appends a page of older entries on request', () => {
        vi.useFakeTimers();
        const { container } = render(<TimelineView />);
        fireEvent.click(container.querySelector('[data-slot="timeline-more"] button')!);
        act(() => vi.advanceTimersByTime(500));
        expect(container.querySelectorAll('[data-slot="timeline-entry"]')).toHaveLength(25);
    });
});

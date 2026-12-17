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
            'Entries that belong together',
            'Entries that belong together, compact',
            'Tones',
            'Loading',
            'Empty',
            'Caller order',
            'Under a note field',
        ])
            expect(text).toContain(title);
        // The job (6), the side panel (5), the two grouped blocks (3 each, their groups shut), the
        // tones (6), the caller order (4) and the notes (1).
        expect(container.querySelectorAll('[data-slot="timeline-entry"]')).toHaveLength(28);
        expect(container.querySelector('[data-density="compact"]')).not.toBeNull();
        expect(container.querySelector('[data-tone="custom"]')).not.toBeNull();
        expect(text).toContain('No activity yet');
    });

    it('appends a page of older entries on request', () => {
        vi.useFakeTimers();
        const { container } = render(<TimelineView />);
        fireEvent.click(container.querySelector('[data-slot="timeline-more"] button')!);
        act(() => vi.advanceTimersByTime(500));
        expect(container.querySelectorAll('[data-slot="timeline-entry"]')).toHaveLength(31);
    });
});

describe('the grouped blocks', () => {
    it('opens a group, and loads the parts the first time their group opens', () => {
        vi.useFakeTimers();
        const { container } = render(<TimelineView />);
        const toggles = () => [
            ...container.querySelectorAll<HTMLElement>('[data-slot="timeline-toggle"]'),
        ];
        expect(toggles()).toHaveLength(4);
        expect(toggles()[0]!.textContent).toContain('Show entries: 4');
        fireEvent.click(toggles()[0]!);
        expect(container.querySelectorAll('[data-slot="timeline-child"]')).toHaveLength(4);
        expect(container.textContent).toContain('Open job');
        expect(container.querySelectorAll('[data-slot="timeline-actions"]')).toHaveLength(2);
        fireEvent.click(toggles()[1]!);
        expect(
            container.querySelector('[data-slot="timeline-children"][aria-busy="true"]'),
        ).not.toBeNull();
        act(() => vi.advanceTimersByTime(600));
        expect(container.querySelectorAll('[data-slot="timeline-child"]')).toHaveLength(7);
    });
});

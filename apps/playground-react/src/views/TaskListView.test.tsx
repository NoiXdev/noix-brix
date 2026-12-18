import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TaskListView } from './TaskListView';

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

describe('the task list page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<TaskListView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Every state, on a popover',
            'Empty',
            'The tray in a status bar',
            'The trigger at rest, with a failure, and all done',
            'Docked by the caller',
            'Grouped, the long set',
            'Or one task per batch',
            'A live run',
            'Usage',
        ]) {
            expect(text).toContain(title);
        }
    });

    it("changes the page's own tasks when an action is pressed", () => {
        const { container } = render(<TaskListView />);
        const first = container.querySelector('[data-slot="task-list-item"]')!;
        fireEvent.click(first.querySelector('[aria-label="Pause"]')!);
        expect(
            container.querySelector('[data-slot="task-list-item"]')!.getAttribute('data-state'),
        ).toBe('paused');
        expect(container.querySelector('[data-testid="task-log"]')!.textContent).toContain(
            'pause photos',
        );
    });

    it('opens the tray from its status bar', async () => {
        const { container } = render(<TaskListView />);
        fireEvent.click(
            container.querySelector('[data-testid="tray-frame"] [data-slot="task-tray-trigger"]')!,
        );
        await act(() => new Promise<void>((resolve) => setTimeout(resolve, 20)));
        expect(
            document.querySelector('[data-slot="task-tray"] [data-slot="task-list"]'),
        ).not.toBeNull();
    });

    it('moves the live run on from the button', () => {
        vi.useFakeTimers();
        const { container } = render(<TaskListView />);
        const start = container.querySelector<HTMLElement>('[data-testid="task-start"]')!;
        fireEvent.click(start);
        act(() => void vi.advanceTimersByTime(800 * 8));
        const live = [...container.querySelectorAll('[data-slot="task-list"]')].find((list) =>
            start.parentElement!.contains(list),
        )!;
        expect(live.querySelector('[data-state="failed"]')).not.toBeNull();
        expect(live.querySelector('[data-slot="task-list-status"]')!.textContent).toBe(
            'Backing up the job archive failed',
        );
    });
});

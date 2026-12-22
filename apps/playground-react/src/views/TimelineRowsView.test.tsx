import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TimelineRowsView } from './TimelineRowsView';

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
    vi.useRealTimers();
    cleanup();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
});

const planner = () => document.querySelector('[data-testid="timeline-rows-planner"]')!;
const job = (id: string) => planner().querySelector<HTMLElement>(`[data-block="${id}"]`)!;
function press(id: string, key: string) {
    act(() => job(id).focus());
    fireEvent.keyDown(job(id), { key });
}

describe('the timeline rows page', () => {
    it('renders its sections and the family it takes its facts from', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<TimelineRowsView />);
        const text = container.textContent ?? '';
        for (const title of [
            'Two benches',
            'Its own content',
            'Read only',
            'A locked job',
            'Beside a step select',
        ]) {
            expect(text).toContain(title);
        }
    });

    it('draws Bench 1 in two lanes', () => {
        render(<TimelineRowsView />);
        const axis = planner().querySelector<HTMLElement>('[data-slot="timeline-rows-axis"]')!;
        expect(axis.style.height).toBe('84px');
    });

    it('refuses a move into Bench 2 while it is shut, with its reason', async () => {
        vi.useFakeTimers();
        render(<TimelineRowsView />);
        press('fork', ' ');
        // 13:30 to 14:30, then six quarter hours later: 15:00 to 16:00, over the shut half hour.
        for (let i = 0; i < 6; i += 1) press('fork', 'ArrowRight');
        press('fork', ' ');
        await act(async () => {
            vi.advanceTimersByTime(400);
        });
        expect(planner().querySelector('[data-slot="timeline-rows-alert"]')!.textContent).toBe(
            'Fork service was not moved: Bench 2 is not open then',
        );
        expect(document.querySelector('[data-testid="timeline-rows-answer"]')!.textContent).toBe(
            'Fork service was not moved: Bench 2 is not open then.',
        );
        expect(job('fork').getAttribute('aria-label')).toBe(
            'Fork service, Bench 2, 13:30 to 14:30',
        );
    });

    it('keeps a move the planner takes', async () => {
        vi.useFakeTimers();
        render(<TimelineRowsView />);
        press('chain', ' ');
        press('chain', 'ArrowDown');
        press('chain', ' ');
        await act(async () => {
            vi.advanceTimersByTime(400);
        });
        expect(job('chain').getAttribute('aria-label')).toBe('Chain swap, Bench 2, 13:00 to 14:00');
    });
});

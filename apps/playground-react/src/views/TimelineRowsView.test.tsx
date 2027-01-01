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
            'A night across midnight',
            'The night the clocks go back',
            'The night the clocks go forward',
            'At 360px',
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

    it('draws the night over two days, the endurance test one block over midnight', () => {
        render(<TimelineRowsView />);
        const night = document.querySelector('[data-testid="timeline-rows-night"]')!;
        expect(night.getAttribute('data-days')).toBe('several');
        expect(
            [...night.querySelectorAll('[data-slot="timeline-rows-day"]')].map(
                (day) => day.firstElementChild!.textContent,
            ),
        ).toEqual(['Friday 22 October', 'Saturday 23 October']);
        expect(night.querySelectorAll('[data-block="endurance"]')).toHaveLength(1);
        expect(night.querySelector('[data-block="endurance"]')!.textContent).toContain(
            '20:00–06:00',
        );
    });

    it('writes a carried job back as instants', async () => {
        render(<TimelineRowsView />);
        const night = document.querySelector('[data-testid="timeline-rows-night"]')!;
        const check = () => night.querySelector<HTMLElement>('[data-block="check"]')!;
        for (const key of [' ', 'ArrowRight', ' ']) {
            act(() => check().focus());
            fireEvent.keyDown(check(), { key });
            await act(async () => {
                await new Promise((resolve) => setTimeout(resolve, 5));
            });
        }
        expect(
            document.querySelector('[data-testid="timeline-rows-night-answer"]')!.textContent,
        ).toBe('Night check: 2027-10-22T23:45:00+02:00 to 2027-10-23T00:45:00+02:00.');
    });

    it('labels the hour that comes twice, and skips the one that never comes', () => {
        render(<TimelineRowsView />);
        const hours = (id: string) =>
            [
                ...document.querySelectorAll(
                    `[data-testid="${id}"] [data-slot="timeline-rows-hour"]`,
                ),
            ].map((hour) => hour.textContent ?? '');
        expect(hours('timeline-rows-back')).toHaveLength(11);
        expect(hours('timeline-rows-back').filter((hour) => hour.startsWith('02:00'))).toHaveLength(
            2,
        );
        expect(hours('timeline-rows-forward')).toEqual([
            '00:00',
            '01:00',
            '03:00',
            '04:00',
            '05:00',
        ]);
        expect(
            document.querySelector('[data-testid="timeline-rows-phone-rtl"]')!.getAttribute('dir'),
        ).toBe('rtl');
    });
});

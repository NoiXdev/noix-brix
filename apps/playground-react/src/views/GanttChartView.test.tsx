import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { GanttChartView } from './GanttChartView';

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

const planner = () => document.querySelector<HTMLElement>('[data-testid="gantt-chart-planner"]')!;
const name = (key: string) =>
    planner().querySelector<HTMLElement>(`[data-slot="gantt-chart-name"][data-task="${key}"]`)!;

describe('the Gantt chart page', () => {
    it('renders the rebuild, the read-only chart and the empty one', () => {
        // `FamilyPage` throws for a family with no generated facts, so rendering at all proves
        // the page names a family the facts file knows.
        const { container } = render(<GanttChartView />);
        expect(planner().querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe(
            'Frame rebuild',
        );
        expect(planner().querySelectorAll('[data-slot="gantt-chart-name"]')).toHaveLength(9);
        const read = container.querySelector('[data-testid="gantt-chart-read"]')!;
        expect(read.querySelector('[data-slot="gantt-chart-toolbar"]')).toBeNull();
        expect(container.textContent).toContain('Nothing planned');
    });

    it('keeps a change by keyboard after its answer, with the push said on the page', async () => {
        render(<GanttChartView />);
        fireEvent.keyDown(name('order'), { key: ' ' });
        fireEvent.keyDown(name('order'), { key: 'ArrowRight' });
        fireEvent.keyDown(name('order'), { key: ' ' });
        await act(async () => await new Promise((resolve) => setTimeout(resolve, 450)));
        expect(document.querySelector('[data-testid="gantt-chart-answer"]')!.textContent).toContain(
            'Order the frame: 2026-12-02 to 2026-12-07',
        );
    });

    it('opens a task on Enter', () => {
        render(<GanttChartView />);
        fireEvent.keyDown(name('fit'), { key: 'Enter' });
        expect(document.querySelector('[data-testid="gantt-chart-opened"]')!.textContent).toBe(
            'Opened: Fit the groupset',
        );
    });

    it('keeps the columns the head chooses', async () => {
        render(<GanttChartView />);
        const head = () =>
            planner().querySelector('[data-slot="gantt-chart-head"]')!.firstElementChild!
                .textContent;
        expect(head()).toContain('Start');
        fireEvent.click(planner().querySelector('[data-slot="column-menu-trigger"]')!);
        await act(async () => await new Promise((resolve) => setTimeout(resolve, 0)));
        const assignee = [
            ...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"], label'),
        ].find((element) => element.textContent?.includes('Assignee'))!;
        act(() => assignee.click());
        expect(head()).toContain('Assignee');
    });
});

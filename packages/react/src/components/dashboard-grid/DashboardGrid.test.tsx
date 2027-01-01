import type { DashboardItem } from '@noix-dev/brix-core';
import { act, cleanup, render } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DashboardGrid, type DashboardGridProps } from './DashboardGrid';
import { DASHBOARD_GRID_EMPTY_EDITING, dashboardGridCollapse } from './dashboardGridClasses';

const BASE: DashboardItem[] = [
    { id: 'A', label: 'On the bench', x: 0, y: 0, w: 3, h: 2, minW: 2, maxW: 4, minH: 2, maxH: 3 },
    { id: 'B', label: 'Ready for pick-up', x: 3, y: 0, w: 3, h: 2 },
    { id: 'C', label: 'Parts below reorder level', x: 6, y: 0, w: 3, h: 2 },
    { id: 'D', label: 'Average turnaround', x: 9, y: 0, w: 3, h: 2 },
    { id: 'E', label: 'Jobs in, last 8 weeks', x: 0, y: 2, w: 8, h: 4 },
    { id: 'F', label: 'Due today', x: 8, y: 2, w: 4, h: 4 },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

function grid(props: Partial<DashboardGridProps<DashboardItem>> = {}) {
    return render(<DashboardGrid value={BASE} label="Workshop overview" {...props} />);
}

const all = (root: ParentNode, slot: string) => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const itemOf = (root: ParentNode, id: string) =>
    root.querySelector<HTMLElement>(`[data-slot="dashboard-grid-item"][data-item="${id}"]`)!;

describe('DashboardGrid', () => {
    it('draws the plain view with nothing of its own', () => {
        const { container } = grid();
        const inner = all(container, 'dashboard-grid-grid')[0]!;
        expect(inner.getAttribute('role')).toBeNull();
        expect(inner.getAttribute('aria-label')).toBeNull();
        expect(inner.querySelectorAll('button, [tabindex]')).toHaveLength(0);
        expect(all(container, 'dashboard-grid-live')).toHaveLength(0);
        expect(all(container, 'dashboard-grid-note')).toHaveLength(0);
        expect(all(container, 'dashboard-grid-guide')).toHaveLength(0);
        expect(itemOf(container, 'E').style.getPropertyValue('--dashboard-grid-column')).toBe(
            '1 / span 8',
        );
        expect(itemOf(container, 'E').style.getPropertyValue('--dashboard-grid-row')).toBe(
            '3 / span 4',
        );
        expect(itemOf(container, 'E').style.getPropertyValue('--dashboard-grid-span')).toBe(
            'span 4',
        );
    });

    it('puts the widgets in reading order in the document', () => {
        const shuffled = [BASE[5]!, BASE[2]!, BASE[4]!, BASE[0]!, BASE[3]!, BASE[1]!];
        const { container } = grid({ value: shuffled });
        expect(all(container, 'dashboard-grid-item').map((item) => item.dataset.item)).toEqual([
            'A',
            'B',
            'C',
            'D',
            'E',
            'F',
        ]);
    });

    it('gives the item slot the widget and the state', () => {
        const seen: unknown[] = [];
        grid({
            item: (item, state) => {
                seen.push({ id: item.id, ...state });
                return <span>{item.label}</span>;
            },
        });
        expect(seen).toContainEqual({ id: 'A', editing: false, narrow: false });
    });

    it('draws a layout that overlaps or leaves the columns normalised and emits nothing', () => {
        const onValueChange = vi.fn();
        const { container } = grid({
            value: [
                { id: 'p', label: 'Pumps', x: 10, y: 0, w: 4, h: 2 },
                { id: 'q', label: 'Quick releases', x: 8, y: 1, w: 4, h: 2 },
            ],
            onValueChange,
        });
        expect(itemOf(container, 'p').style.getPropertyValue('--dashboard-grid-column')).toBe(
            '9 / span 4',
        );
        expect(itemOf(container, 'q').style.getPropertyValue('--dashboard-grid-row')).toBe(
            '3 / span 2',
        );
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('lays the strip over the widget with its label, and leaves the content its whole height', () => {
        const { container } = grid({ editing: true, strip: 'over' });
        const item = itemOf(container, 'A');
        const strip = item.querySelector('[data-slot="dashboard-grid-strip"]')!;
        const name = strip.querySelector('[data-slot="dashboard-grid-name"]')!;
        expect(name.textContent).toBe('On the bench');
        // The move handle beside it carries the same label for a screen reader.
        expect(name.getAttribute('aria-hidden')).toBe('true');
        expect(strip.children[1]).toBe(name);
        expect(strip.hasAttribute('data-over')).toBe(true);
        expect(strip.classList.contains('absolute')).toBe(true);
        expect(item.className).toContain('grid-rows-[minmax(0,1fr)]');
        expect(item.className).not.toContain('grid-rows-[2rem');
    });

    it('draws the strip above by default, without the label', () => {
        const { container } = grid({ editing: true });
        const strip = itemOf(container, 'A').querySelector('[data-slot="dashboard-grid-strip"]')!;
        expect(strip.querySelector('[data-slot="dashboard-grid-name"]')).toBeNull();
        expect(strip.hasAttribute('data-over')).toBe(false);
        expect(itemOf(container, 'A').className).toContain('grid-rows-[2rem_minmax(0,1fr)]');
    });

    it('draws edit mode: a named group, the guides, a strip and both handles per widget', () => {
        const { container } = grid({
            editing: true,
            chrome: (item) => <button type="button">{`Remove ${item.label}`}</button>,
        });
        const inner = all(container, 'dashboard-grid-grid')[0]!;
        expect(inner.getAttribute('role')).toBe('group');
        expect(inner.getAttribute('aria-label')).toBe('Workshop overview');
        expect(all(container, 'dashboard-grid-guide')).toHaveLength(12);
        expect(inner.style.getPropertyValue('--dashboard-grid-rows')).toBe('8');
        const strip = itemOf(container, 'A').querySelector('[data-slot="dashboard-grid-strip"]')!;
        expect(strip.children[0]!.getAttribute('data-slot')).toBe('dashboard-grid-move');
        expect(strip.children[1]!.getAttribute('data-slot')).toBe('dashboard-grid-chrome');
        expect(strip.children[1]!.textContent).toBe('Remove On the bench');
        const content = itemOf(container, 'A').querySelector(
            '[data-slot="dashboard-grid-content"]',
        )!;
        expect(content.hasAttribute('inert')).toBe(true);
        // It clips 4px outside its cells, the room a focus ring and its gap take.
        expect(content.className).toBe('-m-1 min-h-0 min-w-0 overflow-hidden p-1');
        const move = itemOf(container, 'D').querySelector('[data-slot="dashboard-grid-move"]')!;
        expect(move.getAttribute('aria-label')).toBe(
            'Move Average turnaround, column 10 of 12, row 1',
        );
        const resize = itemOf(container, 'A').querySelector('[data-slot="dashboard-grid-resize"]')!;
        expect(resize.getAttribute('aria-label')).toBe('Resize On the bench, 3 wide, 2 tall');
        const moveHelp = document.getElementById(move.getAttribute('aria-describedby')!);
        expect(moveHelp?.textContent).toBe(
            'Space or Enter picks up. Arrow keys move. Space or Enter drops. Escape cancels.',
        );
        const resizeHelp = document.getElementById(resize.getAttribute('aria-describedby')!);
        expect(resizeHelp?.textContent).toContain('Space or Enter starts resizing.');
        expect(all(container, 'dashboard-grid-live')).toHaveLength(1);
        // The tab order: per widget in reading order, its move handle, its chrome, its resize.
        const stops = [...inner.querySelectorAll('button')]
            .slice(0, 3)
            .map((button) => button.getAttribute('data-slot') ?? button.textContent);
        expect(stops).toEqual([
            'dashboard-grid-move',
            'Remove On the bench',
            'dashboard-grid-resize',
        ]);
    });

    it('draws the handles with the outset focus ring', () => {
        const { container } = grid({ editing: true });
        for (const slot of ['dashboard-grid-move', 'dashboard-grid-resize']) {
            expect(all(container, slot)[0]!.className).toContain('focus-visible:ring-offset-2');
        }
    });

    it('draws no resize handle on a widget whose size is fixed', () => {
        const { container } = grid({
            editing: true,
            value: [
                {
                    id: 's',
                    label: 'Spokes',
                    x: 0,
                    y: 0,
                    w: 2,
                    h: 2,
                    minW: 2,
                    maxW: 2,
                    minH: 2,
                    maxH: 2,
                },
            ],
        });
        expect(all(container, 'dashboard-grid-resize')).toHaveLength(0);
        expect(all(container, 'dashboard-grid-move')).toHaveLength(1);
    });

    it('reads the columns and the row height, and lays labels over the family words', () => {
        const { container } = grid({
            editing: true,
            columns: 6,
            rowHeight: 48,
            value: [{ id: 'b', label: 'Bells', x: 0, y: 0, w: 2, h: 1 }],
            labels: { dashboardGridMoveHandle: 'Shift {label}', dashboardGridEmpty: undefined },
        });
        const inner = all(container, 'dashboard-grid-grid')[0]!;
        expect(inner.style.getPropertyValue('--dashboard-grid-columns')).toBe('6');
        expect(inner.style.getPropertyValue('--dashboard-grid-row-height')).toBe('48px');
        expect(all(container, 'dashboard-grid-guide')).toHaveLength(6);
        expect(all(container, 'dashboard-grid-move')[0]!.getAttribute('aria-label')).toBe(
            'Shift Bells',
        );
        expect(all(container, 'dashboard-grid-resize')[0]!.getAttribute('aria-label')).toBe(
            'Resize Bells, 2 wide, 1 tall',
        );
    });

    it('draws the empty box in both modes, and the empty slot in its place', () => {
        const { container, rerender } = grid({ value: [] });
        const box = () => all(container, 'dashboard-grid-empty')[0]!;
        expect(box().textContent?.trim()).toBe('No widgets yet.');
        expect(box().className).not.toContain(DASHBOARD_GRID_EMPTY_EDITING);
        rerender(<DashboardGrid value={[]} label="Workshop overview" editing />);
        expect(box().textContent?.trim()).toBe('No widgets yet.');
        expect(box().className).toContain(DASHBOARD_GRID_EMPTY_EDITING);
        expect(
            all(container, 'dashboard-grid-grid')[0]!.style.getPropertyValue(
                '--dashboard-grid-rows',
            ),
        ).toBe('2');
        cleanup();
        const slotted = grid({
            value: [],
            editing: true,
            empty: (state) => <em>{`Add one (${String(state.editing)})`}</em>,
        });
        expect(all(slotted.container, 'dashboard-grid-empty')[0]!.textContent).toBe(
            'Add one (true)',
        );
    });

    it('collapses below the width it is given, and not at all with false', () => {
        const md = dashboardGridCollapse('md');
        const { container } = grid({ editing: true });
        expect(all(container, 'dashboard-grid-grid')[0]!.className).toContain(md.grid);
        expect(itemOf(container, 'A').className).toContain(md.item);
        expect(all(container, 'dashboard-grid-move')[0]!.className).toContain(md.wide);
        expect(all(container, 'dashboard-grid-resize')[0]!.className).toContain(md.wide);
        expect(all(container, 'dashboard-grid-guide')[0]!.className).toContain(md.wide);
        const note = all(container, 'dashboard-grid-note')[0]!;
        expect(note.className).toContain(md.note);
        expect(note.textContent?.trim()).toBe('Moving and resizing needs a wider screen.');
        expect(md.grid).toContain('@max-[768px]/dashboard-grid:');
        cleanup();
        const lg = grid({ editing: true, collapseBelow: 'lg' });
        expect(all(lg.container, 'dashboard-grid-grid')[0]!.className).toContain(
            '@max-[1024px]/dashboard-grid:[grid-template-columns:minmax(0,1fr)]',
        );
        cleanup();
        const never = grid({ editing: true, collapseBelow: false });
        expect(all(never.container, 'dashboard-grid-grid')[0]!.className).not.toContain('@max-');
        expect(all(never.container, 'dashboard-grid-note')).toHaveLength(0);
    });

    it('says narrow to the item slot once a measured width is under the breakpoint', () => {
        const observers: { callback: ResizeObserverCallback; disconnected: boolean }[] = [];
        vi.stubGlobal(
            'ResizeObserver',
            class {
                record: { callback: ResizeObserverCallback; disconnected: boolean };
                constructor(callback: ResizeObserverCallback) {
                    this.record = { callback, disconnected: false };
                    observers.push(this.record);
                }
                observe() {}
                disconnect() {
                    this.record.disconnected = true;
                }
            },
        );
        const report = (width: number) =>
            act(() =>
                observers
                    .at(-1)!
                    .callback(
                        [{ contentRect: { width } } as ResizeObserverEntry],
                        {} as ResizeObserver,
                    ),
            );
        const item = (_item: DashboardItem, state: { narrow: boolean }) => (
            <span>{String(state.narrow)}</span>
        );
        const md = grid({ value: [BASE[0]!], item });
        report(700);
        expect(md.container.textContent).toContain('true');
        cleanup();
        const sm = grid({ value: [BASE[0]!], collapseBelow: 'sm', item });
        report(700);
        expect(sm.container.textContent).toContain('false');
        sm.unmount();
        expect(observers.at(-1)!.disconnected).toBe(true);
    });

    it('keeps one observer alive under StrictMode', () => {
        const live = new Set<object>();
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor() {
                    live.add(this);
                }
                observe() {}
                disconnect() {
                    live.delete(this);
                }
            },
        );
        render(
            <StrictMode>
                <DashboardGrid value={BASE} label="Workshop overview" />
            </StrictMode>,
        );
        expect(live.size).toBe(1);
    });

    it('lands attributes and the class on the root', () => {
        const { container } = grid({ id: 'overview', className: 'mt-4' });
        const root = container.firstElementChild!;
        expect(root.getAttribute('data-slot')).toBe('dashboard-grid');
        expect(root.id).toBe('overview');
        expect(root.className).toContain('mt-4');
    });
});

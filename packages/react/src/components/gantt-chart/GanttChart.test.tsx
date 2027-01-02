import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { StrictMode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { GanttChart, type GanttChartProps } from './GanttChart';
import {
    GANTT_CHART_BAR,
    GANTT_CHART_GRIP,
    GANTT_CHART_LINK_DOT,
    GANTT_CHART_MILESTONE,
    GANTT_CHART_PLATE,
    GANTT_CHART_SUMMARY,
} from './ganttChartClasses';
import type {
    GanttChartAdd,
    GanttChartChange,
    GanttChartLink,
    GanttChartMove,
    GanttColumn,
    GanttTask,
} from './types';

const TASKS: GanttTask[] = [
    { key: 'parts', label: 'Parts' },
    {
        key: 'order',
        parentKey: 'parts',
        label: 'Order the frame',
        start: '2026-12-01',
        end: '2026-12-04',
        progress: 1,
    },
    {
        key: 'wait',
        parentKey: 'parts',
        label: 'Wait for delivery',
        start: '2026-12-07',
        end: '2026-12-11',
        progress: 0.6,
        dependsOn: ['order'],
        tone: 'warning',
    },
    { key: 'build', label: 'Build' },
    {
        key: 'fit',
        parentKey: 'build',
        label: 'Fit the groupset',
        start: '2026-12-14',
        end: '2026-12-16',
        dependsOn: ['wait'],
        assignee: { name: 'Ada Lane', initials: 'AL' },
    },
    {
        key: 'true',
        parentKey: 'build',
        label: 'True the wheels',
        start: '2026-12-17',
        end: '2026-12-18',
        readonly: true,
    },
    {
        key: 'ready',
        label: 'Ready for pickup',
        start: '2026-12-21',
        milestone: true,
        dependsOn: ['fit'],
    },
];

afterEach(() => cleanup());

function chart(props: Partial<GanttChartProps> = {}) {
    return render(<GanttChart tasks={TASKS} label="Frame rebuild" today="2026-12-08" {...props} />);
}
const rows = () => [...document.querySelectorAll<HTMLElement>('[data-slot="gantt-chart-name"]')];
const row = (key: string) =>
    document.querySelector<HTMLElement>(`[data-slot="gantt-chart-name"][data-task="${key}"]`)!;
const live = () => document.querySelector('[data-slot="gantt-chart-live"]')!.textContent ?? '';
const hint = () => document.querySelector('[data-slot="gantt-chart-hint"]');
function key(at: string, k: string, init: KeyboardEventInit = {}) {
    fireEvent.keyDown(row(at), { key: k, ...init });
}
const settle = () => act(async () => await new Promise((done) => setTimeout(done, 0)));

describe('GanttChart', () => {
    it('draws a tree of tasks named by the label, the time hidden', () => {
        chart();
        expect(document.querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe(
            'Frame rebuild',
        );
        expect(rows().map((each) => each.dataset.task)).toEqual([
            'parts',
            'order',
            'wait',
            'build',
            'fit',
            'true',
            'ready',
        ]);
        expect(row('parts').getAttribute('aria-expanded')).toBe('true');
        expect(row('order').getAttribute('aria-level')).toBe('2');
        expect(
            document
                .querySelector('[data-slot="gantt-chart-lane"]')!
                .closest('[aria-hidden="true"]'),
        ).not.toBeNull();
    });

    it('names a row by what its bar shows, and describes its dependencies', () => {
        chart();
        const name = row('wait').getAttribute('aria-label')!;
        expect(name).toContain('Wait for delivery');
        expect(name).toContain('working days: 5');
        expect(name).toContain('60');
        const described = row('wait').getAttribute('aria-describedby')!;
        expect(document.getElementById(described)!.textContent).toContain('Order the frame');
    });

    it('draws a phase as a summary bar, a milestone as a diamond and connectors for each link', () => {
        chart();
        const count = (slot: string) =>
            document.querySelectorAll(`[data-slot="gantt-chart-${slot}"]`).length;
        expect(count('summary')).toBe(2);
        expect(count('milestone')).toBe(1);
        expect(count('link')).toBe(3);
        expect(count('face')).toBe(1);
        expect(count('now')).toBe(1);
    });

    it('is one tab stop with a roving tabindex, the tree keys moving it', async () => {
        const onOpenChange = vi.fn();
        chart({ onOpenChange });
        expect(rows().filter((each) => each.tabIndex === 0)).toHaveLength(1);
        row('parts').focus();
        key('parts', 'ArrowDown');
        await settle();
        expect(document.activeElement).toBe(row('order'));
        key('order', 'ArrowLeft');
        await settle();
        expect(document.activeElement).toBe(row('parts'));
        key('parts', 'ArrowLeft');
        expect(onOpenChange).toHaveBeenLastCalledWith(['build']);
    });

    it('selects on Space and opens on Enter once, a held key ignored', () => {
        const onSelectedChange = vi.fn();
        const onTaskOpen = vi.fn();
        chart({ onSelectedChange, onTaskOpen });
        key('fit', ' ');
        expect(onSelectedChange).toHaveBeenLastCalledWith('fit');
        key('fit', 'Enter');
        key('fit', 'Enter', { repeat: true });
        expect(onTaskOpen).toHaveBeenCalledTimes(1);
    });

    it('steps the scale with + and -', () => {
        const onScaleChange = vi.fn();
        chart({ onScaleChange });
        key('order', '-');
        expect(onScaleChange).toHaveBeenLastCalledWith('week');
    });

    describe('the dates carry', () => {
        it('lifts on Space, moves a working day, pushes successors and drops with one change', () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            chart({ editable: true, onChange });
            key('order', ' ');
            expect(live()).toContain('Order the frame');
            expect(hint()).not.toBeNull();
            key('order', 'ArrowRight');
            key('order', 'ArrowRight');
            key('order', ' ');
            expect(onChange).toHaveBeenCalledTimes(1);
            const change = onChange.mock.calls[0]![0];
            expect(change).toMatchObject({
                key: 'order',
                part: 'dates',
                start: '2026-12-03',
                end: '2026-12-08',
                by: 'key',
                from: { start: '2026-12-01', end: '2026-12-04' },
            });
            expect(change.pushed.map((each) => each.key)).toContain('wait');
        });

        it('puts the task back on Escape and asks nothing', () => {
            const onChange = vi.fn();
            chart({ editable: true, onChange });
            key('order', ' ');
            key('order', 'ArrowRight');
            act(() => {
                row('order').dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
                );
            });
            expect(onChange).not.toHaveBeenCalled();
            expect(hint()).toBeNull();
        });

        it('never lifts a locked task, nor a chart that is not editable', () => {
            const onChange = vi.fn();
            const first = chart({ editable: true, onChange });
            key('true', ' ');
            expect(hint()).toBeNull();
            expect(row('true').querySelector('[data-slot="gantt-chart-lock"]')).not.toBeNull();
            first.unmount();
            chart({ onChange });
            key('order', ' ');
            expect(hint()).toBeNull();
        });

        it('says a refusal with its reason, assertively', async () => {
            chart({ editable: true, onChange: () => 'The frame is not in stock' });
            key('order', ' ');
            key('order', 'ArrowRight');
            key('order', 'Enter');
            await settle();
            expect(
                document.querySelector('[data-slot="gantt-chart-alert"]')!.textContent,
            ).toContain('The frame is not in stock');
        });

        it('waits for a promise, drawn where it was dropped', async () => {
            let resolve: (value: boolean) => void = () => undefined;
            chart({
                editable: true,
                onChange: () => new Promise<boolean>((done) => (resolve = done)),
            });
            key('order', ' ');
            key('order', 'ArrowRight');
            key('order', ' ');
            expect(row('order').getAttribute('aria-busy')).toBe('true');
            await act(async () => resolve(true));
            await settle();
            expect(row('order').getAttribute('aria-busy')).toBeNull();
        });
    });

    it('changes the progress in 5% steps from the row menu', async () => {
        const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
        chart({ editable: true, onChange });
        // A row scrolled out of sight since it took the focus is brought back first (#371).
        const shown = vi.fn();
        row('wait').scrollIntoView = shown;
        key('wait', 'F10', { shiftKey: true });
        expect(shown).toHaveBeenCalledWith({ block: 'nearest' });
        await settle();
        const item = document.querySelector<HTMLElement>('[data-testid="gantt-chart-progress"]');
        expect(item).not.toBeNull();
        act(() => item!.click());
        await settle();
        key('wait', 'ArrowRight');
        key('wait', ' ');
        expect(onChange.mock.calls[0]![0]).toMatchObject({
            key: 'wait',
            part: 'progress',
            progress: 0.65,
        });
    });

    it('draws the critical path and the baseline when asked', () => {
        chart({
            critical: true,
            baseline: true,
            tasks: TASKS.map((task) =>
                task.key === 'fit'
                    ? { ...task, baseline: { start: '2026-12-14', end: '2026-12-15' } }
                    : task,
            ),
        });
        expect(document.querySelectorAll('[data-slot="gantt-chart-baseline"]')).toHaveLength(1);
        expect(row('ready').getAttribute('aria-label')).toContain('critical');
        expect(row('fit').getAttribute('aria-label')).not.toContain('critical');
    });

    it('takes the separator by key, clamped', () => {
        const onColumnWidthChange = vi.fn();
        chart({ onColumnWidthChange });
        fireEvent.keyDown(document.querySelector('[data-slot="gantt-chart-separator"]')!, {
            key: 'Home',
        });
        expect(onColumnWidthChange).toHaveBeenLastCalledWith(160);
    });

    it("runs a consumer's handler first", () => {
        const order: string[] = [];
        chart({
            onKeyDown: () => order.push('consumer'),
            onTaskOpen: () => order.push('open'),
        });
        key('order', 'Enter');
        expect(order).toEqual(['consumer', 'open']);
    });

    it('draws its empty line with no tasks', () => {
        chart({ tasks: [] });
        expect(document.querySelector('[data-slot="gantt-chart-empty"]')!.textContent).toBe(
            'Nothing planned',
        );
    });
    describe('the fix wave', () => {
        async function menu(at: string, testid: string) {
            key(at, 'F10', { shiftKey: true });
            await settle();
            const item = document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
            expect(item, testid).not.toBeNull();
            act(() => item!.click());
            await settle();
        }

        it('reaches the first day the range allows with Home on the start, no bounds given', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            chart({ editable: true, onChange });
            await menu('order', 'gantt-chart-start');
            key('order', 'Home');
            key('order', ' ');
            // The range drawn: the tasks' span with a week either side.
            expect(onChange.mock.calls[0]![0]).toMatchObject({
                part: 'start',
                start: '2026-11-24',
            });
        });

        it('holds a task at its own links and says so', () => {
            chart({ editable: true, onChange: () => true });
            key('wait', ' ');
            key('wait', 'ArrowLeft');
            expect(live()).toContain('Its links hold it at December 7');
        });

        it('refuses a step whose pushes would leave the bounds', () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            chart({ editable: true, onChange, bounds: { end: '2026-12-21' } });
            key('fit', ' ');
            key('fit', 'ArrowRight');
            key('fit', 'ArrowRight');
            key('fit', 'ArrowRight');
            expect(live()).toContain('The plan ends on December 21');
            key('fit', ' ');
            expect(onChange.mock.calls[0]![0]).toMatchObject({
                start: '2026-12-16',
                end: '2026-12-18',
            });
        });

        it('never pushes a locked task, and says why', () => {
            const tasks = TASKS.map((task) =>
                task.key === 'true' ? { ...task, dependsOn: ['fit'] } : task,
            );
            chart({ editable: true, onChange: () => true, tasks });
            key('fit', ' ');
            key('fit', 'ArrowRight');
            expect(live()).toContain('True the wheels is locked');
        });

        it('keeps a whole phase inside the bounds', () => {
            chart({ editable: true, onChange: () => true, bounds: { end: '2026-12-18' } });
            key('build', ' ');
            key('build', 'ArrowRight');
            expect(live()).toContain('The plan ends on December 18');
        });

        it('says the label of a carried task that leaves the tasks', () => {
            const view = chart({ editable: true, onChange: () => true });
            key('order', ' ');
            view.rerender(
                <GanttChart
                    tasks={TASKS.filter((task) => task.key !== 'order')}
                    label="Frame rebuild"
                    today="2026-12-08"
                    editable
                    onChange={() => true}
                />,
            );
            expect(live()).toBe('Order the frame was removed.');
        });

        describe('the link carry', () => {
            it('offers the four kinds and hands the pushes to its answer', async () => {
                const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
                chart({ editable: true, onLink });
                await menu('order', 'gantt-chart-link');
                key('order', 'ArrowRight', { shiftKey: true });
                expect(
                    document.querySelector('[data-slot="gantt-chart-hint-kind"]')!.textContent,
                ).toBe('Start to start');
                key('order', 'ArrowLeft', { shiftKey: true });
                key('order', ' ');
                expect(onLink.mock.calls[0]![0]).toMatchObject({
                    action: 'add',
                    from: 'order',
                    to: 'fit',
                    kind: 'FS',
                    by: 'key',
                    pushed: [],
                });
            });

            it('says so when no task can come after it', async () => {
                const tasks: GanttTask[] = [
                    { key: 'a', label: 'Strip the frame', start: '2026-12-07' },
                    { key: 'b', label: 'Paint the frame', start: '2026-12-08', dependsOn: ['a'] },
                ];
                chart({ editable: true, onLink: () => true, tasks });
                await menu('b', 'gantt-chart-link');
                expect(live()).toBe('No task can come after Paint the frame');
                expect(hint()).toBeNull();
            });
        });

        describe('the plan carry', () => {
            it('says a task that takes a child becomes a phase', async () => {
                chart({ editable: true, onMove: () => true });
                await menu('wait', 'gantt-chart-plan');
                key('wait', 'ArrowRight');
                expect(live()).toContain('Order the frame becomes a phase');
            });

            it('refuses a locked task as a parent, with the reason', async () => {
                const tasks: GanttTask[] = [
                    { key: 'a', label: 'True the wheels', start: '2026-12-07', readonly: true },
                    { key: 'b', label: 'Wash the frame', start: '2026-12-08' },
                ];
                chart({ editable: true, onMove: () => true, tasks });
                await menu('b', 'gantt-chart-plan');
                key('b', 'ArrowRight');
                expect(live()).toContain('True the wheels is locked');
            });
        });

        describe('the dependencies panel and the connectors', () => {
            it("changes a link's kind and its lag, and removes it", async () => {
                const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
                chart({ editable: true, onLink });
                await menu('wait', 'gantt-chart-dependencies');
                await settle();
                const panel = document.querySelector('[data-slot="gantt-chart-dependencies"]');
                expect(panel?.textContent).toContain('After Order the frame finishes');
                expect(
                    document.querySelector('[data-slot="gantt-chart-anchor"]')?.textContent,
                ).toBe('Dependencies of Wait for delivery');
                act(() =>
                    document
                        .querySelector<HTMLElement>('[data-testid="gantt-chart-kind-order-SS"]')!
                        .click(),
                );
                await settle();
                expect(onLink.mock.calls[0]![0]).toMatchObject({
                    action: 'change',
                    from: 'order',
                    to: 'wait',
                    kind: 'SS',
                    was: { kind: 'FS', lag: 0 },
                });
                const lag = document.querySelector<HTMLInputElement>(
                    '[data-slot="gantt-chart-lag-field"] input',
                )!;
                fireEvent.change(lag, { target: { value: '2' } });
                fireEvent.blur(lag);
                expect(onLink.mock.calls[1]![0]).toMatchObject({ action: 'change', lag: 2 });
                const remove = document.querySelector<HTMLElement>(
                    '[data-slot="gantt-chart-remove"] button',
                )!;
                act(() => remove.click());
                await settle();
                expect(onLink.mock.calls[2]![0]).toMatchObject({
                    action: 'remove',
                    from: 'order',
                    to: 'wait',
                });
            });

            it('offers "Remove the link" on a pressed connector', async () => {
                const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
                chart({ editable: true, onLink });
                fireEvent.click(
                    document.querySelector(
                        '[data-link="order>wait"] [data-slot="gantt-chart-link-hit"]',
                    )!,
                );
                await settle();
                act(() =>
                    document
                        .querySelector<HTMLElement>('[data-testid="gantt-chart-remove-link"]')!
                        .click(),
                );
                await settle();
                expect(onLink.mock.calls[0]![0]).toMatchObject({
                    action: 'remove',
                    from: 'order',
                    to: 'wait',
                });
            });
        });

        describe('adding', () => {
            it('hides the "+ Add a task" rows and names the field a tree item', async () => {
                const onAdd = vi.fn<(add: GanttChartAdd) => boolean>(() => true);
                chart({ editable: true, onAdd });
                const add = document.querySelector('[data-slot="gantt-chart-add"]')!;
                expect(
                    add.closest('[data-slot="gantt-chart-row"]')!.getAttribute('aria-hidden'),
                ).toBe('true');
                await menu('order', 'gantt-chart-add-below');
                const field = document.querySelector('[role="treeitem"][aria-label="New task"]');
                expect(field?.getAttribute('aria-level')).toBe('2');
            });

            it('adds a first task from the head of an empty chart, its line outside the tree', async () => {
                const onAdd = vi.fn<(add: GanttChartAdd) => boolean>(() => true);
                chart({ editable: true, onAdd, tasks: [] });
                expect(
                    document
                        .querySelector('[data-slot="gantt-chart-empty"]')!
                        .closest('[role="tree"]'),
                ).toBeNull();
                const first = document.querySelector<HTMLElement>(
                    '[data-slot="gantt-chart-add-first"] button',
                )!;
                fireEvent.click(first);
                await settle();
                const input = document.querySelector<HTMLInputElement>(
                    '[data-slot="gantt-chart-field"] input',
                )!;
                expect(document.activeElement).toBe(input);
                fireEvent.change(input, { target: { value: 'Order the frame' } });
                fireEvent.keyDown(input, { key: 'Enter' });
                expect(onAdd.mock.calls[0]![0]).toMatchObject({
                    parentKey: null,
                    index: 0,
                    label: 'Order the frame',
                });
            });
        });

        it('keeps the focus where it is when a phase is toggled by the pointer', () => {
            chart();
            const toggle = document.querySelector(
                '[data-task="parts"] [data-slot="gantt-chart-toggle"]',
            )!;
            const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
            toggle.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        });

        it('chooses its columns in the head', async () => {
            const onColumnsChange = vi.fn<(columns: GanttColumn[]) => void>();
            chart({ defaultColumns: ['start'], onColumnsChange });
            const trigger = document.querySelector<HTMLElement>(
                '[data-slot="gantt-chart-toolbar"] [data-slot="column-menu-trigger"]',
            );
            expect(trigger).not.toBeNull();
            fireEvent.click(trigger!);
            await settle();
            const assignee = [
                ...document.querySelectorAll<HTMLElement>('[role="menuitemcheckbox"], label'),
            ].find((element) => element.textContent?.includes('Assignee'));
            expect(assignee).toBeDefined();
            act(() => assignee!.click());
            await settle();
            expect(onColumnsChange).toHaveBeenCalled();
            expect(onColumnsChange.mock.calls.at(-1)![0]).toContain('assignee');
        });

        it('stands on the page, draws the bar text and adds the caller menu rows', async () => {
            const handler = vi.fn();
            render(
                <GanttChart
                    tasks={TASKS}
                    today="2026-12-08"
                    surface="page"
                    menuRows={() => [{ label: 'Print the job card', testid: 'job-card', handler }]}
                    bar={() => <b data-test="bar">fits</b>}
                />,
            );
            expect(document.querySelector('[data-slot="gantt-chart"]')!.className).toContain(
                '[--card:var(--background)]',
            );
            expect(document.querySelectorAll('[data-test="bar"]').length).toBeGreaterThan(0);
            key('order', 'F10', { shiftKey: true });
            await settle();
            act(() => document.querySelector<HTMLElement>('[data-testid="job-card"]')!.click());
            expect(handler).toHaveBeenCalledTimes(1);
        });

        it('moves forward with ArrowLeft in a right-to-left page', () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            chart({ editable: true, onChange, dir: 'rtl' });
            key('order', ' ');
            key('order', 'ArrowLeft');
            key('order', ' ');
            expect(onChange.mock.calls[0]![0]).toMatchObject({ start: '2026-12-02' });
        });

        it('centres every mark on the row and keeps a coarse pointer off the link dots', () => {
            for (const classes of [
                GANTT_CHART_BAR,
                GANTT_CHART_PLATE,
                GANTT_CHART_SUMMARY,
                GANTT_CHART_MILESTONE,
            ]) {
                expect(classes).toContain('top-1/2');
                expect(classes).toContain('-translate-y-1/2');
            }
            expect(GANTT_CHART_BAR).toContain('h-(--brix-gantt-bar)');
            expect(GANTT_CHART_LINK_DOT).toContain('pointer-coarse:hidden');
            expect(GANTT_CHART_GRIP).toContain('pointer-coarse:w-6');
        });

        it('reads today from the clock only once it is mounted', () => {
            const html = renderToString(<GanttChart tasks={TASKS} />);
            expect(html).not.toContain('gantt-chart-now');
        });

        describe('the pointer', () => {
            let layout: ReturnType<typeof vi.spyOn> | null = null;
            afterEach(() => layout?.mockRestore());
            const rect = (left: number, top: number, width: number, height: number) => {
                const box = { left, top, width, height, right: left + width, bottom: top + height };
                return { ...box, x: left, y: top, toJSON: () => box } as DOMRect;
            };
            /** Each row is 36px high; a lane starts at x = 0, 28px a day from 24 November. */
            function layOut() {
                layout = vi
                    .spyOn(Element.prototype, 'getBoundingClientRect')
                    .mockImplementation(function (this: Element) {
                        const lanes = [
                            ...document.querySelectorAll('[data-slot="gantt-chart-lane"]'),
                        ];
                        const at = lanes.indexOf(this);
                        if (at >= 0) return rect(0, at * 36, 2000, 36);
                        if ((this as HTMLElement).dataset?.slot === 'gantt-chart-tree')
                            return rect(0, 0, 2000, 360);
                        return rect(0, 0, 0, 0);
                    });
            }
            const pointer = (type: string, x: number, y: number) =>
                new PointerEvent(type, {
                    bubbles: true,
                    cancelable: true,
                    pointerId: 1,
                    pointerType: 'mouse',
                    isPrimary: true,
                    button: 0,
                    buttons: type === 'pointerup' ? 0 : 1,
                    clientX: x,
                    clientY: y,
                });
            const fire = (target: EventTarget, event: Event) =>
                act(() => {
                    target.dispatchEvent(event);
                });
            async function drag(target: Element, from: [number, number], to: [number, number]) {
                await settle();
                fire(target, pointer('pointerdown', ...from));
                fire(window, pointer('pointermove', from[0] + 10, from[1] + 10));
                fire(window, pointer('pointermove', ...to));
                fire(window, pointer('pointerup', ...to));
                await settle();
            }
            const day = (date: string) =>
                (Date.parse(date) / 86_400_000 - Date.parse('2026-11-24') / 86_400_000) * 28;

            it('holds the start grip inside the bounds', async () => {
                const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
                chart({ editable: true, onChange, bounds: { start: '2026-11-30' } });
                fireEvent.click(
                    document.querySelector('[data-slot="gantt-chart-bar"][data-task="order"]')!,
                );
                layOut();
                const grip = document
                    .querySelector('[data-slot="gantt-chart-bar"][data-task="order"]')!
                    .querySelector('[data-slot="gantt-chart-grip"][data-edge="start"]')!;
                await drag(grip, [day('2026-12-01') + 2, 54], [2, 54]);
                expect(onChange.mock.calls[0]![0]).toMatchObject({
                    part: 'start',
                    start: '2026-11-30',
                    by: 'pointer',
                });
            });

            it('draws a link from an end dot, and refuses a loop with its ring', async () => {
                const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
                chart({ editable: true, onLink });
                fireEvent.click(
                    document.querySelector('[data-slot="gantt-chart-bar"][data-task="fit"]')!,
                );
                layOut();
                const dot = document
                    .querySelector('[data-slot="gantt-chart-bar"][data-task="fit"]')!
                    .querySelector('[data-slot="gantt-chart-link-dot"][data-edge="end"]')!;
                await settle();
                fire(dot, pointer('pointerdown', day('2026-12-17'), 162));
                fire(window, pointer('pointermove', day('2026-12-17') + 10, 150));
                fire(window, pointer('pointermove', day('2026-12-02'), 54));
                expect(document.querySelector('[data-slot="gantt-chart-tip"]')?.textContent).toBe(
                    'That would make a loop',
                );
                fire(window, pointer('pointerup', day('2026-12-02'), 54));
                await settle();
                expect(onLink).not.toHaveBeenCalled();
                expect(live()).toBe('That would make a loop');
            });

            it('refuses a pointer drop into a locked task, as the keyboard does', async () => {
                const onMove = vi.fn<(move: GanttChartMove) => boolean>(() => true);
                const tasks = TASKS.map((task) =>
                    task.key === 'build' ? { ...task, readonly: true } : task,
                );
                chart({ editable: true, onMove, tasks });
                layOut();
                const handle = document.querySelector(
                    '[data-task="ready"] [data-slot="gantt-chart-handle"]',
                )!;
                await drag(handle, [10, 6 * 36 + 18], [10, 4 * 36 + 4]);
                expect(onMove).not.toHaveBeenCalled();
                expect(
                    document.querySelector('[data-slot="gantt-chart-alert"]')!.textContent,
                ).toContain('Build is locked');
            });

            it('refuses a pointer drop into a task under a read-only phase', async () => {
                const onMove = vi.fn<(move: GanttChartMove) => boolean>(() => true);
                const tasks = TASKS.map((task) =>
                    task.key === 'build' ? { ...task, readonly: true } : task,
                );
                chart({ editable: true, onMove, tasks });
                layOut();
                const handle = document.querySelector(
                    '[data-task="ready"] [data-slot="gantt-chart-handle"]',
                )!;
                // Into "Fit the groupset", which "Build" locks.
                await drag(handle, [10, 6 * 36 + 18], [10, 4 * 36 + 18]);
                expect(onMove).not.toHaveBeenCalled();
                expect(
                    document.querySelector('[data-slot="gantt-chart-alert"]')!.textContent,
                ).toContain('Build is locked');
            });

            it('moves a task into another by its handle', async () => {
                const onMove = vi.fn<(move: GanttChartMove) => boolean>(() => true);
                chart({ editable: true, onMove });
                layOut();
                const handle = document.querySelector(
                    '[data-task="ready"] [data-slot="gantt-chart-handle"]',
                )!;
                await drag(handle, [10, 6 * 36 + 18], [10, 36 + 18]);
                expect(onMove.mock.calls[0]![0]).toMatchObject({
                    key: 'ready',
                    parentKey: 'order',
                    index: 0,
                    by: 'pointer',
                });
            });
        });
    });

    describe('the re-review', () => {
        async function menu(at: string, testid: string) {
            key(at, 'F10', { shiftKey: true });
            await settle();
            act(() => document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!.click());
            await settle();
        }
        const alert = () =>
            document.querySelector('[data-slot="gantt-chart-alert"]')!.textContent ?? '';

        it('never carries a phase that would move a locked task under it', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            chart({ editable: true, onChange });
            key('build', ' ');
            await settle();
            key('build', 'ArrowRight');
            await settle();
            expect(live()).toContain('True the wheels is locked');
            key('build', ' ');
            await settle();
            expect(onChange).not.toHaveBeenCalled();
        });

        it('holds a phase at its own finish to finish link', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const tasks: GanttTask[] = [
                { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-11' },
                { key: 'P', label: 'Paint', dependsOn: [{ key: 'a', kind: 'FF' }] },
                {
                    key: 'p1',
                    parentKey: 'P',
                    label: 'Spray the frame',
                    start: '2026-12-10',
                    end: '2026-12-11',
                },
            ];
            chart({ editable: true, onChange, tasks });
            key('P', ' ');
            await settle();
            key('P', 'ArrowLeft');
            await settle();
            expect(live()).toContain('Its links hold it');
            key('P', ' ');
            await settle();
            expect(onChange).not.toHaveBeenCalled();
        });

        it('refuses a link whose pushes reach a locked task, and asks nothing', async () => {
            const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
            const tasks: GanttTask[] = [
                { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-09' },
                { key: 'b', label: 'Paint the frame', start: '2026-12-08', end: '2026-12-08' },
                {
                    key: 'c',
                    label: 'Bake the paint',
                    start: '2026-12-09',
                    end: '2026-12-09',
                    readonly: true,
                    dependsOn: ['b'],
                },
            ];
            chart({ editable: true, onLink, tasks });
            await menu('a', 'gantt-chart-link');
            key('a', ' ');
            await settle();
            expect(onLink).not.toHaveBeenCalled();
            expect(alert()).toContain('Bake the paint is locked');
        });

        it('says the skipped targets and the one it lands on together', async () => {
            const tasks: GanttTask[] = [
                { key: 'x', label: 'Test ride', start: '2026-12-10', dependsOn: ['a'] },
                { key: 'a', label: 'Strip the frame', start: '2026-12-07' },
                { key: 'b', label: 'Paint the frame', start: '2026-12-08' },
            ];
            chart({ editable: true, onLink: () => true, tasks });
            await menu('x', 'gantt-chart-link');
            expect(live()).toContain('Strip the frame skipped: it comes before Test ride already');
            expect(live()).toContain('Paint the frame:');
        });

        it('names each dependency row by its predecessor and draws the family slots on boxes', async () => {
            chart({ editable: true, onLink: () => true });
            await menu('wait', 'gantt-chart-dependencies');
            const group = document.querySelector('[data-slot="gantt-chart-dependency"]')!;
            expect(group.getAttribute('role')).toBe('group');
            expect(group.getAttribute('aria-label')).toBe('After Order the frame finishes');
            for (const slot of ['gantt-chart-lag-field', 'gantt-chart-remove']) {
                const box = group.querySelector(`[data-slot="${slot}"]`)!;
                expect(box.tagName).toBe('SPAN');
                expect(box.className).toBe('contents');
            }
        });

        it('leaves steps unbounded with no bounds', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const tasks: GanttTask[] = [
                { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-07' },
            ];
            chart({ editable: true, onChange, tasks });
            key('a', ' ');
            await settle();
            for (let i = 0; i < 8; i += 1) key('a', 'ArrowRight');
            await settle();
            key('a', ' ');
            await settle();
            expect(onChange.mock.calls[0]![0]).toMatchObject({ start: '2026-12-17' });
        });

        it('says nothing to onRangeChange on mount, also under StrictMode', async () => {
            const onRangeChange = vi.fn();
            render(
                <StrictMode>
                    <GanttChart tasks={TASKS} today="2026-12-08" onRangeChange={onRangeChange} />
                </StrictMode>,
            );
            await settle();
            expect(onRangeChange).not.toHaveBeenCalled();
        });

        it('keeps the day under the pointer when Ctrl and the wheel step the scale', async () => {
            const { container } = chart();
            const box = document.querySelector<HTMLElement>('[data-slot="gantt-chart-scroll"]')!;
            const column = Number(
                document
                    .querySelector('[data-slot="gantt-chart-separator"]')!
                    .getAttribute('aria-valuenow'),
            );
            box.getBoundingClientRect = () =>
                ({ left: 0, right: 800, top: 0, bottom: 400, width: 800, height: 400 }) as DOMRect;
            box.scrollLeft = 600;
            act(() => {
                container.firstElementChild!.dispatchEvent(
                    new WheelEvent('wheel', {
                        deltaY: 100,
                        ctrlKey: true,
                        clientX: 560,
                        bubbles: true,
                        cancelable: true,
                    }),
                );
            });
            await settle();
            const day = (600 + 560 - column) / 28;
            expect(box.scrollLeft).toBeCloseTo(column + day * 12 - 560, 5);
        });
    });

    describe('the third wave', () => {
        async function menu(at: string, testid: string) {
            key(at, 'F10', { shiftKey: true });
            await settle();
            act(() => document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!.click());
            await settle();
        }
        const one: GanttTask[] = [
            { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-07' },
        ];

        it('says the bound a step is held at, also after End', async () => {
            const tasks: GanttTask[] = [
                ...one,
                { key: 'b', label: 'Wash the frame', start: '2026-12-30', end: '2026-12-31' },
            ];
            chart({ editable: true, onChange: () => true, tasks, bounds: { end: '2026-12-24' } });
            key('a', ' ');
            for (let i = 0; i < 14; i += 1) key('a', 'ArrowRight');
            expect(live().trim()).toBe('The plan ends on December 24');
            key('a', 'Home');
            key('a', 'End');
            // End moved it to the bound and said where; pressed again at the bound, it says why.
            expect(live()).toContain('December 24');
            expect(live()).not.toContain('The plan ends');
            key('a', 'End');
            expect(live().trim()).toBe('The plan ends on December 24');
        });

        it('says a bound on a closed day as the open day a task stops on', async () => {
            chart({
                editable: true,
                onChange: () => true,
                tasks: one,
                bounds: { end: '2026-12-26' },
            });
            key('a', ' ');
            for (let i = 0; i < 20; i += 1) key('a', 'ArrowRight');
            expect(live().trim()).toBe('The plan ends on December 25');
        });

        it('says the bound after a week step it cut short', async () => {
            const tasks: GanttTask[] = [
                { key: 'a', label: 'Strip the frame', start: '2026-12-21', end: '2026-12-21' },
            ];
            chart({ editable: true, onChange: () => true, tasks, bounds: { end: '2026-12-24' } });
            key('a', ' ');
            key('a', 'PageDown');
            expect(live()).toMatch(/December 24.*, The plan ends on December 24$/);
        });

        it('never lifts a task under a read-only phase', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const tasks: GanttTask[] = [
                { key: 'P', label: 'Paint', readonly: true },
                {
                    key: 'p1',
                    parentKey: 'P',
                    label: 'Spray',
                    start: '2026-12-08',
                    end: '2026-12-08',
                },
            ];
            chart({ editable: true, onChange, tasks });
            key('p1', ' ');
            key('p1', 'ArrowRight');
            key('p1', ' ');
            await settle();
            expect(onChange).not.toHaveBeenCalled();
            expect(document.querySelector('[data-slot="gantt-chart-grip"]')).toBeNull();
        });

        it('never moves a task earlier with End', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            chart({ editable: true, onChange, tasks: one });
            key('a', ' ');
            for (let i = 0; i < 10; i += 1) key('a', 'ArrowRight');
            key('a', 'End');
            key('a', ' ');
            await settle();
            expect(onChange.mock.calls[0]![0]).toMatchObject({ start: '2026-12-21' });
        });

        it('never pushes the tasks of a read-only phase', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const tasks: GanttTask[] = [
                { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-09' },
                { key: 'P', label: 'Paint', readonly: true },
                {
                    key: 'p1',
                    parentKey: 'P',
                    label: 'Spray the frame',
                    start: '2026-12-10',
                    end: '2026-12-10',
                    dependsOn: ['a'],
                },
            ];
            chart({ editable: true, onChange, tasks });
            key('a', ' ');
            key('a', 'ArrowRight');
            expect(live()).toContain('Paint is locked');
            key('a', ' ');
            await settle();
            expect(onChange).not.toHaveBeenCalled();
        });

        it('refuses a disabled task as a parent in the plan carry', async () => {
            const tasks: GanttTask[] = [
                { key: 'a', label: 'True the wheels', start: '2026-12-07', disabled: true },
                { key: 'b', label: 'Wash the frame', start: '2026-12-08' },
            ];
            chart({ editable: true, onMove: () => true, tasks });
            await menu('b', 'gantt-chart-plan');
            key('b', 'ArrowRight');
            expect(live()).toContain('True the wheels is locked');
        });

        it('ignores an emptied lag and names the field with its unit', async () => {
            const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
            chart({ editable: true, onLink });
            await menu('wait', 'gantt-chart-dependencies');
            const lag = document.querySelector<HTMLInputElement>(
                '[data-slot="gantt-chart-lag-field"] input',
            )!;
            expect(lag.getAttribute('aria-label')).toBe('Lag in working days');
            fireEvent.change(lag, { target: { value: '' } });
            fireEvent.blur(lag);
            expect(onLink).not.toHaveBeenCalled();
            expect(lag.value).toBe('0');
        });

        it('says on landing that a link would push a locked task', async () => {
            const tasks: GanttTask[] = [
                { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-09' },
                { key: 'b', label: 'Paint the frame', start: '2026-12-08', end: '2026-12-08' },
                {
                    key: 'c',
                    label: 'Bake the paint',
                    start: '2026-12-09',
                    end: '2026-12-09',
                    readonly: true,
                    dependsOn: ['b'],
                },
            ];
            chart({ editable: true, onLink: () => true, tasks });
            await menu('a', 'gantt-chart-link');
            expect(live()).toContain('Paint the frame:');
            expect(live()).toContain('Bake the paint is locked');
        });
        it('carries a task past an open read-only phase, and refuses it into the phase', async () => {
            const onMove = vi.fn<(move: GanttChartMove) => boolean>(() => true);
            const tasks: GanttTask[] = [
                { key: 'b', label: 'Wash the frame', start: '2026-12-09', end: '2026-12-09' },
                { key: 'P', label: 'Paint', readonly: true },
                {
                    key: 'p1',
                    parentKey: 'P',
                    label: 'Spray',
                    start: '2026-12-09',
                    end: '2026-12-09',
                },
                { key: 'p2', parentKey: 'P', label: 'Dry', start: '2026-12-10', end: '2026-12-10' },
                { key: 'z', label: 'Ship', start: '2026-12-11', end: '2026-12-11' },
            ];
            chart({ editable: true, onMove, tasks });
            await menu('b', 'gantt-chart-plan');
            key('b', 'ArrowDown');
            expect(live().trim()).toBe('At the top, 2 of 3.');
            key('b', 'ArrowDown');
            expect(live().trim()).toBe('At the top, 3 of 3.');
            key('b', 'ArrowUp');
            expect(live().trim()).toBe('At the top, 2 of 3.');
            key('b', 'ArrowUp');
            expect(live().trim()).toBe('At the top, 1 of 3.');
            key('b', 'ArrowDown');
            key('b', 'ArrowRight');
            expect(live().trim()).toBe('Wash the frame was not moved: Paint is locked');
            key('b', ' ');
            await settle();
            expect(onMove.mock.calls[0]![0]).toMatchObject({ key: 'b', parentKey: null, index: 1 });
        });

        it('reads the locks again when the tasks change in place', async () => {
            const tasks: GanttTask[] = [
                { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-07' },
            ];
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const view = (list: GanttTask[]) => (
                <GanttChart
                    tasks={list}
                    label="Frame rebuild"
                    today="2026-12-08"
                    editable
                    onChange={onChange}
                />
            );
            const { rerender } = render(view(tasks));
            const lock = (at: string) => row(at).querySelector('[data-slot="gantt-chart-lock"]');
            expect(lock('a')).toBeNull();
            tasks[0]!.readonly = true;
            rerender(view(tasks));
            expect(lock('a')).not.toBeNull();
            expect(row('a').getAttribute('aria-label')).toContain('Locked');
            key('a', ' ');
            expect(document.querySelector('[data-slot="gantt-chart-grip"]')).toBeNull();
            tasks[0]!.readonly = false;
            rerender(
                view([
                    ...tasks,
                    { key: 'P', label: 'Paint', readonly: true },
                    {
                        key: 'p1',
                        parentKey: 'P',
                        label: 'Spray',
                        start: '2026-12-09',
                        end: '2026-12-09',
                    },
                ]),
            );
            expect(lock('a')).toBeNull();
            expect(lock('p1')).not.toBeNull();
            key('p1', ' ');
            key('p1', 'ArrowRight');
            key('p1', ' ');
            await settle();
            expect(onChange).not.toHaveBeenCalled();
        });

        it('draws a task under a disabled phase disabled, with no lock', async () => {
            chart({
                editable: true,
                tasks: [
                    { key: 'P', label: 'Paint', disabled: true },
                    {
                        key: 'p1',
                        parentKey: 'P',
                        label: 'Spray',
                        start: '2026-12-09',
                        end: '2026-12-09',
                    },
                ],
            });
            expect(row('p1').querySelector('[data-slot="gantt-chart-lock"]')).toBeNull();
            expect(row('p1').getAttribute('aria-label')).not.toContain('Locked');
            expect(row('p1').getAttribute('aria-disabled')).toBe('true');
            key('p1', 'F10', { shiftKey: true });
            await settle();
            const rows = [...document.querySelectorAll('[role="menuitem"]')];
            expect(rows.length).toBeGreaterThan(0);
            for (const item of rows) {
                expect(
                    item.getAttribute('aria-disabled') ?? item.getAttribute('data-disabled'),
                ).not.toBeNull();
            }
        });

        it('says no bound for Home and End where there is none, or the part does not move', async () => {
            const first = chart({ editable: true, onChange: () => true, tasks: one });
            key('a', ' ');
            key('a', 'End');
            key('a', 'End');
            expect(live()).not.toContain('The plan ends');
            expect(live()).toContain('Strip the frame');
            key('a', 'Escape');
            first.unmount();
            chart({
                editable: true,
                onChange: () => true,
                tasks: one,
                bounds: { start: '2026-12-01', end: '2026-12-24' },
            });
            await menu('a', 'gantt-chart-start');
            key('a', 'End');
            expect(live()).not.toContain('The plan ends');
            key('a', 'Home');
            key('a', 'Home');
            expect(live().trim()).toBe('The plan starts on December 1');
        });
    });

    describe('onRangeChange', () => {
        const draw = (tasks: GanttTask[], onRangeChange: GanttChartProps['onRangeChange']) => (
            <StrictMode>
                <GanttChart
                    tasks={tasks}
                    label="Frame rebuild"
                    today="2026-12-08"
                    onRangeChange={onRangeChange}
                />
            </StrictMode>
        );

        it('says nothing on mount with today unset and read from the clock', async () => {
            const onRangeChange = vi.fn();
            render(
                <StrictMode>
                    <GanttChart tasks={TASKS} label="Frame rebuild" onRangeChange={onRangeChange} />
                </StrictMode>,
            );
            await settle();
            expect(onRangeChange).not.toHaveBeenCalled();
        });

        it('says nothing for a tasks change that draws the same range', async () => {
            const onRangeChange = vi.fn();
            const view = render(draw(TASKS, onRangeChange));
            await settle();
            view.rerender(
                draw(
                    TASKS.map((task) =>
                        task.key === 'order' ? { ...task, label: 'Order the steel frame' } : task,
                    ),
                    onRangeChange,
                ),
            );
            await settle();
            expect(onRangeChange).not.toHaveBeenCalled();
        });

        it('says a range that changed, once', async () => {
            const onRangeChange = vi.fn();
            const view = render(draw(TASKS, onRangeChange));
            await settle();
            view.rerender(
                draw(
                    [
                        ...TASKS,
                        {
                            key: 'paint',
                            label: 'Paint the frame',
                            start: '2027-02-01',
                            end: '2027-02-03',
                        },
                    ],
                    onRangeChange,
                ),
            );
            await settle();
            expect(onRangeChange).toHaveBeenCalledTimes(1);
            const [said] = onRangeChange.mock.calls[0]!;
            expect(said.end > '2027-02-02').toBe(true);
            expect(said.scale).toBeTruthy();
        });
    });
});

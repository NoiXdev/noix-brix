import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { nextTick, reactive } from 'vue';
import ColumnMenu from '../data-table/ColumnMenu.vue';
import GanttChart from './GanttChart.vue';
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
    GanttChartRange,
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

let wrapper: VueWrapper | null = null;
afterEach(() => {
    wrapper?.unmount();
    wrapper = null;
    document.body.innerHTML = '';
});

function chart(props: Record<string, unknown> = {}) {
    wrapper = mount(
        GanttChart as never,
        {
            props: { tasks: TASKS, label: 'Frame rebuild', today: '2026-12-08', ...props },
            attachTo: document.body,
        } as never,
    );
    return wrapper;
}
const rows = (w: VueWrapper) => w.findAll('[data-slot="gantt-chart-name"]');
const row = (w: VueWrapper, key: string) =>
    w.get(`[data-slot="gantt-chart-name"][data-task="${key}"]`);
const live = (w: VueWrapper) => w.get('[data-slot="gantt-chart-live"]').text();
async function key(w: VueWrapper, at: string, k: string, init: KeyboardEventInit = {}) {
    await row(w, at).trigger('keydown', { key: k, ...init });
    await nextTick();
}

describe('GanttChart', () => {
    it('draws a tree of tasks named by the label, the time hidden', () => {
        const w = chart();
        const tree = w.get('[role="tree"]');
        expect(tree.attributes('aria-label')).toBe('Frame rebuild');
        expect(rows(w).map((each) => each.attributes('data-task'))).toEqual([
            'parts',
            'order',
            'wait',
            'build',
            'fit',
            'true',
            'ready',
        ]);
        expect(row(w, 'parts').attributes('aria-expanded')).toBe('true');
        expect(row(w, 'order').attributes('aria-level')).toBe('2');
        expect(
            w.find('[data-slot="gantt-chart-lane"]').element.closest('[aria-hidden="true"]'),
        ).not.toBeNull();
    });

    it('names a row by what its bar shows, and describes its dependencies', () => {
        const w = chart();
        const name = row(w, 'wait').attributes('aria-label')!;
        expect(name).toContain('Wait for delivery');
        expect(name).toContain('working days: 5');
        expect(name).toContain('60');
        const described = row(w, 'wait').attributes('aria-describedby')!;
        expect(w.get(`#${described.replace(/:/g, '\\:')}`).text()).toContain('Order the frame');
    });

    it('draws a phase as a summary bar, a milestone as a diamond and connectors for each link', () => {
        const w = chart();
        expect(w.findAll('[data-slot="gantt-chart-summary"]')).toHaveLength(2);
        expect(w.findAll('[data-slot="gantt-chart-milestone"]')).toHaveLength(1);
        expect(w.findAll('[data-slot="gantt-chart-link"]')).toHaveLength(3);
        expect(w.findAll('[data-slot="gantt-chart-face"]')).toHaveLength(1);
        expect(w.find('[data-slot="gantt-chart-now"]').exists()).toBe(true);
    });

    it('is one tab stop with a roving tabindex, the tree keys moving it', async () => {
        const w = chart();
        expect(rows(w).filter((each) => each.attributes('tabindex') === '0')).toHaveLength(1);
        (row(w, 'parts').element as HTMLElement).focus();
        await key(w, 'parts', 'ArrowDown');
        await flushPromises();
        expect(document.activeElement).toBe(row(w, 'order').element);
        await key(w, 'order', 'ArrowLeft');
        await flushPromises();
        expect(document.activeElement).toBe(row(w, 'parts').element);
        await key(w, 'parts', 'ArrowLeft');
        expect(w.emitted('update:open')!.at(-1)).toEqual([['build']]);
    });

    it('selects on Space and opens on Enter once, a held key ignored', async () => {
        const w = chart();
        await key(w, 'fit', ' ');
        expect(w.emitted('update:selected')!.at(-1)).toEqual(['fit']);
        await key(w, 'fit', 'Enter');
        await key(w, 'fit', 'Enter', { repeat: true });
        expect(w.emitted('task-open')).toHaveLength(1);
    });

    it('steps the scale with + and -', async () => {
        const w = chart();
        await key(w, 'order', '-');
        expect(w.emitted('update:scale')!.at(-1)).toEqual(['week']);
    });

    describe('the dates carry', () => {
        it('lifts on Space, moves a working day, pushes successors and drops with one change', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const w = chart({ editable: true, onChange });
            await key(w, 'order', ' ');
            expect(live(w)).toContain('Order the frame');
            expect(w.find('[data-slot="gantt-chart-hint"]').exists()).toBe(true);
            await key(w, 'order', 'ArrowRight');
            await key(w, 'order', 'ArrowRight');
            await key(w, 'order', ' ');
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

        it('puts the task back on Escape and asks nothing', async () => {
            const onChange = vi.fn();
            const w = chart({ editable: true, onChange });
            await key(w, 'order', ' ');
            await key(w, 'order', 'ArrowRight');
            row(w, 'order').element.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
            );
            await nextTick();
            expect(onChange).not.toHaveBeenCalled();
            expect(w.find('[data-slot="gantt-chart-hint"]').exists()).toBe(false);
        });

        it('never lifts a locked task, nor a chart that is not editable', async () => {
            const onChange = vi.fn();
            const w = chart({ editable: true, onChange });
            await key(w, 'true', ' ');
            expect(w.find('[data-slot="gantt-chart-hint"]').exists()).toBe(false);
            expect(row(w, 'true').find('[data-slot="gantt-chart-lock"]').exists()).toBe(true);
            wrapper!.unmount();
            const plain = chart({ onChange });
            await key(plain, 'order', ' ');
            expect(plain.find('[data-slot="gantt-chart-hint"]').exists()).toBe(false);
        });

        it('says a refusal with its reason, assertively', async () => {
            const w = chart({ editable: true, onChange: () => 'The frame is not in stock' });
            await key(w, 'order', ' ');
            await key(w, 'order', 'ArrowRight');
            await key(w, 'order', 'Enter');
            await flushPromises();
            expect(w.get('[data-slot="gantt-chart-alert"]').text()).toContain(
                'The frame is not in stock',
            );
        });

        it('waits for a promise, drawn where it was dropped', async () => {
            let resolve: (value: boolean) => void = () => undefined;
            const w = chart({
                editable: true,
                onChange: () => new Promise<boolean>((done) => (resolve = done)),
            });
            await key(w, 'order', ' ');
            await key(w, 'order', 'ArrowRight');
            await key(w, 'order', ' ');
            expect(row(w, 'order').attributes('aria-busy')).toBe('true');
            resolve(true);
            await flushPromises();
            expect(row(w, 'order').attributes('aria-busy')).toBeUndefined();
        });
    });

    it('changes the progress in 5% steps from the row menu', async () => {
        const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
        const w = chart({ editable: true, onChange });
        // A row scrolled out of sight since it took the focus is brought back first (#371).
        const shown = vi.fn();
        row(w, 'wait').element.scrollIntoView = shown;
        await key(w, 'wait', 'F10', { shiftKey: true });
        expect(shown).toHaveBeenCalledWith({ block: 'nearest' });
        await flushPromises();
        const item = document.querySelector<HTMLElement>('[data-testid="gantt-chart-progress"]');
        expect(item).not.toBeNull();
        item!.click();
        await flushPromises();
        await key(w, 'wait', 'ArrowRight');
        await key(w, 'wait', ' ');
        expect(onChange.mock.calls[0]![0]).toMatchObject({
            key: 'wait',
            part: 'progress',
            progress: 0.65,
        });
    });

    it('draws the critical path and the baseline when asked', async () => {
        const w = chart({
            critical: true,
            baseline: true,
            tasks: TASKS.map((task) =>
                task.key === 'fit'
                    ? { ...task, baseline: { start: '2026-12-14', end: '2026-12-15' } }
                    : task,
            ),
        });
        expect(w.findAll('[data-slot="gantt-chart-baseline"]')).toHaveLength(1);
        expect(row(w, 'ready').attributes('aria-label')).toContain('critical');
        expect(row(w, 'fit').attributes('aria-label')).not.toContain('critical');
    });

    it('takes the separator by key, clamped', async () => {
        const w = chart();
        const separator = w.get('[data-slot="gantt-chart-separator"]');
        await separator.trigger('keydown', { key: 'Home' });
        expect(w.emitted('update:columnWidth')!.at(-1)).toEqual([160]);
    });

    it('lets a consumer listener run first', async () => {
        const order: string[] = [];
        const w = chart({ onKeydown: () => order.push('consumer') });
        await key(w, 'order', 'Enter');
        expect(order).toEqual(['consumer']);
        expect(w.emitted('task-open')).toHaveLength(1);
    });

    it('draws its empty line with no tasks', () => {
        const w = chart({ tasks: [] });
        expect(w.get('[data-slot="gantt-chart-empty"]').text()).toBe('Nothing planned');
    });

    describe('the fix wave', () => {
        const menu = async (w: VueWrapper, at: string, testid: string) => {
            await key(w, at, 'F10', { shiftKey: true });
            await flushPromises();
            const item = document.querySelector<HTMLElement>(`[data-testid="${testid}"]`);
            expect(item, testid).not.toBeNull();
            item!.click();
            await flushPromises();
        };

        it('reaches the first day the range allows with Home on the start, no bounds given', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const w = chart({ editable: true, onChange });
            await menu(w, 'order', 'gantt-chart-start');
            await key(w, 'order', 'Home');
            await key(w, 'order', ' ');
            // The range drawn: the tasks' span with a week either side.
            expect(onChange.mock.calls[0]![0]).toMatchObject({
                part: 'start',
                start: '2026-11-24',
            });
        });

        it('holds a task at its own links and says so', async () => {
            const w = chart({ editable: true, onChange: () => true });
            await key(w, 'wait', ' ');
            await key(w, 'wait', 'ArrowLeft');
            expect(live(w)).toContain('Its links hold it at December 7');
        });

        it('refuses a step whose pushes would leave the bounds', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const w = chart({ editable: true, onChange, bounds: { end: '2026-12-21' } });
            await key(w, 'fit', ' ');
            await key(w, 'fit', 'ArrowRight');
            await key(w, 'fit', 'ArrowRight');
            await key(w, 'fit', 'ArrowRight');
            expect(live(w)).toContain('The plan ends on December 21');
            await key(w, 'fit', ' ');
            expect(onChange.mock.calls[0]![0]).toMatchObject({
                start: '2026-12-16',
                end: '2026-12-18',
            });
        });

        it('never pushes a locked task, and says why', async () => {
            const tasks = TASKS.map((task) =>
                task.key === 'true' ? { ...task, dependsOn: ['fit'] } : task,
            );
            const w = chart({ editable: true, onChange: () => true, tasks });
            await key(w, 'fit', ' ');
            await key(w, 'fit', 'ArrowRight');
            expect(live(w)).toContain('True the wheels is locked');
        });

        it('keeps a whole phase inside the bounds', async () => {
            const w = chart({
                editable: true,
                onChange: () => true,
                bounds: { end: '2026-12-18' },
            });
            await key(w, 'build', ' ');
            await key(w, 'build', 'ArrowRight');
            expect(live(w)).toContain('The plan ends on December 18');
        });

        it('says the label of a carried task that leaves the tasks', async () => {
            const w = chart({ editable: true, onChange: () => true });
            await key(w, 'order', ' ');
            await w.setProps({ tasks: TASKS.filter((task) => task.key !== 'order') } as never);
            await nextTick();
            expect(live(w)).toBe('Order the frame was removed.');
        });

        describe('the link carry', () => {
            it('offers the four kinds and hands the pushes to its answer', async () => {
                const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
                const w = chart({ editable: true, onLink });
                await menu(w, 'order', 'gantt-chart-link');
                await key(w, 'order', 'ArrowRight', { shiftKey: true });
                expect(w.get('[data-slot="gantt-chart-hint-kind"]').text()).toBe('Start to start');
                await key(w, 'order', 'ArrowLeft', { shiftKey: true });
                await key(w, 'order', ' ');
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
                const w = chart({ editable: true, onLink: () => true, tasks });
                await menu(w, 'b', 'gantt-chart-link');
                expect(live(w)).toBe('No task can come after Paint the frame');
                expect(w.find('[data-slot="gantt-chart-hint"]').exists()).toBe(false);
            });
        });

        describe('the plan carry', () => {
            it('says a task that takes a child becomes a phase', async () => {
                const w = chart({ editable: true, onMove: () => true });
                await menu(w, 'wait', 'gantt-chart-plan');
                await key(w, 'wait', 'ArrowRight');
                expect(live(w)).toContain('Order the frame becomes a phase');
            });

            it('refuses a locked task as a parent, with the reason', async () => {
                const tasks: GanttTask[] = [
                    { key: 'a', label: 'True the wheels', start: '2026-12-07', readonly: true },
                    { key: 'b', label: 'Wash the frame', start: '2026-12-08' },
                ];
                const w = chart({ editable: true, onMove: () => true, tasks });
                await menu(w, 'b', 'gantt-chart-plan');
                await key(w, 'b', 'ArrowRight');
                expect(live(w)).toContain('True the wheels is locked');
            });
        });

        describe('the dependencies panel and the connectors', () => {
            it("changes a link's kind and removes it", async () => {
                const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
                const w = chart({ editable: true, onLink });
                await menu(w, 'wait', 'gantt-chart-dependencies');
                await flushPromises();
                const panel = document.querySelector('[data-slot="gantt-chart-dependencies"]');
                expect(panel?.textContent).toContain('After Order the frame finishes');
                expect(
                    document.querySelector('[data-slot="gantt-chart-anchor"]')?.textContent,
                ).toBe('Dependencies of Wait for delivery');
                document
                    .querySelector<HTMLElement>('[data-testid="gantt-chart-kind-order-SS"]')!
                    .click();
                await flushPromises();
                expect(onLink.mock.calls[0]![0]).toMatchObject({
                    action: 'change',
                    from: 'order',
                    to: 'wait',
                    kind: 'SS',
                    was: { kind: 'FS', lag: 0 },
                });
                document
                    .querySelector<HTMLElement>('[data-slot="gantt-chart-remove"] button')!
                    .click();
                await flushPromises();
                expect(onLink.mock.calls[1]![0]).toMatchObject({
                    action: 'remove',
                    from: 'order',
                    to: 'wait',
                });
            });

            it('offers "Remove the link" on a pressed connector', async () => {
                const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
                const w = chart({ editable: true, onLink });
                await w
                    .get('[data-link="order>wait"] [data-slot="gantt-chart-link-hit"]')
                    .trigger('click');
                await flushPromises();
                document
                    .querySelector<HTMLElement>('[data-testid="gantt-chart-remove-link"]')!
                    .click();
                await flushPromises();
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
                const w = chart({ editable: true, onAdd });
                const add = w.get('[data-slot="gantt-chart-add"]');
                expect(
                    add.element
                        .closest('[data-slot="gantt-chart-row"]')!
                        .getAttribute('aria-hidden'),
                ).toBe('true');
                await menu(w, 'order', 'gantt-chart-add-below');
                await nextTick();
                const field = w.get('[role="treeitem"][aria-label="New task"]');
                expect(field.attributes('aria-level')).toBe('2');
            });

            it('adds a first task from the head of an empty chart, its line outside the tree', async () => {
                const onAdd = vi.fn<(add: GanttChartAdd) => boolean>(() => true);
                const w = chart({ editable: true, onAdd, tasks: [] });
                expect(
                    w.get('[data-slot="gantt-chart-empty"]').element.closest('[role="tree"]'),
                ).toBeNull();
                await w.get('[data-slot="gantt-chart-add-first"] button').trigger('click');
                await nextTick();
                const input = w.get('[data-slot="gantt-chart-field"] input');
                await input.setValue('Order the frame');
                await input.trigger('keydown', { key: 'Enter' });
                expect(onAdd.mock.calls[0]![0]).toMatchObject({
                    parentKey: null,
                    index: 0,
                    label: 'Order the frame',
                });
            });
        });

        it('keeps the focus where it is when a phase is toggled by the pointer', async () => {
            const w = chart();
            const toggle = w.get('[data-task="parts"] [data-slot="gantt-chart-toggle"]');
            const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
            toggle.element.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        });

        it('chooses its columns in the head', async () => {
            const w = chart({ columns: ['start'] });
            w.findComponent(ColumnMenu).vm.$emit('update:visibleKeys', ['assignee', 'start']);
            await nextTick();
            expect(w.emitted('update:columns')!.at(-1)).toEqual([['assignee', 'start']]);
        });

        it('stands on the page, draws the bar slot and adds the caller menu rows', async () => {
            const handler = vi.fn();
            const w = mount(
                GanttChart as never,
                {
                    props: {
                        tasks: TASKS,
                        today: '2026-12-08',
                        surface: 'page',
                        menuRows: () => [
                            { label: 'Print the job card', testid: 'job-card', handler },
                        ],
                    },
                    slots: { bar: '<b data-test="bar">fits</b>' },
                    attachTo: document.body,
                } as never,
            );
            wrapper = w as never;
            expect(w.classes()).toContain('[--card:var(--background)]');
            expect(w.findAll('[data-test="bar"]').length).toBeGreaterThan(0);
            await key(w as never, 'order', 'F10', { shiftKey: true });
            await flushPromises();
            document.querySelector<HTMLElement>('[data-testid="job-card"]')!.click();
            expect(handler).toHaveBeenCalledTimes(1);
        });

        it('moves forward with ArrowLeft in a right-to-left page', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const w = chart({ editable: true, onChange, dir: 'rtl' });
            await key(w, 'order', ' ');
            await key(w, 'order', 'ArrowLeft');
            await key(w, 'order', ' ');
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
            const wait = () => new Promise((done) => setTimeout(done, 5));
            async function drag(target: Element, from: [number, number], to: [number, number]) {
                await wait();
                target.dispatchEvent(pointer('pointerdown', ...from));
                await flushPromises();
                window.dispatchEvent(pointer('pointermove', from[0] + 10, from[1] + 10));
                await flushPromises();
                window.dispatchEvent(pointer('pointermove', ...to));
                await flushPromises();
                window.dispatchEvent(pointer('pointerup', ...to));
                await flushPromises();
                await wait();
            }
            const day = (date: string) =>
                (Date.parse(date) / 86_400_000 - Date.parse('2026-11-24') / 86_400_000) * 28;

            it('holds the start grip inside the bounds', async () => {
                const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
                const w = chart({ editable: true, onChange, bounds: { start: '2026-11-30' } });
                await w.get('[data-slot="gantt-chart-bar"][data-task="order"]').trigger('click');
                layOut();
                const grip = w.get(
                    '[data-task="order"] [data-slot="gantt-chart-grip"][data-edge="start"]',
                );
                await drag(grip.element, [day('2026-12-01') + 2, 54], [2, 54]);
                expect(onChange.mock.calls[0]![0]).toMatchObject({
                    part: 'start',
                    start: '2026-11-30',
                    by: 'pointer',
                });
            });

            it('draws a link from an end dot, and refuses a loop with its ring', async () => {
                const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
                const w = chart({ editable: true, onLink });
                await w.get('[data-slot="gantt-chart-bar"][data-task="fit"]').trigger('click');
                layOut();
                const dot = w.get(
                    '[data-task="fit"] [data-slot="gantt-chart-link-dot"][data-edge="end"]',
                );
                await wait();
                dot.element.dispatchEvent(pointer('pointerdown', day('2026-12-17'), 162));
                await flushPromises();
                window.dispatchEvent(pointer('pointermove', day('2026-12-17') + 10, 150));
                window.dispatchEvent(pointer('pointermove', day('2026-12-02'), 54));
                await flushPromises();
                expect(w.find('[data-slot="gantt-chart-tip"]').text()).toBe(
                    'That would make a loop',
                );
                window.dispatchEvent(pointer('pointerup', day('2026-12-02'), 54));
                await flushPromises();
                await wait();
                expect(onLink).not.toHaveBeenCalled();
                expect(live(w)).toBe('That would make a loop');
            });

            it('refuses a pointer drop into a locked task, as the keyboard does', async () => {
                const onMove = vi.fn<(move: GanttChartMove) => boolean>(() => true);
                const tasks = TASKS.map((task) =>
                    task.key === 'build' ? { ...task, readonly: true } : task,
                );
                const w = chart({ editable: true, onMove, tasks });
                layOut();
                const handle = w.get('[data-task="ready"] [data-slot="gantt-chart-handle"]');
                await drag(handle.element, [10, 6 * 36 + 18], [10, 4 * 36 + 4]);
                expect(onMove).not.toHaveBeenCalled();
                expect(w.get('[data-slot="gantt-chart-alert"]').text()).toContain(
                    'Build is locked',
                );
            });

            it('refuses a pointer drop into a task under a read-only phase', async () => {
                const onMove = vi.fn<(move: GanttChartMove) => boolean>(() => true);
                const tasks = TASKS.map((task) =>
                    task.key === 'build' ? { ...task, readonly: true } : task,
                );
                const w = chart({ editable: true, onMove, tasks });
                layOut();
                const handle = w.get('[data-task="ready"] [data-slot="gantt-chart-handle"]');
                // Into "Fit the groupset", which "Build" locks.
                await drag(handle.element, [10, 6 * 36 + 18], [10, 4 * 36 + 18]);
                expect(onMove).not.toHaveBeenCalled();
                expect(w.get('[data-slot="gantt-chart-alert"]').text()).toContain(
                    'Build is locked',
                );
            });

            it('moves a task into another by its handle', async () => {
                const onMove = vi.fn<(move: GanttChartMove) => boolean>(() => true);
                const w = chart({ editable: true, onMove });
                layOut();
                const handle = w.get('[data-task="ready"] [data-slot="gantt-chart-handle"]');
                await drag(handle.element, [10, 6 * 36 + 18], [10, 36 + 18]);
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
        const menu = async (w: VueWrapper, at: string, testid: string) => {
            await key(w, at, 'F10', { shiftKey: true });
            await flushPromises();
            document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!.click();
            await flushPromises();
        };
        const alert = (w: VueWrapper) => w.get('[data-slot="gantt-chart-alert"]').text();

        it('never carries a phase that would move a locked task under it', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const w = chart({ editable: true, onChange });
            await key(w, 'build', ' ');
            await key(w, 'build', 'ArrowRight');
            expect(live(w)).toContain('True the wheels is locked');
            await key(w, 'build', ' ');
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
            const w = chart({ editable: true, onLink, tasks });
            await menu(w, 'a', 'gantt-chart-link');
            await key(w, 'a', ' ');
            expect(onLink).not.toHaveBeenCalled();
            expect(alert(w)).toContain('Bake the paint is locked');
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
            const w = chart({ editable: true, onChange, tasks });
            await key(w, 'P', ' ');
            await key(w, 'P', 'ArrowLeft');
            expect(live(w)).toContain('Its links hold it');
            await key(w, 'P', ' ');
            expect(onChange).not.toHaveBeenCalled();
        });

        it('says the skipped targets and the one it lands on together', async () => {
            const tasks: GanttTask[] = [
                { key: 'x', label: 'Test ride', start: '2026-12-10', dependsOn: ['a'] },
                { key: 'a', label: 'Strip the frame', start: '2026-12-07' },
                { key: 'b', label: 'Paint the frame', start: '2026-12-08' },
            ];
            const w = chart({ editable: true, onLink: () => true, tasks });
            await menu(w, 'x', 'gantt-chart-link');
            expect(live(w)).toContain('Strip the frame skipped: it comes before Test ride already');
            expect(live(w)).toContain('Paint the frame:');
        });

        it('names each dependency row by its predecessor and draws the family slots on boxes', async () => {
            const w = chart({ editable: true, onLink: () => true });
            await menu(w, 'wait', 'gantt-chart-dependencies');
            await flushPromises();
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
            // The drawn range ends on 14 December; with no bounds a step may pass it.
            const w = chart({ editable: true, onChange, tasks });
            await key(w, 'a', ' ');
            for (let i = 0; i < 8; i += 1) await key(w, 'a', 'ArrowRight');
            await key(w, 'a', ' ');
            expect(onChange.mock.calls[0]![0]).toMatchObject({ start: '2026-12-17' });
        });

        it('keeps the day under the pointer when Ctrl and the wheel step the scale', async () => {
            const w = chart();
            const box = w.get('[data-slot="gantt-chart-scroll"]').element as HTMLElement;
            const column = Number(
                w.get('[data-slot="gantt-chart-separator"]').attributes('aria-valuenow'),
            );
            box.getBoundingClientRect = () =>
                ({ left: 0, right: 800, top: 0, bottom: 400, width: 800, height: 400 }) as DOMRect;
            box.scrollLeft = 600;
            w.element.dispatchEvent(
                new WheelEvent('wheel', {
                    deltaY: 100,
                    ctrlKey: true,
                    clientX: 560,
                    bubbles: true,
                }),
            );
            await nextTick();
            await nextTick();
            expect(w.attributes('data-scale')).toBe('week');
            // The day at 560px on screen, 28px a day, stays at 560px at 12px a day.
            const day = (600 + 560 - column) / 28;
            expect(box.scrollLeft).toBeCloseTo(column + day * 12 - 560, 5);
        });
    });

    describe('the third wave', () => {
        const menu = async (w: VueWrapper, at: string, testid: string) => {
            await key(w, at, 'F10', { shiftKey: true });
            await flushPromises();
            document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!.click();
            await flushPromises();
        };
        const one: GanttTask[] = [
            { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-07' },
        ];

        it('says the bound a step is held at, also after End', async () => {
            const tasks: GanttTask[] = [
                ...one,
                { key: 'b', label: 'Wash the frame', start: '2026-12-30', end: '2026-12-31' },
            ];
            const w = chart({
                editable: true,
                onChange: () => true,
                tasks,
                bounds: { end: '2026-12-24' },
            });
            await key(w, 'a', ' ');
            for (let i = 0; i < 14; i += 1) await key(w, 'a', 'ArrowRight');
            expect(live(w)).toBe('The plan ends on December 24');
            await key(w, 'a', 'Home');
            await key(w, 'a', 'End');
            // End moved it to the bound and said where; pressed again at the bound, it says why.
            expect(live(w)).toContain('December 24');
            expect(live(w)).not.toContain('The plan ends');
            await key(w, 'a', 'End');
            expect(live(w)).toBe('The plan ends on December 24');
        });

        it('says a bound on a closed day as the open day a task stops on', async () => {
            const w = chart({
                editable: true,
                onChange: () => true,
                tasks: one,
                bounds: { end: '2026-12-26' },
            });
            await key(w, 'a', ' ');
            for (let i = 0; i < 20; i += 1) await key(w, 'a', 'ArrowRight');
            expect(live(w)).toBe('The plan ends on December 25');
        });

        it('says the bound after a week step it cut short', async () => {
            const tasks: GanttTask[] = [
                { key: 'a', label: 'Strip the frame', start: '2026-12-21', end: '2026-12-21' },
            ];
            const w = chart({
                editable: true,
                onChange: () => true,
                tasks,
                bounds: { end: '2026-12-24' },
            });
            await key(w, 'a', ' ');
            await key(w, 'a', 'PageDown');
            expect(live(w)).toMatch(/December 24.*, The plan ends on December 24$/);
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
            const w = chart({ editable: true, onChange, tasks });
            await key(w, 'p1', ' ');
            await key(w, 'p1', 'ArrowRight');
            await key(w, 'p1', ' ');
            await flushPromises();
            expect(onChange).not.toHaveBeenCalled();
            expect(w.find('[data-slot="gantt-chart-grip"]').exists()).toBe(false);
        });

        it('never moves a task earlier with End', async () => {
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const w = chart({ editable: true, onChange, tasks: one });
            await key(w, 'a', ' ');
            for (let i = 0; i < 10; i += 1) await key(w, 'a', 'ArrowRight');
            await key(w, 'a', 'End');
            await key(w, 'a', ' ');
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
            const w = chart({ editable: true, onChange, tasks });
            await key(w, 'a', ' ');
            await key(w, 'a', 'ArrowRight');
            expect(live(w)).toContain('Paint is locked');
            await key(w, 'a', ' ');
            expect(onChange).not.toHaveBeenCalled();
        });

        it('refuses a disabled task as a parent in the plan carry', async () => {
            const tasks: GanttTask[] = [
                { key: 'a', label: 'True the wheels', start: '2026-12-07', disabled: true },
                { key: 'b', label: 'Wash the frame', start: '2026-12-08' },
            ];
            const w = chart({ editable: true, onMove: () => true, tasks });
            await menu(w, 'b', 'gantt-chart-plan');
            await key(w, 'b', 'ArrowRight');
            expect(live(w)).toContain('True the wheels is locked');
        });

        it('ignores an emptied lag and names the field with its unit', async () => {
            const onLink = vi.fn<(link: GanttChartLink) => boolean>(() => true);
            const w = chart({ editable: true, onLink });
            await menu(w, 'wait', 'gantt-chart-dependencies');
            const lag = document.querySelector<HTMLInputElement>(
                '[data-slot="gantt-chart-lag-field"] input',
            )!;
            expect(lag.getAttribute('aria-label')).toBe('Lag in working days');
            lag.value = '';
            lag.dispatchEvent(new Event('change'));
            await flushPromises();
            expect(onLink).not.toHaveBeenCalled();
            expect(lag.value).toBe('0');
            expect(w.exists()).toBe(true);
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
            const w = chart({ editable: true, onLink: () => true, tasks });
            await menu(w, 'a', 'gantt-chart-link');
            expect(live(w)).toContain('Paint the frame:');
            expect(live(w)).toContain('Bake the paint is locked');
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
            const w = chart({ editable: true, onMove, tasks });
            await menu(w, 'b', 'gantt-chart-plan');
            await key(w, 'b', 'ArrowDown');
            expect(live(w)).toBe('At the top, 2 of 3.');
            await key(w, 'b', 'ArrowDown');
            expect(live(w)).toBe('At the top, 3 of 3.');
            await key(w, 'b', 'ArrowUp');
            expect(live(w)).toBe('At the top, 2 of 3.');
            await key(w, 'b', 'ArrowUp');
            expect(live(w)).toBe('At the top, 1 of 3.');
            await key(w, 'b', 'ArrowDown');
            await key(w, 'b', 'ArrowRight');
            expect(live(w)).toBe('Wash the frame was not moved: Paint is locked');
            await key(w, 'b', ' ');
            expect(onMove.mock.calls[0]![0]).toMatchObject({ key: 'b', parentKey: null, index: 1 });
        });

        it('reads the locks again when the tasks change in place', async () => {
            const tasks = reactive<GanttTask[]>([
                { key: 'a', label: 'Strip the frame', start: '2026-12-07', end: '2026-12-07' },
            ]);
            const onChange = vi.fn<(change: GanttChartChange) => boolean>(() => true);
            const w = chart({ editable: true, onChange, tasks });
            const lock = (at: string) => row(w, at).find('[data-slot="gantt-chart-lock"]');
            expect(lock('a').exists()).toBe(false);
            tasks[0]!.readonly = true;
            await nextTick();
            expect(lock('a').exists()).toBe(true);
            expect(row(w, 'a').attributes('aria-label')).toContain('Locked');
            await key(w, 'a', ' ');
            expect(w.find('[data-slot="gantt-chart-grip"]').exists()).toBe(false);
            tasks[0]!.readonly = false;
            tasks.push(
                { key: 'P', label: 'Paint', readonly: true },
                {
                    key: 'p1',
                    parentKey: 'P',
                    label: 'Spray',
                    start: '2026-12-09',
                    end: '2026-12-09',
                },
            );
            await nextTick();
            expect(lock('a').exists()).toBe(false);
            expect(lock('p1').exists()).toBe(true);
            await key(w, 'p1', ' ');
            await key(w, 'p1', 'ArrowRight');
            await key(w, 'p1', ' ');
            expect(onChange).not.toHaveBeenCalled();
        });

        it('draws a task under a disabled phase disabled, with no lock', async () => {
            const w = chart({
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
            expect(row(w, 'p1').find('[data-slot="gantt-chart-lock"]').exists()).toBe(false);
            expect(row(w, 'p1').attributes('aria-label')).not.toContain('Locked');
            expect(row(w, 'p1').attributes('aria-disabled')).toBe('true');
            await key(w, 'p1', 'F10', { shiftKey: true });
            await flushPromises();
            const rows = [
                ...document.querySelectorAll(
                    '[data-slot="row-menu"] [role="menuitem"], [role="menuitem"]',
                ),
            ];
            expect(rows.length).toBeGreaterThan(0);
            for (const item of rows) {
                expect(
                    item.getAttribute('aria-disabled') ?? item.getAttribute('data-disabled'),
                ).not.toBeNull();
            }
        });

        it('says no bound for Home and End where there is none, or the part does not move', async () => {
            const w = chart({ editable: true, onChange: () => true, tasks: one });
            await key(w, 'a', ' ');
            await key(w, 'a', 'End');
            await key(w, 'a', 'End');
            expect(live(w)).not.toContain('The plan ends');
            expect(live(w)).toContain('Strip the frame');
            await key(w, 'a', 'Escape');
            w.unmount();
            const bounded = chart({
                editable: true,
                onChange: () => true,
                tasks: one,
                bounds: { start: '2026-12-01', end: '2026-12-24' },
            });
            await menu(bounded, 'a', 'gantt-chart-start');
            await key(bounded, 'a', 'End');
            expect(live(bounded)).not.toContain('The plan ends');
            await key(bounded, 'a', 'Home');
            await key(bounded, 'a', 'Home');
            expect(live(bounded)).toBe('The plan starts on December 1');
        });
    });

    describe('range-change', () => {
        const extended = (): GanttTask[] => [
            ...TASKS,
            { key: 'paint', label: 'Paint the frame', start: '2027-02-01', end: '2027-02-03' },
        ];

        it('says nothing on mount, also with today unset and read from the clock', async () => {
            const w = chart({ today: undefined });
            await flushPromises();
            await nextTick();
            expect(w.emitted('range-change')).toBeUndefined();
        });

        it('says nothing for a tasks change that draws the same range', async () => {
            const w = chart();
            await flushPromises();
            await w.setProps({
                tasks: TASKS.map((task) =>
                    task.key === 'order' ? { ...task, label: 'Order the steel frame' } : task,
                ),
            } as never);
            await flushPromises();
            expect(w.emitted('range-change')).toBeUndefined();
        });

        it('says a range that changed, once', async () => {
            const w = chart();
            await flushPromises();
            await w.setProps({ tasks: extended() } as never);
            await flushPromises();
            const said = w.emitted('range-change') as [GanttChartRange][] | undefined;
            expect(said).toHaveLength(1);
            expect(said![0]![0].end > '2027-02-02').toBe(true);
            expect(said![0]![0].scale).toBeTruthy();
        });
    });
});

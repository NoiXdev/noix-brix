import { mount, type VueWrapper } from '@vue/test-utils';
import type { DashboardItem } from '@noix-dev/brix-core';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import DashboardGrid from './DashboardGrid.vue';
import { DASHBOARD_GRID_EMPTY_EDITING, dashboardGridCollapse } from './dashboardGridClasses';

const BASE: DashboardItem[] = [
    { id: 'A', label: 'On the bench', x: 0, y: 0, w: 3, h: 2, minW: 2, maxW: 4, minH: 2, maxH: 3 },
    { id: 'B', label: 'Ready for pick-up', x: 3, y: 0, w: 3, h: 2 },
    { id: 'C', label: 'Parts below reorder level', x: 6, y: 0, w: 3, h: 2 },
    { id: 'D', label: 'Average turnaround', x: 9, y: 0, w: 3, h: 2 },
    { id: 'E', label: 'Jobs in, last 8 weeks', x: 0, y: 2, w: 8, h: 4 },
    { id: 'F', label: 'Due today', x: 8, y: 2, w: 4, h: 4 },
];

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.unstubAllGlobals();
});

function grid(props: Record<string, unknown> = {}, slots: Record<string, unknown> = {}) {
    const wrapper = mount(DashboardGrid, {
        props: { modelValue: BASE, label: 'Workshop overview', ...props },
        slots,
        attachTo: document.body,
    } as never);
    mounted.push(wrapper as VueWrapper);
    return wrapper as VueWrapper;
}

const all = (wrapper: VueWrapper, slot: string) => [
    ...(wrapper.element as HTMLElement).querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const itemOf = (wrapper: VueWrapper, id: string) =>
    (wrapper.element as HTMLElement).querySelector<HTMLElement>(
        `[data-slot="dashboard-grid-item"][data-item="${id}"]`,
    )!;

describe('DashboardGrid', () => {
    it('draws the plain view with nothing of its own', () => {
        const wrapper = grid();
        const inner = all(wrapper, 'dashboard-grid-grid')[0]!;
        expect(inner.getAttribute('role')).toBeNull();
        expect(inner.getAttribute('aria-label')).toBeNull();
        expect(inner.querySelectorAll('button, [tabindex]')).toHaveLength(0);
        expect(all(wrapper, 'dashboard-grid-live')).toHaveLength(0);
        expect(all(wrapper, 'dashboard-grid-note')).toHaveLength(0);
        expect(all(wrapper, 'dashboard-grid-guide')).toHaveLength(0);
        expect(itemOf(wrapper, 'E').style.getPropertyValue('--dashboard-grid-column')).toBe(
            '1 / span 8',
        );
        expect(itemOf(wrapper, 'E').style.getPropertyValue('--dashboard-grid-row')).toBe(
            '3 / span 4',
        );
        expect(itemOf(wrapper, 'E').style.getPropertyValue('--dashboard-grid-span')).toBe('span 4');
    });

    it('puts the widgets in reading order in the document', () => {
        const shuffled = [BASE[5]!, BASE[2]!, BASE[4]!, BASE[0]!, BASE[3]!, BASE[1]!];
        const wrapper = grid({ modelValue: shuffled });
        expect(all(wrapper, 'dashboard-grid-item').map((item) => item.dataset.item)).toEqual([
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
        grid(
            {},
            {
                item: (props: { item: DashboardItem; editing: boolean; narrow: boolean }) => {
                    seen.push({ id: props.item.id, editing: props.editing, narrow: props.narrow });
                    return h('span', props.item.label);
                },
            },
        );
        expect(seen).toContainEqual({ id: 'A', editing: false, narrow: false });
    });

    it('draws a layout that overlaps or leaves the columns normalised and emits nothing', () => {
        const wrapper = grid({
            modelValue: [
                { id: 'p', label: 'Pumps', x: 10, y: 0, w: 4, h: 2 },
                { id: 'q', label: 'Quick releases', x: 8, y: 1, w: 4, h: 2 },
            ],
        });
        expect(itemOf(wrapper, 'p').style.getPropertyValue('--dashboard-grid-column')).toBe(
            '9 / span 4',
        );
        expect(itemOf(wrapper, 'q').style.getPropertyValue('--dashboard-grid-row')).toBe(
            '3 / span 2',
        );
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('lays the strip over the widget with its label, and leaves the content its whole height', () => {
        const wrapper = grid({ editing: true, strip: 'over' });
        const item = itemOf(wrapper, 'A');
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
        const wrapper = grid({ editing: true });
        const strip = itemOf(wrapper, 'A').querySelector('[data-slot="dashboard-grid-strip"]')!;
        expect(strip.querySelector('[data-slot="dashboard-grid-name"]')).toBeNull();
        expect(strip.hasAttribute('data-over')).toBe(false);
        expect(itemOf(wrapper, 'A').className).toContain('grid-rows-[2rem_minmax(0,1fr)]');
    });

    it('draws edit mode: a named group, the guides, a strip and both handles per widget', () => {
        const wrapper = grid(
            { editing: true },
            {
                chrome: (props: { item: DashboardItem }) =>
                    h('button', { type: 'button' }, `Remove ${props.item.label}`),
            },
        );
        const inner = all(wrapper, 'dashboard-grid-grid')[0]!;
        expect(inner.getAttribute('role')).toBe('group');
        expect(inner.getAttribute('aria-label')).toBe('Workshop overview');
        expect(all(wrapper, 'dashboard-grid-guide')).toHaveLength(12);
        expect(inner.style.getPropertyValue('--dashboard-grid-rows')).toBe('8');
        const strip = itemOf(wrapper, 'A').querySelector('[data-slot="dashboard-grid-strip"]')!;
        expect(strip.children[0]!.getAttribute('data-slot')).toBe('dashboard-grid-move');
        expect(strip.children[1]!.getAttribute('data-slot')).toBe('dashboard-grid-chrome');
        expect(strip.children[1]!.textContent).toBe('Remove On the bench');
        const content = itemOf(wrapper, 'A').querySelector('[data-slot="dashboard-grid-content"]')!;
        expect(content.hasAttribute('inert')).toBe(true);
        // It clips 4px outside its cells, the room a focus ring and its gap take.
        expect(content.className).toBe('-m-1 min-h-0 min-w-0 overflow-hidden p-1');
        const move = itemOf(wrapper, 'D').querySelector('[data-slot="dashboard-grid-move"]')!;
        expect(move.getAttribute('aria-label')).toBe(
            'Move Average turnaround, column 10 of 12, row 1',
        );
        const resize = itemOf(wrapper, 'A').querySelector('[data-slot="dashboard-grid-resize"]')!;
        expect(resize.getAttribute('aria-label')).toBe('Resize On the bench, 3 wide, 2 tall');
        const moveHelp = document.getElementById(move.getAttribute('aria-describedby')!);
        expect(moveHelp?.textContent).toBe(
            'Space or Enter picks up. Arrow keys move. Space or Enter drops. Escape cancels.',
        );
        const resizeHelp = document.getElementById(resize.getAttribute('aria-describedby')!);
        expect(resizeHelp?.textContent).toContain('Space or Enter starts resizing.');
        expect(all(wrapper, 'dashboard-grid-live')).toHaveLength(1);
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
        const wrapper = grid({ editing: true });
        for (const slot of ['dashboard-grid-move', 'dashboard-grid-resize']) {
            expect(all(wrapper, slot)[0]!.className).toContain('focus-visible:ring-offset-2');
        }
    });

    it('draws no resize handle on a widget whose size is fixed', () => {
        const wrapper = grid({
            editing: true,
            modelValue: [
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
        expect(all(wrapper, 'dashboard-grid-resize')).toHaveLength(0);
        expect(all(wrapper, 'dashboard-grid-move')).toHaveLength(1);
    });

    it('reads the columns and the row height, and lays labels over the family words', () => {
        const wrapper = grid({
            editing: true,
            columns: 6,
            rowHeight: 48,
            modelValue: [{ id: 'b', label: 'Bells', x: 0, y: 0, w: 2, h: 1 }],
            labels: { dashboardGridMoveHandle: 'Shift {label}', dashboardGridEmpty: undefined },
        });
        const inner = all(wrapper, 'dashboard-grid-grid')[0]!;
        expect(inner.style.getPropertyValue('--dashboard-grid-columns')).toBe('6');
        expect(inner.style.getPropertyValue('--dashboard-grid-row-height')).toBe('48px');
        expect(all(wrapper, 'dashboard-grid-guide')).toHaveLength(6);
        expect(all(wrapper, 'dashboard-grid-move')[0]!.getAttribute('aria-label')).toBe(
            'Shift Bells',
        );
        expect(all(wrapper, 'dashboard-grid-resize')[0]!.getAttribute('aria-label')).toBe(
            'Resize Bells, 2 wide, 1 tall',
        );
    });

    it('draws the empty box in both modes, and the empty slot in its place', async () => {
        const wrapper = grid({ modelValue: [] });
        const box = () => all(wrapper, 'dashboard-grid-empty')[0]!;
        expect(box().textContent?.trim()).toBe('No widgets yet.');
        expect(box().className).not.toContain(DASHBOARD_GRID_EMPTY_EDITING);
        await wrapper.setProps({ editing: true });
        expect(box().textContent?.trim()).toBe('No widgets yet.');
        expect(box().className).toContain(DASHBOARD_GRID_EMPTY_EDITING);
        expect(
            all(wrapper, 'dashboard-grid-grid')[0]!.style.getPropertyValue('--dashboard-grid-rows'),
        ).toBe('2');
        const slotted = grid(
            { modelValue: [], editing: true },
            {
                empty: (props: { editing: boolean }) =>
                    h('em', `Add one (${String(props.editing)})`),
            },
        );
        expect(all(slotted, 'dashboard-grid-empty')[0]!.textContent).toBe('Add one (true)');
    });

    it('collapses below the width it is given, and not at all with false', () => {
        const md = dashboardGridCollapse('md');
        const wrapper = grid({ editing: true });
        expect(all(wrapper, 'dashboard-grid-grid')[0]!.className).toContain(md.grid);
        expect(itemOf(wrapper, 'A').className).toContain(md.item);
        expect(all(wrapper, 'dashboard-grid-move')[0]!.className).toContain(md.wide);
        expect(all(wrapper, 'dashboard-grid-resize')[0]!.className).toContain(md.wide);
        expect(all(wrapper, 'dashboard-grid-guide')[0]!.className).toContain(md.wide);
        const note = all(wrapper, 'dashboard-grid-note')[0]!;
        expect(note.className).toContain(md.note);
        expect(note.textContent?.trim()).toBe('Moving and resizing needs a wider screen.');
        expect(md.grid).toContain('@max-[768px]/dashboard-grid:');
        const lg = grid({ editing: true, collapseBelow: 'lg' });
        expect(all(lg, 'dashboard-grid-grid')[0]!.className).toContain(
            '@max-[1024px]/dashboard-grid:[grid-template-columns:minmax(0,1fr)]',
        );
        const never = grid({ editing: true, collapseBelow: false });
        expect(all(never, 'dashboard-grid-grid')[0]!.className).not.toContain('@max-');
        expect(all(never, 'dashboard-grid-note')).toHaveLength(0);
    });

    it('says narrow to the item slot once a measured width is under the breakpoint', async () => {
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
            observers
                .at(-1)!
                .callback(
                    [{ contentRect: { width } } as ResizeObserverEntry],
                    {} as ResizeObserver,
                );
        const seen: boolean[] = [];
        const item = (props: { narrow: boolean }) => {
            seen.push(props.narrow);
            return h('span', String(props.narrow));
        };
        const md = grid({ modelValue: [BASE[0]!] }, { item });
        report(700);
        await nextTick();
        expect(md.text()).toContain('true');
        const sm = grid({ modelValue: [BASE[0]!], collapseBelow: 'sm' }, { item });
        report(700);
        await nextTick();
        expect(sm.text()).toContain('false');
        sm.unmount();
        expect(observers.at(-1)!.disconnected).toBe(true);
    });

    it('lands attributes and the class on the root', () => {
        const wrapper = grid({ id: 'overview', class: 'mt-4', 'data-testid': 'grid' });
        expect(wrapper.element.getAttribute('data-slot')).toBe('dashboard-grid');
        expect(wrapper.element.id).toBe('overview');
        expect(wrapper.element.className).toContain('mt-4');
        expect(wrapper.element.getAttribute('data-testid')).toBe('grid');
    });
});

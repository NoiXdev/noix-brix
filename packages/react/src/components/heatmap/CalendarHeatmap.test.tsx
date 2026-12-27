import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import { CalendarHeatmap } from './CalendarHeatmap';
import type { CalendarHeatmapProps } from './CalendarHeatmap';
import { HEATMAP_BOX, HEATMAP_DAY, HEATMAP_RING, HEATMAP_STEP_FILL } from './heatmapClasses';

afterEach(cleanup);

// Wednesday 2 December 2026 to Thursday 14 January 2027: jobs finished per day.
const DAYS = {
    '2026-12-02': 0,
    '2026-12-03': 2,
    '2026-12-04': 9,
    '2026-12-07': 5,
    '2026-12-08': null,
    '2026-12-10': 7,
    '2027-01-14': 3,
};

const element = (props: Partial<CalendarHeatmapProps> = {}) => (
    <CalendarHeatmap
        label="Jobs finished"
        days={DAYS}
        start="2026-12-02"
        end="2027-01-14"
        locale="en-GB"
        {...props}
    />
);
const draw = (props: Partial<CalendarHeatmapProps> = {}): HTMLElement =>
    render(element(props)).container;

const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) throw new Error(`no ${slot}`);
    return found;
};
const at = (root: ParentNode, name: string): HTMLElement =>
    all(root, 'heatmap-cell').find((day) => day.getAttribute('aria-label')!.startsWith(name))!;
const classesOf = (element: Element): string[] => element.getAttribute('class')!.split(' ');

describe('CalendarHeatmap', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', () => {
        const root = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        fireEvent.pointerDown(one(root, 'heatmap-grid'));
        fireEvent.keyDown(document.body, { key: 'Tab' });
        act(() => all(root, 'heatmap-cell')[0]!.focus());
        expect(root.querySelector('[data-slot="heatmap-focus"]')).not.toBeNull();
    });

    it('draws every day of the range on its card box, each a step of the scale or hatched', () => {
        const root = draw();
        expect(all(root, 'heatmap-cell')).toHaveLength(44);
        expect(classesOf(one(root, 'heatmap-box'))).toEqual(HEATMAP_BOX.split(' '));
        const step = (name: string) => at(root, name).getAttribute('data-step');
        expect(step('Wednesday, 2 December 2026')).toBe('0');
        expect(step('Thursday, 3 December 2026')).toBe('1');
        expect(step('Monday, 7 December 2026')).toBe('3');
        expect(step('Friday, 4 December 2026')).toBe('4');
        expect(step('Saturday, 5 December 2026')).toBe('0');
        const none = at(root, 'Tuesday, 8 December 2026');
        expect(none.getAttribute('data-step')).toBe('-1');
        expect(none.getAttribute('aria-label')).toBe('Tuesday, 8 December 2026: No data');
        expect(none.getAttribute('style')).toContain(
            root.querySelector('pattern')!.getAttribute('id'),
        );
        expect(classesOf(at(root, 'Friday, 4 December 2026'))).toEqual([
            ...HEATMAP_DAY.split(' '),
            ...HEATMAP_STEP_FILL[4].split(' '),
        ]);
    });

    it('names the grid and its rows, the months and three weekdays, and summarises the range', () => {
        const root = draw();
        const group = one(root, 'calendar-heatmap');
        const summary = one(root, 'heatmap-summary');
        expect(group.getAttribute('aria-describedby')).toBe(summary.id);
        expect(summary.textContent).toBe('2 December 2026 to 14 January 2027, days with data: 6');
        expect(root.querySelectorAll('[role="row"]')).toHaveLength(7);
        expect(at(root, 'Monday, 7 December 2026').getAttribute('aria-colindex')).toBe('2');
        const months = [...one(root, 'heatmap-plot').querySelectorAll(':scope > span')];
        expect(months.map((month) => month.textContent)).toEqual(['Dec', 'Jan']);
        const weekdays = [...one(root, 'heatmap-row-names').querySelectorAll('span')];
        expect(weekdays.map((weekday) => weekday.textContent)).toEqual(['Mon', 'Wed', 'Fri']);
        expect(one(root, 'heatmap-key').textContent).toBe('LessMoreNo data');
    });

    it('starts the tab stop on the last day and moves it by day, week and month', () => {
        const root = draw();
        const stops = all(root, 'heatmap-cell').filter(
            (day) => day.getAttribute('tabindex') === '0',
        );
        expect(stops.map((day) => day.getAttribute('aria-label'))).toEqual([
            'Thursday, 14 January 2027: 3',
        ]);
        act(() => at(root, 'Thursday, 10 December 2026').focus());
        const grid = one(root, 'heatmap-grid');
        const status = one(root, 'heatmap-status');
        fireEvent.keyDown(grid, { key: 'ArrowUp' });
        expect(status.textContent).toBe('Wednesday, 9 December 2026: 0');
        fireEvent.keyDown(grid, { key: 'ArrowLeft' });
        expect(status.textContent).toBe('Wednesday, 2 December 2026: 0');
        fireEvent.keyDown(grid, { key: 'PageDown' });
        expect(status.textContent).toBe('Saturday, 2 January 2027: 0');
        fireEvent.keyDown(grid, { key: 'End' });
        expect(status.textContent).toBe('Thursday, 14 January 2027: 3');
        expect(document.activeElement).toBe(at(root, 'Thursday, 14 January 2027'));
    });

    it('moves ArrowRight and ArrowLeft by week in the reading direction, right to left too', () => {
        const root = draw();
        const grid = one(root, 'heatmap-grid');
        const status = one(root, 'heatmap-status');
        // The direction is read off the grid as the key goes down; jsdom inherits none.
        grid.style.direction = 'rtl';
        act(() => at(root, 'Monday, 14 December 2026').focus());
        // Right to left the weeks run from the right: ArrowRight goes back a week, towards the start.
        fireEvent.keyDown(grid, { key: 'ArrowRight' });
        expect(status.textContent).toBe('Monday, 7 December 2026: 5');
        fireEvent.keyDown(grid, { key: 'ArrowRight' });
        expect(status.textContent).toBe('Monday, 7 December 2026: 5');
        fireEvent.keyDown(grid, { key: 'ArrowLeft' });
        expect(status.textContent).toBe('Monday, 14 December 2026: 0');
        fireEvent.keyDown(grid, { key: 'ArrowLeft' });
        expect(status.textContent).toBe('Monday, 21 December 2026: 0');
    });

    it('reads the held day out in the card box, rings it once, and lets go on Escape', () => {
        const root = draw();
        act(() => at(root, 'Monday, 7 December 2026').focus());
        const readout = one(root, 'heatmap-readout');
        expect(readout.parentElement).toBe(one(root, 'heatmap-box'));
        expect(readout.textContent).toBe('Monday, 7 December 2026Value5Step: 5 to 6 of 9');
        expect(readout.getAttribute('style')).toMatch(/left: \d+px/);
        const ring = one(root, 'heatmap-focus');
        expect(classesOf(ring)).toEqual([
            ...CHART_MARK_FOCUS.split(' '),
            HEATMAP_RING,
            'print:hidden',
        ]);
        // 2px past a 1px gap on the screen at every scale (jsdom keeps only the box's size).
        expect(ring.getAttribute('style')).toContain(
            'width: calc(12px + 4px / var(--brix-heatmap-scale, 1))',
        );
        expect(ring.previousElementSibling).toBe(one(root, 'heatmap-grid'));
        expect([ring.getAttribute('x'), ring.getAttribute('width')]).toEqual(['16', '16']);
        fireEvent.keyDown(one(root, 'heatmap-grid'), { key: 'Escape' });
        expect(root.querySelector('[data-slot="heatmap-readout"]')).toBeNull();
        expect(root.querySelector('[data-slot="heatmap-focus"]')).not.toBeNull();
    });

    it('hides the Escape that lets a day go from a dialog round the chart, and no other', () => {
        const root = draw();
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (!event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        const day = at(root, 'Monday, 7 December 2026');
        act(() => day.focus());
        fireEvent.keyDown(day, { key: 'Escape' });
        expect(heard).toEqual([]);
        fireEvent.keyUp(day, { key: 'Escape' });
        fireEvent.keyDown(day, { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', dialog, true);
    });

    it('draws no ring for a day the pointer reached, and a pointer says nothing', () => {
        const root = draw();
        fireEvent.pointerDown(one(root, 'heatmap-grid'));
        act(() => at(root, 'Monday, 7 December 2026').focus());
        expect(root.querySelector('[data-slot="heatmap-focus"]')).toBeNull();
        fireEvent.pointerEnter(at(root, 'Friday, 4 December 2026'));
        expect(one(root, 'heatmap-readout').textContent).toContain('Value9');
        expect(one(root, 'heatmap-status').textContent).toBe('');
    });

    it('calls onDayPress once on Enter and on a click, only where it is given', () => {
        const pressed: unknown[][] = [];
        const root = draw({ onDayPress: (...args) => pressed.push(args) });
        const grid = one(root, 'heatmap-grid');
        act(() => at(root, 'Tuesday, 8 December 2026').focus());
        fireEvent.keyDown(grid, { key: 'Enter' });
        fireEvent.keyDown(grid, { key: 'Enter', repeat: true });
        fireEvent.click(at(root, 'Friday, 4 December 2026'));
        expect(pressed).toEqual([
            ['2026-12-08', null],
            ['2026-12-04', 9],
        ]);
        const buttons = one(root, 'table-container').querySelectorAll('button');
        expect(buttons).toHaveLength(44);
        expect(buttons[0]!.getAttribute('tabindex')).toBe('-1');
        cleanup();
        const quiet = draw();
        act(() => at(quiet, 'Friday, 4 December 2026').focus());
        for (const key of ['Enter', ' ']) {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            at(quiet, 'Friday, 4 December 2026').dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(one(quiet, 'table-container').querySelector('button')).toBeNull();
    });

    it('draws the table in the chart place with table="toggle", its buttons in the tab order', () => {
        const root = draw({ table: 'toggle', onDayPress: () => undefined, printTable: true });
        const table = () => one(root, 'table-container');
        expect(table().className).toContain('sr-only');
        expect(table().className).toContain('print:not-sr-only');
        expect(classesOf(one(root, 'calendar-heatmap'))).toContain(
            'print:[print-color-adjust:exact]',
        );
        const options = [...one(root, 'heatmap-head').querySelectorAll('button')];
        expect(options.map((option) => option.textContent)).toEqual(['Chart', 'Table']);
        fireEvent.click(options[1]!);
        expect(root.querySelector('[data-slot="heatmap-box"]')).toBeNull();
        expect(table().className).not.toContain('sr-only');
        expect(table().querySelector('button')!.getAttribute('tabindex')).toBeNull();
    });

    it('scrolls the newest week into view whenever the drawing is drawn', () => {
        const set = vi.spyOn(HTMLElement.prototype, 'scrollLeft', 'set');
        const { container, rerender } = render(element({ loading: true, table: 'toggle' }));
        rerender(element({ table: 'toggle' }));
        expect(set).toHaveBeenCalledTimes(1);
        const options = () => [...one(container, 'heatmap-head').querySelectorAll('button')];
        fireEvent.click(options()[1]!);
        fireEvent.click(options()[0]!);
        expect(set).toHaveBeenCalledTimes(2);
        set.mockRestore();
    });

    it('scrolls the newest week into view again when the range moves', () => {
        const set = vi.spyOn(HTMLElement.prototype, 'scrollLeft', 'set');
        const { rerender } = render(element());
        expect(set).toHaveBeenCalledTimes(1);
        rerender(element({ start: '2026-11-02' }));
        expect(set).toHaveBeenCalledTimes(2);
        rerender(element({ start: '2026-11-02', end: '2027-01-31' }));
        expect(set).toHaveBeenCalledTimes(3);
        rerender(element({ start: '2026-11-02', end: '2027-01-31', weekStart: 0 }));
        expect(set).toHaveBeenCalledTimes(4);
        // A render that moves nothing scrolls nothing.
        rerender(element({ start: '2026-11-02', end: '2027-01-31', weekStart: 0 }));
        expect(set).toHaveBeenCalledTimes(4);
        set.mockRestore();
    });

    it('loads as a grid of 26 weeks where the range cannot be read', () => {
        const loading = one(draw({ loading: true, start: 'soon' }), 'heatmap-loading');
        expect(loading.querySelectorAll('rect')).toHaveLength(182);
        expect(loading.querySelector('svg')!.getAttribute('viewBox')).toBe('0 0 393 123');
    });

    it('places the readout after a key has moved the focus, and on every scroll', () => {
        const root = draw();
        // The screen: the held day sits `shift` pixels left of 300 in a 400px box.
        let shift = 0;
        const rect = (left: number, top: number, width: number, height: number) =>
            ({ left, top, width, height, right: left + width, bottom: top + height }) as DOMRect;
        const rects = vi
            .spyOn(Element.prototype, 'getBoundingClientRect')
            .mockImplementation(function (this: Element) {
                const slot = this.getAttribute('data-slot');
                if (slot === 'heatmap-box') return rect(0, 0, 400, 200);
                if (slot === 'heatmap-scroll') return rect(40, 20, 340, 140);
                if (slot === 'heatmap-cell') return rect(300 - shift, 40, 12, 12);
                return rect(0, 0, 0, 0);
            });
        const focus = SVGElement.prototype.focus;
        // Focusing a day off the scroller's view scrolls it in, as a browser does.
        const moved = vi.spyOn(SVGElement.prototype, 'focus').mockImplementation(function (
            this: SVGElement,
        ) {
            shift = 200;
            focus.call(this);
        });
        act(() => at(root, 'Monday, 7 December 2026').focus());
        shift = 0;
        fireEvent.keyDown(one(root, 'heatmap-grid'), { key: 'Home' });
        const readout = () => one(root, 'heatmap-readout').getAttribute('style');
        // Placed from the day's rect after the scroll, past its right edge: 112 + 8.
        expect(readout()).toBe('left: 120px; top: 40px;');
        shift = -50;
        act(() => {
            one(root, 'heatmap-scroll').dispatchEvent(new Event('scroll'));
        });
        expect(readout()).toContain('right: 58px;');
        expect(readout()).not.toContain('left');
        // Scrolled out of the scroller's view, the readout is hidden rather than hung past it.
        shift = 300;
        act(() => {
            window.dispatchEvent(new Event('resize'));
        });
        expect(readout()).toContain('visibility: hidden;');
        moved.mockRestore();
        rects.mockRestore();
    });

    it('starts each week on weekStart, and says the caller summary', () => {
        const root = draw({ weekStart: 0, summary: 'A busy first week.' });
        const weekdays = [...one(root, 'heatmap-row-names').querySelectorAll('span')];
        expect(weekdays.map((weekday) => weekday.textContent)).toEqual(['Sun', 'Tue', 'Thu']);
        expect(one(root, 'heatmap-summary').textContent).toBe('A busy first week.');
    });

    it('draws its loading, error and empty states', () => {
        const loading = draw({ loading: true });
        expect(one(loading, 'calendar-heatmap').getAttribute('aria-busy')).toBe('true');
        expect(one(loading, 'heatmap-loading').querySelector('[role="status"]')!.textContent).toBe(
            'Loading the chart',
        );
        expect(loading.querySelector('[data-slot="heatmap-cell"]')).toBeNull();
        cleanup();
        const retried: number[] = [];
        const failed = draw({ error: 'The jobs did not load.', onRetry: () => retried.push(1) });
        const error = one(failed, 'heatmap-error');
        expect(error.getAttribute('role')).toBe('alert');
        fireEvent.click(error.querySelector('button')!);
        expect([error.textContent, retried]).toEqual(['The jobs did not load.Try again', [1]]);
        cleanup();
        for (const props of [{ days: {} }, { start: '2027-01-15' }, { start: 'soon' }]) {
            const empty = draw(props);
            expect(empty.querySelector('[data-slot="empty-state"]')).not.toBeNull();
            expect(one(empty, 'calendar-heatmap').getAttribute('aria-describedby')).toBeNull();
            cleanup();
        }
    });
});

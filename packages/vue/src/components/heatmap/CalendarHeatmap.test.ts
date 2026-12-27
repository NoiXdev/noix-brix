import { mount } from '@vue/test-utils';
import { describe, expect, it, vi } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import CalendarHeatmap from './CalendarHeatmap.vue';
import { HEATMAP_BOX, HEATMAP_DAY, HEATMAP_RING, HEATMAP_STEP_FILL } from './heatmapClasses';

// Wednesday, 2 December 2026 to Thursday, 14 January 2027: jobs finished per day.
const DAYS = {
    '2026-12-02': 0,
    '2026-12-03': 2,
    '2026-12-04': 9,
    '2026-12-07': 5,
    '2026-12-08': null,
    '2026-12-10': 7,
    '2027-01-14': 3,
};

const draw = (props: Record<string, unknown> = {}) =>
    mount(CalendarHeatmap, {
        props: {
            label: 'Jobs finished',
            days: DAYS,
            start: '2026-12-02',
            end: '2027-01-14',
            locale: 'en-GB',
            ...props,
        },
        attachTo: document.body,
    });

const daysOf = (wrapper: ReturnType<typeof draw>) => wrapper.findAll('[data-slot="heatmap-cell"]');
const at = (wrapper: ReturnType<typeof draw>, label: string) =>
    daysOf(wrapper).find((day) => day.attributes('aria-label')!.startsWith(label))!;

describe('CalendarHeatmap', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', async () => {
        const wrapper = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        await wrapper.get('[data-slot="heatmap-grid"]').trigger('pointerdown');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        await wrapper.findAll('[data-slot="heatmap-cell"]')[0]!.trigger('focus');
        expect(wrapper.find('[data-slot="heatmap-focus"]').exists()).toBe(true);
        wrapper.unmount();
    });

    it('draws every day of the range on its card box, each a step of the scale or hatched', () => {
        const wrapper = draw();
        expect(daysOf(wrapper)).toHaveLength(44);
        expect(wrapper.get('[data-slot="heatmap-box"]').classes()).toEqual(HEATMAP_BOX.split(' '));
        const step = (label: string) => at(wrapper, label).attributes('data-step');
        expect(step('Wednesday, 2 December 2026')).toBe('0');
        expect(step('Thursday, 3 December 2026')).toBe('1');
        expect(step('Monday, 7 December 2026')).toBe('3');
        expect(step('Friday, 4 December 2026')).toBe('4');
        // A day missing from `days` is zero, and `null` has no data.
        expect(step('Saturday, 5 December 2026')).toBe('0');
        const none = at(wrapper, 'Tuesday, 8 December 2026');
        expect(none.attributes('data-step')).toBe('-1');
        expect(none.attributes('aria-label')).toBe('Tuesday, 8 December 2026: No data');
        expect(none.attributes('style')).toContain(wrapper.get('pattern').attributes('id'));
        expect(at(wrapper, 'Friday, 4 December 2026').classes()).toEqual([
            ...HEATMAP_DAY.split(' '),
            ...HEATMAP_STEP_FILL[4].split(' '),
        ]);
        wrapper.unmount();
    });

    it('names the grid and its rows, and summarises the range', () => {
        const wrapper = draw();
        const root = wrapper.get('[data-slot="calendar-heatmap"]');
        expect(root.attributes('role')).toBe('group');
        const summary = wrapper.get('[data-slot="heatmap-summary"]');
        expect(root.attributes('aria-describedby')).toBe(summary.attributes('id'));
        expect(summary.text()).toBe('2 December 2026 to 14 January 2027, days with data: 6');
        const grid = wrapper.get('[role="grid"]');
        expect(grid.attributes('aria-label')).toBe('Jobs finished');
        expect(grid.findAll('[role="row"]')).toHaveLength(7);
        expect(at(wrapper, 'Friday, 4 December 2026').attributes('aria-colindex')).toBe('1');
        expect(at(wrapper, 'Monday, 7 December 2026').attributes('aria-colindex')).toBe('2');
        wrapper.unmount();
    });

    it('names the months above their weeks and three weekdays beside their rows', () => {
        const wrapper = draw();
        const months = wrapper.findAll('[data-slot="heatmap-plot"] > span');
        expect(months.map((month) => month.text())).toEqual(['Dec', 'Jan']);
        const weekdays = wrapper.findAll('[data-slot="heatmap-row-names"] span');
        expect(weekdays.map((weekday) => weekday.text())).toEqual(['Mon', 'Wed', 'Fri']);
        const key = wrapper.get('[data-slot="heatmap-key"]');
        expect(key.attributes('aria-hidden')).toBe('true');
        expect(key.text()).toBe('LessMoreNo data');
        wrapper.unmount();
    });

    it('starts the tab stop on the last day and moves it by day, week and month', async () => {
        const wrapper = draw();
        const days = daysOf(wrapper);
        const stops = days.filter((day) => day.attributes('tabindex') === '0');
        expect(stops.map((day) => day.attributes('aria-label'))).toEqual([
            'Thursday, 14 January 2027: 3',
        ]);
        const start = at(wrapper, 'Thursday, 10 December 2026');
        (start.element as SVGElement).focus();
        await start.trigger('focus');
        const grid = wrapper.get('[data-slot="heatmap-grid"]');
        const status = wrapper.get('[data-slot="heatmap-status"]');
        expect(status.attributes('aria-live')).toBe('polite');
        await grid.trigger('keydown', { key: 'ArrowUp' });
        expect(status.text()).toBe('Wednesday, 9 December 2026: 0');
        await grid.trigger('keydown', { key: 'ArrowLeft' });
        expect(status.text()).toBe('Wednesday, 2 December 2026: 0');
        await grid.trigger('keydown', { key: 'PageDown' });
        expect(status.text()).toBe('Saturday, 2 January 2027: 0');
        await grid.trigger('keydown', { key: 'End' });
        await wrapper.vm.$nextTick();
        expect(status.text()).toBe('Thursday, 14 January 2027: 3');
        expect(document.activeElement).toBe(at(wrapper, 'Thursday, 14 January 2027').element);
        wrapper.unmount();
    });

    it('moves ArrowRight and ArrowLeft by week in the reading direction, right to left too', async () => {
        const wrapper = draw();
        const grid = wrapper.get('[data-slot="heatmap-grid"]');
        const status = wrapper.get('[data-slot="heatmap-status"]');
        // The direction is read off the grid as the key goes down; jsdom inherits none.
        (grid.element as SVGElement).style.direction = 'rtl';
        await at(wrapper, 'Monday, 14 December 2026').trigger('focus');
        // Right to left the weeks run from the right: ArrowRight goes back a week, towards the start.
        await grid.trigger('keydown', { key: 'ArrowRight' });
        expect(status.text()).toBe('Monday, 7 December 2026: 5');
        await grid.trigger('keydown', { key: 'ArrowRight' });
        expect(status.text()).toBe('Monday, 7 December 2026: 5');
        await grid.trigger('keydown', { key: 'ArrowLeft' });
        expect(status.text()).toBe('Monday, 14 December 2026: 0');
        await grid.trigger('keydown', { key: 'ArrowLeft' });
        expect(status.text()).toBe('Monday, 21 December 2026: 0');
        wrapper.unmount();
    });

    it('reads the held day out with its step, rings it once over every day, and lets go on Escape', async () => {
        const wrapper = draw();
        const day = at(wrapper, 'Monday, 7 December 2026');
        await day.trigger('focus');
        const readout = wrapper.get('[data-slot="heatmap-readout"]');
        expect(readout.attributes('aria-hidden')).toBe('true');
        expect(readout.text()).toBe('Monday, 7 December 2026Value5Step: 5 to 6 of 9');
        const ring = wrapper.get('[data-slot="heatmap-focus"]');
        expect(ring.classes()).toEqual([
            ...CHART_MARK_FOCUS.split(' '),
            HEATMAP_RING,
            'print:hidden',
        ]);
        // 2px past a 1px gap on the screen at every scale (jsdom keeps only the box's size).
        expect(ring.attributes('style')).toContain(
            'width: calc(12px + 4px / var(--brix-heatmap-scale, 1))',
        );
        expect(ring.element.previousElementSibling).toBe(wrapper.get('[role="grid"]').element);
        expect([ring.attributes('x'), ring.attributes('width')]).toEqual(['16', '16']);
        await wrapper.get('[data-slot="heatmap-grid"]').trigger('keydown', { key: 'Escape' });
        expect(wrapper.find('[data-slot="heatmap-readout"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="heatmap-focus"]').exists()).toBe(true);
        wrapper.unmount();
    });

    it('names the value in the readout and the table with valueLabel', async () => {
        const wrapper = draw({ valueLabel: 'Jobs finished' });
        await at(wrapper, 'Monday, 7 December 2026').trigger('focus');
        expect(wrapper.get('[data-slot="heatmap-readout"]').text()).toContain('Jobs finished5');
        expect(wrapper.findAll('th').map((head) => head.text())).toEqual(['Day', 'Jobs finished']);
        wrapper.unmount();
    });

    it('hides the Escape that lets a day go from a dialog round the chart, and no other', async () => {
        const wrapper = draw();
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (!event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        const day = at(wrapper, 'Monday, 7 December 2026');
        await day.trigger('focus');
        await day.trigger('keydown', { key: 'Escape' });
        expect(heard).toEqual([]);
        await day.trigger('keyup', { key: 'Escape' });
        await day.trigger('keydown', { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', dialog, true);
        wrapper.unmount();
    });

    it('draws no ring for a day the pointer reached, and a pointer says nothing', async () => {
        const wrapper = draw();
        const grid = wrapper.get('[data-slot="heatmap-grid"]');
        await grid.trigger('pointerdown');
        await at(wrapper, 'Monday, 7 December 2026').trigger('focus');
        expect(wrapper.find('[data-slot="heatmap-focus"]').exists()).toBe(false);
        await at(wrapper, 'Friday, 4 December 2026').trigger('pointerenter');
        expect(wrapper.get('[data-slot="heatmap-readout"]').text()).toContain('Value9');
        expect(wrapper.get('[data-slot="heatmap-status"]').text()).toBe('');
        wrapper.unmount();
    });

    it('calls day-press once on Enter and on a click, only where it is listened for', async () => {
        const pressed: unknown[][] = [];
        const wrapper = draw({ onDayPress: (...args: unknown[]) => pressed.push(args) });
        const grid = wrapper.get('[data-slot="heatmap-grid"]');
        await at(wrapper, 'Tuesday, 8 December 2026').trigger('focus');
        await grid.trigger('keydown', { key: 'Enter' });
        await grid.trigger('keydown', { key: 'Enter', repeat: true });
        await at(wrapper, 'Friday, 4 December 2026').trigger('click');
        expect(pressed).toEqual([
            ['2026-12-08', null],
            ['2026-12-04', 9],
        ]);
        const buttons = wrapper.findAll('[data-slot="table-container"] button');
        expect(buttons).toHaveLength(44);
        expect(buttons[0]!.attributes('tabindex')).toBe('-1');
        wrapper.unmount();
        const quiet = draw();
        await at(quiet, 'Friday, 4 December 2026').trigger('focus');
        for (const key of ['Enter', ' ']) {
            const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
            at(quiet, 'Friday, 4 December 2026').element.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(false);
        }
        expect(quiet.find('[data-slot="table-container"] button').exists()).toBe(false);
        quiet.unmount();
    });

    it('draws the table in the chart place with table="toggle", its buttons in the tab order', async () => {
        const wrapper = draw({ table: 'toggle', onDayPress: () => undefined });
        const table = () => wrapper.get('[data-slot="table-container"]').element;
        expect(table().className).toContain('sr-only');
        const options = wrapper.findAll('[data-slot="heatmap-head"] button');
        expect(options.map((option) => option.text())).toEqual(['Chart', 'Table']);
        await options[1]!.trigger('click');
        expect(wrapper.find('[data-slot="heatmap-box"]').exists()).toBe(false);
        expect(table().className).not.toContain('sr-only');
        expect(wrapper.get('[data-slot="table-container"] button').attributes('tabindex')).toBe(
            undefined,
        );
        wrapper.unmount();
    });

    it('prints in its own colours, and the table under the drawing with printTable', () => {
        const wrapper = draw({ printTable: true, table: 'toggle' });
        expect(wrapper.get('[data-slot="calendar-heatmap"]').classes()).toContain(
            'print:[print-color-adjust:exact]',
        );
        expect(wrapper.get('[data-slot="heatmap-head"]').classes()).toContain('print:hidden');
        expect(wrapper.get('[data-slot="table-container"]').element.className).toContain(
            'print:not-sr-only',
        );
        wrapper.unmount();
    });

    it('starts each week on weekStart', () => {
        const wrapper = draw({ weekStart: 0 });
        const weekdays = wrapper.findAll('[data-slot="heatmap-row-names"] span');
        expect(weekdays.map((weekday) => weekday.text())).toEqual(['Sun', 'Tue', 'Thu']);
        wrapper.unmount();
    });

    it('draws its loading, error and empty states', async () => {
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="calendar-heatmap"]').attributes('aria-busy')).toBe('true');
        expect(loading.get('[data-slot="heatmap-loading"] [role="status"]').text()).toBe(
            'Loading the chart',
        );
        expect(loading.find('[data-slot="heatmap-cell"]').exists()).toBe(false);
        loading.unmount();

        const retried: number[] = [];
        const failed = draw({ error: 'The jobs did not load.', onRetry: () => retried.push(1) });
        const error = failed.get('[data-slot="heatmap-error"]');
        expect(error.attributes('role')).toBe('alert');
        await error.get('button').trigger('click');
        expect([error.text(), retried]).toEqual(['The jobs did not load.Try again', [1]]);
        failed.unmount();

        for (const props of [{ days: {} }, { start: '2027-01-15' }, { start: 'soon' }]) {
            const empty = draw(props);
            expect(empty.find('[data-slot="empty-state"]').exists()).toBe(true);
            expect(
                empty.get('[data-slot="calendar-heatmap"]').attributes('aria-describedby'),
            ).toBeUndefined();
            empty.unmount();
        }
    });

    it('scrolls the newest week into view whenever the drawing is drawn', async () => {
        const wrapper = draw({ loading: true, table: 'toggle' });
        const set = vi.spyOn(HTMLElement.prototype, 'scrollLeft', 'set');
        await wrapper.setProps({ loading: false });
        expect(set).toHaveBeenCalledTimes(1);
        await wrapper.findAll('[data-slot="heatmap-head"] button')[1]!.trigger('click');
        await wrapper.findAll('[data-slot="heatmap-head"] button')[0]!.trigger('click');
        expect(set).toHaveBeenCalledTimes(2);
        set.mockRestore();
        wrapper.unmount();
    });

    it('draws the readout in the card box, outside the scroller that would clip it', async () => {
        const wrapper = draw();
        await at(wrapper, 'Monday, 7 December 2026').trigger('focus');
        const readout = wrapper.get('[data-slot="heatmap-readout"]');
        expect(readout.element.parentElement).toBe(
            wrapper.get('[data-slot="heatmap-box"]').element,
        );
        expect(readout.attributes('style')).toMatch(/left: \d+px/);
        wrapper.unmount();
    });

    it('scrolls the newest week into view again when the range moves', async () => {
        const wrapper = draw();
        const set = vi.spyOn(HTMLElement.prototype, 'scrollLeft', 'set');
        await wrapper.setProps({ start: '2026-11-02' });
        expect(set).toHaveBeenCalledTimes(1);
        await wrapper.setProps({ end: '2027-01-31' });
        expect(set).toHaveBeenCalledTimes(2);
        await wrapper.setProps({ weekStart: 0 });
        expect(set).toHaveBeenCalledTimes(3);
        set.mockRestore();
        wrapper.unmount();
    });

    it('loads as a grid of 26 weeks where the range cannot be read', () => {
        const wrapper = draw({ loading: true, start: 'soon' });
        expect(wrapper.findAll('[data-slot="heatmap-loading"] rect')).toHaveLength(182);
        expect(wrapper.get('[data-slot="heatmap-loading"] svg').attributes('viewBox')).toBe(
            '0 0 393 123',
        );
        wrapper.unmount();
    });

    it('places the readout after a key has moved the focus and scrolled, and on every scroll', async () => {
        const wrapper = draw();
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
        const day = at(wrapper, 'Monday, 7 December 2026');
        (day.element as SVGElement).focus();
        await day.trigger('focus');
        shift = 0;
        await wrapper.get('[data-slot="heatmap-grid"]').trigger('keydown', { key: 'Home' });
        await wrapper.vm.$nextTick();
        const readout = () => wrapper.get('[data-slot="heatmap-readout"]').attributes('style');
        // Placed from the day's rect after the scroll, past its right edge: 112 + 8.
        expect(readout()).toBe('top: 40px; left: 120px;');
        shift = -50;
        wrapper.get('[data-slot="heatmap-scroll"]').element.dispatchEvent(new Event('scroll'));
        await wrapper.vm.$nextTick();
        expect(readout()).toBe('top: 40px; right: 58px;');
        // Scrolled out of the scroller's view, the readout is hidden rather than hung past it.
        shift = 300;
        window.dispatchEvent(new Event('resize'));
        await wrapper.vm.$nextTick();
        expect(readout()).toContain('visibility: hidden;');
        moved.mockRestore();
        rects.mockRestore();
        wrapper.unmount();
    });

    it('says the caller summary in place of its own', () => {
        const wrapper = draw({ summary: 'A busy first week.' });
        expect(wrapper.get('[data-slot="heatmap-summary"]').text()).toBe('A busy first week.');
        wrapper.unmount();
    });
});

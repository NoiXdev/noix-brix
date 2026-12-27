import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import BoxPlot from './BoxPlot.vue';
import { BOX_BODY, BOX_MEDIAN, BOX_OUTLIER } from './distributionClasses';
import type { BoxPlotGroup } from './props';

const JOBS: BoxPlotGroup[] = [
    { id: 'tune', label: 'Tune-up', values: [0.8, 1.1, 1.4, 1.8, 2.6, 3.4, 1.2, 1.3] },
    { id: 'brakes', label: 'Brakes', values: [0.5, 0.9, 1.2, 1.6, 2.2] },
    {
        id: 'drive',
        label: 'Drivetrain',
        summary: { low: 1.2, q1: 1.8, median: 2.3, q3: 3, high: 4.1, outliers: [] },
        role: '--series-3',
    },
    { id: 'none', label: 'Bells', values: [] },
];

const draw = (props: Record<string, unknown> = {}) =>
    mount(BoxPlot, {
        props: { groups: JOBS, label: 'Time on the bench', unit: 'h', locale: 'en', ...props },
        attachTo: document.body,
    });

const groupsOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="box-plot-group"]');

describe('BoxPlot', () => {
    it('draws a box with its median, whiskers and outliers per group, in its series role', () => {
        const wrapper = draw();
        const boxes = wrapper.findAll('[data-slot="box-plot-box"]');
        expect(boxes).toHaveLength(3);
        expect(boxes[0]!.classes()).toEqual(BOX_BODY.split(' '));
        expect((boxes[0]!.element as SVGElement).style.stroke).toBe('var(--series-1)');
        expect((boxes[2]!.element as SVGElement).style.stroke).toBe('var(--series-3)');
        expect((boxes[0]!.element as SVGElement).style.fill).toContain('10%');
        expect(wrapper.get('[data-slot="box-plot-median"]').classes()).toEqual(
            BOX_MEDIAN.split(' '),
        );
        const outliers = wrapper.findAll('[data-slot="box-plot-outlier"]');
        expect(outliers).toHaveLength(1);
        expect(outliers[0]!.classes()).toEqual(BOX_OUTLIER.split(' '));
        expect(outliers[0]!.attributes('r')).toBe('3.5');
        wrapper.unmount();
    });

    it("sorts a caller's five figures given out of order", () => {
        const box = (summary: BoxPlotGroup['summary']) => {
            const wrapper = draw({ groups: [{ id: 'drive', label: 'Drivetrain', summary }] });
            const html = wrapper.get('[data-slot="box-plot-group"]').html();
            wrapper.unmount();
            return html;
        };
        const ordered = box({
            low: 1.2,
            q1: 1.8,
            median: 2.3,
            q3: 3,
            high: 4.1,
            outliers: [5, 4.6],
        });
        const muddled = box({
            low: 4.1,
            q1: 3,
            median: 2.3,
            q3: 1.8,
            high: 1.2,
            outliers: [4.6, 5],
        });
        expect(muddled).toBe(ordered);
        expect(muddled).not.toContain('width="-');
    });

    it('names each group and summarises the chart; the shapes are hidden', () => {
        const wrapper = draw();
        const groups = groupsOf(wrapper);
        expect(groups).toHaveLength(3);
        expect(groups[2]!.attributes('aria-label')).toBe(
            'Drivetrain: median 2.3 h, middle half 1.8 h to 3 h, 3 of 3',
        );
        expect(groups[0]!.attributes('role')).toBe('img');
        const root = wrapper.get('[data-slot="box-plot"]');
        expect(root.attributes('aria-label')).toBe('Time on the bench');
        const summary = wrapper.get('[data-slot="box-plot-summary"]');
        expect(root.attributes('aria-describedby')).toBe(summary.attributes('id'));
        expect(summary.text()).toBe('Groups: 3');
        expect(
            wrapper
                .get('[data-slot="box-plot-box"]')
                .element.parentElement!.getAttribute('aria-hidden'),
        ).toBe('true');
        const rows = wrapper
            .findAll('tbody tr')
            .map((row) => row.findAll('td').map((cell) => cell.text()));
        expect(rows[2]).toEqual(['Drivetrain', '2.3 h', '1.8 h to 3 h', '1.2 h to 4.1 h', 'none']);
        expect(rows[0]![4]).toBe('3.4 h');
        wrapper.unmount();
    });

    it('is one tab stop whose arrows move along the groups, clamp and say the group', async () => {
        const wrapper = draw();
        const groups = groupsOf(wrapper);
        expect(groups.map((group) => group.attributes('tabindex'))).toEqual(['0', '-1', '-1']);
        await groups[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="box-plot-groups"]');
        await list.trigger('keydown', { key: 'ArrowRight' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(groups[1]!.element);
        const status = wrapper.get('[data-slot="box-plot-status"]');
        expect(status.attributes('aria-live')).toBe('polite');
        expect(status.text()).toBe('Brakes: median 1.2 h, middle half 0.9 h to 1.6 h, 2 of 3');
        await list.trigger('keydown', { key: 'End' });
        await list.trigger('keydown', { key: 'ArrowRight' });
        expect(status.text()).toMatch(/^Drivetrain/);
        await list.trigger('keydown', { key: 'ArrowDown' });
        expect(status.text()).toMatch(/^Drivetrain/);
        await list.trigger('keydown', { key: 'Home' });
        expect(status.text()).toMatch(/^Tune-up/);
        wrapper.unmount();
    });

    it('moves with ArrowDown and ArrowUp when horizontal, and ignores the other arrows', async () => {
        const wrapper = draw({ orientation: 'horizontal' });
        await groupsOf(wrapper)[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="box-plot-groups"]');
        await list.trigger('keydown', { key: 'ArrowRight' });
        const status = wrapper.get('[data-slot="box-plot-status"]');
        expect(status.text()).toBe('');
        await list.trigger('keydown', { key: 'ArrowDown' });
        expect(status.text()).toMatch(/^Brakes/);
        wrapper.unmount();
    });

    it('cuts a long name on a row short with an ellipsis, and names it whole everywhere else', async () => {
        const groups = [
            { ...JOBS[0]!, label: 'E-bike service with battery check' },
            ...JOBS.slice(1),
        ];
        const wrapper = draw({ groups, orientation: 'horizontal' });
        const drawn = wrapper.findAll('svg text').map((text) => text.text());
        const cut = drawn.find((text) => text.startsWith('E-bike'))!;
        expect(cut.endsWith('\u2026')).toBe(true);
        expect(cut.length).toBeLessThan('E-bike service with battery check'.length);
        expect(drawn).not.toContain('E-bike service with battery check');
        expect(groupsOf(wrapper)[0]!.attributes('aria-label')).toContain(
            'E-bike service with battery check',
        );
        expect(wrapper.get('table').text()).toContain('E-bike service with battery check');
        await groupsOf(wrapper)[0]!.trigger('focus');
        expect(wrapper.get('[data-slot="box-plot-readout"]').text()).toContain(
            'E-bike service with battery check',
        );
        wrapper.unmount();
    });

    it('takes rows and ArrowDown on a phone by itself, unless an orientation is given', async () => {
        const measure = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function () {
            return { ...measure.call(this), width: 360 } as DOMRect;
        };
        try {
            const wrapper = draw();
            await wrapper.vm.$nextTick();
            await groupsOf(wrapper)[0]!.trigger('focus');
            const list = wrapper.get('[data-slot="box-plot-groups"]');
            await list.trigger('keydown', { key: 'ArrowDown' });
            expect(wrapper.get('[data-slot="box-plot-status"]').text()).toMatch(/^Brakes/);
            // The readout opens under the held row, from the inline start, inside the phone.
            const readout = wrapper.get('[data-slot="box-plot-readout"]').element as HTMLElement;
            expect(readout.style.left).toBe('0px');
            expect(readout.style.top).toMatch(/^calc\(/);
            wrapper.unmount();
            const asked = draw({ orientation: 'vertical' });
            await asked.vm.$nextTick();
            await groupsOf(asked)[0]!.trigger('focus');
            const columns = asked.get('[data-slot="box-plot-groups"]');
            await columns.trigger('keydown', { key: 'ArrowDown' });
            expect(asked.get('[data-slot="box-plot-status"]').text()).toBe('');
            asked.unmount();
        } finally {
            Element.prototype.getBoundingClientRect = measure;
        }
    });

    it('goes on with ArrowLeft on a right-to-left page, the drawing itself left to right', async () => {
        const page = document.body.appendChild(document.createElement('div'));
        page.setAttribute('dir', 'rtl');
        const wrapper = mount(BoxPlot, {
            props: { groups: JOBS, label: 'Time on the bench', unit: 'h', locale: 'en' },
            attachTo: page,
        });
        await wrapper.vm.$nextTick();
        expect(wrapper.get('svg').attributes('direction')).toBe('ltr');
        await groupsOf(wrapper)[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="box-plot-groups"]');
        await list.trigger('keydown', { key: 'ArrowLeft' });
        expect(wrapper.get('[data-slot="box-plot-status"]').text()).toMatch(/^Brakes/);
        await list.trigger('keydown', { key: 'ArrowRight' });
        expect(wrapper.get('[data-slot="box-plot-status"]').text()).toMatch(/^Tune-up/);
        wrapper.unmount();
        page.remove();
    });

    it('hides the Escape that lets a group go from a dialog round it; the next one is its', async () => {
        const wrapper = draw();
        const heard: string[] = [];
        const listen = (event: KeyboardEvent) => heard.push(event.key);
        document.addEventListener('keydown', listen);
        await groupsOf(wrapper)[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="box-plot-groups"]');
        await list.trigger('keydown', { key: 'ArrowRight' });
        await groupsOf(wrapper)[1]!.trigger('focus');
        heard.length = 0;
        await list.trigger('keydown', { key: 'Escape', bubbles: true });
        expect(heard).toEqual([]);
        await list.trigger('keydown', { key: 'Escape', bubbles: true });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', listen);
        wrapper.unmount();
    });

    it('reads the held group out and rings the focused one, and Escape lets it go', async () => {
        const wrapper = draw();
        const list = wrapper.get('[data-slot="box-plot-groups"]');
        await groupsOf(wrapper)[0]!.trigger('focus');
        await list.trigger('keydown', { key: 'ArrowRight' });
        await groupsOf(wrapper)[1]!.trigger('focus');
        const ring = wrapper.get('[data-slot="box-plot-focus"]');
        expect(ring.classes()).toEqual([...CHART_MARK_FOCUS.split(' '), 'print:hidden']);
        expect(list.element.lastElementChild).toBe(ring.element);
        expect(wrapper.get('[data-slot="box-plot-readout"]').text()).toBe(
            'BrakesMedian1.2 hMiddle half0.9 h to 1.6 hWhiskers0.5 h to 2.2 hOutliersnone',
        );
        // Each figure is isolated left to right, so a signed amount and its unit keep their order.
        expect(
            wrapper
                .get('[data-slot="box-plot-readout"]')
                .findAll('[dir="ltr"]')
                .map((figure) => figure.text()),
        ).toHaveLength(4);
        await list.trigger('keydown', { key: 'Escape' });
        expect(wrapper.find('[data-slot="box-plot-readout"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="box-plot-focus"]').exists()).toBe(true);
        wrapper.unmount();
    });

    it('draws no ring for a group the pointer reached, and reads the one it moves over', async () => {
        const wrapper = draw();
        const list = wrapper.get('[data-slot="box-plot-groups"]');
        await list.trigger('pointerdown');
        await groupsOf(wrapper)[0]!.trigger('focus');
        expect(wrapper.find('[data-slot="box-plot-focus"]').exists()).toBe(false);
        await groupsOf(wrapper)[2]!.trigger('pointerenter');
        expect(groupsOf(wrapper)[2]!.attributes('data-active')).toBe('');
        await list.trigger('pointerleave');
        expect(groupsOf(wrapper)[0]!.attributes('data-active')).toBe('');
        wrapper.unmount();
    });

    it('leaves Enter and Space to the page', async () => {
        const wrapper = draw();
        await groupsOf(wrapper)[0]!.trigger('focus');
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            cancelable: true,
            bubbles: true,
        });
        wrapper.get('[data-slot="box-plot-groups"]').element.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        wrapper.unmount();
    });

    it('draws the table in the chart place with table="toggle", and prints it with printTable', async () => {
        const wrapper = draw({ table: 'toggle', printTable: true });
        const table = () => wrapper.get('[data-slot="table-container"]').element;
        expect(table().className).toContain('print:not-sr-only');
        expect(wrapper.get('[data-slot="box-plot-head"]').classes()).toContain('print:hidden');
        await wrapper.findAll('[data-slot="box-plot-head"] button')[1]!.trigger('click');
        expect(wrapper.find('[data-slot="box-plot-plot"]').exists()).toBe(false);
        expect(table().className).not.toContain('sr-only');
        wrapper.unmount();
    });

    it('draws its loading, error and empty states', async () => {
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="box-plot"]').attributes('aria-busy')).toBe('true');
        expect(loading.get('[data-slot="box-plot-loading"] [role="status"]').text()).toBe(
            'Loading the chart',
        );
        loading.unmount();
        const retried: number[] = [];
        const failed = draw({ error: 'The jobs did not load.', onRetry: () => retried.push(1) });
        await failed.get('[data-slot="box-plot-error"] button').trigger('click');
        expect(retried).toEqual([1]);
        failed.unmount();
        const empty = draw({ groups: [{ id: 'a', label: 'A', values: [] }] });
        expect(empty.get('[data-slot="empty-state"]').text()).toContain('No data');
        empty.unmount();
    });
});

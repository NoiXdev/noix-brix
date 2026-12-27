import { mount } from '@vue/test-utils';
import { nextTick } from 'vue';
import { afterEach, describe, expect, it, vi } from 'vitest';
import SunburstChart from './SunburstChart.vue';
import type { ShareNode } from './shareNode';
import { SUNBURST_ARC, SUNBURST_CENTRE } from './treemapChartClasses';

const STOCK: ShareNode = {
    id: 'stock',
    label: 'Stock',
    children: [
        {
            id: 'drivetrain',
            label: 'Drivetrain',
            children: [
                { id: 'chains', label: 'Chains', value: 620 },
                {
                    id: 'cassettes',
                    label: 'Cassettes',
                    children: [
                        { id: 'road', label: 'Road', value: 300 },
                        { id: 'gravel', label: 'Gravel', value: 240 },
                    ],
                },
            ],
        },
        {
            id: 'brakes',
            label: 'Brakes',
            children: [
                { id: 'pads', label: 'Pads', value: 420 },
                { id: 'rotors', label: 'Rotors', value: 380 },
            ],
        },
        { id: 'tools', label: 'Tools', value: 260 },
    ],
};

const draw = (props: Record<string, unknown> = {}) =>
    mount(SunburstChart, {
        props: { root: STOCK, label: 'Stock value', locale: 'en', ...props },
        attachTo: document.body,
    });

const arcsOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="sunburst-chart-arc"]');
const nameOf = (arc: { attributes: (name: string) => string | undefined }) =>
    arc.attributes('aria-label')!.split(':')[0];
const press = async (target: Element, key: string, init: KeyboardEventInit = {}) => {
    target.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
    );
    await nextTick();
    await nextTick();
};

afterEach(() => {
    document.body.innerHTML = '';
});

describe('SunburstChart', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', async () => {
        const wrapper = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        await wrapper.get('[data-slot="sunburst-chart-arcs"]').trigger('pointerdown');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        await wrapper.findAll('[data-slot="sunburst-chart-arc"]')[0]!.trigger('focus');
        expect(wrapper.find('[data-slot="sunburst-chart-focus"]').exists()).toBe(true);
        wrapper.unmount();
    });

    it('draws two rings depth first, in full series fills 2px apart', () => {
        const wrapper = draw();
        const arcs = arcsOf(wrapper);
        expect(arcs.map(nameOf)).toEqual([
            'Drivetrain',
            'Chains',
            'Cassettes',
            'Brakes',
            'Pads',
            'Rotors',
            'Tools',
        ]);
        expect(arcs.map((arc) => arc.attributes('data-depth'))).toEqual([
            '1',
            '2',
            '2',
            '1',
            '2',
            '2',
            '1',
        ]);
        expect((arcs[0]!.element as SVGElement).style.fill).toBe('var(--series-1)');
        expect((arcs[1]!.element as SVGElement).style.fill).toBe('var(--series-1)');
        expect((arcs[3]!.element as SVGElement).style.fill).toBe('var(--series-2)');
        expect(arcs[0]!.classes()).toEqual(SUNBURST_ARC.split(' '));
    });

    it('names each arc with its group, and the hole names the shown part', () => {
        const wrapper = draw();
        expect(arcsOf(wrapper)[4]!.attributes('aria-label')).toBe(
            'Pads: 420, 18.9%, 5 of 7, Brakes',
        );
        expect(arcsOf(wrapper)[0]!.attributes('aria-label')).toBe(
            'Drivetrain: 1,160, 52.3%, 1 of 7, Inside: 2',
        );
        expect(wrapper.get('[data-slot="sunburst-chart-centre-words"]').text()).toBe('Stock2,220');
        expect(wrapper.get('[data-slot="sunburst-chart-summary"]').text()).toBe(
            'Parts: 3, in all: 2,220',
        );
    });

    it('enters an arc, climbs back, and walks the rings depth first', async () => {
        const wrapper = draw();
        (arcsOf(wrapper)[0]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'ArrowRight');
        expect(document.activeElement).toBe(arcsOf(wrapper)[1]!.element);
        expect(wrapper.get('[data-slot="sunburst-chart-centre-words"]').text()).toBe(
            'Chains620 · 28%',
        );
        await press(document.activeElement!, 'ArrowDown');
        expect(document.activeElement).toBe(arcsOf(wrapper)[2]!.element);
        await press(document.activeElement!, 'ArrowLeft');
        expect(document.activeElement).toBe(arcsOf(wrapper)[0]!.element);
        await press(document.activeElement!, 'ArrowLeft');
        expect(wrapper.emitted('update:path')).toBeUndefined();
        expect(wrapper.find('[data-slot="sunburst-chart-focus"]').exists()).toBe(true);
    });

    it('goes into an outer branch, and its centre goes back up, focusing the arc it left', async () => {
        const wrapper = draw();
        (arcsOf(wrapper)[2]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'ArrowRight');
        expect(wrapper.emitted('update:path')).toEqual([[['drivetrain', 'cassettes']]]);
        expect(arcsOf(wrapper).map(nameOf)).toEqual(['Road', 'Gravel']);
        expect(document.activeElement).toBe(arcsOf(wrapper)[0]!.element);
        const centre = wrapper.get('[data-slot="sunburst-chart-centre"]');
        expect(centre.attributes('aria-label')).toBe('Go up to Drivetrain');
        expect(centre.classes()).toEqual(SUNBURST_CENTRE.split(' '));
        await centre.trigger('click');
        await nextTick();
        expect(wrapper.emitted('update:path')!.at(-1)).toEqual([['drivetrain']]);
        expect(wrapper.get('[data-slot="sunburst-chart-status"]').text()).toBe(
            'Up a level. Drivetrain',
        );
        expect(wrapper.get('[data-slot="sunburst-chart-centre"]').attributes('aria-label')).toBe(
            'Go up to Stock',
        );
        await wrapper.get('[data-slot="sunburst-chart-centre"]').trigger('click');
        await nextTick();
        expect(wrapper.find('[data-slot="sunburst-chart-centre"]').exists()).toBe(false);
        expect(document.activeElement).toBe(arcsOf(wrapper)[0]!.element);
    });

    it('presses a leaf where listened for, and goes into a branch on a click', async () => {
        const onArcPress = vi.fn();
        const wrapper = draw({ onArcPress });
        await arcsOf(wrapper)[6]!.trigger('click');
        expect(onArcPress).toHaveBeenCalledWith(STOCK.children![2], []);
        await arcsOf(wrapper)[3]!.trigger('click');
        expect(wrapper.emitted('update:path')).toEqual([[['brakes']]]);
    });

    it('drills by a click on a focused arc, focusing the new level and saying it', async () => {
        const wrapper = draw();
        (arcsOf(wrapper)[3]!.element as SVGElement).focus();
        await nextTick();
        await arcsOf(wrapper)[3]!.trigger('click');
        await nextTick();
        expect(wrapper.emitted('update:path')).toEqual([[['brakes']]]);
        expect(document.activeElement).toBe(arcsOf(wrapper)[0]!.element);
        expect(wrapper.get('[data-slot="sunburst-chart-status"]').text()).toMatch(/^Brakes\. Pads/);
    });

    it('goes nowhere on ArrowRight at a first-ring leaf, nor on a held Enter on a branch', async () => {
        const wrapper = draw({ onArcPress: vi.fn() });
        (arcsOf(wrapper)[6]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'ArrowRight');
        expect(document.activeElement).toBe(arcsOf(wrapper)[6]!.element);
        (arcsOf(wrapper)[3]!.element as SVGElement).focus();
        await nextTick();
        await press(document.activeElement!, 'Enter', { repeat: true });
        expect(wrapper.emitted('update:path')).toBeUndefined();
    });

    it("fits the hole's words to the hole", () => {
        const wrapper = draw({
            root: { ...STOCK, label: 'Workshop tools and parts' },
        });
        expect(wrapper.get('[data-slot="sunburst-chart-centre-words"] text').text()).toBe(
            'Workshop\u2026',
        );
    });

    it('lists the first ring in the legend, and every arc in the table', () => {
        const wrapper = draw();
        expect(wrapper.findAll('[data-slot="sunburst-chart-legend"] li')).toHaveLength(3);
        const rows = wrapper.findAll('tbody tr');
        expect(rows).toHaveLength(7);
        expect(rows[4]!.findAll('td').map((cell) => cell.text())).toEqual([
            'Pads',
            'Brakes',
            '420',
            '18.9%',
        ]);
    });

    it('draws the loading, error and empty states', () => {
        expect(draw({ loading: true }).text()).toContain('Loading the chart');
        expect(draw({ error: 'Not read' }).get('[role="alert"]').text()).toBe('Not read');
        expect(draw({ root: { id: 'r', label: 'R', children: [] } }).text()).toContain('No data');
    });

    it('keeps the level the parent last gave once it stops giving a path', async () => {
        const wrapper = draw({ path: ['drivetrain', 'cassettes'] });
        expect(arcsOf(wrapper).map(nameOf)).toEqual(['Road', 'Gravel']);
        await wrapper.setProps({ path: undefined });
        expect(arcsOf(wrapper).map(nameOf)).toEqual(['Road', 'Gravel']);
    });
});

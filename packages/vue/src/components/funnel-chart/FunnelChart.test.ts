import { mount } from '@vue/test-utils';
import { describe, expect, it } from 'vitest';
import FunnelChart from './FunnelChart.vue';
import {
    FUNNEL_BAR,
    FUNNEL_DROP,
    FUNNEL_NAME,
    FUNNEL_ROW,
    FUNNEL_SHARE,
    FUNNEL_VALUE,
} from './funnelClasses';
import type { FunnelStep } from './props';

const STEPS: FunnelStep[] = [
    { id: 'quoted', label: 'Quotes sent', value: 220 },
    { id: 'accepted', label: 'Accepted', value: 164 },
    { id: 'dropped', label: 'Bike dropped off', value: 151 },
    { id: 'repaired', label: 'Repaired', value: 147 },
    { id: 'paid', label: 'Paid', value: 139 },
];

const draw = (props: Record<string, unknown> = {}) =>
    mount(FunnelChart, {
        props: {
            steps: STEPS,
            label: 'From quote to paid',
            valueLabel: 'Jobs',
            locale: 'en',
            ...props,
        },
        attachTo: document.body,
    });

const stepsOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="funnel-chart-step"]');

describe('FunnelChart', () => {
    it('draws HTML rows: a bar per step, a drop band from the step before, the value and its share', () => {
        const wrapper = draw();
        expect(wrapper.find('svg').exists()).toBe(false);
        const steps = stepsOf(wrapper);
        expect(steps).toHaveLength(5);
        expect(steps[0]!.element.tagName).toBe('DIV');
        expect(steps[0]!.classes()).toEqual(FUNNEL_ROW.split(' '));
        const bars = wrapper.findAll('[data-slot="funnel-chart-bar"]');
        expect(bars).toHaveLength(5);
        expect(bars[0]!.classes()).toEqual(FUNNEL_BAR.split(' '));
        const style = (index: number) => (steps[index]!.element as HTMLElement).style;
        expect(style(0).getPropertyValue('--funnel-width')).toBe('100%');
        expect(style(1).getPropertyValue('--funnel-width')).toBe('74.55%');
        expect(style(1).getPropertyValue('--funnel-start')).toBe('12.73%');
        expect(style(0).getPropertyValue('--funnel-drop')).toBe('');
        expect(style(1).getPropertyValue('--funnel-drop')).toMatch(/^polygon\(0% 0, 100% 0, /);
        const drops = wrapper.findAll('[data-slot="funnel-chart-drop"]');
        expect(drops).toHaveLength(4);
        expect(drops[0]!.classes()).toEqual(FUNNEL_DROP.split(' '));
        const texts = (slot: string) =>
            wrapper.findAll(`[data-slot="funnel-chart-${slot}"]`).map((part) => part.text());
        expect(wrapper.findAll('[data-slot="funnel-chart-name"]')[0]!.classes()).toEqual(
            FUNNEL_NAME.split(' '),
        );
        expect(texts('name')).toEqual(STEPS.map((s) => s.label));
        expect(wrapper.findAll('[data-slot="funnel-chart-value"]')[0]!.classes()).toEqual(
            FUNNEL_VALUE.split(' '),
        );
        expect(texts('value')).toEqual(['220', '164', '151', '147', '139']);
        expect(wrapper.findAll('[data-slot="funnel-chart-share"]')[0]!.classes()).toEqual(
            FUNNEL_SHARE.split(' '),
        );
        expect(texts('share')[1]).toBe('92% of the step before');
        expect(texts('line')).toEqual(['220', '164 · 75%', '151 · 92%', '147 · 97%', '139 · 95%']);
        wrapper.unmount();
    });

    it('rounds the row share once, from the ratio', () => {
        const wrapper = draw({
            steps: [
                { id: 'a', label: 'Quotes sent', value: 10000 },
                { id: 'b', label: 'Accepted', value: 9246 },
            ],
        });
        expect(wrapper.get('[data-slot="funnel-chart-share"]').text()).toBe(
            '92% of the step before',
        );
        wrapper.unmount();
    });

    it('names each step and summarises the funnel; the table holds both shares', () => {
        const wrapper = draw();
        expect(stepsOf(wrapper)[2]!.attributes('aria-label')).toBe(
            'Bike dropped off: 151, 92% of the step before, 3 of 5',
        );
        expect(stepsOf(wrapper)[0]!.attributes('aria-label')).toBe('Quotes sent: 220, 1 of 5');
        expect(wrapper.get('[data-slot="funnel-chart-summary"]').text()).toBe('Steps: 5.');
        const head = wrapper.findAll('thead th').map((cell) => cell.text());
        expect(head).toEqual(['Step', 'Jobs', 'Of the step before', 'Of the first step']);
        const rows = wrapper
            .findAll('tbody tr')
            .map((row) => row.findAll('td').map((cell) => cell.text()));
        expect(rows[0]).toEqual(['Quotes sent', '220', '—', '100%']);
        expect(rows[2]).toEqual(['Bike dropped off', '151', '92.1%', '68.6%']);
        wrapper.unmount();
    });

    it('says in the summary that a step is larger than the one before', () => {
        const wrapper = draw({
            steps: [
                { id: 'a', label: 'Quotes sent', value: 10 },
                { id: 'b', label: 'Accepted', value: 12 },
            ],
        });
        expect(wrapper.get('[data-slot="funnel-chart-summary"]').text()).toBe(
            'Steps: 2. A step is larger than the one before.',
        );
        wrapper.unmount();
    });

    it('is one tab stop whose ArrowUp and ArrowDown move along the steps and clamp', async () => {
        const wrapper = draw();
        expect(stepsOf(wrapper).map((step) => step.attributes('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        await stepsOf(wrapper)[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="funnel-chart-steps"]');
        const status = wrapper.get('[data-slot="funnel-chart-status"]');
        await list.trigger('keydown', { key: 'ArrowRight' });
        expect(status.text()).toBe('');
        await list.trigger('keydown', { key: 'ArrowDown' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(stepsOf(wrapper)[1]!.element);
        expect(status.text()).toMatch(/^Accepted: 164/);
        await list.trigger('keydown', { key: 'End' });
        await list.trigger('keydown', { key: 'ArrowDown' });
        expect(status.text()).toMatch(/^Paid/);
        await list.trigger('keydown', { key: 'Home' });
        await list.trigger('keydown', { key: 'ArrowUp' });
        expect(status.text()).toMatch(/^Quotes sent/);
        wrapper.unmount();
    });

    it('reads the held step out under its bar, and Escape lets it go', async () => {
        const wrapper = draw();
        const list = wrapper.get('[data-slot="funnel-chart-steps"]');
        await stepsOf(wrapper)[0]!.trigger('focus');
        await list.trigger('keydown', { key: 'ArrowDown' });
        await list.trigger('keydown', { key: 'ArrowDown' });
        await stepsOf(wrapper)[2]!.trigger('focus');
        expect(wrapper.find('[data-slot="funnel-chart-focus"]').exists()).toBe(false);
        const readout = wrapper.get('[data-slot="funnel-chart-readout"]');
        expect(stepsOf(wrapper)[2]!.element.contains(readout.element)).toBe(true);
        expect(readout.attributes('aria-hidden')).toBeUndefined();
        expect(readout.text()).toBe(
            'Bike dropped offJobs151Of the step before92.1%Of the first step68.6%',
        );
        // Each figure is isolated left to right, so a signed amount and its unit keep their order.
        expect(
            wrapper
                .get('[data-slot="funnel-chart-readout"]')
                .findAll('[dir="ltr"]')
                .map((figure) => figure.text()),
        ).toHaveLength(3);
        expect(wrapper.get('[data-slot="funnel-chart-value"]').attributes('dir')).toBe('ltr');
        expect(readout.classes()).toContain('top-full');
        // Over a neighbouring row that holds the keyboard's focus at 10.
        expect(readout.classes()).toContain('z-20');
        expect(readout.classes()).not.toContain('z-10');
        await list.trigger('keydown', { key: 'Escape' });
        expect(wrapper.find('[data-slot="funnel-chart-readout"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('keeps the first Escape inside a dialog round the chart, and lets the next one go', async () => {
        const wrapper = draw();
        const heard: string[] = [];
        const listener = (event: KeyboardEvent) => heard.push(event.key);
        document.addEventListener('keydown', listener);
        await stepsOf(wrapper)[0]!.trigger('focus');
        const list = wrapper.get('[data-slot="funnel-chart-steps"]');
        await list.trigger('keydown', { key: 'ArrowDown' });
        await stepsOf(wrapper)[1]!.trigger('focus');
        heard.length = 0;
        await list.trigger('keydown', { key: 'Escape', bubbles: true });
        expect(heard).toEqual([]);
        await list.trigger('keydown', { key: 'Escape', bubbles: true });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', listener);
        wrapper.unmount();
    });

    it('presses a step once for a held Enter', async () => {
        const pressed: string[] = [];
        const wrapper = draw({ onStepPress: (step: FunnelStep) => pressed.push(step.id) });
        await stepsOf(wrapper)[1]!.trigger('focus');
        const list = wrapper.get('[data-slot="funnel-chart-steps"]');
        await list.trigger('keydown', { key: 'Enter' });
        await list.trigger('keydown', { key: 'Enter', repeat: true });
        await list.trigger('keydown', { key: 'Enter', repeat: true });
        expect(pressed).toEqual(['accepted']);
        wrapper.unmount();
    });

    it('presses a step with Enter or a click where step-press is listened for', async () => {
        const pressed: string[] = [];
        const wrapper = draw({ onStepPress: (step: FunnelStep) => pressed.push(step.id) });
        await stepsOf(wrapper)[0]!.trigger('focus');
        await wrapper.get('[data-slot="funnel-chart-steps"]').trigger('keydown', { key: 'Enter' });
        await stepsOf(wrapper)[3]!.trigger('click');
        expect(pressed).toEqual(['quoted', 'repaired']);
        wrapper.unmount();
    });

    it('is a button where step-press is listened for, and an image where it is not', () => {
        const pressable = draw({ onStepPress: () => {} });
        expect(stepsOf(pressable).map((step) => step.attributes('role'))).toEqual(
            Array(5).fill('button'),
        );
        pressable.unmount();
        const still = draw();
        expect(stepsOf(still).map((step) => step.attributes('role'))).toEqual(Array(5).fill('img'));
        still.unmount();
    });

    it('leaves Enter to the page where step-press is not listened for', async () => {
        const wrapper = draw();
        await stepsOf(wrapper)[0]!.trigger('focus');
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            cancelable: true,
            bubbles: true,
        });
        wrapper.get('[data-slot="funnel-chart-steps"]').element.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        wrapper.unmount();
    });

    it('draws the table in the chart place with table="toggle", and prints it with printTable', async () => {
        const wrapper = draw({ table: 'toggle', printTable: true });
        const table = () => wrapper.get('[data-slot="table-container"]').element;
        expect(table().className).toContain('print:not-sr-only');
        await wrapper.findAll('[data-slot="funnel-chart-head"] button')[1]!.trigger('click');
        expect(wrapper.find('[data-slot="funnel-chart-plot"]').exists()).toBe(false);
        expect(table().className).not.toContain('sr-only');
        wrapper.unmount();
    });

    it('draws its loading, error and empty states', async () => {
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="funnel-chart"]').attributes('aria-busy')).toBe('true');
        loading.unmount();
        const retried: number[] = [];
        const failed = draw({ error: 'The quotes did not load.', onRetry: () => retried.push(1) });
        await failed.get('[data-slot="funnel-chart-error"] button').trigger('click');
        expect(retried).toEqual([1]);
        failed.unmount();
        const empty = draw({ steps: [] });
        expect(empty.get('[data-slot="empty-state"]').text()).toContain('No data');
        empty.unmount();
    });
});

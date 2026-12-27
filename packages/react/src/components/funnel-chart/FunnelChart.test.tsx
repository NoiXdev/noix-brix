import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { FunnelChart } from './FunnelChart';
import type { FunnelChartProps, FunnelStep } from './FunnelChart';
import {
    FUNNEL_BAR,
    FUNNEL_DROP,
    FUNNEL_NAME,
    FUNNEL_ROW,
    FUNNEL_SHARE,
    FUNNEL_VALUE,
} from './funnelClasses';

afterEach(cleanup);

const STEPS: FunnelStep[] = [
    { id: 'quoted', label: 'Quotes sent', value: 220 },
    { id: 'accepted', label: 'Accepted', value: 164 },
    { id: 'dropped', label: 'Bike dropped off', value: 151 },
    { id: 'repaired', label: 'Repaired', value: 147 },
    { id: 'paid', label: 'Paid', value: 139 },
];

const draw = (props: Partial<FunnelChartProps> = {}): HTMLElement =>
    render(
        <FunnelChart
            steps={STEPS}
            label="From quote to paid"
            valueLabel="Jobs"
            locale="en"
            {...props}
        />,
    ).container;

const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) throw new Error(`no ${slot}`);
    return found;
};
const classesOf = (element: Element): string[] => element.getAttribute('class')!.split(' ');

describe('FunnelChart', () => {
    it('draws HTML rows: a bar per step, a drop band from the step before, the value and its share', () => {
        const root = draw();
        expect(root.querySelector('svg')).toBeNull();
        const steps = all(root, 'funnel-chart-step');
        expect(steps).toHaveLength(5);
        expect(steps[0]!.tagName).toBe('DIV');
        expect(classesOf(steps[0]!)).toEqual(FUNNEL_ROW.split(' '));
        const bars = all(root, 'funnel-chart-bar');
        expect(bars).toHaveLength(5);
        expect(classesOf(bars[0]!)).toEqual(FUNNEL_BAR.split(' '));
        const style = (index: number) => steps[index]!.style;
        expect(style(0).getPropertyValue('--funnel-width')).toBe('100%');
        expect(style(1).getPropertyValue('--funnel-width')).toBe('74.55%');
        expect(style(1).getPropertyValue('--funnel-start')).toBe('12.73%');
        expect(style(0).getPropertyValue('--funnel-drop')).toBe('');
        expect(style(1).getPropertyValue('--funnel-drop')).toMatch(/^polygon\(0% 0, 100% 0, /);
        const drops = all(root, 'funnel-chart-drop');
        expect(drops).toHaveLength(4);
        expect(classesOf(drops[0]!)).toEqual(FUNNEL_DROP.split(' '));
        const texts = (slot: string) =>
            all(root, `funnel-chart-${slot}`).map((part) => part.textContent);
        expect(classesOf(all(root, 'funnel-chart-name')[0]!)).toEqual(FUNNEL_NAME.split(' '));
        expect(texts('name')).toEqual(STEPS.map((step) => step.label));
        expect(classesOf(all(root, 'funnel-chart-value')[0]!)).toEqual(FUNNEL_VALUE.split(' '));
        expect(texts('value')).toEqual(['220', '164', '151', '147', '139']);
        expect(classesOf(all(root, 'funnel-chart-share')[0]!)).toEqual(FUNNEL_SHARE.split(' '));
        expect(texts('share')[1]).toBe('92% of the step before');
        expect(texts('line')).toEqual(['220', '164 · 75%', '151 · 92%', '147 · 97%', '139 · 95%']);
    });

    it('rounds the row share once, from the ratio', () => {
        const root = draw({
            steps: [
                { id: 'a', label: 'Quotes sent', value: 10000 },
                { id: 'b', label: 'Accepted', value: 9246 },
            ],
        });
        expect(one(root, 'funnel-chart-share').textContent).toBe('92% of the step before');
    });

    it('names each step and summarises the funnel; the table holds both shares', () => {
        const root = draw();
        expect(all(root, 'funnel-chart-step')[2]!.getAttribute('aria-label')).toBe(
            'Bike dropped off: 151, 92% of the step before, 3 of 5',
        );
        expect(one(root, 'funnel-chart-summary').textContent).toBe('Steps: 5.');
        const head = [...root.querySelectorAll('thead th')].map((cell) => cell.textContent);
        expect(head).toEqual(['Step', 'Jobs', 'Of the step before', 'Of the first step']);
        const rows = [...root.querySelectorAll('tbody tr')].map((row) =>
            [...row.querySelectorAll('td')].map((cell) => cell.textContent),
        );
        expect(rows[0]).toEqual(['Quotes sent', '220', '—', '100%']);
        expect(rows[2]).toEqual(['Bike dropped off', '151', '92.1%', '68.6%']);
    });

    it('says in the summary that a step is larger than the one before', () => {
        const root = draw({
            steps: [
                { id: 'a', label: 'Quotes sent', value: 10 },
                { id: 'b', label: 'Accepted', value: 12 },
            ],
        });
        expect(one(root, 'funnel-chart-summary').textContent).toBe(
            'Steps: 2. A step is larger than the one before.',
        );
    });

    it('is one tab stop whose ArrowUp and ArrowDown move along the steps and clamp', () => {
        const root = draw();
        const steps = all(root, 'funnel-chart-step');
        expect(steps.map((step) => step.getAttribute('tabindex'))).toEqual([
            '0',
            '-1',
            '-1',
            '-1',
            '-1',
        ]);
        act(() => steps[0]!.focus());
        const list = one(root, 'funnel-chart-steps');
        const status = one(root, 'funnel-chart-status');
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        expect(status.textContent).toBe('');
        fireEvent.keyDown(list, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(all(root, 'funnel-chart-step')[1]);
        expect(status.textContent).toMatch(/^Accepted: 164/);
        fireEvent.keyDown(list, { key: 'End' });
        fireEvent.keyDown(list, { key: 'ArrowDown' });
        expect(status.textContent).toMatch(/^Paid/);
        fireEvent.keyDown(list, { key: 'Home' });
        fireEvent.keyDown(list, { key: 'ArrowUp' });
        expect(status.textContent).toMatch(/^Quotes sent/);
    });

    it('reads the held step out under its bar, and Escape lets it go', () => {
        const root = draw();
        const list = one(root, 'funnel-chart-steps');
        act(() => all(root, 'funnel-chart-step')[0]!.focus());
        fireEvent.keyDown(list, { key: 'ArrowDown' });
        fireEvent.keyDown(list, { key: 'ArrowDown' });
        expect(root.querySelector('[data-slot="funnel-chart-focus"]')).toBeNull();
        const readout = one(root, 'funnel-chart-readout');
        expect(all(root, 'funnel-chart-step')[2]!.contains(readout)).toBe(true);
        expect(readout.textContent).toBe(
            'Bike dropped offJobs151Of the step before92.1%Of the first step68.6%',
        );
        // Each figure is isolated left to right, so a signed amount and its unit keep their order.
        expect(one(root, 'funnel-chart-readout').querySelectorAll('[dir="ltr"]')).toHaveLength(3);
        expect(one(root, 'funnel-chart-value').getAttribute('dir')).toBe('ltr');
        expect(classesOf(readout)).toContain('top-full');
        // Over a neighbouring row that holds the keyboard's focus at 10.
        expect(classesOf(readout)).toContain('z-20');
        expect(classesOf(readout)).not.toContain('z-10');
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(root.querySelector('[data-slot="funnel-chart-readout"]')).toBeNull();
    });

    it('keeps the first Escape inside a dialog round the chart, and lets the next one go', () => {
        const root = draw();
        const heard: string[] = [];
        const listen = (event: KeyboardEvent) => heard.push(event.key);
        document.addEventListener('keydown', listen);
        const list = one(root, 'funnel-chart-steps');
        act(() => all(root, 'funnel-chart-step')[0]!.focus());
        fireEvent.keyDown(list, { key: 'ArrowDown' });
        heard.length = 0;
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(heard).toEqual([]);
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', listen);
    });

    it('presses a step once for a held Enter', () => {
        const pressed: string[] = [];
        const root = draw({ onStepPress: (step) => pressed.push(step.id) });
        act(() => all(root, 'funnel-chart-step')[1]!.focus());
        const list = one(root, 'funnel-chart-steps');
        fireEvent.keyDown(list, { key: 'Enter' });
        fireEvent.keyDown(list, { key: 'Enter', repeat: true });
        fireEvent.keyDown(list, { key: 'Enter', repeat: true });
        expect(pressed).toEqual(['accepted']);
    });

    it('presses a step with Enter or a click where onStepPress is given', () => {
        const pressed: string[] = [];
        const root = draw({ onStepPress: (step) => pressed.push(step.id) });
        act(() => all(root, 'funnel-chart-step')[0]!.focus());
        fireEvent.keyDown(one(root, 'funnel-chart-steps'), { key: 'Enter' });
        fireEvent.click(all(root, 'funnel-chart-step')[3]!);
        expect(pressed).toEqual(['quoted', 'repaired']);
    });

    it('is a button with onStepPress, and an image without it', () => {
        const pressable = draw({ onStepPress: () => {} });
        expect(
            all(pressable, 'funnel-chart-step').map((step) => step.getAttribute('role')),
        ).toEqual(Array(5).fill('button'));
        const still = draw();
        expect(all(still, 'funnel-chart-step').map((step) => step.getAttribute('role'))).toEqual(
            Array(5).fill('img'),
        );
    });

    it('leaves Enter to the page without onStepPress', () => {
        const root = draw();
        act(() => all(root, 'funnel-chart-step')[0]!.focus());
        expect(fireEvent.keyDown(one(root, 'funnel-chart-steps'), { key: 'Enter' })).toBe(true);
    });

    it('draws the table in the chart place with table="toggle", and prints it with printTable', () => {
        const root = draw({ table: 'toggle', printTable: true });
        const table = () => one(root, 'table-container');
        expect(table().className).toContain('print:not-sr-only');
        fireEvent.click(one(root, 'funnel-chart-head').querySelectorAll('button')[1]!);
        expect(root.querySelector('[data-slot="funnel-chart-plot"]')).toBeNull();
        expect(table().className).not.toContain('sr-only');
    });

    it('draws its loading, error and empty states', () => {
        expect(one(draw({ loading: true }), 'funnel-chart').getAttribute('aria-busy')).toBe('true');
        cleanup();
        const retried: number[] = [];
        const failed = draw({ error: 'The quotes did not load.', onRetry: () => retried.push(1) });
        fireEvent.click(one(failed, 'funnel-chart-error').querySelector('button')!);
        expect(retried).toEqual([1]);
        cleanup();
        expect(one(draw({ steps: [] }), 'empty-state').textContent).toContain('No data');
    });
});

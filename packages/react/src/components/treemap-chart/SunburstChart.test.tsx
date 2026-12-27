import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SunburstChart } from './SunburstChart';
import type { SunburstChartProps } from './SunburstChart';
import type { ShareNode } from './shareNode';
import { SUNBURST_ARC, SUNBURST_CENTRE } from './treemapChartClasses';

afterEach(cleanup);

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

const draw = (props: Partial<SunburstChartProps> = {}): HTMLElement =>
    render(<SunburstChart root={STOCK} label="Stock value" locale="en" {...props} />).container;
const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) throw new Error(`no ${slot}`);
    return found;
};
const arcs = (root: ParentNode) => all(root, 'sunburst-chart-arc');
const names = (root: ParentNode) =>
    arcs(root).map((arc) => arc.getAttribute('aria-label')!.split(':')[0]);
const key = (key: string, init: Record<string, unknown> = {}) =>
    fireEvent.keyDown(document.activeElement!, { key, ...init });

describe('SunburstChart', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', () => {
        const root = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        fireEvent.pointerDown(one(root, 'sunburst-chart-arcs'));
        fireEvent.keyDown(document.body, { key: 'Tab' });
        act(() => all(root, 'sunburst-chart-arc')[0]!.focus());
        expect(root.querySelector('[data-slot="sunburst-chart-focus"]')).not.toBeNull();
    });

    it('draws two rings depth first, in full series fills 2px apart', () => {
        const root = draw();
        expect(names(root)).toEqual([
            'Drivetrain',
            'Chains',
            'Cassettes',
            'Brakes',
            'Pads',
            'Rotors',
            'Tools',
        ]);
        expect(arcs(root).map((arc) => arc.getAttribute('data-depth'))).toEqual([
            '1',
            '2',
            '2',
            '1',
            '2',
            '2',
            '1',
        ]);
        expect(arcs(root)[1]!.style.fill).toBe('var(--series-1)');
        expect(arcs(root)[3]!.style.fill).toBe('var(--series-2)');
        expect(arcs(root)[0]!.getAttribute('class')).toBe(SUNBURST_ARC);
    });

    it('names each arc with its group, and the hole names the shown part', () => {
        const root = draw();
        expect(arcs(root)[4]!.getAttribute('aria-label')).toBe('Pads: 420, 18.9%, 5 of 7, Brakes');
        expect(arcs(root)[0]!.getAttribute('aria-label')).toBe(
            'Drivetrain: 1,160, 52.3%, 1 of 7, Inside: 2',
        );
        expect(one(root, 'sunburst-chart-centre-words').textContent).toBe('Stock2,220');
        expect(one(root, 'sunburst-chart-summary').textContent).toBe('Parts: 3, in all: 2,220');
    });

    it('enters an arc, climbs back, and walks the rings depth first', () => {
        const onPathChange = vi.fn();
        const root = draw({ onPathChange });
        act(() => arcs(root)[0]!.focus());
        key('ArrowRight');
        expect(document.activeElement).toBe(arcs(root)[1]);
        expect(one(root, 'sunburst-chart-centre-words').textContent).toBe('Chains620 · 28%');
        key('ArrowDown');
        expect(document.activeElement).toBe(arcs(root)[2]);
        key('ArrowLeft');
        expect(document.activeElement).toBe(arcs(root)[0]);
        key('ArrowLeft');
        expect(onPathChange).not.toHaveBeenCalled();
        expect(root.querySelector('[data-slot="sunburst-chart-focus"]')).not.toBeNull();
    });

    it('goes into an outer branch, and its centre goes back up, focusing the arc it left', () => {
        const onPathChange = vi.fn();
        const root = draw({ onPathChange });
        act(() => arcs(root)[2]!.focus());
        key('ArrowRight');
        expect(onPathChange).toHaveBeenLastCalledWith(['drivetrain', 'cassettes']);
        expect(names(root)).toEqual(['Road', 'Gravel']);
        expect(document.activeElement).toBe(arcs(root)[0]);
        const centre = one(root, 'sunburst-chart-centre');
        expect(centre.getAttribute('aria-label')).toBe('Go up to Drivetrain');
        expect(centre.getAttribute('class')).toBe(SUNBURST_CENTRE);
        fireEvent.click(centre);
        expect(onPathChange).toHaveBeenLastCalledWith(['drivetrain']);
        expect(one(root, 'sunburst-chart-status').textContent).toBe('Up a level. Drivetrain');
        expect(one(root, 'sunburst-chart-centre').getAttribute('aria-label')).toBe(
            'Go up to Stock',
        );
        fireEvent.click(one(root, 'sunburst-chart-centre'));
        expect(root.querySelector('[data-slot="sunburst-chart-centre"]')).toBeNull();
        expect(document.activeElement).toBe(arcs(root)[0]);
    });

    it('presses a leaf where given, and goes into a branch on a click', () => {
        const onArcPress = vi.fn();
        const onPathChange = vi.fn();
        const root = draw({ onArcPress, onPathChange });
        fireEvent.click(arcs(root)[6]!);
        expect(onArcPress).toHaveBeenCalledWith(STOCK.children![2], []);
        fireEvent.click(arcs(root)[3]!);
        expect(onPathChange).toHaveBeenCalledWith(['brakes']);
    });

    it('drills by a click on a focused arc, focusing the new level and saying it', () => {
        const root = draw();
        act(() => arcs(root)[3]!.focus());
        fireEvent.click(arcs(root)[3]!);
        expect(names(root)).toEqual(['Pads', 'Rotors']);
        expect(document.activeElement).toBe(arcs(root)[0]);
        expect(one(root, 'sunburst-chart-status').textContent).toMatch(/^Brakes\. Pads/);
    });

    it('goes nowhere on ArrowRight at a first-ring leaf, nor on a held Enter on a branch', () => {
        const onPathChange = vi.fn();
        const root = draw({ onArcPress: vi.fn(), onPathChange });
        act(() => arcs(root)[6]!.focus());
        key('ArrowRight');
        expect(document.activeElement).toBe(arcs(root)[6]);
        act(() => arcs(root)[3]!.focus());
        key('Enter', { repeat: true });
        expect(onPathChange).not.toHaveBeenCalled();
    });

    it("fits the hole's words to the hole", () => {
        const root = draw({ root: { ...STOCK, label: 'Workshop tools and parts' } });
        expect(one(root, 'sunburst-chart-centre-words').querySelector('text')!.textContent).toBe(
            'Workshop\u2026',
        );
    });

    it('lists the first ring in the legend, and every arc in the table', () => {
        const root = draw();
        expect(root.querySelectorAll('[data-slot="sunburst-chart-legend"] li')).toHaveLength(3);
        const rows = root.querySelectorAll('tbody tr');
        expect(rows).toHaveLength(7);
        expect([...rows[4]!.querySelectorAll('td')].map((cell) => cell.textContent)).toEqual([
            'Pads',
            'Brakes',
            '420',
            '18.9%',
        ]);
    });

    it('draws the loading, error and empty states', () => {
        expect(draw({ loading: true }).textContent).toContain('Loading the chart');
        expect(draw({ error: 'Not read' }).querySelector('[role="alert"]')!.textContent).toBe(
            'Not read',
        );
        expect(draw({ root: { id: 'r', label: 'R', children: [] } }).textContent).toContain(
            'No data',
        );
    });

    it('keeps the level the parent last gave once it stops giving a path', () => {
        const props = { root: STOCK, label: 'Stock', locale: 'en' };
        const { container, rerender } = render(
            <SunburstChart {...props} path={['drivetrain', 'cassettes']} />,
        );
        expect(names(container)).toEqual(['Road', 'Gravel']);
        rerender(<SunburstChart {...props} />);
        expect(names(container)).toEqual(['Road', 'Gravel']);
    });
});

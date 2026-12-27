import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import { Histogram } from './Histogram';
import type { HistogramProps } from './Histogram';
import { HISTOGRAM_BAND, HISTOGRAM_BAR } from './distributionClasses';

afterEach(cleanup);

const BILLS = [12, 18, 22, 25, 31, 34, 38, 41, 44, 47, 52, 58, 63, 71, 88, 104];
const EDGES = [0, 25, 50, 75, 100, 125];

const draw = (props: Partial<HistogramProps> = {}): HTMLElement =>
    render(<Histogram values={BILLS} bins={EDGES} label="Bill amounts" locale="en" {...props} />)
        .container;

const all = (root: ParentNode, slot: string): HTMLElement[] => [
    ...root.querySelectorAll<HTMLElement>(`[data-slot="${slot}"]`),
];
const one = (root: ParentNode, slot: string): HTMLElement => {
    const found = root.querySelector<HTMLElement>(`[data-slot="${slot}"]`);
    if (!found) throw new Error(`no ${slot}`);
    return found;
};
const classesOf = (element: Element): string[] => element.getAttribute('class')!.split(' ');

describe('Histogram', () => {
    it('draws a --primary bar per bin and names each with its range, count and share', () => {
        const root = draw();
        const bars = all(root, 'histogram-bar');
        expect(bars).toHaveLength(5);
        expect(classesOf(bars[0]!)).toEqual(HISTOGRAM_BAR.split(' '));
        expect(all(root, 'histogram-bin')[0]!.getAttribute('aria-label')).toBe(
            '0 to 25: count 3, 18.8%, 1 of 5',
        );
        expect(one(root, 'histogram-summary').textContent).toBe('Values: 16, bins: 5');
    });

    it('formats the edges with formatBin, else formatValue, else the number and unit', () => {
        expect(all(draw({ unit: 'EUR' }), 'histogram-bin')[1]!.getAttribute('aria-label')).toMatch(
            /^25 EUR to 50 EUR/,
        );
        cleanup();
        const root = draw({ formatValue: (v) => `v${v}`, formatBin: (v) => `b${v}` });
        expect(all(root, 'histogram-bin')[1]!.getAttribute('aria-label')).toMatch(/^b25 to b50/);
    });

    it('moves along the bins, bands and reads out the held one, and rings the focused one', () => {
        const root = draw();
        act(() => all(root, 'histogram-bin')[0]!.focus());
        const group = one(root, 'histogram-bins');
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(all(root, 'histogram-bin')[1]);
        expect(one(root, 'histogram-status').textContent).toBe('25 to 50: count 7, 43.8%, 2 of 5');
        expect(classesOf(one(root, 'histogram-band'))).toEqual([
            ...HISTOGRAM_BAND.split(' '),
            'print:hidden',
        ]);
        expect(one(root, 'histogram-readout').textContent).toBe('25 to 50Count7Share43.8%');
        // Each figure is isolated left to right, so a signed amount and its unit keep their order.
        expect(one(root, 'histogram-readout').querySelectorAll('[dir="ltr"]')).toHaveLength(3);
        expect(classesOf(one(root, 'histogram-focus'))).toEqual([
            ...CHART_MARK_FOCUS.split(' '),
            'print:hidden',
        ]);
        fireEvent.keyDown(group, { key: 'Escape' });
        expect(root.querySelector('[data-slot="histogram-band"]')).toBeNull();
    });

    it('goes on with ArrowLeft on a right-to-left page, the drawing itself left to right', () => {
        const page = document.body.appendChild(document.createElement('div'));
        page.setAttribute('dir', 'rtl');
        const root = render(
            <Histogram values={BILLS} bins={3} label="Bill amounts" locale="en" />,
            {
                container: page,
            },
        ).container;
        expect(root.querySelector('svg')!.getAttribute('direction')).toBe('ltr');
        act(() => all(root, 'histogram-bin')[0]!.focus());
        const group = one(root, 'histogram-bins');
        fireEvent.keyDown(group, { key: 'ArrowLeft' });
        expect(one(root, 'histogram-status').textContent).toMatch(/2 of 3$/);
        fireEvent.keyDown(group, { key: 'ArrowRight' });
        expect(one(root, 'histogram-status').textContent).toMatch(/1 of 3$/);
        cleanup();
        page.remove();
    });

    it('draws its loading, error and empty states', () => {
        expect(one(draw({ loading: true }), 'histogram').getAttribute('aria-busy')).toBe('true');
        cleanup();
        const failed = draw({ error: 'The bills did not load.' });
        expect(one(failed, 'histogram-error').querySelector('button')).toBeNull();
        cleanup();
        expect(one(draw({ values: [] }), 'empty-state').textContent).toContain('No data');
    });
});

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { CHART_MARK_FOCUS } from '../../lib/chartReadout';
import { WaterfallChart } from './WaterfallChart';
import type { WaterfallChartProps, WaterfallStep } from './WaterfallChart';
import {
    WATERFALL_FALL,
    WATERFALL_LINK,
    WATERFALL_RISE,
    WATERFALL_TOTAL,
} from './waterfallClasses';

afterEach(cleanup);

const BILL: WaterfallStep[] = [
    { id: 'labour', label: 'Labour', value: 180 },
    { id: 'parts', label: 'Parts', value: 95 },
    { id: 'discount', label: 'Loyalty discount', value: -30 },
    { id: 'subtotal', label: 'Subtotal', value: 0, kind: 'total' },
    { id: 'deposit', label: 'Deposit paid', value: -50 },
    { id: 'due', label: 'Due on pick-up', kind: 'total' },
];

const draw = (props: Partial<WaterfallChartProps> = {}): HTMLElement =>
    render(<WaterfallChart steps={BILL} label="Bill for job 2417" locale="en" {...props} />)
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

describe('WaterfallChart', () => {
    it('draws a rise in success, a fall in destructive and a total in the foreground', () => {
        const root = draw();
        const bars = all(root, 'waterfall-chart-bar');
        expect(bars.map((bar) => bar.getAttribute('data-kind'))).toEqual([
            'rise',
            'rise',
            'fall',
            'total',
            'fall',
            'total',
        ]);
        expect(classesOf(bars[0]!)).toEqual(WATERFALL_RISE.split(' '));
        expect(classesOf(bars[2]!)).toEqual(WATERFALL_FALL.split(' '));
        expect(classesOf(bars[3]!)).toEqual(WATERFALL_TOTAL.split(' '));
        const links = all(root, 'waterfall-chart-link');
        expect(links).toHaveLength(5);
        expect(classesOf(links[0]!)).toEqual(WATERFALL_LINK.split(' '));
    });

    it('prints every change with its sign and glyph', () => {
        const root = draw();
        expect(all(root, 'waterfall-chart-value').map((value) => value.textContent)).toEqual([
            '▲ +180',
            '▲ +95',
            '▼ −30',
            '245',
            '▼ −50',
            '195',
        ]);
    });

    it('names each step, summarises the chart and holds the figures in a table', () => {
        const root = draw();
        expect(all(root, 'waterfall-chart-step')[2]!.getAttribute('aria-label')).toBe(
            'Loyalty discount: − 30, running total 245, 3 of 6',
        );
        expect(one(root, 'waterfall-chart-summary').textContent).toBe('Steps: 6, ending at 195.');
        const rows = [...root.querySelectorAll('tbody tr')].map((row) =>
            [...row.querySelectorAll('td')].map((cell) => cell.textContent),
        );
        expect(rows[3]).toEqual(['Subtotal', 'Total', '245']);
        expect(one(root, 'waterfall-chart-legend').textContent).toBe('AddsTakes offTotal');
    });

    it('is one tab stop whose ArrowLeft and ArrowRight move and clamp', () => {
        const root = draw();
        act(() => all(root, 'waterfall-chart-step')[0]!.focus());
        const list = one(root, 'waterfall-chart-steps');
        const status = one(root, 'waterfall-chart-status');
        fireEvent.keyDown(list, { key: 'ArrowDown' });
        expect(status.textContent).toBe('');
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(all(root, 'waterfall-chart-step')[1]);
        expect(status.textContent).toMatch(/^Parts: \+ 95/);
        fireEvent.keyDown(list, { key: 'End' });
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        expect(status.textContent).toMatch(/^Due on pick-up/);
        fireEvent.keyDown(list, { key: 'Home' });
        fireEvent.keyDown(list, { key: 'ArrowLeft' });
        expect(status.textContent).toMatch(/^Labour/);
    });

    it('cuts a long name on a phone row short with an ellipsis, and names it whole everywhere else', () => {
        const measure = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function () {
            return { ...measure.call(this), width: 360 } as DOMRect;
        };
        try {
            const steps = [
                { ...BILL[0]!, label: 'E-bike service with battery check' },
                ...BILL.slice(1),
            ];
            const root = draw({ steps });
            const drawn = [...root.querySelectorAll('svg text')].map(
                (text) => text.textContent ?? '',
            );
            const cut = drawn.find((text) => text.startsWith('E-bike'))!;
            expect(cut.endsWith('\u2026')).toBe(true);
            expect(cut.length).toBeLessThan('E-bike service with battery check'.length);
            expect(drawn).not.toContain('E-bike service with battery check');
            expect(all(root, 'waterfall-chart-step')[0]!.getAttribute('aria-label')).toContain(
                'E-bike service with battery check',
            );
            expect(root.querySelector('table')!.textContent).toContain(
                'E-bike service with battery check',
            );
            act(() => all(root, 'waterfall-chart-step')[0]!.focus());
            expect(one(root, 'waterfall-chart-readout').textContent).toContain(
                'E-bike service with battery check',
            );
        } finally {
            Element.prototype.getBoundingClientRect = measure;
        }
    });

    it("moves with ArrowDown along a phone's rows, as the box plot's rows do", () => {
        const measure = Element.prototype.getBoundingClientRect;
        Element.prototype.getBoundingClientRect = function () {
            return { ...measure.call(this), width: 360 } as DOMRect;
        };
        try {
            const root = draw();
            act(() => all(root, 'waterfall-chart-step')[0]!.focus());
            const list = one(root, 'waterfall-chart-steps');
            const status = one(root, 'waterfall-chart-status');
            fireEvent.keyDown(list, { key: 'ArrowRight' });
            expect(status.textContent).toBe('');
            fireEvent.keyDown(list, { key: 'ArrowDown' });
            expect(status.textContent).toMatch(/^Parts/);
            fireEvent.keyDown(list, { key: 'ArrowUp' });
            expect(status.textContent).toMatch(/^Labour/);
            // The last row's readout opens over it, from the inline start, inside the phone.
            fireEvent.keyDown(list, { key: 'End' });
            const readout = one(root, 'waterfall-chart-readout');
            expect(readout.style.left).toBe('0px');
            expect(readout.style.bottom).toMatch(/^calc\(/);
        } finally {
            Element.prototype.getBoundingClientRect = measure;
        }
    });

    it('goes on with ArrowLeft on a right-to-left page, the drawing itself left to right', () => {
        const page = document.body.appendChild(document.createElement('div'));
        page.setAttribute('dir', 'rtl');
        const root = render(<WaterfallChart steps={BILL} label="Bill for job 2417" locale="en" />, {
            container: page,
        }).container;
        expect(root.querySelector('svg')!.getAttribute('direction')).toBe('ltr');
        act(() => all(root, 'waterfall-chart-step')[0]!.focus());
        const list = one(root, 'waterfall-chart-steps');
        fireEvent.keyDown(list, { key: 'ArrowLeft' });
        expect(one(root, 'waterfall-chart-status').textContent).toMatch(/^Parts/);
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        expect(one(root, 'waterfall-chart-status').textContent).toMatch(/^Labour/);
        cleanup();
        page.remove();
    });

    it('hides the Escape that lets a step go from a dialog round it; the next one is its', () => {
        const root = draw();
        const heard: string[] = [];
        const listen = (event: KeyboardEvent) => heard.push(event.key);
        document.addEventListener('keydown', listen);
        const list = one(root, 'waterfall-chart-steps');
        act(() => all(root, 'waterfall-chart-step')[0]!.focus());
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        heard.length = 0;
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(heard).toEqual([]);
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', listen);
    });

    it('writes a negative total and tick with the minus sign', () => {
        const root = draw({
            steps: [
                { id: 'refund', label: 'Refund', value: -50 },
                { id: 'due', label: 'Due', value: 0, kind: 'total' },
            ],
        });
        const cells = [...root.querySelectorAll('tbody tr')].at(-1)!.querySelectorAll('td');
        expect(cells[cells.length - 1]!.textContent).toBe('\u221250');
        expect(root.textContent).not.toMatch(/-\d/);
    });

    it('reads the held step out, rings the focused one, and Escape lets it go', () => {
        const root = draw();
        const list = one(root, 'waterfall-chart-steps');
        act(() => all(root, 'waterfall-chart-step')[0]!.focus());
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        fireEvent.keyDown(list, { key: 'ArrowRight' });
        const ring = one(root, 'waterfall-chart-focus');
        expect(classesOf(ring)).toEqual([...CHART_MARK_FOCUS.split(' '), 'print:hidden']);
        expect(one(root, 'waterfall-chart-readout').textContent).toBe(
            'Loyalty discountChange− 30Running total245',
        );
        // Each figure is isolated left to right, so a signed amount and its unit keep their order.
        expect(one(root, 'waterfall-chart-readout').querySelectorAll('[dir="ltr"]')).toHaveLength(
            2,
        );
        fireEvent.keyDown(list, { key: 'Escape' });
        expect(root.querySelector('[data-slot="waterfall-chart-readout"]')).toBeNull();
    });

    it('leaves Enter to the page', () => {
        const root = draw();
        act(() => all(root, 'waterfall-chart-step')[0]!.focus());
        expect(fireEvent.keyDown(one(root, 'waterfall-chart-steps'), { key: 'Enter' })).toBe(true);
    });

    it('draws the table in the chart place with table="toggle", and prints it with printTable', () => {
        const root = draw({ table: 'toggle', printTable: true });
        const table = () => one(root, 'table-container');
        expect(table().className).toContain('print:not-sr-only');
        fireEvent.click(one(root, 'waterfall-chart-head').querySelectorAll('button')[1]!);
        expect(root.querySelector('[data-slot="waterfall-chart-plot"]')).toBeNull();
        expect(table().className).not.toContain('sr-only');
    });

    it('draws its loading, error and empty states', () => {
        expect(one(draw({ loading: true }), 'waterfall-chart').getAttribute('aria-busy')).toBe(
            'true',
        );
        cleanup();
        const retried: number[] = [];
        const failed = draw({ error: 'The bill did not load.', onRetry: () => retried.push(1) });
        fireEvent.click(one(failed, 'waterfall-chart-error').querySelector('button')!);
        expect(retried).toEqual([1]);
        cleanup();
        expect(one(draw({ steps: [] }), 'empty-state').textContent).toContain('No data');
    });
});

import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { createRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHART_MARK_FOCUS, READOUT } from '../../lib/chartReadout';
import { SankeyChart } from './SankeyChart';
import type { SankeyChartProps } from './SankeyChart';
import {
    SANKEY_HIT,
    SANKEY_LINK,
    SANKEY_LINK_LIT,
    SANKEY_NAME,
    SANKEY_NODE,
    SANKEY_OTHER,
    SANKEY_VALUE,
} from './sankeyChartClasses';
import type { SankeyGroup, SankeyLink, SankeyNode } from './sankeyTypes';

afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
});

const NODES: SankeyNode[] = [
    { id: 'wholesaler', label: 'Wholesaler', group: 'supply' },
    { id: 'second', label: 'Second-hand', group: 'supply' },
    { id: 'own', label: "Customer's own", group: 'supply' },
    { id: 'fitted', label: 'Fitted to a bike', group: 'bench' },
    { id: 'spares', label: 'Kept as spares', group: 'bench' },
    { id: 'billed', label: 'Billed', group: 'out' },
    { id: 'warranty', label: 'Under warranty', group: 'out' },
    { id: 'returned', label: 'Returned', group: 'out' },
];
const LINKS: SankeyLink[] = [
    { from: 'wholesaler', to: 'fitted', value: 100 },
    { from: 'wholesaler', to: 'spares', value: 20 },
    { from: 'second', to: 'fitted', value: 30 },
    { from: 'second', to: 'spares', value: 10 },
    { from: 'own', to: 'fitted', value: 20 },
    { from: 'fitted', to: 'billed', value: 128 },
    { from: 'fitted', to: 'warranty', value: 22 },
    { from: 'spares', to: 'returned', value: 30 },
];
const GROUPS: SankeyGroup[] = [
    { id: 'supply', label: 'Where parts come from' },
    { id: 'bench', label: 'On the bench' },
    { id: 'out', label: 'Where they went', role: '--warning' },
];

const draw = (props: Partial<SankeyChartProps> = {}): HTMLElement =>
    render(
        <SankeyChart
            nodes={NODES}
            links={LINKS}
            groups={GROUPS}
            label="Where the parts went"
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
const byLabel = (root: ParentNode, label: string): HTMLElement =>
    all(root, 'sankey-chart-node').find((node) =>
        node.getAttribute('aria-label')!.startsWith(`${label}:`),
    )!;

describe('SankeyChart', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', () => {
        const root = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        fireEvent.pointerDown(one(root, 'sankey-chart-marks'));
        fireEvent.keyDown(document.body, { key: 'Tab' });
        act(() => all(root, 'sankey-chart-node')[0]!.focus());
        expect(root.querySelector('[data-slot="sankey-chart-focus"]')).not.toBeNull();
    });

    it("draws a bar per node in its group's colour, and a link per flow at rest", () => {
        const root = draw();
        const nodes = all(root, 'sankey-chart-node');
        expect(nodes).toHaveLength(8);
        expect(classesOf(nodes[0]!)).toEqual(SANKEY_NODE.split(' '));
        expect(nodes.map((node) => node.style.fill)).toEqual([
            'var(--series-1)',
            'var(--series-1)',
            'var(--series-1)',
            'var(--series-2)',
            'var(--series-2)',
            'var(--warning)',
            'var(--warning)',
            'var(--warning)',
        ]);
        const links = all(root, 'sankey-chart-link');
        expect(links).toHaveLength(8);
        expect(classesOf(links[0]!)).toEqual(SANKEY_LINK.split(' '));
        expect(links[0]!.getAttribute('d')).toMatch(/^M.*C.*V.*C.*Z$/);
    });

    it('folds the groups past five into a hatched "Other" inside its ring, and says so', () => {
        const root = draw({
            groups: [],
            nodes: NODES.map(({ id, label }) => ({ id, label, group: id })),
        });
        const other = all(root, 'sankey-chart-node').filter(
            (node) => node.getAttribute('data-other') === '',
        );
        expect(other).toHaveLength(3);
        expect(other[0]!.style.fill).toMatch(/^url\(#.+-hatch\)$/);
        const id = root.querySelector('pattern')!.getAttribute('id')!;
        expect(id).toMatch(/^[\w-]+$/);
        const rings = all(root, 'sankey-chart-other-ring');
        expect(rings).toHaveLength(3);
        expect(classesOf(rings[0]!)).toEqual(SANKEY_OTHER.split(' '));
        // Its bar, its readout, the flows of its neighbours and the table say what Other holds.
        const returned = byLabel(root, 'Returned (Other)');
        // A sink names no flow out, and the name holds one colon.
        expect(returned.getAttribute('aria-label')).toBe('Returned (Other): 30 in');
        expect(byLabel(root, "Customer's own (Other)").getAttribute('aria-label')).toBe(
            "Customer's own (Other): 20 out",
        );
        fireEvent.pointerEnter(returned);
        expect(one(root, 'sankey-chart-readout').textContent).toContain('Returned (Other)');
        const cells = [...root.querySelectorAll('td')].map((cell) => cell.textContent);
        expect(cells).toContain('Returned (Other)');
        expect(cells).toContain("Customer's own (Other)");
    });

    it('draws every node in one colour when no node names a group, and hatches none', () => {
        const root = draw({ groups: [], nodes: NODES.map(({ id, label }) => ({ id, label })) });
        const fills = all(root, 'sankey-chart-node').map((node) => node.style.fill);
        expect(new Set(fills)).toEqual(new Set(['var(--series-1)']));
        expect(root.querySelector('[data-slot="sankey-chart-other-ring"]')).toBeNull();
    });

    it('lays a transparent hit area at least 24 square under each bar, for the pointer only', () => {
        const pressed: string[] = [];
        const root = draw({ onNodePress: (node) => pressed.push(node.id) });
        const hits = all(root, 'sankey-chart-hit');
        expect(hits).toHaveLength(8);
        for (const hit of hits) {
            expect(classesOf(hit)).toEqual(SANKEY_HIT.split(' '));
            expect(hit.getAttribute('aria-hidden')).toBe('true');
            expect(hit.getAttribute('tabindex')).toBeNull();
            expect(Number(hit.getAttribute('width'))).toBeGreaterThanOrEqual(24);
            expect(Number(hit.getAttribute('height'))).toBeGreaterThanOrEqual(24);
        }
        // The hits are drawn under the bars, so a bar still takes its own press.
        const bar = one(root, 'sankey-chart-node');
        expect(
            hits[0]!.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING,
        ).toBeTruthy();
        // Each bar and its ring sit straight in the marks, with no group of their own.
        expect(bar.parentElement!.getAttribute('data-slot')).toBe('sankey-chart-marks');
        const spares = all(root, 'sankey-chart-node').findIndex((node) =>
            node.getAttribute('aria-label')!.startsWith('Kept as spares:'),
        );
        fireEvent.pointerDown(one(root, 'sankey-chart-marks'));
        fireEvent.pointerEnter(hits[spares]!);
        expect(root.querySelectorAll('[data-slot="sankey-chart-link"][data-lit]')).toHaveLength(3);
        fireEvent.click(hits[spares]!);
        expect(pressed).toEqual(['spares']);
        expect(root.querySelector('[data-slot="sankey-chart-focus"]')).toBeNull();
    });

    it('focuses the bar when its hit area is pressed, drawing no ring for the pointer', () => {
        const root = draw();
        const marks = one(root, 'sankey-chart-marks');
        const nodes = all(root, 'sankey-chart-node');
        const hits = all(root, 'sankey-chart-hit');
        const spares = nodes.findIndex((node) =>
            node.getAttribute('aria-label')!.startsWith('Kept as spares:'),
        );
        fireEvent.pointerDown(marks);
        // The focus moves on the pointer going down, as on the bar, and never passes the page.
        expect(fireEvent.mouseDown(hits[spares]!)).toBe(false);
        expect(document.activeElement).toBe(nodes[spares]);
        expect(nodes[spares]!.getAttribute('tabindex')).toBe('0');
        expect(root.querySelector('[data-slot="sankey-chart-focus"]')).toBeNull();
        // A press on another bar's hit area moves the focus there, still with no ring.
        const other = spares === 0 ? 1 : 0;
        fireEvent.pointerDown(marks);
        fireEvent.mouseDown(hits[other]!);
        expect(document.activeElement).toBe(nodes[other]);
        expect(root.querySelector('[data-slot="sankey-chart-focus"]')).toBeNull();
    });

    it('drops the names that would collide in a crowded column, keeping the largest', () => {
        const root = draw({
            groups: [],
            height: 120,
            nodes: [
                { id: 'shelf', label: 'Shelf' },
                ...['Bell', 'Chain', 'Tube', 'Pump'].map((label) => ({ id: label, label })),
            ],
            links: [
                { from: 'shelf', to: 'Bell', value: 1 },
                { from: 'shelf', to: 'Chain', value: 100 },
                { from: 'shelf', to: 'Tube', value: 1 },
                { from: 'shelf', to: 'Pump', value: 1 },
            ],
        });
        const names = all(root, 'sankey-chart-name').map(
            (name) => name.querySelector('span')!.textContent,
        );
        expect(names).toContain('Chain');
        expect(names).toContain('Shelf');
        expect(names.length).toBeLessThan(5);
        expect(all(root, 'sankey-chart-node')).toHaveLength(5);
    });

    it("writes each node's name and value beside its bar, hidden from assistive technology", () => {
        const root = draw({ formatValue: (value) => `${value} parts` });
        expect(one(root, 'sankey-chart-names').getAttribute('aria-hidden')).toBe('true');
        const names = all(root, 'sankey-chart-name');
        const fitted = names.find((name) => name.textContent!.startsWith('Fitted'))!;
        const spans = [...fitted.querySelectorAll('span')];
        expect(spans.map((span) => span.textContent)).toEqual(['Fitted to a bike', '150 parts']);
        expect(classesOf(spans[0]!)).toEqual(SANKEY_NAME.split(' '));
        expect(classesOf(spans[1]!)).toEqual(SANKEY_VALUE.split(' '));
        expect(fitted.getAttribute('style')).toContain('inset-inline-start');
        const billed = names.find((name) => name.textContent!.startsWith('Billed'))!;
        expect(billed.getAttribute('style')).toContain('inset-inline-end');
    });

    it('names each node, summarises the chart, and holds the links in a table', () => {
        const root = draw({ formatValue: (value) => `${value} parts` });
        expect(byLabel(root, 'Fitted to a bike').getAttribute('aria-label')).toBe(
            'Fitted to a bike: 150 parts in, 150 parts out',
        );
        // A source names only its flow out, a sink only its flow in.
        expect(byLabel(root, 'Wholesaler').getAttribute('aria-label')).toBe(
            'Wholesaler: 120 parts out',
        );
        expect(byLabel(root, 'Billed').getAttribute('aria-label')).toBe('Billed: 128 parts in');
        const chart = one(root, 'sankey-chart');
        expect(chart.getAttribute('role')).toBe('group');
        expect(chart.getAttribute('aria-label')).toBe('Where the parts went');
        const summary = one(root, 'sankey-chart-summary');
        expect(chart.getAttribute('aria-describedby')).toBe(summary.id);
        expect(summary.textContent).toBe('Nodes: 8, links: 8');
        const table = one(root, 'table-container');
        expect(table.querySelector('caption')!.textContent).toBe('Where the parts went: the data');
        expect([...table.querySelectorAll('thead th')].map((cell) => cell.textContent)).toEqual([
            'From',
            'To',
            'Value',
        ]);
        expect(table.querySelector('tbody tr')!.textContent).toBe(
            'WholesalerFitted to a bike100 parts',
        );
    });

    it('leaves out a link that loops back, and says so in the summary', () => {
        const root = draw({ links: [...LINKS, { from: 'billed', to: 'wholesaler', value: 4 }] });
        expect(all(root, 'sankey-chart-link')).toHaveLength(8);
        expect(one(root, 'sankey-chart-summary').textContent).toBe(
            'Nodes: 8, links: 8. A link that loops back is left out',
        );
    });

    it('is one tab stop whose arrows move by column, clamp, and say the flows', () => {
        const root = draw();
        const stops = all(root, 'sankey-chart-node').filter(
            (node) => node.getAttribute('tabindex') === '0',
        );
        expect(stops).toHaveLength(1);
        // The first column starts with Second-hand: above Wholesaler, it crosses less.
        expect(stops[0]!.getAttribute('aria-label')).toMatch(/^Second-hand:/);
        act(() => stops[0]!.focus());
        const marks = one(root, 'sankey-chart-marks');
        fireEvent.keyDown(marks, { key: 'ArrowUp' });
        expect(document.activeElement).toBe(stops[0]);
        fireEvent.keyDown(marks, { key: 'ArrowDown' });
        fireEvent.keyDown(marks, { key: 'ArrowDown' });
        expect(document.activeElement).toBe(byLabel(root, "Customer's own"));
        fireEvent.keyDown(marks, { key: 'ArrowRight' });
        expect(document.activeElement).toBe(byLabel(root, 'Fitted to a bike'));
        const status = one(root, 'sankey-chart-status');
        expect(status.getAttribute('aria-live')).toBe('polite');
        expect(status.textContent).toBe(
            "Fitted to a bike: 150 in, from Second-hand 30, Wholesaler 100, Customer's own 20; " +
                '150 out, to Billed 128, Under warranty 22',
        );
        fireEvent.keyDown(marks, { key: 'Home' });
        expect(document.activeElement).toBe(byLabel(root, 'Kept as spares'));
        fireEvent.keyDown(marks, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(byLabel(root, 'Second-hand'));
    });

    it("lights the held node's links over the rest, reads it out and rings it past a gap", () => {
        const root = draw();
        const fitted = byLabel(root, 'Fitted to a bike');
        act(() => fitted.focus());
        const lit = root.querySelectorAll('[data-slot="sankey-chart-link"][data-lit]');
        expect(lit).toHaveLength(5);
        expect(classesOf(lit[0]!)).toEqual(SANKEY_LINK_LIT.split(' '));
        const links = all(root, 'sankey-chart-link');
        expect(links.slice(3).every((link) => link.getAttribute('data-lit') === '')).toBe(true);
        const readout = one(root, 'sankey-chart-readout');
        expect(classesOf(readout)).toEqual(expect.arrayContaining(READOUT.split(' ')));
        expect(readout.textContent).toContain('Fitted to a bike · 150');
        expect(readout.textContent).toContain('From Wholesaler100');
        expect(readout.textContent).toContain('To Billed128');
        const ring = one(root, 'sankey-chart-focus');
        expect(classesOf(ring)).toEqual(expect.arrayContaining(CHART_MARK_FOCUS.split(' ')));
        expect(classesOf(ring)).toContain('print:hidden');
        expect(Number(ring.getAttribute('x'))).toBe(Number(fitted.getAttribute('x')) - 2);
    });

    it('lets go with Escape, and presses with Enter only where onNodePress is given', () => {
        const pressed: SankeyNode[] = [];
        const root = draw({ onNodePress: (node) => pressed.push(node) });
        const fitted = byLabel(root, 'Fitted to a bike');
        act(() => fitted.focus());
        const marks = one(root, 'sankey-chart-marks');
        fireEvent.keyDown(marks, { key: 'Enter' });
        fireEvent.keyDown(marks, { key: 'Enter', repeat: true });
        expect(pressed.map((node) => node.id)).toEqual(['fitted']);
        fireEvent.click(fitted);
        expect(pressed).toHaveLength(2);
        fireEvent.keyDown(marks, { key: 'Escape' });
        expect(root.querySelector('[data-slot="sankey-chart-readout"]')).toBeNull();
        expect(root.querySelector('[data-slot="sankey-chart-focus"]')).not.toBeNull();
        cleanup();

        const quiet = draw();
        act(() => all(quiet, 'sankey-chart-node')[0]!.focus());
        const event = new KeyboardEvent('keydown', {
            key: 'Enter',
            cancelable: true,
            bubbles: true,
        });
        one(quiet, 'sankey-chart-marks').dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
    });

    it('hides the Escape that lets a node go from a dialog around the chart, and no other', () => {
        const root = draw();
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (!event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        const node = all(root, 'sankey-chart-node')[0]!;
        act(() => node.focus());
        fireEvent.keyDown(node, { key: 'Escape' });
        expect(heard).toEqual([]);
        expect(root.querySelector('[data-slot="sankey-chart-readout"]')).toBeNull();
        fireEvent.keyUp(node, { key: 'Escape' });
        fireEvent.keyDown(node, { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', dialog, true);
    });

    it('lights the links of a node under the pointer and draws no ring for it', () => {
        const root = draw();
        const marks = one(root, 'sankey-chart-marks');
        fireEvent.pointerDown(marks);
        fireEvent.pointerEnter(byLabel(root, 'Kept as spares'));
        expect(root.querySelectorAll('[data-slot="sankey-chart-link"][data-lit]')).toHaveLength(3);
        expect(root.querySelector('[data-slot="sankey-chart-focus"]')).toBeNull();
        fireEvent.pointerLeave(marks);
        expect(root.querySelectorAll('[data-slot="sankey-chart-link"][data-lit]')).toHaveLength(0);
    });

    it('draws the table in the chart\'s place with table="toggle"', () => {
        const root = draw({ table: 'toggle' });
        expect(classesOf(one(root, 'table-container'))).toContain('sr-only');
        const head = one(root, 'sankey-chart-head');
        const table = [...head.querySelectorAll('button')].find(
            (button) => button.textContent === 'Table',
        )!;
        fireEvent.click(table);
        expect(root.querySelector('[data-slot="sankey-chart-plot"]')).toBeNull();
        expect(one(root, 'table-container').getAttribute('class') ?? '').not.toContain('sr-only');
    });

    it('prints the table under the drawing with printTable', () => {
        const root = draw({ printTable: true });
        expect(classesOf(one(root, 'table-container'))).toEqual(
            expect.arrayContaining(['sr-only', 'print:not-sr-only']),
        );
    });

    it('drops the values on a narrow box, and draws the table as the chart under 360px', () => {
        let wide = 420;
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
            () => ({ width: wide }) as DOMRect,
        );
        const narrow = draw({ table: 'toggle' });
        expect(one(narrow, 'sankey-chart-plot').querySelector('svg')!.getAttribute('viewBox')).toBe(
            '0 0 420 280',
        );
        expect(all(narrow, 'sankey-chart-name')[0]!.querySelectorAll('span')).toHaveLength(1);
        cleanup();
        wide = 320;
        const phone = draw({ table: 'toggle' });
        expect(phone.querySelector('[data-slot="sankey-chart-plot"]')).toBeNull();
        expect(phone.querySelector('[data-slot="sankey-chart-head"]')).toBeNull();
        expect(one(phone, 'table-container').getAttribute('class') ?? '').not.toContain('sr-only');
    });

    it('draws its loading, error and empty states', () => {
        const loading = draw({ loading: true });
        expect(one(loading, 'sankey-chart').getAttribute('aria-busy')).toBe('true');
        expect(loading.querySelector('[role="status"]')!.textContent).toBe('Loading the chart');
        expect(loading.querySelector('[data-slot="sankey-chart-node"]')).toBeNull();
        cleanup();
        const retried: string[] = [];
        const failed = draw({
            error: 'The parts could not be read.',
            onRetry: () => retried.push('x'),
        });
        expect(failed.querySelector('[role="alert"]')!.textContent).toContain(
            'The parts could not be read.',
        );
        fireEvent.click(one(failed, 'sankey-chart-error').querySelector('button')!);
        expect(retried).toEqual(['x']);
        cleanup();
        const quiet = draw({ error: 'Nope' });
        expect(one(quiet, 'sankey-chart-error').querySelector('button')).toBeNull();
        cleanup();
        const empty = draw({ links: [] });
        expect(empty.textContent).toContain('No data');
        expect(one(empty, 'sankey-chart').getAttribute('aria-describedby')).toBeNull();
    });

    it('mirrors the marks right to left, and moves ArrowLeft into the next column there', () => {
        const root = render(
            <div dir="rtl">
                <SankeyChart nodes={NODES} links={LINKS} label="x" locale="en" />
            </div>,
        ).container;
        const marks = one(root, 'sankey-chart-marks');
        expect(classesOf(marks)).toContain('rtl:-scale-x-100');
        act(() => byLabel(root, "Customer's own").focus());
        vi.spyOn(window, 'getComputedStyle').mockReturnValue({
            direction: 'rtl',
        } as CSSStyleDeclaration);
        fireEvent.keyDown(marks, { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(byLabel(root, 'Fitted to a bike'));
    });

    it("hands the caller's ref the root it measures", () => {
        const ref = createRef<HTMLDivElement>();
        render(<SankeyChart ref={ref} nodes={NODES} links={LINKS} label="x" />);
        expect(ref.current?.getAttribute('data-slot')).toBe('sankey-chart');
    });
});

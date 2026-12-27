import { mount } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { CHART_MARK_FOCUS, READOUT } from '../../lib/chartReadout';
import SankeyChart from './SankeyChart.vue';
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

const draw = (props: Record<string, unknown> = {}, extra: Record<string, unknown> = {}) =>
    mount(SankeyChart, {
        props: {
            nodes: NODES,
            links: LINKS,
            groups: GROUPS,
            label: 'Where the parts went',
            locale: 'en',
            ...props,
        },
        attachTo: document.body,
        ...extra,
    });

const nodesOf = (wrapper: ReturnType<typeof draw>) =>
    wrapper.findAll('[data-slot="sankey-chart-node"]');
const byLabel = (wrapper: ReturnType<typeof draw>, label: string) =>
    nodesOf(wrapper).find((node) => node.attributes('aria-label')!.startsWith(`${label}:`))!;

afterEach(() => vi.restoreAllMocks());

describe('SankeyChart', () => {
    it('gives the ring back for a Tab in after a pointer press that left the focus outside', async () => {
        const wrapper = draw();
        // A press that moves no focus there leaves nothing stale behind it.
        await wrapper.get('[data-slot="sankey-chart-marks"]').trigger('pointerdown');
        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));
        await wrapper.findAll('[data-slot="sankey-chart-node"]')[0]!.trigger('focus');
        expect(wrapper.find('[data-slot="sankey-chart-focus"]').exists()).toBe(true);
        wrapper.unmount();
    });

    it("draws a bar per node in its group's colour, and a link per flow at rest", () => {
        const wrapper = draw();
        const nodes = nodesOf(wrapper);
        expect(nodes).toHaveLength(8);
        expect(nodes[0]!.classes()).toEqual(SANKEY_NODE.split(' '));
        expect(nodes.map((node) => (node.element as SVGElement).style.fill)).toEqual([
            'var(--series-1)',
            'var(--series-1)',
            'var(--series-1)',
            'var(--series-2)',
            'var(--series-2)',
            'var(--warning)',
            'var(--warning)',
            'var(--warning)',
        ]);
        const links = wrapper.findAll('[data-slot="sankey-chart-link"]');
        expect(links).toHaveLength(8);
        expect(links[0]!.classes()).toEqual(SANKEY_LINK.split(' '));
        expect(links[0]!.attributes('d')).toMatch(/^M.*C.*V.*C.*Z$/);
        wrapper.unmount();
    });

    it('folds the groups past five into a hatched "Other" inside its ring, and says so', async () => {
        const wrapper = draw({
            groups: [],
            nodes: NODES.map(({ id, label }) => ({ id, label, group: id })),
        });
        const other = nodesOf(wrapper).filter((node) => node.attributes('data-other') === '');
        expect(other).toHaveLength(3);
        expect((other[0]!.element as SVGElement).style.fill).toMatch(/^url\(#.+-hatch\)$/);
        const rings = wrapper.findAll('[data-slot="sankey-chart-other-ring"]');
        expect(rings).toHaveLength(3);
        expect(rings[0]!.classes()).toEqual(SANKEY_OTHER.split(' '));
        // Its bar, its readout, the flows of its neighbours and the table say what Other holds.
        const returned = byLabel(wrapper, 'Returned (Other)');
        // A sink names no flow out, and the name holds one colon.
        expect(returned.attributes('aria-label')).toBe('Returned (Other): 30 in');
        expect(byLabel(wrapper, "Customer's own (Other)").attributes('aria-label')).toBe(
            "Customer's own (Other): 20 out",
        );
        await returned.trigger('pointerenter');
        expect(wrapper.get('[data-slot="sankey-chart-readout"]').text()).toContain(
            'Returned (Other)',
        );
        const cells = wrapper.findAll('td').map((cell) => cell.text());
        expect(cells).toContain('Returned (Other)');
        expect(cells).toContain("Customer's own (Other)");
        wrapper.unmount();
    });

    it('draws every node in one colour when no node names a group, and hatches none', () => {
        const wrapper = draw({ groups: [], nodes: NODES.map(({ id, label }) => ({ id, label })) });
        const fills = nodesOf(wrapper).map((node) => (node.element as SVGElement).style.fill);
        expect(new Set(fills)).toEqual(new Set(['var(--series-1)']));
        expect(wrapper.find('[data-slot="sankey-chart-other-ring"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('lays a transparent hit area at least 24 square under each bar, for the pointer only', async () => {
        const pressed: string[] = [];
        const wrapper = draw({ onNodePress: (node: SankeyNode) => pressed.push(node.id) });
        const hits = wrapper.findAll('[data-slot="sankey-chart-hit"]');
        expect(hits).toHaveLength(8);
        for (const hit of hits) {
            expect(hit.classes()).toEqual(SANKEY_HIT.split(' '));
            expect(hit.attributes('aria-hidden')).toBe('true');
            expect(hit.attributes('tabindex')).toBeUndefined();
            expect(Number(hit.attributes('width'))).toBeGreaterThanOrEqual(24);
            expect(Number(hit.attributes('height'))).toBeGreaterThanOrEqual(24);
        }
        // The hits are drawn under the bars, so a bar still takes its own press.
        const marks = wrapper.get('[data-slot="sankey-chart-marks"]').element;
        const first = marks.querySelector('[data-slot="sankey-chart-hit"]')!;
        const bar = marks.querySelector('[data-slot="sankey-chart-node"]')!;
        expect(first.compareDocumentPosition(bar) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        // Each bar and its ring sit straight in the marks, with no group of their own.
        expect(bar.parentElement!.getAttribute('data-slot')).toBe('sankey-chart-marks');
        const spares = nodesOf(wrapper).findIndex((node) =>
            node.attributes('aria-label')!.startsWith('Kept as spares:'),
        );
        await marks.dispatchEvent(new Event('pointerdown'));
        await hits[spares]!.trigger('pointerenter');
        expect(wrapper.findAll('[data-slot="sankey-chart-link"][data-lit]')).toHaveLength(3);
        await hits[spares]!.trigger('click');
        expect(pressed).toEqual(['spares']);
        expect(wrapper.find('[data-slot="sankey-chart-focus"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('focuses the bar when its hit area is pressed, drawing no ring for the pointer', async () => {
        const wrapper = draw();
        const marks = wrapper.get('[data-slot="sankey-chart-marks"]').element;
        const nodes = nodesOf(wrapper);
        const hits = wrapper.findAll('[data-slot="sankey-chart-hit"]');
        const spares = nodes.findIndex((node) =>
            node.attributes('aria-label')!.startsWith('Kept as spares:'),
        );
        marks.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
        hits[spares]!.element.dispatchEvent(down);
        await nextTick();
        // The focus moves on the pointer going down, as on the bar, and never passes the page.
        expect(down.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(nodes[spares]!.element);
        expect(nodes[spares]!.attributes('tabindex')).toBe('0');
        expect(wrapper.find('[data-slot="sankey-chart-focus"]').exists()).toBe(false);
        // A press on another bar's hit area moves the focus there, still with no ring.
        const other = spares === 0 ? 1 : 0;
        marks.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        hits[other]!.element.dispatchEvent(
            new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
        );
        await nextTick();
        expect(document.activeElement).toBe(nodes[other]!.element);
        expect(wrapper.find('[data-slot="sankey-chart-focus"]').exists()).toBe(false);
        wrapper.unmount();
    });

    it('drops the names that would collide in a crowded column, keeping the largest', () => {
        const wrapper = draw({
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
        const names = wrapper
            .findAll('[data-slot="sankey-chart-name"]')
            .map((name) => name.findAll('span')[0]!.text());
        expect(names).toContain('Chain');
        expect(names).toContain('Shelf');
        expect(names.length).toBeLessThan(5);
        // A dropped name is still the bar's name.
        expect(nodesOf(wrapper)).toHaveLength(5);
        wrapper.unmount();
    });

    it("writes each node's name and value beside its bar, hidden from assistive technology", () => {
        const wrapper = draw({ formatValue: (value: number) => `${value} parts` });
        const names = wrapper.get('[data-slot="sankey-chart-names"]');
        expect(names.attributes('aria-hidden')).toBe('true');
        const fitted = names
            .findAll('[data-slot="sankey-chart-name"]')
            .find((name) => name.text().startsWith('Fitted'))!;
        expect(fitted.findAll('span').map((span) => span.text())).toEqual([
            'Fitted to a bike',
            '150 parts',
        ]);
        expect(fitted.findAll('span')[0]!.classes()).toEqual(SANKEY_NAME.split(' '));
        expect(fitted.findAll('span')[1]!.classes()).toEqual(SANKEY_VALUE.split(' '));
        expect(fitted.attributes('style')).toContain('inset-inline-start');
        const billed = names
            .findAll('[data-slot="sankey-chart-name"]')
            .find((name) => name.text().startsWith('Billed'))!;
        expect(billed.attributes('style')).toContain('inset-inline-end');
        wrapper.unmount();
    });

    it('names each node, summarises the chart, and holds the links in a table', () => {
        const wrapper = draw({ formatValue: (value: number) => `${value} parts` });
        expect(byLabel(wrapper, 'Fitted to a bike').attributes('aria-label')).toBe(
            'Fitted to a bike: 150 parts in, 150 parts out',
        );
        // A source names only its flow out, a sink only its flow in.
        expect(byLabel(wrapper, 'Wholesaler').attributes('aria-label')).toBe(
            'Wholesaler: 120 parts out',
        );
        expect(byLabel(wrapper, 'Billed').attributes('aria-label')).toBe('Billed: 128 parts in');
        const root = wrapper.get('[data-slot="sankey-chart"]');
        expect(root.attributes('role')).toBe('group');
        expect(root.attributes('aria-label')).toBe('Where the parts went');
        const summary = wrapper.get('[data-slot="sankey-chart-summary"]');
        expect(root.attributes('aria-describedby')).toBe(summary.attributes('id'));
        expect(summary.text()).toBe('Nodes: 8, links: 8');
        const table = wrapper.get('[data-slot="table-container"]');
        expect(table.get('caption').text()).toBe('Where the parts went: the data');
        expect(table.findAll('thead th').map((cell) => cell.text())).toEqual([
            'From',
            'To',
            'Value',
        ]);
        expect(table.findAll('tbody tr')[0]!.text()).toBe('WholesalerFitted to a bike100 parts');
        wrapper.unmount();
    });

    it('leaves out a link that loops back, and says so in the summary', () => {
        const wrapper = draw({ links: [...LINKS, { from: 'billed', to: 'wholesaler', value: 4 }] });
        expect(wrapper.findAll('[data-slot="sankey-chart-link"]')).toHaveLength(8);
        expect(wrapper.get('[data-slot="sankey-chart-summary"]').text()).toBe(
            'Nodes: 8, links: 8. A link that loops back is left out',
        );
        wrapper.unmount();
    });

    it('is one tab stop whose arrows move by column, clamp, and say the flows', async () => {
        const wrapper = draw();
        const stops = nodesOf(wrapper).filter((node) => node.attributes('tabindex') === '0');
        expect(stops).toHaveLength(1);
        // The first column starts with Second-hand: above Wholesaler, it crosses less.
        expect(stops[0]!.attributes('aria-label')).toMatch(/^Second-hand:/);
        (stops[0]!.element as SVGElement).focus();
        await stops[0]!.trigger('focus');
        const marks = wrapper.get('[data-slot="sankey-chart-marks"]');
        await marks.trigger('keydown', { key: 'ArrowUp' });
        expect(document.activeElement).toBe(stops[0]!.element);
        await marks.trigger('keydown', { key: 'ArrowDown' });
        await marks.trigger('keydown', { key: 'ArrowDown' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(byLabel(wrapper, "Customer's own").element);
        await marks.trigger('keydown', { key: 'ArrowRight' });
        await wrapper.vm.$nextTick();
        const fitted = byLabel(wrapper, 'Fitted to a bike');
        expect(document.activeElement).toBe(fitted.element);
        const status = wrapper.get('[data-slot="sankey-chart-status"]');
        expect(status.attributes('aria-live')).toBe('polite');
        expect(status.text()).toBe(
            "Fitted to a bike: 150 in, from Second-hand 30, Wholesaler 100, Customer's own 20; " +
                '150 out, to Billed 128, Under warranty 22',
        );
        await marks.trigger('keydown', { key: 'Home' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(byLabel(wrapper, 'Kept as spares').element);
        await marks.trigger('keydown', { key: 'ArrowLeft' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(byLabel(wrapper, 'Second-hand').element);
        wrapper.unmount();
    });

    it("lights the held node's links over the rest, reads it out and rings it past a gap", async () => {
        const wrapper = draw();
        const fitted = byLabel(wrapper, 'Fitted to a bike');
        (fitted.element as SVGElement).focus();
        await fitted.trigger('focus');
        const lit = wrapper.findAll('[data-slot="sankey-chart-link"][data-lit]');
        expect(lit).toHaveLength(5);
        expect(lit[0]!.classes()).toEqual(SANKEY_LINK_LIT.split(' '));
        const links = wrapper.findAll('[data-slot="sankey-chart-link"]');
        expect(links.slice(3).every((link) => link.attributes('data-lit') === '')).toBe(true);
        const readout = wrapper.get('[data-slot="sankey-chart-readout"]');
        expect(readout.classes()).toEqual(expect.arrayContaining(READOUT.split(' ')));
        expect(readout.text()).toContain('Fitted to a bike · 150');
        expect(readout.text()).toContain('From Wholesaler100');
        expect(readout.text()).toContain('To Billed128');
        const ring = wrapper.get('[data-slot="sankey-chart-focus"]');
        expect(ring.classes()).toEqual(expect.arrayContaining(CHART_MARK_FOCUS.split(' ')));
        expect(ring.classes()).toContain('print:hidden');
        expect(Number(ring.attributes('x'))).toBe(Number(fitted.attributes('x')) - 2);
        wrapper.unmount();
    });

    it('lets go with Escape, and presses with Enter only where node-press is listened for', async () => {
        const pressed: SankeyNode[] = [];
        const wrapper = draw({ onNodePress: (node: SankeyNode) => pressed.push(node) });
        const fitted = byLabel(wrapper, 'Fitted to a bike');
        (fitted.element as SVGElement).focus();
        await fitted.trigger('focus');
        const marks = wrapper.get('[data-slot="sankey-chart-marks"]');
        await marks.trigger('keydown', { key: 'Enter' });
        await marks.trigger('keydown', { key: 'Enter', repeat: true });
        expect(pressed.map((node) => node.id)).toEqual(['fitted']);
        await fitted.trigger('click');
        expect(pressed).toHaveLength(2);
        await marks.trigger('keydown', { key: 'Escape' });
        expect(wrapper.find('[data-slot="sankey-chart-readout"]').exists()).toBe(false);
        expect(wrapper.find('[data-slot="sankey-chart-focus"]').exists()).toBe(true);
        wrapper.unmount();

        const quiet = draw();
        const node = nodesOf(quiet)[0]!;
        (node.element as SVGElement).focus();
        await node.trigger('focus');
        const event = new KeyboardEvent('keydown', { key: 'Enter', cancelable: true });
        quiet.get('[data-slot="sankey-chart-marks"]').element.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        quiet.unmount();
    });

    it('hides the Escape that lets a node go from a dialog around the chart, and no other', async () => {
        const wrapper = draw();
        const heard: string[] = [];
        const dialog = (event: KeyboardEvent) => {
            if (!event.defaultPrevented) heard.push(event.key);
        };
        document.addEventListener('keydown', dialog, true);
        const node = nodesOf(wrapper)[0]!;
        (node.element as SVGElement).focus();
        await node.trigger('focus');
        await node.trigger('keydown', { key: 'Escape' });
        expect(heard).toEqual([]);
        expect(wrapper.find('[data-slot="sankey-chart-readout"]').exists()).toBe(false);
        await node.trigger('keyup', { key: 'Escape' });
        await node.trigger('keydown', { key: 'Escape' });
        expect(heard).toEqual(['Escape']);
        document.removeEventListener('keydown', dialog, true);
        wrapper.unmount();
    });

    it('lights the links of a node under the pointer and draws no ring for it', async () => {
        const wrapper = draw();
        const marks = wrapper.get('[data-slot="sankey-chart-marks"]');
        await marks.trigger('pointerdown');
        await byLabel(wrapper, 'Kept as spares').trigger('pointerenter');
        expect(wrapper.findAll('[data-slot="sankey-chart-link"][data-lit]')).toHaveLength(3);
        expect(wrapper.find('[data-slot="sankey-chart-focus"]').exists()).toBe(false);
        await marks.trigger('pointerleave');
        expect(wrapper.findAll('[data-slot="sankey-chart-link"][data-lit]')).toHaveLength(0);
        wrapper.unmount();
    });

    it('draws the table in the chart\'s place with table="toggle"', async () => {
        const wrapper = draw({ table: 'toggle' });
        const head = wrapper.get('[data-slot="sankey-chart-head"]');
        expect(wrapper.get('[data-slot="table-container"]').classes()).toContain('sr-only');
        const table = head.findAll('button').find((button) => button.text() === 'Table')!;
        await table.trigger('click');
        expect(wrapper.find('[data-slot="sankey-chart-plot"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="table-container"]').classes()).not.toContain('sr-only');
        wrapper.unmount();
    });

    it('prints the table under the drawing with printTable', () => {
        const wrapper = draw({ printTable: true });
        expect(wrapper.get('[data-slot="table-container"]').classes()).toEqual(
            expect.arrayContaining(['sr-only', 'print:not-sr-only']),
        );
        wrapper.unmount();
    });

    it('drops the values on a narrow box, and draws the table as the chart under 360px', async () => {
        let wide = 420;
        vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
            () => ({ width: wide }) as DOMRect,
        );
        const narrow = draw({ table: 'toggle' });
        await narrow.vm.$nextTick();
        expect(narrow.get('[data-slot="sankey-chart-plot"] svg').attributes('viewBox')).toBe(
            '0 0 420 280',
        );
        const name = narrow.findAll('[data-slot="sankey-chart-name"]')[0]!;
        expect(name.findAll('span')).toHaveLength(1);
        narrow.unmount();
        wide = 320;
        const phone = draw({ table: 'toggle' });
        await phone.vm.$nextTick();
        expect(phone.find('[data-slot="sankey-chart-plot"]').exists()).toBe(false);
        expect(phone.find('[data-slot="sankey-chart-head"]').exists()).toBe(false);
        expect(phone.get('[data-slot="table-container"]').classes()).not.toContain('sr-only');
        phone.unmount();
    });

    it('draws its loading, error and empty states', async () => {
        const loading = draw({ loading: true });
        expect(loading.get('[data-slot="sankey-chart"]').attributes('aria-busy')).toBe('true');
        expect(loading.get('[role="status"]').text()).toBe('Loading the chart');
        expect(loading.find('[data-slot="sankey-chart-node"]').exists()).toBe(false);
        loading.unmount();
        const retried: string[] = [];
        const failed = draw({
            error: 'The parts could not be read.',
            onRetry: () => retried.push('x'),
        });
        expect(failed.get('[role="alert"]').text()).toContain('The parts could not be read.');
        await failed.get('[data-slot="sankey-chart-error"] button').trigger('click');
        expect(retried).toEqual(['x']);
        failed.unmount();
        const quiet = draw({ error: 'Nope' });
        expect(quiet.find('[data-slot="sankey-chart-error"] button').exists()).toBe(false);
        quiet.unmount();
        const empty = draw({ links: [] });
        expect(empty.text()).toContain('No data');
        expect(
            empty.get('[data-slot="sankey-chart"]').attributes('aria-describedby'),
        ).toBeUndefined();
        empty.unmount();
    });

    it('mirrors the marks right to left, and moves ArrowLeft into the next column there', async () => {
        const wrapper = mount(
            {
                render: () =>
                    h('div', { dir: 'rtl' }, [
                        h(SankeyChart, { nodes: NODES, links: LINKS, label: 'x', locale: 'en' }),
                    ]),
            },
            { attachTo: document.body },
        );
        const marks = wrapper.get('[data-slot="sankey-chart-marks"]');
        expect(marks.classes()).toContain('rtl:-scale-x-100');
        const own = byLabel(wrapper as never, "Customer's own");
        (own.element as SVGElement).focus();
        await own.trigger('focus');
        const style = vi
            .spyOn(window, 'getComputedStyle')
            .mockReturnValue({ direction: 'rtl' } as CSSStyleDeclaration);
        await marks.trigger('keydown', { key: 'ArrowLeft' });
        await wrapper.vm.$nextTick();
        expect(document.activeElement).toBe(byLabel(wrapper as never, 'Fitted to a bike').element);
        style.mockRestore();
        wrapper.unmount();
    });
});

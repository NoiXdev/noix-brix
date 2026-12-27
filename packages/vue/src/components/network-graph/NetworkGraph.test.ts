import type { GraphDocument } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h, nextTick } from 'vue';
import { LEGEND_BUTTON } from '../../lib/chartReadout';
import * as T from '../tree-diagram/treeDiagramClasses';
import NetworkGraph from './NetworkGraph.vue';
import * as C from './networkGraphClasses';

// The workshop's parts map, as the stage 25 page draws it, with every position stored.
const PARTS: GraphDocument = {
    version: 1,
    nodes: [
        { key: 'road', label: 'Road bike', group: 'Bikes' },
        { key: 'tube', label: 'Inner tube', group: 'Wheels' },
        { key: 'gravel', label: 'Gravel bike', group: 'Bikes' },
        { key: 'pads', label: 'Disc brake pads', group: 'Brakes' },
        { key: 'ebike', label: 'E-bike', group: 'Bikes' },
        { key: 'motor', label: 'Hub motor', group: 'Drive' },
        { key: 'bell', label: 'Bell' },
    ],
    edges: [
        { key: 'e1', from: 'road', to: 'tube', label: 'fits' },
        { key: 'e2', from: 'gravel', to: 'tube' },
        { key: 'e3', from: 'gravel', to: 'pads' },
        { key: 'e4', from: 'ebike', to: 'pads', directed: true },
        { key: 'e5', from: 'ebike', to: 'tube', weight: 4 },
    ],
    positions: {
        road: { x: 100, y: 100 },
        tube: { x: 400, y: 100 },
        gravel: { x: 400, y: 300 },
        pads: { x: 700, y: 300 },
        ebike: { x: 700, y: 100 },
        motor: { x: 1000, y: 100 },
        bell: { x: 100, y: 300 },
    },
};

// A counting stand-in that still lays out: it says how often the family runs the layout.
const layouts = vi.hoisted(() => ({ calls: 0 }));
vi.mock('@noix-dev/brix-core', async (original) => {
    const core = await original<typeof import('@noix-dev/brix-core')>();
    return {
        ...core,
        graphCentres: (...args: Parameters<typeof core.graphCentres>) => {
            layouts.calls++;
            return core.graphCentres(...args);
        },
    };
});

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

function mountGraph(props: Record<string, unknown> = {}, slots = {}) {
    const wrapper = mount(NetworkGraph, {
        attachTo: document.body,
        props: { modelValue: PARTS, label: 'Parts map', ...props },
        slots,
    });
    mounted.push(wrapper);
    return wrapper;
}
const node = (wrapper: VueWrapper, key: string) =>
    wrapper.get<HTMLElement>(`[data-graph-key="${key}"]`);
const shown = (wrapper: VueWrapper) =>
    wrapper
        .findAll('[data-slot="network-graph-node"]')
        .map((el) => el.attributes('data-graph-key'));
async function press(wrapper: VueWrapper, key: string, init: KeyboardEventInit) {
    const el = node(wrapper, key).element;
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
    await flushPromises();
}
const focusedKey = () => (document.activeElement as HTMLElement | null)?.dataset.graphKey;

describe('NetworkGraph', () => {
    it('draws a named group of node buttons, each named with its group and its links', () => {
        const wrapper = mountGraph();
        const canvas = wrapper.get('[data-slot="network-graph-canvas"]');
        expect(canvas.attributes('role')).toBe('group');
        expect(canvas.attributes('aria-label')).toBe('Parts map');
        const summary = document.getElementById(canvas.attributes('aria-describedby')!);
        expect(summary?.textContent).toBe('Nodes: 7, links: 5');
        expect(shown(wrapper)).toEqual([
            'road',
            'tube',
            'gravel',
            'pads',
            'ebike',
            'motor',
            'bell',
        ]);
        expect(node(wrapper, 'tube').attributes('aria-label')).toBe(
            'Inner tube, Wheels, links: 3, to Road bike, Gravel bike, E-bike',
        );
        expect(node(wrapper, 'bell').attributes('aria-label')).toBe('Bell, links: 0');
        expect(node(wrapper, 'road').attributes('role')).toBe('button');
        expect(node(wrapper, 'road').attributes('aria-pressed')).toBe('false');
    });

    it("draws stage 23's pill, its group's dot and every link from core's layout", () => {
        const wrapper = mountGraph({ fit: false });
        const road = node(wrapper, 'road');
        expect(road.classes()).toEqual(expect.arrayContaining(T.TREE_DIAGRAM_PILL.split(' ')));
        expect(road.element.style.left).toBe('24px');
        expect(road.element.style.width).toBe('150px');
        const dot = road.get('[data-slot="network-graph-dot"]');
        expect(dot.attributes('style')).toContain('var(--series-1)');
        expect(
            node(wrapper, 'motor').get('[data-slot="network-graph-dot"]').attributes('style'),
        ).toContain('var(--series-4)');
        expect(node(wrapper, 'bell').find('[data-slot="network-graph-dot"]').exists()).toBe(false);
        const links = wrapper.findAll('[data-slot="network-graph-link"]');
        expect(links).toHaveLength(5);
        expect(links[0]!.classes()).toEqual(C.NETWORK_LINK.split(' '));
        expect(links[4]!.attributes('stroke-width')).toBe('4');
        expect(wrapper.findAll(`path.${C.NETWORK_ARROW}`)).toHaveLength(1);
        const label = wrapper.get('[data-slot="network-graph-link-label"]');
        expect(label.text()).toBe('fits');
        expect(label.get('rect').classes()).toContain('fill-background');
    });

    it('takes a sixth group as Other, the hollow dot', () => {
        const nodes = ['A', 'B', 'C', 'D', 'E', 'F'].map((group, i) => ({
            key: `n${i}`,
            label: `Part ${group}`,
            group,
        }));
        const wrapper = mountGraph({ modelValue: { version: 1, nodes, edges: [] } });
        const dot = node(wrapper, 'n5').get('[data-slot="network-graph-dot"]');
        expect(dot.attributes('style')).toBeUndefined();
        expect(dot.classes()).toContain('bg-transparent');
    });

    it('keeps one tab stop and moves to the nearest node within 45 degrees, clamping', async () => {
        const wrapper = mountGraph();
        const stops = wrapper
            .findAll('[data-slot="network-graph-node"]')
            .filter((el) => el.attributes('tabindex') === '0');
        expect(stops.map((el) => el.attributes('data-graph-key'))).toEqual(['road']);
        await press(wrapper, 'road', { key: 'ArrowRight' });
        expect(focusedKey()).toBe('tube');
        await press(wrapper, 'tube', { key: 'ArrowDown' });
        expect(focusedKey()).toBe('gravel');
        await press(wrapper, 'gravel', { key: 'ArrowDown' });
        // Nothing lies below: the arrow clamps.
        expect(focusedKey()).toBe('gravel');
        expect(node(wrapper, 'gravel').attributes('tabindex')).toBe('0');
        await press(wrapper, 'gravel', { key: 'End' });
        expect(focusedKey()).toBe('pads');
        await press(wrapper, 'pads', { key: 'Home' });
        expect(focusedKey()).toBe('road');
    });

    it('leaves an arrow with a modifier to the browser', async () => {
        const wrapper = mountGraph();
        const el = node(wrapper, 'road').element;
        el.focus();
        const event = new KeyboardEvent('keydown', {
            key: 'ArrowRight',
            altKey: true,
            bubbles: true,
            cancelable: true,
        });
        el.dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
        expect(focusedKey()).toBe('road');
    });

    it('walks type-ahead over the names', async () => {
        const wrapper = mountGraph();
        await press(wrapper, 'road', { key: 'h' });
        expect(focusedKey()).toBe('motor');
    });

    it('takes a minus and a space into a running prefix rather than zooming or selecting', async () => {
        // Names that a dropped minus or space would reach instead: "eb" and "innert".
        const near: GraphDocument = {
            ...PARTS,
            nodes: [
                ...PARTS.nodes,
                { key: 'ebony', label: 'Ebony bell' },
                { key: 'patch', label: 'Innertube patch' },
            ],
        };
        const typeOn = async (wrapper: VueWrapper, keys: string[]) => {
            for (const key of keys) await press(wrapper, focusedKey() ?? 'road', { key });
        };
        const wrapper = mountGraph({ modelValue: near, fit: false });
        const width = node(wrapper, 'road').element.style.width;
        node(wrapper, 'road').element.focus();
        await typeOn(wrapper, ['e', '-', 'b']);
        expect(focusedKey()).toBe('ebike');
        expect(node(wrapper, 'road').element.style.width).toBe(width);
        const typed = mountGraph({ modelValue: near, fit: false });
        node(typed, 'road').element.focus();
        await typeOn(typed, ['i', 'n', 'n', 'e', 'r', ' ', 't']);
        expect(focusedKey()).toBe('tube');
        expect(typed.emitted('update:selected')).toBeUndefined();
    });

    it('says a path given at mount, and a new document with the same path, not at all', async () => {
        const wrapper = mountGraph({ path: ['road', 'pads'] });
        await flushPromises();
        const live = wrapper.get('[data-slot="network-graph-live"]');
        expect(live.text()).toBe('');
        await wrapper.setProps({ modelValue: { ...PARTS } });
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(live.text()).toBe('');
    });

    it('selects with Enter or a press and calls node-press once however long it is held', async () => {
        const wrapper = mountGraph();
        await press(wrapper, 'tube', { key: 'Enter' });
        await press(wrapper, 'tube', { key: 'Enter', repeat: true });
        expect(wrapper.emitted('update:selected')).toEqual([[['tube']]]);
        expect(wrapper.emitted('node-press')).toHaveLength(1);
        expect(node(wrapper, 'tube').attributes('aria-pressed')).toBe('true');
        expect(node(wrapper, 'tube').classes()).toContain('ring-primary');
        await node(wrapper, 'pads').trigger('click');
        expect(wrapper.emitted('update:selected')!.at(-1)).toEqual([['pads']]);
    });

    it('toggles under multiple and selects nothing under none', async () => {
        const multiple = mountGraph({ selection: 'multiple' });
        await press(multiple, 'tube', { key: ' ' });
        await press(multiple, 'pads', { key: ' ' });
        await press(multiple, 'tube', { key: ' ' });
        expect(multiple.emitted('update:selected')!.at(-1)).toEqual([['pads']]);
        const none = mountGraph({ selection: 'none' });
        await press(none, 'tube', { key: 'Enter' });
        expect(none.emitted('update:selected')).toBeUndefined();
        expect(none.emitted('node-press')).toHaveLength(1);
        expect(node(none, 'tube').attributes('aria-pressed')).toBeUndefined();
    });

    it('draws a path with its nodes ringed and its ends badged, and says its steps', async () => {
        const wrapper = mountGraph({ path: ['road', 'pads'] });
        await flushPromises();
        expect(
            wrapper
                .findAll('[data-slot="network-graph-path"]')
                .map((el) => el.attributes('data-edge')),
        ).toEqual(['e1', 'e2', 'e3']);
        expect(node(wrapper, 'road').get('[data-slot="network-graph-from"]').text()).toBe('From');
        expect(node(wrapper, 'pads').get('[data-slot="network-graph-to"]').text()).toBe('To');
        expect(node(wrapper, 'gravel').attributes('data-path')).toBe('');
        await wrapper.setProps({ path: ['road', 'motor'] });
        await flushPromises();
        expect(wrapper.get('[data-slot="network-graph-live"]').text()).toBe(
            'No path from Road bike to Hub motor',
        );
        expect(wrapper.find('[data-slot="network-graph-path"]').exists()).toBe(false);
    });

    it('takes the lightest path by weight', async () => {
        const wrapper = mountGraph({ path: ['ebike', 'tube'], pathBy: 'weight' });
        await flushPromises();
        expect(
            wrapper
                .findAll('[data-slot="network-graph-path"]')
                .map((el) => el.attributes('data-edge')),
        ).toEqual(['e2', 'e3', 'e4']);
    });

    it('asks for the other end from the menu, Enter choosing it and Escape cancelling', async () => {
        const wrapper = mountGraph();
        await press(wrapper, 'road', { key: 'F10', shiftKey: true });
        document.querySelector<HTMLElement>('[data-testid="network-graph-path-from"]')!.click();
        await flushPromises();
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(true);
        await press(wrapper, 'road', { key: 'ArrowRight' });
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(wrapper.get('[data-slot="network-graph-live"]').text()).toBe('Path to Inner tube');
        await press(wrapper, 'tube', { key: 'Escape' });
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(false);
        await press(wrapper, 'tube', { key: 'ContextMenu' });
        document.querySelector<HTMLElement>('[data-testid="network-graph-path-from"]')!.click();
        await flushPromises();
        await press(wrapper, 'tube', { key: 'ArrowRight' });
        await press(wrapper, 'ebike', { key: 'Enter' });
        expect(wrapper.emitted('update:path')!.at(-1)).toEqual([['tube', 'ebike']]);
        expect(wrapper.emitted('node-press')).toBeUndefined();
    });

    it('goes to a neighbour from a submenu', async () => {
        const wrapper = mountGraph();
        await press(wrapper, 'tube', { key: 'F10', shiftKey: true });
        const trigger = document.querySelector<HTMLElement>(
            '[data-testid="network-graph-go-to-neighbour"]',
        )!;
        expect(trigger.dataset.slot).toBe('menu-sub-trigger');
        trigger.focus();
        trigger.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        const go = document.querySelector<HTMLElement>('[data-testid="network-graph-go-ebike"]');
        expect(go?.textContent).toContain('E-bike');
        go!.click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        await flushPromises();
        expect(node(wrapper, 'ebike').attributes('tabindex')).toBe('0');
        expect(focusedKey()).toBe('ebike');
    });

    it('filters to the hits and their neighbours, underlining the hits', async () => {
        const wrapper = mountGraph({ query: 'tube' });
        expect(shown(wrapper)).toEqual(['road', 'tube', 'gravel', 'ebike']);
        expect(node(wrapper, 'tube').get('mark').text()).toBe('tube');
        expect(node(wrapper, 'tube').get('mark').classes()).toContain('decoration-warning');
        expect(wrapper.get('[data-slot="network-graph-count"]').text()).toBe('Matches: 1');
        await wrapper
            .get('[data-slot="network-graph-neighbours"] [role="checkbox"]')
            .trigger('click');
        expect(shown(wrapper)).toEqual(['tube']);
    });

    it('names the neighbours box by its label, by reference', () => {
        const wrapper = mountGraph({ query: 'tube' });
        const box = wrapper.get('[data-slot="network-graph-neighbours"] [role="checkbox"]');
        const label = document.getElementById(box.attributes('aria-labelledby') ?? '');
        expect(label?.tagName).toBe('LABEL');
        expect(label?.getAttribute('for')).toBe(box.attributes('id'));
    });

    it("shows a node's neighbours from its menu", async () => {
        const wrapper = mountGraph();
        await press(wrapper, 'motor', { key: 'F10', shiftKey: true });
        document
            .querySelector<HTMLElement>('[data-testid="network-graph-show-neighbours"]')!
            .click();
        await flushPromises();
        // By its key, not as a query: the filter's text is left alone.
        expect(wrapper.emitted('update:query')).toBeUndefined();
        expect(shown(wrapper)).toEqual(['motor']);
        await wrapper.get('[data-slot="network-graph-show-all"]').trigger('click');
        expect(shown(wrapper)).toHaveLength(7);
    });

    it('shows a node and its neighbours by key, even where its name holds another node’s', async () => {
        const wrapper = mountGraph();
        await press(wrapper, 'gravel', { key: 'F10', shiftKey: true });
        document
            .querySelector<HTMLElement>('[data-testid="network-graph-show-neighbours"]')!
            .click();
        await flushPromises();
        expect(shown(wrapper)).toEqual(['tube', 'gravel', 'pads']);
        await wrapper.setProps({ query: 'bell' });
        expect(shown(wrapper)).toEqual(['bell']);
    });

    it("hides a group with the legend's toggle", async () => {
        const wrapper = mountGraph();
        const bikes = wrapper.get('[data-slot="network-graph-group"][data-group="Bikes"]');
        expect(bikes.classes()).toEqual(LEGEND_BUTTON.split(' '));
        await bikes.trigger('click');
        expect(bikes.attributes('aria-pressed')).toBe('false');
        expect(shown(wrapper)).toEqual(['tube', 'pads', 'motor', 'bell']);
        expect(wrapper.findAll('[data-slot="network-graph-link"]')).toHaveLength(0);
    });

    it('draws five groups in the legend and Other for the rest, which hides them all', async () => {
        const nodes = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((group, i) => ({
            key: `n${i}`,
            label: `Part ${group}`,
            group,
        }));
        const wrapper = mountGraph({ modelValue: { version: 1, nodes, edges: [] } });
        const toggles = wrapper.findAll('[data-slot="network-graph-group"]');
        expect(toggles.map((el) => el.text())).toEqual(['A', 'B', 'C', 'D', 'E', 'Other']);
        await toggles[5]!.trigger('click');
        expect(toggles[5]!.attributes('aria-pressed')).toBe('false');
        expect(shown(wrapper)).toEqual(['n0', 'n1', 'n2', 'n3', 'n4']);
        await toggles[5]!.trigger('click');
        expect(shown(wrapper)).toHaveLength(7);
    });

    it('reports a missing end and a duplicate key after it mounts', async () => {
        const doc: GraphDocument = {
            version: 1,
            nodes: [
                { key: 'a', label: 'Saddle' },
                { key: 'a', label: 'Saddle again' },
            ],
            edges: [{ key: 'x', from: 'a', to: 'gone' }],
        };
        const wrapper = mountGraph({ modelValue: doc });
        expect(wrapper.emitted('load-report')).toEqual([
            [{ missingEnds: ['x'], duplicateNodes: ['a'], duplicateEdges: [] }],
        ]);
        expect(shown(wrapper)).toEqual(['a']);
        expect(mountGraph().emitted('load-report')).toBeUndefined();
    });

    it('draws a hidden table of every node with its group and links', () => {
        const wrapper = mountGraph();
        const table = wrapper.get('[data-slot="network-graph-table"]');
        expect(table.classes()).toContain('sr-only');
        expect(table.get('caption').text()).toBe('Parts map: the data');
        expect(table.findAll('th').map((el) => el.text())).toEqual(['Node', 'Group', 'Links']);
        const tube = table.findAll('tbody tr')[1]!;
        expect(tube.findAll('td').map((el) => el.text())).toEqual([
            'Inner tube',
            'Wheels',
            'Road bike, Gravel bike, E-bike',
        ]);
        // A node's links leave out a loop and a second link to the same neighbour.
        const doubled = mountGraph({
            modelValue: {
                ...PARTS,
                edges: [
                    ...PARTS.edges,
                    { key: 'e6', from: 'road', to: 'tube' },
                    { key: 'e7', from: 'road', to: 'road' },
                ],
            },
        });
        expect(node(doubled, 'road').attributes('aria-label')).toBe(
            'Road bike, Bikes, links: 1, to Inner tube',
        );
    });

    it('draws the table in the canvas’s place behind the Chart and Table choice', async () => {
        const wrapper = mountGraph({ table: 'toggle' });
        const choice = wrapper.get('[data-slot="network-graph-view"]');
        expect(choice.get('[role="radiogroup"]').attributes('aria-label')).toBe('Show as');
        const radios = choice.findAll('[role="radio"]');
        expect(radios.map((el) => el.text())).toEqual(['Chart', 'Table']);
        await radios[1]!.trigger('click');
        expect(wrapper.find('[data-slot="network-graph-canvas"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="network-graph-table"]').classes()).not.toContain('sr-only');
        expect(mountGraph().find('[data-slot="network-graph-view"]').exists()).toBe(false);
    });

    it('draws the table on a phone, with the canvas behind the choice, fitted once it is chosen', async () => {
        vi.stubGlobal('matchMedia', (query: string) => ({
            matches: false,
            media: query,
            addEventListener: () => {},
            removeEventListener: () => {},
        }));
        // A box of 400 by 300, in place of a layout engine.
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
        const wrapper = mountGraph();
        await flushPromises();
        expect(wrapper.find('[data-slot="network-graph-canvas"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="network-graph-table"]').classes()).not.toContain('sr-only');
        const radios = wrapper.findAll('[data-slot="network-graph-view"] [role="radio"]');
        await radios[0]!.trigger('click');
        await flushPromises();
        expect(wrapper.find('[data-slot="network-graph-canvas"]').exists()).toBe(true);
        // The fit waited for the box: the graph is wider than it, so the pill is drawn under 150px.
        expect(Number.parseFloat(node(wrapper, 'road').element.style.width)).toBeLessThan(150);
    });

    it('brings the scrolled view back when Chart takes the table’s place again', async () => {
        const wrapper = mountGraph({ table: 'toggle' });
        await flushPromises();
        const box = () => wrapper.get<HTMLElement>('[data-slot="network-graph-box"]').element;
        box().scrollLeft = 120;
        box().scrollTop = 40;
        box().dispatchEvent(new Event('scroll'));
        await new Promise((resolve) => setTimeout(resolve, 40));
        const radios = () => wrapper.findAll('[data-slot="network-graph-view"] [role="radio"]');
        await radios()[1]!.trigger('click');
        expect(wrapper.find('[data-slot="network-graph-box"]').exists()).toBe(false);
        await radios()[0]!.trigger('click');
        await flushPromises();
        expect(box().scrollLeft).toBe(120);
        expect(box().scrollTop).toBe(40);
    });

    it('chooses the layout in the head, free by default, and keeps a given one as a model', async () => {
        const wrapper = mountGraph({ fit: false });
        const group = wrapper.get('[data-slot="network-graph-head"] [role="radiogroup"]');
        expect(group.attributes('aria-label')).toBe('Layout');
        const radios = group.findAll('[role="radio"]');
        expect(radios.map((el) => el.text())).toEqual(['Free', 'Force', 'Layered']);
        expect(radios[0]!.attributes('aria-checked')).toBe('true');
        const stored = node(wrapper, 'motor').element.style.left;
        await radios[2]!.trigger('click');
        expect(wrapper.emitted('update:layout')).toEqual([['layered']]);
        expect(node(wrapper, 'motor').element.style.left).not.toBe(stored);
        const held = mountGraph({ layout: 'force' });
        expect(
            held
                .findAll('[data-slot="network-graph-head"] [role="radio"]')[1]!
                .attributes('aria-checked'),
        ).toBe('true');
    });

    it('fits the view again when the head chooses another layout', async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(4000);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(3000);
        const wrapper = mountGraph();
        await flushPromises();
        // The box is far larger than the graph, so the fit zooms to its most.
        const fitted = node(wrapper, 'road').element.style.width;
        await wrapper.get('[data-slot="network-graph-zoom-out"]').trigger('click');
        expect(node(wrapper, 'road').element.style.width).not.toBe(fitted);
        const radios = wrapper.findAll('[data-slot="network-graph-head"] [role="radio"]');
        await radios[2]!.trigger('click');
        await flushPromises();
        expect(node(wrapper, 'road').element.style.width).toBe(fitted);
    });

    it('fits again on Chart when the layout changed while the table was shown', async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(4000);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(3000);
        const wrapper = mountGraph({ table: 'toggle', layout: 'free' });
        await flushPromises();
        const fitted = node(wrapper, 'road').element.style.width;
        await wrapper.get('[data-slot="network-graph-zoom-out"]').trigger('click');
        expect(node(wrapper, 'road').element.style.width).not.toBe(fitted);
        const radios = () => wrapper.findAll('[data-slot="network-graph-view"] [role="radio"]');
        await radios()[1]!.trigger('click');
        await wrapper.setProps({ layout: 'layered' });
        await radios()[0]!.trigger('click');
        await flushPromises();
        expect(node(wrapper, 'road').element.style.width).toBe(fitted);
    });

    it('says a repeated line again: it clears the line, then writes it a task later', async () => {
        const wrapper = mountGraph();
        const live = wrapper.get('[data-slot="network-graph-live"]');
        const ask = async () => {
            await press(wrapper, 'road', { key: 'F10', shiftKey: true });
            document.querySelector<HTMLElement>('[data-testid="network-graph-path-from"]')!.click();
            // The line is emptied in the same task, and drawn at the next render.
            await nextTick();
            expect(live.text()).toBe('');
        };
        await ask();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(live.text()).toBe('Arrows choose a node, Enter draws the path, Escape cancels');
        await press(wrapper, 'road', { key: 'Escape' });
        await ask();
        await new Promise((resolve) => setTimeout(resolve, 0));
        expect(live.text()).toBe('Arrows choose a node, Enter draws the path, Escape cancels');
    });

    it('clears its timers when it unmounts', async () => {
        const clear = vi.spyOn(globalThis, 'clearTimeout');
        const wrapper = mountGraph({ fit: false });
        await press(wrapper, 'road', { key: 'b' });
        await wrapper.get('[data-slot="network-graph-zoom-in"]').trigger('click');
        clear.mockClear();
        wrapper.unmount();
        mounted.splice(mounted.indexOf(wrapper), 1);
        // The type-ahead's timer and the status line's.
        expect(clear.mock.calls.length).toBeGreaterThanOrEqual(2);
    });

    it('shows every node again when a new document drops the node it showed around', async () => {
        const wrapper = mountGraph();
        await press(wrapper, 'motor', { key: 'F10', shiftKey: true });
        document
            .querySelector<HTMLElement>('[data-testid="network-graph-show-neighbours"]')!
            .click();
        await flushPromises();
        expect(shown(wrapper)).toEqual(['motor']);
        await wrapper.setProps({
            modelValue: { ...PARTS, nodes: PARTS.nodes.filter((n) => n.key !== 'motor') },
        });
        expect(shown(wrapper)).toHaveLength(6);
        expect(wrapper.find('[data-slot="network-graph-show-all"]').exists()).toBe(false);
    });

    it('draws the loading, the error and the empty states in the box’s place', async () => {
        const loading = mountGraph({ loading: true });
        const skeleton = loading.get('[data-slot="network-graph-loading"]');
        expect(skeleton.attributes('aria-busy')).toBe('true');
        expect(skeleton.attributes('aria-label')).toBe('Loading the chart');
        const quiet = mountGraph({ error: 'The parts could not load' });
        expect(quiet.get('[role="alert"]').text()).toBe('The parts could not load');
        expect(quiet.find('[data-slot="network-graph-retry"]').exists()).toBe(false);
        const onRetry = vi.fn();
        const failed = mountGraph({ error: 'The parts could not load', onRetry });
        await failed.get('[data-slot="network-graph-retry"]').trigger('click');
        expect(onRetry).toHaveBeenCalledOnce();
        const empty = mountGraph({ modelValue: { version: 1, nodes: [], edges: [] } });
        expect(empty.get('[data-slot="network-graph-empty"]').text()).toContain('No data');
        const own = mountGraph(
            { modelValue: { version: 1, nodes: [], edges: [] } },
            { empty: () => h('p', 'No parts yet') },
        );
        expect(own.get('[data-slot="network-graph-empty"]').text()).toBe('No parts yet');
        // A slot that draws nothing falls back, as the React twin's `empty={false}` does.
        const blank = mountGraph(
            { modelValue: { version: 1, nodes: [], edges: [] } },
            { empty: () => null },
        );
        expect(blank.get('[data-slot="network-graph-empty"]').text()).toContain('No data');
    });

    it('zooms with the plate and the keys, and draws the minimap on request, both hidden in print', async () => {
        const wrapper = mountGraph({ fit: false, minimap: true });
        const plate = wrapper.get('[data-slot="network-graph-zoom"]');
        expect(plate.classes()).toContain('print:hidden');
        await wrapper.get('[data-slot="network-graph-zoom-in"]').trigger('click');
        expect(node(wrapper, 'road').element.style.width).toBe('187.5px');
        await press(wrapper, 'road', { key: '-' });
        expect(node(wrapper, 'road').element.style.width).toBe('150px');
        const minimap = wrapper.get('[data-slot="network-graph-minimap"]');
        expect(minimap.attributes('aria-label')).toBe('Overview');
        expect(minimap.classes()).toContain('print:hidden');
        expect(mountGraph().find('[data-slot="network-graph-minimap"]').exists()).toBe(false);
    });

    it('fits the graph the first time its box appears, after it loads', async () => {
        // A box of 400 by 300, in place of a layout engine.
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
        const wrapper = mountGraph({ loading: true });
        await flushPromises();
        expect(wrapper.find('[data-slot="network-graph-canvas"]').exists()).toBe(false);
        await wrapper.setProps({ loading: false });
        await flushPromises();
        // The graph is wider than the box, so the fit zooms out and the pill is drawn under 150px.
        expect(Number.parseFloat(node(wrapper, 'road').element.style.width)).toBeLessThan(150);
        const unfitted = mountGraph({ loading: true, fit: false });
        await unfitted.setProps({ loading: false });
        await flushPromises();
        expect(node(unfitted, 'road').element.style.width).toBe('150px');
    });

    it('draws the arrowhead at the same size on screen at every zoom', async () => {
        const wrapper = mountGraph({ fit: false });
        const arrow = () => wrapper.get(`path.${C.NETWORK_ARROW}`).attributes('d');
        const before = arrow();
        await wrapper.get('[data-slot="network-graph-zoom-in"]').trigger('click');
        expect(arrow()).not.toBe(before);
    });

    it('keeps the graph whole on a printed page', () => {
        const wrapper = mountGraph();
        expect(wrapper.get('[data-slot="network-graph"]').classes()).toEqual(
            expect.arrayContaining(['print:break-inside-avoid', '[print-color-adjust:exact]']),
        );
    });

    it('mirrors the drawing and the arrows for right to left', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.direction = 'rtl';
        document.body.append(host);
        const wrapper = mount(NetworkGraph, {
            attachTo: host,
            props: { modelValue: PARTS, label: 'Parts map', fit: false },
        });
        mounted.push(wrapper);
        await flushPromises();
        const road = Number.parseFloat(node(wrapper, 'road').element.style.left);
        const tube = Number.parseFloat(node(wrapper, 'tube').element.style.left);
        expect(road).toBeGreaterThan(tube);
        await press(wrapper, 'road', { key: 'ArrowLeft' });
        expect(focusedKey()).toBe('tube');
    });

    it('lays the graph out once on a right-to-left mount, mirroring the result', async () => {
        layouts.calls = 0;
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.direction = 'rtl';
        document.body.append(host);
        const wrapper = mount(NetworkGraph, {
            attachTo: host,
            props: { modelValue: PARTS, label: 'Parts map', layout: 'force', fit: false },
        });
        mounted.push(wrapper);
        await flushPromises();
        expect(layouts.calls).toBe(1);
    });
});

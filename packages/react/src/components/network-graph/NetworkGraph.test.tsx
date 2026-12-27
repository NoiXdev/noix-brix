import type { GraphDocument } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LEGEND_BUTTON } from '../../lib/chartReadout';
import * as T from '../tree-diagram/treeDiagramClasses';
import { NetworkGraph } from './NetworkGraph';
import * as C from './networkGraphClasses';

type Props = ComponentProps<typeof NetworkGraph>;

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

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

function draw(props: Partial<Props> = {}) {
    const all = { value: PARTS, label: 'Parts map', ...props } as Props;
    const view = render(<NetworkGraph {...all} />);
    return {
        ...view,
        again: (more: Partial<Props>) => view.rerender(<NetworkGraph {...all} {...more} />),
    };
}
const node = (key: string) => document.querySelector<HTMLElement>(`[data-graph-key="${key}"]`)!;
const shown = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="network-graph-node"]')].map(
        (el) => el.dataset.graphKey,
    );
const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
function press(key: string, init: KeyboardEventInit) {
    const el = node(key);
    act(() => el.focus());
    fireEvent.keyDown(el, init);
}
const flush = () =>
    act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
    });
const focusedKey = () => (document.activeElement as HTMLElement | null)?.dataset.graphKey;
const pathEdges = () =>
    [...document.querySelectorAll<HTMLElement>('[data-slot="network-graph-path"]')].map(
        (el) => el.dataset.edge,
    );

describe('NetworkGraph', () => {
    it('draws a named group of node buttons, each named with its group and its links', () => {
        draw();
        const canvas = slot('network-graph-canvas')!;
        expect(canvas.getAttribute('role')).toBe('group');
        expect(canvas.getAttribute('aria-label')).toBe('Parts map');
        const summary = document.getElementById(canvas.getAttribute('aria-describedby')!);
        expect(summary?.textContent).toBe('Nodes: 7, links: 5');
        expect(shown()).toEqual(['road', 'tube', 'gravel', 'pads', 'ebike', 'motor', 'bell']);
        expect(node('tube').getAttribute('aria-label')).toBe(
            'Inner tube, Wheels, links: 3, to Road bike, Gravel bike, E-bike',
        );
        expect(node('bell').getAttribute('aria-label')).toBe('Bell, links: 0');
        expect(node('road').getAttribute('role')).toBe('button');
        expect(node('road').getAttribute('aria-pressed')).toBe('false');
    });

    it("draws stage 23's pill, its group's dot and every link from core's layout", () => {
        draw({ fit: false });
        const road = node('road');
        for (const name of T.TREE_DIAGRAM_PILL.split(' ')) expect(road.classList).toContain(name);
        expect(road.style.left).toBe('24px');
        expect(road.style.width).toBe('150px');
        expect(
            road.querySelector('[data-slot="network-graph-dot"]')!.getAttribute('style'),
        ).toContain('var(--series-1)');
        expect(
            node('motor').querySelector('[data-slot="network-graph-dot"]')!.getAttribute('style'),
        ).toContain('var(--series-4)');
        expect(node('bell').querySelector('[data-slot="network-graph-dot"]')).toBeNull();
        const links = document.querySelectorAll('[data-slot="network-graph-link"]');
        expect(links).toHaveLength(5);
        expect(links[0]!.getAttribute('class')).toBe(C.NETWORK_LINK);
        expect(links[4]!.getAttribute('stroke-width')).toBe('4');
        expect(document.querySelectorAll('path.fill-muted-foreground')).toHaveLength(1);
        const label = slot('network-graph-link-label')!;
        expect(label.textContent).toBe('fits');
        expect(label.querySelector('rect')!.getAttribute('class')).toContain('fill-background');
    });

    it('takes a sixth group as Other, the hollow dot', () => {
        const nodes = ['A', 'B', 'C', 'D', 'E', 'F'].map((group, i) => ({
            key: `n${i}`,
            label: `Part ${group}`,
            group,
        }));
        draw({ value: { version: 1, nodes, edges: [] } });
        const dot = node('n5').querySelector('[data-slot="network-graph-dot"]')!;
        expect(dot.getAttribute('style')).toBeNull();
        expect(dot.classList).toContain('bg-transparent');
    });

    it('keeps one tab stop and moves to the nearest node within 45 degrees, clamping', () => {
        draw();
        const stops = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="network-graph-node"]'),
        ]
            .filter((el) => el.tabIndex === 0)
            .map((el) => el.dataset.graphKey);
        expect(stops).toEqual(['road']);
        press('road', { key: 'ArrowRight' });
        expect(focusedKey()).toBe('tube');
        press('tube', { key: 'ArrowDown' });
        expect(focusedKey()).toBe('gravel');
        press('gravel', { key: 'ArrowDown' });
        // Nothing lies below: the arrow clamps.
        expect(focusedKey()).toBe('gravel');
        expect(node('gravel').tabIndex).toBe(0);
        press('gravel', { key: 'End' });
        expect(focusedKey()).toBe('pads');
        press('pads', { key: 'Home' });
        expect(focusedKey()).toBe('road');
    });

    it('leaves an arrow with a modifier to the browser', () => {
        draw();
        act(() => node('road').focus());
        const allowed = fireEvent.keyDown(node('road'), { key: 'ArrowRight', altKey: true });
        expect(allowed).toBe(true);
        expect(focusedKey()).toBe('road');
    });

    it('walks type-ahead over the names', () => {
        draw();
        press('road', { key: 'h' });
        expect(focusedKey()).toBe('motor');
    });

    it('takes a minus and a space into a running prefix rather than zooming or selecting', () => {
        // Names that a dropped minus or space would reach instead: "eb" and "innert".
        const near: GraphDocument = {
            ...PARTS,
            nodes: [
                ...PARTS.nodes,
                { key: 'ebony', label: 'Ebony bell' },
                { key: 'patch', label: 'Innertube patch' },
            ],
        };
        const typeOn = (keys: string[]) => {
            for (const key of keys) press(focusedKey() ?? 'road', { key });
        };
        const onSelectedChange = vi.fn();
        const view = draw({ value: near, fit: false, onSelectedChange });
        const width = node('road').style.width;
        act(() => node('road').focus());
        typeOn(['e', '-', 'b']);
        expect(focusedKey()).toBe('ebike');
        expect(node('road').style.width).toBe(width);
        view.unmount();
        draw({ value: near, fit: false, onSelectedChange });
        act(() => node('road').focus());
        typeOn(['i', 'n', 'n', 'e', 'r', ' ', 't']);
        expect(focusedKey()).toBe('tube');
        expect(onSelectedChange).not.toHaveBeenCalled();
    });

    it('says a path given at mount, and a new document with the same path, not at all', async () => {
        const view = draw({ path: ['road', 'pads'] });
        await flush();
        const live = slot('network-graph-live')!;
        expect(live.textContent).toBe('');
        view.again({ value: { ...PARTS } });
        await flush();
        expect(live.textContent).toBe('');
    });

    it('clears its type-ahead timer when it unmounts', () => {
        const view = draw();
        const started = vi.spyOn(globalThis, 'setTimeout');
        press('road', { key: 'h' });
        const at = started.mock.calls.findIndex((call) => call[1] === 500);
        const timer = started.mock.results[at]!.value as ReturnType<typeof setTimeout>;
        const cleared = vi.spyOn(globalThis, 'clearTimeout');
        view.unmount();
        expect(cleared).toHaveBeenCalledWith(timer);
    });

    it('selects with Enter or a press and calls onNodePress once however long it is held', () => {
        const onSelectedChange = vi.fn();
        const onNodePress = vi.fn();
        draw({ onSelectedChange, onNodePress });
        press('tube', { key: 'Enter' });
        press('tube', { key: 'Enter', repeat: true });
        expect(onSelectedChange.mock.calls).toEqual([[['tube']]]);
        expect(onNodePress).toHaveBeenCalledOnce();
        expect(node('tube').getAttribute('aria-pressed')).toBe('true');
        expect(node('tube').classList).toContain('ring-primary');
        fireEvent.click(node('pads'));
        expect(onSelectedChange).toHaveBeenLastCalledWith(['pads']);
    });

    it('toggles under multiple and selects nothing under none', () => {
        const onSelectedChange = vi.fn();
        const multiple = draw({ selection: 'multiple', onSelectedChange });
        press('tube', { key: ' ' });
        press('pads', { key: ' ' });
        press('tube', { key: ' ' });
        expect(onSelectedChange).toHaveBeenLastCalledWith(['pads']);
        multiple.unmount();
        const none = vi.fn();
        const onNodePress = vi.fn();
        draw({ selection: 'none', onSelectedChange: none, onNodePress });
        press('tube', { key: 'Enter' });
        expect(none).not.toHaveBeenCalled();
        expect(onNodePress).toHaveBeenCalledOnce();
        expect(node('tube').getAttribute('aria-pressed')).toBeNull();
    });

    it('draws a path with its nodes ringed and its ends badged, and says its steps', async () => {
        const view = draw({ path: ['road', 'pads'] });
        await flush();
        expect(pathEdges()).toEqual(['e1', 'e2', 'e3']);
        expect(node('road').querySelector('[data-slot="network-graph-from"]')!.textContent).toBe(
            'From',
        );
        expect(node('pads').querySelector('[data-slot="network-graph-to"]')!.textContent).toBe(
            'To',
        );
        expect(node('gravel').dataset.path).toBe('');
        view.again({ path: ['road', 'motor'] });
        await flush();
        expect(slot('network-graph-live')!.textContent).toBe('No path from Road bike to Hub motor');
        expect(slot('network-graph-path')).toBeNull();
    });

    it('takes the lightest path by weight', () => {
        draw({ path: ['ebike', 'tube'], pathBy: 'weight' });
        expect(pathEdges()).toEqual(['e2', 'e3', 'e4']);
    });

    it('asks for the other end from the menu, Enter choosing it and Escape cancelling', async () => {
        const onPathChange = vi.fn();
        const onNodePress = vi.fn();
        draw({ onPathChange, onNodePress });
        press('road', { key: 'F10', shiftKey: true });
        await flush();
        fireEvent.click(document.querySelector('[data-testid="network-graph-path-from"]')!);
        await flush();
        expect(slot('network-graph-hint')).not.toBeNull();
        press('road', { key: 'ArrowRight' });
        await flush();
        expect(slot('network-graph-live')!.textContent).toBe('Path to Inner tube');
        press('tube', { key: 'Escape' });
        expect(slot('network-graph-hint')).toBeNull();
        press('tube', { key: 'ContextMenu' });
        await flush();
        fireEvent.click(document.querySelector('[data-testid="network-graph-path-from"]')!);
        await flush();
        press('tube', { key: 'ArrowRight' });
        press('ebike', { key: 'Enter' });
        expect(onPathChange).toHaveBeenLastCalledWith(['tube', 'ebike']);
        expect(onNodePress).not.toHaveBeenCalled();
    });

    it('goes to a neighbour from a submenu', async () => {
        draw();
        press('tube', { key: 'F10', shiftKey: true });
        await flush();
        const trigger = document.querySelector<HTMLElement>(
            '[data-testid="network-graph-go-to-neighbour"]',
        )!;
        expect(trigger.dataset.slot).toBe('menu-sub-trigger');
        act(() => trigger.focus());
        fireEvent.keyDown(trigger, { key: 'ArrowRight' });
        await flush();
        const go = document.querySelector<HTMLElement>('[data-testid="network-graph-go-ebike"]');
        expect(go?.textContent).toContain('E-bike');
        fireEvent.click(go!);
        await flush();
        await flush();
        expect(node('ebike').tabIndex).toBe(0);
        expect(focusedKey()).toBe('ebike');
    });

    it('filters to the hits and their neighbours, underlining the hits', () => {
        draw({ defaultQuery: 'tube' });
        expect(shown()).toEqual(['road', 'tube', 'gravel', 'ebike']);
        const mark = node('tube').querySelector('mark')!;
        expect(mark.textContent).toBe('tube');
        expect(mark.classList).toContain('decoration-warning');
        expect(slot('network-graph-count')!.textContent).toBe('Matches: 1');
        fireEvent.click(slot('network-graph-neighbours')!.querySelector('[role="checkbox"]')!);
        expect(shown()).toEqual(['tube']);
    });

    it("shows a node's neighbours from its menu", async () => {
        const onQueryChange = vi.fn();
        draw({ onQueryChange });
        press('motor', { key: 'F10', shiftKey: true });
        await flush();
        fireEvent.click(document.querySelector('[data-testid="network-graph-show-neighbours"]')!);
        await flush();
        // By its key, not as a query: the filter's text is left alone.
        expect(onQueryChange).not.toHaveBeenCalled();
        expect(shown()).toEqual(['motor']);
        fireEvent.click(slot('network-graph-show-all')!);
        expect(shown()).toHaveLength(7);
    });

    it('shows a node and its neighbours by key, even where its name holds another node’s', async () => {
        const view = draw();
        press('gravel', { key: 'F10', shiftKey: true });
        await flush();
        fireEvent.click(document.querySelector('[data-testid="network-graph-show-neighbours"]')!);
        await flush();
        expect(shown()).toEqual(['tube', 'gravel', 'pads']);
        view.again({ query: 'bell' });
        expect(shown()).toEqual(['bell']);
    });

    it("hides a group with the legend's toggle", () => {
        draw();
        const bikes = document.querySelector<HTMLElement>(
            '[data-slot="network-graph-group"][data-group="Bikes"]',
        )!;
        expect(bikes.className).toBe(LEGEND_BUTTON);
        fireEvent.click(bikes);
        expect(bikes.getAttribute('aria-pressed')).toBe('false');
        expect(shown()).toEqual(['tube', 'pads', 'motor', 'bell']);
        expect(document.querySelectorAll('[data-slot="network-graph-link"]')).toHaveLength(0);
    });

    it('draws five groups in the legend and Other for the rest, which hides them all', () => {
        const nodes = ['A', 'B', 'C', 'D', 'E', 'F', 'G'].map((group, i) => ({
            key: `n${i}`,
            label: `Part ${group}`,
            group,
        }));
        draw({ value: { version: 1, nodes, edges: [] } });
        const toggles = () => [
            ...document.querySelectorAll<HTMLElement>('[data-slot="network-graph-group"]'),
        ];
        expect(toggles().map((el) => el.textContent)).toEqual(['A', 'B', 'C', 'D', 'E', 'Other']);
        fireEvent.click(toggles()[5]!);
        expect(toggles()[5]!.getAttribute('aria-pressed')).toBe('false');
        expect(shown()).toEqual(['n0', 'n1', 'n2', 'n3', 'n4']);
        fireEvent.click(toggles()[5]!);
        expect(shown()).toHaveLength(7);
    });

    it('reports a missing end and a duplicate key after it mounts, once under StrictMode', () => {
        const doc: GraphDocument = {
            version: 1,
            nodes: [
                { key: 'a', label: 'Saddle' },
                { key: 'a', label: 'Saddle again' },
            ],
            edges: [{ key: 'x', from: 'a', to: 'gone' }],
        };
        const onLoadReport = vi.fn();
        const view = render(
            <StrictMode>
                <NetworkGraph value={doc} label="Seat parts" onLoadReport={onLoadReport} />
            </StrictMode>,
        );
        expect(onLoadReport).toHaveBeenCalledOnce();
        expect(onLoadReport).toHaveBeenLastCalledWith({
            missingEnds: ['x'],
            duplicateNodes: ['a'],
            duplicateEdges: [],
        });
        expect(shown()).toEqual(['a']);
        view.unmount();
        const quiet = vi.fn();
        draw({ onLoadReport: quiet });
        expect(quiet).not.toHaveBeenCalled();
    });

    it('draws a hidden table of every node with its group and links', () => {
        const view = draw();
        const table = slot('network-graph-table')!;
        expect(table.classList).toContain('sr-only');
        expect(table.querySelector('caption')!.textContent).toBe('Parts map: the data');
        expect([...table.querySelectorAll('th')].map((el) => el.textContent)).toEqual([
            'Node',
            'Group',
            'Links',
        ]);
        const tube = table.querySelectorAll('tbody tr')[1]!;
        expect([...tube.querySelectorAll('td')].map((el) => el.textContent)).toEqual([
            'Inner tube',
            'Wheels',
            'Road bike, Gravel bike, E-bike',
        ]);
        view.unmount();
        // A node's links leave out a loop and a second link to the same neighbour.
        draw({
            value: {
                ...PARTS,
                edges: [
                    ...PARTS.edges,
                    { key: 'e6', from: 'road', to: 'tube' },
                    { key: 'e7', from: 'road', to: 'road' },
                ],
            },
        });
        expect(node('road').getAttribute('aria-label')).toBe(
            'Road bike, Bikes, links: 1, to Inner tube',
        );
    });

    it('draws the table in the canvas’s place behind the Chart and Table choice', () => {
        const view = draw({ table: 'toggle' });
        const choice = slot('network-graph-view')!;
        expect(choice.querySelector('[role="radiogroup"]')!.getAttribute('aria-label')).toBe(
            'Show as',
        );
        const radios = [...choice.querySelectorAll<HTMLElement>('[role="radio"]')];
        expect(radios.map((el) => el.textContent)).toEqual(['Chart', 'Table']);
        fireEvent.click(radios[1]!);
        expect(slot('network-graph-canvas')).toBeNull();
        expect(slot('network-graph-table')!.classList).not.toContain('sr-only');
        view.unmount();
        draw();
        expect(slot('network-graph-view')).toBeNull();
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
        draw();
        await flush();
        expect(slot('network-graph-canvas')).toBeNull();
        expect(slot('network-graph-table')!.classList).not.toContain('sr-only');
        fireEvent.click(
            document.querySelectorAll('[data-slot="network-graph-view"] [role="radio"]')[0]!,
        );
        await flush();
        expect(slot('network-graph-canvas')).not.toBeNull();
        // The fit waited for the box: the graph is wider than it, so the pill is drawn under 150px.
        expect(Number.parseFloat(node('road').style.width)).toBeLessThan(150);
    });

    it('brings the scrolled view back when Chart takes the table’s place again', async () => {
        draw({ table: 'toggle' });
        await flush();
        const box = () => slot('network-graph-box')!;
        box().scrollLeft = 120;
        box().scrollTop = 40;
        fireEvent.scroll(box());
        await flush();
        await flush();
        const radios = () =>
            document.querySelectorAll<HTMLElement>(
                '[data-slot="network-graph-view"] [role="radio"]',
            );
        expect(box().scrollLeft).toBe(120);
        fireEvent.click(radios()[1]!);
        expect(slot('network-graph-box')).toBeNull();
        fireEvent.click(radios()[0]!);
        await flush();
        expect(box().scrollLeft).toBe(120);
        expect(box().scrollTop).toBe(40);
    });

    it('fits the view again when the head chooses another layout', async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(4000);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(3000);
        draw();
        await flush();
        // The box is far larger than the graph, so the fit zooms to its most.
        const fitted = node('road').style.width;
        fireEvent.click(slot('network-graph-zoom-out')!);
        expect(node('road').style.width).not.toBe(fitted);
        const radios = slot('network-graph-head')!.querySelectorAll<HTMLElement>('[role="radio"]');
        fireEvent.click(radios[2]!);
        await flush();
        expect(node('road').style.width).toBe(fitted);
    });

    it('fits again on Chart when the layout changed while the table was shown', async () => {
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(4000);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(3000);
        const view = draw({ table: 'toggle', layout: 'free' });
        await flush();
        const fitted = node('road').style.width;
        fireEvent.click(slot('network-graph-zoom-out')!);
        expect(node('road').style.width).not.toBe(fitted);
        const radios = () =>
            document.querySelectorAll<HTMLElement>(
                '[data-slot="network-graph-view"] [role="radio"]',
            );
        fireEvent.click(radios()[1]!);
        view.again({ layout: 'layered' });
        fireEvent.click(radios()[0]!);
        await flush();
        expect(node('road').style.width).toBe(fitted);
    });

    it('shows every node again when a new document drops the node it showed around', async () => {
        const view = draw();
        press('motor', { key: 'F10', shiftKey: true });
        await flush();
        fireEvent.click(document.querySelector('[data-testid="network-graph-show-neighbours"]')!);
        await flush();
        expect(shown()).toEqual(['motor']);
        view.again({ value: { ...PARTS, nodes: PARTS.nodes.filter((n) => n.key !== 'motor') } });
        expect(shown()).toHaveLength(6);
        expect(slot('network-graph-show-all')).toBeNull();
    });

    it('chooses the layout in the head, free by default, and keeps a given one', () => {
        const onLayoutChange = vi.fn();
        const view = draw({ fit: false, onLayoutChange });
        const group = slot('network-graph-head')!.querySelector('[role="radiogroup"]')!;
        expect(group.getAttribute('aria-label')).toBe('Layout');
        const radios = [...group.querySelectorAll<HTMLElement>('[role="radio"]')];
        expect(radios.map((el) => el.textContent)).toEqual(['Free', 'Force', 'Layered']);
        expect(radios[0]!.getAttribute('aria-checked')).toBe('true');
        const stored = node('motor').style.left;
        fireEvent.click(radios[2]!);
        expect(onLayoutChange.mock.calls).toEqual([['layered']]);
        expect(node('motor').style.left).not.toBe(stored);
        view.unmount();
        draw({ layout: 'force' });
        expect(
            slot('network-graph-head')!
                .querySelectorAll('[role="radio"]')[1]!
                .getAttribute('aria-checked'),
        ).toBe('true');
    });

    it('says a repeated line again: it clears the line in one tick and writes it in the next', async () => {
        draw();
        press('road', { key: 'F10', shiftKey: true });
        await flush();
        fireEvent.click(document.querySelector('[data-testid="network-graph-path-from"]')!);
        await flush();
        const live = slot('network-graph-live')!;
        expect(live.textContent).toBe('Arrows choose a node, Enter draws the path, Escape cancels');
        press('road', { key: 'Escape' });
        press('road', { key: 'F10', shiftKey: true });
        await flush();
        fireEvent.click(document.querySelector('[data-testid="network-graph-path-from"]')!);
        expect(live.textContent).toBe('');
        await flush();
        expect(live.textContent).toBe('Arrows choose a node, Enter draws the path, Escape cancels');
    });

    it('draws the loading, the error and the empty states in the box’s place', () => {
        const loading = draw({ loading: true });
        const skeleton = slot('network-graph-loading')!;
        expect(skeleton.getAttribute('aria-busy')).toBe('true');
        expect(skeleton.getAttribute('aria-label')).toBe('Loading the chart');
        loading.unmount();
        const quiet = draw({ error: 'The parts could not load' });
        expect(document.querySelector('[role="alert"]')!.textContent).toBe(
            'The parts could not load',
        );
        expect(slot('network-graph-retry')).toBeNull();
        quiet.unmount();
        const onRetry = vi.fn();
        const failed = draw({ error: 'The parts could not load', onRetry });
        fireEvent.click(slot('network-graph-retry')!);
        expect(onRetry).toHaveBeenCalledOnce();
        failed.unmount();
        const empty = draw({ value: { version: 1, nodes: [], edges: [] } });
        expect(slot('network-graph-empty')!.textContent).toContain('No data');
        empty.again({ empty: <p>No parts yet</p> });
        expect(slot('network-graph-empty')!.textContent).toBe('No parts yet');
        // Nothing given draws the fallback, as an empty Vue slot does.
        for (const nothing of [false, '', null]) {
            empty.again({ empty: nothing });
            expect(slot('network-graph-empty')!.textContent).toContain('No data');
        }
    });

    it('zooms with the plate and the keys, and draws the minimap on request, both hidden in print', () => {
        const view = draw({ fit: false, minimap: true });
        expect(slot('network-graph-zoom')!.classList).toContain('print:hidden');
        fireEvent.click(slot('network-graph-zoom-in')!);
        expect(node('road').style.width).toBe('187.5px');
        press('road', { key: '-' });
        expect(node('road').style.width).toBe('150px');
        const minimap = slot('network-graph-minimap')!;
        expect(minimap.getAttribute('aria-label')).toBe('Overview');
        expect(minimap.getAttribute('class')).toContain('print:hidden');
        view.again({ minimap: false });
        expect(slot('network-graph-minimap')).toBeNull();
    });

    it('fits the graph the first time its box appears, after it loads', async () => {
        // A box of 400 by 300, in place of a layout engine.
        vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(400);
        vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(300);
        const view = draw({ loading: true });
        await flush();
        expect(slot('network-graph-canvas')).toBeNull();
        view.again({ loading: false });
        await flush();
        // The graph is wider than the box, so the fit zooms out and the pill is drawn under 150px.
        expect(Number.parseFloat(node('road').style.width)).toBeLessThan(150);
        view.unmount();
        const unfitted = draw({ loading: true, fit: false });
        unfitted.again({ loading: false });
        await flush();
        expect(node('road').style.width).toBe('150px');
    });

    it('draws the arrowhead at the same size on screen at every zoom', () => {
        draw({ fit: false });
        const arrow = () => document.querySelector(`path.${C.NETWORK_ARROW}`)!.getAttribute('d');
        const before = arrow();
        fireEvent.click(slot('network-graph-zoom-in')!);
        expect(arrow()).not.toBe(before);
    });

    it('keeps the graph whole on a printed page', () => {
        draw();
        const root = slot('network-graph')!;
        expect(root.classList).toContain('print:break-inside-avoid');
        expect(root.classList).toContain('[print-color-adjust:exact]');
    });

    it('mirrors the drawing and the arrows for right to left', async () => {
        render(
            <div dir="rtl" style={{ direction: 'rtl' }}>
                <NetworkGraph value={PARTS} label="Parts map" fit={false} />
            </div>,
        );
        await flush();
        const road = Number.parseFloat(node('road').style.left);
        const tube = Number.parseFloat(node('tube').style.left);
        expect(road).toBeGreaterThan(tube);
        press('road', { key: 'ArrowLeft' });
        expect(focusedKey()).toBe('tube');
    });

    it('lays the graph out once on a right-to-left mount, mirroring the result', async () => {
        layouts.calls = 0;
        render(
            <div dir="rtl" style={{ direction: 'rtl' }}>
                <NetworkGraph value={PARTS} label="Parts map" layout="force" fit={false} />
            </div>,
        );
        await flush();
        expect(layouts.calls).toBe(1);
    });
});

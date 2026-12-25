import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { TreeDiagram, type TreeDiagramProps } from './TreeDiagram';
import type { TreeDiagramMoveAnswer, TreeDiagramMoveRequest, TreeDiagramNode } from './types';

// The workshop's people, as the stage 23 page draws them.
const PEOPLE: TreeDiagramNode[] = [
    { key: 'owner', label: 'Mara Lind', detail: 'Owner', face: { initials: 'ML' } },
    {
        key: 'bench',
        parentKey: 'owner',
        label: 'Repair bench',
        detail: 'Jonas Weber',
        tone: 'success',
    },
    { key: 'jonas', parentKey: 'bench', label: 'Jonas Weber', detail: 'Mechanic' },
    { key: 'ada', parentKey: 'bench', label: 'Ada Novak', detail: 'Mechanic' },
    { key: 'shop', parentKey: 'owner', label: 'Shop floor', detail: 'Lea Brandt', tone: 'info' },
    { key: 'lea', parentKey: 'shop', label: 'Lea Brandt', detail: 'Sales' },
    { key: 'fleet', parentKey: 'owner', label: 'Hire fleet', detail: 'Tom Albers', locked: true },
    { key: 'tom', parentKey: 'fleet', label: 'Tom Albers', detail: 'Fleet' },
    { key: 'ben', parentKey: 'tom', label: 'Ben Ito', detail: 'Courier' },
];

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
    vi.useRealTimers();
    vi.unstubAllGlobals();
});

function draw(props: Partial<TreeDiagramProps> = {}) {
    const all = { nodes: PEOPLE, label: 'Workshop people', openDepth: 1, ...props };
    const view = render(<TreeDiagram {...all} />);
    return {
        ...view,
        again: (more: Partial<TreeDiagramProps>) =>
            view.rerender(<TreeDiagram {...all} {...more} />),
    };
}
const node = (key: string) => document.querySelector<HTMLElement>(`[data-tree-key="${key}"]`)!;
const keys = () =>
    [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')].map(
        (el) => el.dataset.treeKey,
    );
function press(key: string, init: KeyboardEventInit) {
    const el = node(key);
    act(() => el.focus());
    fireEvent.keyDown(el, init);
}
const flush = () =>
    act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
    });
function choose(testid: string) {
    const row = document.querySelector<HTMLElement>(`[data-testid="${testid}"]`)!;
    act(() => row.focus());
    fireEvent.keyDown(row, { key: 'Enter' });
}

describe('TreeDiagram', () => {
    it('draws a named tree of treeitems in depth-first order, the open levels only', () => {
        draw();
        expect(document.querySelector('[role="tree"]')!.getAttribute('aria-label')).toBe(
            'Workshop people',
        );
        expect(keys()).toEqual(['owner', 'bench', 'shop', 'fleet']);
        const fleet = node('fleet');
        expect(fleet.getAttribute('aria-level')).toBe('2');
        expect(fleet.getAttribute('aria-posinset')).toBe('3');
        expect(fleet.getAttribute('aria-setsize')).toBe('3');
        expect(fleet.getAttribute('aria-expanded')).toBe('false');
        expect(fleet.getAttribute('aria-label')).toBe('Hire fleet, Tom Albers, 2 more');
        expect(node('owner').getAttribute('aria-expanded')).toBe('true');
    });

    it('places the cards from the core layout and joins them with connectors', () => {
        draw();
        expect(node('owner').style.top).toBe('0px');
        expect(Number.parseFloat(node('bench').style.top)).toBe(64 + 48);
        expect(document.querySelectorAll('[data-slot="tree-diagram-link"]')).toHaveLength(3);
        const more = [...document.querySelectorAll('[data-slot="tree-diagram-more"]')];
        expect(more.map((el) => el.textContent)).toEqual(['+2', '+1', '+2']);
    });

    it('draws the tone on the start edge, the face and the matched text', () => {
        draw({ query: 'jonas' });
        expect(node('bench').className).toContain('border-s-success');
        expect(node('owner').textContent).toContain('ML');
        const marks = [...document.querySelectorAll('mark')].map((el) => el.textContent);
        expect(marks).toContain('Jonas');
    });

    it('opens and enters with ArrowRight, climbs with ArrowLeft and walks with the arrows', () => {
        const onOpenChange = vi.fn();
        const view = draw({ onOpenChange });
        press('bench', { key: 'ArrowRight' });
        expect(onOpenChange).toHaveBeenLastCalledWith(['owner', 'bench']);
        view.again({ open: ['owner', 'bench'], onOpenChange });
        press('bench', { key: 'ArrowRight' });
        expect(document.activeElement).toBe(node('jonas'));
        press('jonas', { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(node('bench'));
        press('bench', { key: 'End' });
        expect(document.activeElement).toBe(node('fleet'));
    });

    it('selects with Space and a press, and opens a node with Enter', () => {
        const onSelectedChange = vi.fn();
        const onNodeOpen = vi.fn();
        draw({ onSelectedChange, onNodeOpen });
        press('shop', { key: ' ' });
        expect(onSelectedChange).toHaveBeenLastCalledWith('shop');
        press('shop', { key: 'Enter' });
        expect(onNodeOpen.mock.calls[0]![0]).toMatchObject({ key: 'shop' });
        fireEvent.click(node('bench'));
        expect(onSelectedChange).toHaveBeenLastCalledWith('bench');
    });

    it('draws the path of a selected node in the primary ink', () => {
        draw({ selected: 'bench' });
        const paths = [...document.querySelectorAll('[data-slot="tree-diagram-link"]')];
        expect(paths.filter((el) => el.classList.contains('stroke-primary'))).toHaveLength(1);
        expect(node('bench').className).toContain('ring-primary');
    });

    it('toggles, extends and selects every drawn node under multiple', () => {
        const onSelectedChange = vi.fn();
        const view = draw({ selection: 'multiple', selected: [], onSelectedChange });
        expect(document.querySelector('[role="tree"]')!.getAttribute('aria-multiselectable')).toBe(
            'true',
        );
        press('bench', { key: ' ' });
        expect(onSelectedChange).toHaveBeenLastCalledWith(['bench']);
        view.again({ selection: 'multiple', selected: ['bench'], onSelectedChange });
        press('bench', { key: 'ArrowDown', shiftKey: true });
        expect(onSelectedChange).toHaveBeenLastCalledWith(['bench', 'shop']);
        press('bench', { key: 'a', ctrlKey: true });
        expect(onSelectedChange).toHaveBeenLastCalledWith(['owner', 'bench', 'shop', 'fleet']);
    });

    it('hides what the filter does not find, counts the hits and shuts what it opened', () => {
        const onOpenChange = vi.fn();
        const onMatchChange = vi.fn();
        const view = draw({ onOpenChange, onMatchChange });
        view.again({ query: 'mechanic', onOpenChange, onMatchChange });
        expect(onOpenChange).toHaveBeenLastCalledWith(['owner', 'bench']);
        view.again({ query: 'mechanic', open: ['owner', 'bench'], onOpenChange, onMatchChange });
        expect(keys()).toEqual(['owner', 'bench', 'jonas', 'ada']);
        expect(document.querySelector('[data-slot="tree-diagram-live"]')!.textContent).toBe(
            '1 of 2',
        );
        expect(node('jonas').className).toContain('ring-warning');
        expect(onMatchChange).toHaveBeenLastCalledWith({ index: 1, count: 2, key: 'jonas' });
        view.again({ query: '', open: ['owner', 'bench'], onOpenChange, onMatchChange });
        expect(onOpenChange).toHaveBeenLastCalledWith(['owner']);
    });

    it('says No match and draws the whole tree for a filter with no hit', () => {
        draw({ query: 'saddle' });
        expect(document.querySelector('[data-slot="tree-diagram-live"]')!.textContent).toBe(
            'No match',
        );
        expect(keys()).toEqual(['owner', 'bench', 'shop', 'fleet']);
    });

    it('zooms with the plate and the keys, aria-disabled at the ends', () => {
        const onZoomChange = vi.fn();
        const view = draw({ zoom: 2, onZoomChange });
        const zoomIn = document.querySelector<HTMLElement>('[data-slot="tree-diagram-zoom-in"]')!;
        expect(zoomIn.getAttribute('aria-disabled')).toBe('true');
        fireEvent.click(zoomIn);
        expect(onZoomChange).not.toHaveBeenCalled();
        fireEvent.click(document.querySelector('[data-slot="tree-diagram-zoom-out"]')!);
        expect(onZoomChange).toHaveBeenLastCalledWith(1.75);
        view.again({ zoom: 1.75, onZoomChange });
        press('owner', { key: '-' });
        expect(onZoomChange).toHaveBeenLastCalledWith(1.5);
        view.again({ zoom: 1.5, onZoomChange });
        // The canvas is drawn at the zoom, never scaled: only a node's content is.
        expect(document.querySelector<HTMLElement>('[role="tree"]')!.style.transform).toBe('');
        expect(node('owner').style.width).toBe('300px');
        // A keyboard zoom is said politely.
        expect(document.querySelector('[data-slot="tree-diagram-live"]')!.textContent).toBe(
            'Zoom 150%',
        );
    });

    it('opens the menu with Shift+F10 and shows the tree from a node, with a trail back', async () => {
        const onRootChange = vi.fn();
        const view = draw({ onRootChange });
        press('fleet', { key: 'F10', shiftKey: true });
        await flush();
        const show = document.querySelector<HTMLElement>('[data-testid="tree-diagram-show-from"]');
        expect(show).not.toBeNull();
        // A locked node offers no Move.
        expect(document.querySelector('[data-testid="tree-diagram-move"]')).toBeNull();
        fireEvent.click(show!);
        await flush();
        expect(onRootChange).toHaveBeenLastCalledWith('fleet');
        view.again({ root: 'fleet', onRootChange });
        expect(keys()[0]).toBe('fleet');
        expect(node('fleet').getAttribute('aria-level')).toBe('1');
        const crumbs = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="tree-diagram-crumb"]'),
        ];
        expect(crumbs.map((el) => el.textContent)).toEqual(['Workshop people', 'Mara Lind']);
        fireEvent.click(crumbs[0]!);
        expect(onRootChange).toHaveBeenLastCalledWith(null);
    });

    it('asks for an unloaded branch, draws a spinner, and a retry card when it fails', async () => {
        let fail: (error: Error) => void = () => {};
        const onLoad = vi.fn(() => new Promise((_resolve, reject) => (fail = reject)));
        const nodes = [
            ...PEOPLE,
            { key: 'stock', parentKey: 'owner', label: 'Stock', unloaded: true },
        ];
        const view = draw({ nodes, onLoad });
        press('stock', { key: 'ArrowRight' });
        expect(onLoad).toHaveBeenCalledWith('stock');
        expect(node('stock').getAttribute('aria-busy')).toBe('true');
        view.again({ nodes, onLoad, open: ['owner', 'stock'] });
        await act(async () => fail(new Error('offline')));
        const items = [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')];
        const failed = items.at(-1)!;
        expect(failed.textContent).toContain('Could not load this branch');
        fireEvent.click(failed);
        expect(onLoad).toHaveBeenCalledTimes(2);
    });

    it('carries a node with the menu and keeps or refuses the move by the answer', async () => {
        const requests: TreeDiagramMoveRequest[] = [];
        let answer: TreeDiagramMoveAnswer = 'The bench is full';
        draw({
            open: ['owner', 'bench'],
            onMove: (request) => {
                requests.push(request);
                return answer;
            },
        });
        press('ada', { key: 'ContextMenu' });
        await flush();
        choose('tree-diagram-move');
        await flush();
        expect(document.querySelector('[data-slot="tree-diagram-hint"]')).not.toBeNull();
        expect(document.activeElement).toBe(node('ada'));
        press('ada', { key: 'ArrowUp' });
        press('ada', { key: ' ' });
        expect(requests[0]).toMatchObject({ key: 'ada', parentKey: 'bench', index: 0, by: 'key' });
        expect(document.querySelector('[data-slot="tree-diagram-refusal"]')!.textContent).toBe(
            'Ada Novak was not moved: The bench is full',
        );
        answer = true;
        press('ada', { key: 'ContextMenu' });
        await flush();
        choose('tree-diagram-move');
        await flush();
        act(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        });
        await flush();
        expect(requests).toHaveLength(1);
    });

    it('draws the pill template with a tone dot', () => {
        draw({ template: 'pill' });
        expect(node('bench').className).toContain('rounded-full');
        expect(node('bench').querySelector('.bg-success')).not.toBeNull();
    });

    it("draws a caller's node content and an empty tree's content", () => {
        draw({ renderNode: ({ node: n }) => <b>{n.label}</b> });
        expect(node('owner').querySelector('b')!.textContent).toBe('Mara Lind');
        cleanup();
        draw({ nodes: [], empty: 'No people yet' });
        expect(document.querySelector('[data-slot="tree-diagram-empty"]')!.textContent).toBe(
            'No people yet',
        );
        cleanup();
        draw({ nodes: [] });
        expect(document.querySelector('[data-slot="tree-diagram-empty"]')!.textContent).toBe(
            'Nothing to show',
        );
    });

    it('draws only the nodes in view under virtual, and the focused one', () => {
        const many: TreeDiagramNode[] = [{ key: 'top', label: 'Top' }];
        for (let at = 0; at < 300; at++)
            many.push({ key: `n${at}`, parentKey: 'top', label: `Bike ${at}` });
        draw({ nodes: many, open: ['top'] });
        const drawn = keys().length;
        expect(drawn).toBeGreaterThan(1);
        expect(drawn).toBeLessThan(301);
    });

    it('draws an indented outline below the breakpoint', () => {
        const mql = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
        vi.stubGlobal(
            'matchMedia',
            vi.fn(() => mql),
        );
        draw();
        const rows = [...document.querySelectorAll<HTMLElement>('[data-slot="tree-diagram-row"]')];
        expect(rows).toHaveLength(4);
        expect(rows[1]!.style.paddingInlineStart).toBe('24px');
        expect(rows[1]!.className).toContain('focus-visible:ring-inset');
    });

    it('keeps the rings at 2px at 25%: the box is sized at the zoom and only its content scales', () => {
        draw({ zoom: 0.25 });
        const owner = node('owner');
        expect(owner.style.width).toBe('50px');
        expect(owner.style.height).toBe('16px');
        expect(owner.style.transform).toBe('');
        expect(owner.className).toContain('focus-visible:ring-2');
        const box = document.querySelector('[data-slot="tree-diagram-box"]');
        for (let at = owner.parentElement; at !== null && at !== box; at = at.parentElement)
            expect(at.style.transform).toBe('');
        const content = owner.querySelector<HTMLElement>(
            '[data-slot="tree-diagram-node-content"]',
        )!;
        expect(content.style.transform).toBe('scale(0.25)');
        expect(content.style.width).toBe('184px');
    });

    it('always draws the tab stop under virtual, wherever it is', async () => {
        const many: TreeDiagramNode[] = [{ key: 'top', label: 'Top' }];
        for (let at = 0; at < 300; at++)
            many.push({ key: `n${at}`, parentKey: 'top', label: `Bike ${at}` });
        const view = draw({ nodes: many, open: ['top'] });
        await flush();
        const stops = () =>
            [...document.querySelectorAll<HTMLElement>('[role="treeitem"][tabindex="0"]')].map(
                (el) => el.dataset.treeKey,
            );
        expect(stops()).toEqual(['top']);
        view.again({ nodes: many, open: ['top'], selected: 'n299' });
        expect(stops()).toEqual(['n299']);
    });

    it('asks for every unloaded node `*` opens', async () => {
        const onLoad = vi.fn((key: string) => new Promise(() => void key));
        const nodes = [
            { key: 'top', label: 'Stock' },
            { key: 'tyres', parentKey: 'top', label: 'Tyres', unloaded: true },
            { key: 'tubes', parentKey: 'top', label: 'Tubes', unloaded: true },
        ];
        draw({ nodes, onLoad, openDepth: 1 });
        press('tyres', { key: '*' });
        await flush();
        expect(onLoad.mock.calls.map(([key]) => key).sort()).toEqual(['tubes', 'tyres']);
    });

    it('asks for an unloaded node that is open from the first render, once', async () => {
        const onLoad = vi.fn((key: string) => new Promise(() => void key));
        const nodes = [
            { key: 'top', label: 'Stock' },
            { key: 'tyres', parentKey: 'top', label: 'Tyres', unloaded: true },
        ];
        // Under StrictMode's second run of the effects too.
        render(
            <StrictMode>
                <TreeDiagram nodes={nodes} label="Stock" onLoad={onLoad} open={['top', 'tyres']} />
            </StrictMode>,
        );
        await flush();
        expect(onLoad.mock.calls.map(([key]) => key)).toEqual(['tyres']);
    });

    it('opens the nodes that arrive later to openDepth, until the open set is touched', async () => {
        const view = draw({ openDepth: 2 });
        const parts = [
            { key: 'parts', parentKey: 'owner', label: 'Parts store' },
            { key: 'bolts', parentKey: 'parts', label: 'Bolts' },
        ];
        view.again({ nodes: [...PEOPLE, ...parts], openDepth: 2 });
        await flush();
        expect(keys()).toContain('bolts');
        press('bench', { key: 'ArrowLeft' });
        await flush();
        const more = [
            { key: 'paint', parentKey: 'owner', label: 'Paint shop' },
            { key: 'spray', parentKey: 'paint', label: 'Spray booth' },
        ];
        view.again({ nodes: [...PEOPLE, ...parts, ...more], openDepth: 2 });
        await flush();
        expect(keys()).toContain('paint');
        expect(keys()).not.toContain('spray');
    });

    it('zooms smoothly with Ctrl and the wheel, about the pointer past the padding', async () => {
        const onZoomChange = vi.fn();
        draw({ onZoomChange });
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        box.style.padding = '4px';
        box.scrollLeft = 100;
        fireEvent.scroll(box);
        const wheel = (init: WheelEventInit) =>
            act(() => {
                box.dispatchEvent(
                    new WheelEvent('wheel', {
                        bubbles: true,
                        cancelable: true,
                        ctrlKey: true,
                        ...init,
                    }),
                );
            });
        wheel({ deltaY: -5, clientX: 54, clientY: 4 });
        wheel({ deltaY: -5, clientX: 54, clientY: 4 });
        // Two small steps add up rather than rounding back to 100%.
        expect(onZoomChange.mock.calls.map(([z]) => z)).toEqual([1.01, 1.02]);
        const first = Math.round((100 + 50) * 1.01 - 50);
        expect(box.scrollLeft).toBe(Math.round(((first + 50) * 1.02) / 1.01 - 50));
        wheel({ deltaY: 3, deltaMode: 1 });
        expect(onZoomChange).toHaveBeenLastCalledWith(
            Math.round(1.02 * Math.exp(-48 * 0.002) * 100) / 100,
        );
        await flush();
    });

    it('pinches with two fingers on the box', () => {
        const onZoomChange = vi.fn();
        draw({ onZoomChange });
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        const touch = (
            on: (el: Element, init: object) => boolean,
            pointerId: number,
            clientX: number,
        ) => on(box, { pointerId, pointerType: 'touch', clientX, clientY: 50 });
        touch(fireEvent.pointerDown, 1, 100);
        touch(fireEvent.pointerDown, 2, 200);
        touch(fireEvent.pointerMove, 2, 300);
        expect(onZoomChange).toHaveBeenLastCalledWith(2);
        touch(fireEvent.pointerUp, 2, 300);
        touch(fireEvent.pointerMove, 1, 50);
        expect(onZoomChange).toHaveBeenCalledTimes(1);
    });

    it('scrolls left to right on a right-to-left page and mirrors the tree inside', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        render(<TreeDiagram nodes={PEOPLE} label="Workshop people" openDepth={1} />, {
            container: host,
        });
        await flush();
        expect(document.querySelector('[data-slot="tree-diagram-box"]')!.getAttribute('dir')).toBe(
            'ltr',
        );
        expect(document.querySelector('[role="tree"]')!.getAttribute('dir')).toBe('rtl');
        const left = (key: string) => Number.parseFloat(node(key).style.left);
        expect(left('bench')).toBeGreaterThan(left('fleet'));
    });

    it('draws the window in view on a right-to-left page, the root revealed at the right', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        const many: TreeDiagramNode[] = [{ key: 'top', label: 'Top' }];
        for (let at = 0; at < 300; at++)
            many.push({ key: `n${at}`, parentKey: 'top', label: `Bike ${at}` });
        render(<TreeDiagram nodes={many} label="Bikes" open={['top']} />, { container: host });
        await flush();
        await flush();
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        expect(box.scrollLeft).toBeGreaterThan(30_000);
        expect(Number.parseFloat(node('top').style.left)).toBeGreaterThanOrEqual(box.scrollLeft);
        for (const el of document.querySelectorAll<HTMLElement>('[role="treeitem"]')) {
            const left = Number.parseFloat(el.style.left);
            expect(left).toBeGreaterThan(box.scrollLeft - 96 - 200);
            expect(left).toBeLessThan(box.scrollLeft + 1200 + 96);
        }
    });

    it('grows and shrinks a Shift range from its anchor, keeping what was chosen before it', () => {
        const onSelectedChange = vi.fn();
        draw({ selection: 'multiple', open: ['owner', 'bench'], onSelectedChange });
        const last = () => onSelectedChange.mock.calls.at(-1)![0] as string[];
        fireEvent.click(node('owner'));
        fireEvent.click(node('fleet'), { ctrlKey: true });
        expect(last()).toEqual(['owner', 'fleet']);
        fireEvent.click(node('bench'), { shiftKey: true });
        expect([...last()].sort()).toEqual(['ada', 'bench', 'fleet', 'jonas', 'owner', 'shop']);
        fireEvent.click(node('shop'), { shiftKey: true });
        expect([...last()].sort()).toEqual(['fleet', 'owner', 'shop']);
    });

    it('draws the zoom plate and the minimap on the card ground with surface="card"', () => {
        const view = draw({ surface: 'card', minimap: true });
        const zoomPlate = () => document.querySelector('[data-slot="tree-diagram-zoom"]')!;
        expect(zoomPlate().classList).toContain('bg-card');
        expect(document.querySelector('[data-slot="tree-diagram-minimap"]')!.classList).toContain(
            'bg-card',
        );
        view.again({ surface: 'page', minimap: true });
        expect(zoomPlate().classList).toContain('bg-background');
    });

    it('drops with Tab, ignores a held Space and puts the node back with Escape', async () => {
        const requests: TreeDiagramMoveRequest[] = [];
        draw({
            open: ['owner', 'bench'],
            onMove: (request) => {
                requests.push(request);
                return true;
            },
        });
        const lift = async () => {
            press('ada', { key: 'ContextMenu' });
            await flush();
            choose('tree-diagram-move');
            await flush();
        };
        const hint = () => document.querySelector('[data-slot="tree-diagram-hint"]');
        await lift();
        press('ada', { key: 'ArrowUp' });
        press('ada', { key: ' ', repeat: true });
        expect(hint()).not.toBeNull();
        press('ada', { key: 'Tab' });
        await flush();
        expect(requests).toHaveLength(1);
        expect(hint()).toBeNull();
        await lift();
        press('ada', { key: 'ArrowDown' });
        fireEvent.keyDown(node('ada'), { key: 'Escape' });
        await flush();
        expect(hint()).toBeNull();
        expect(requests).toHaveLength(1);
    });

    it('clears the filter on a lift, and speaks the count again when the filter changes', async () => {
        const onQueryChange = vi.fn();
        const view = draw({
            open: ['owner', 'bench'],
            onMove: () => true,
            defaultQuery: 'Novak',
            onQueryChange,
        });
        await flush();
        press('ada', { key: 'ContextMenu' });
        await flush();
        choose('tree-diagram-move');
        await flush();
        expect(onQueryChange).toHaveBeenLastCalledWith('');
        act(() => {
            window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
        });
        await flush();
        view.again({ open: ['owner', 'bench'], onMove: () => true, query: 'Lea' });
        await flush();
        expect(document.querySelector('[data-slot="tree-diagram-live"]')!.textContent).toBe(
            '1 of 2',
        );
    });

    it('lays out a compact stack clear of the branch beside it', async () => {
        draw({ compact: true, open: ['owner', 'bench', 'shop', 'fleet', 'tom'] });
        await flush();
        const boxes = [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')].map(
            (el) =>
                [
                    parseFloat(el.style.left),
                    parseFloat(el.style.top),
                    parseFloat(el.style.width),
                    parseFloat(el.style.height),
                ] as const,
        );
        for (let i = 0; i < boxes.length; i++)
            for (let j = i + 1; j < boxes.length; j++) {
                const [ax, ay, aw, ah] = boxes[i]!;
                const [bx, by, bw, bh] = boxes[j]!;
                expect(ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah).toBe(false);
            }
    });

    it('keeps the drop line when the caller applies the move and the new rows arrive', async () => {
        const ada = PEOPLE.find((n) => n.key === 'ada')!;
        const rest = PEOPLE.filter((n) => n.key !== 'ada');
        const at = rest.findIndex((n) => n.key === 'jonas');
        const moved = [...rest.slice(0, at), ada, ...rest.slice(at)];
        function Host() {
            const [nodes, setNodes] = useState(PEOPLE);
            return (
                <TreeDiagram
                    nodes={nodes}
                    label="Workshop people"
                    open={['owner', 'bench']}
                    onMove={() => {
                        setNodes(moved);
                        return true;
                    }}
                />
            );
        }
        render(<Host />);
        press('ada', { key: 'ContextMenu' });
        await flush();
        choose('tree-diagram-move');
        await flush();
        press('ada', { key: 'ArrowUp' });
        press('ada', { key: ' ' });
        await flush();
        expect(keys().slice(0, 4)).toEqual(['owner', 'bench', 'ada', 'jonas']);
        expect(document.querySelector('[data-slot="tree-diagram-live"]')!.textContent).toBe(
            'Ada Novak dropped in Repair bench, 1 of 2.',
        );
    });

    it('says the lift under a filter, which the lift clears', async () => {
        draw({ open: ['owner', 'bench'], onMove: () => true, defaultQuery: 'Novak' });
        await flush();
        press('ada', { key: 'ContextMenu' });
        await flush();
        choose('tree-diagram-move');
        await flush();
        expect(document.querySelector('[data-slot="tree-diagram-live"]')!.textContent).toBe(
            'Ada Novak picked up, in Repair bench, 2 of 2.',
        );
    });

    it('starts a Shift range from what a press chose, with a controlled selection', () => {
        function Host() {
            const [selected, setSelected] = useState<string[]>(['shop']);
            return (
                <TreeDiagram
                    nodes={PEOPLE}
                    label="Workshop people"
                    openDepth={1}
                    selection="multiple"
                    selected={selected}
                    onSelectedChange={(value) => setSelected(value as string[])}
                />
            );
        }
        render(<Host />);
        fireEvent.click(node('owner'));
        fireEvent.click(node('bench'), { shiftKey: true });
        expect(
            [...document.querySelectorAll('[aria-selected="true"]')].map(
                (el) => (el as HTMLElement).dataset.treeKey,
            ),
        ).toEqual(['owner', 'bench']);
    });

    it('scrolls on Fit and on a single hit when the zoom does not change', async () => {
        const onZoomChange = vi.fn();
        const view = draw({ defaultQuery: 'Novak', open: ['owner', 'bench'], onZoomChange });
        await flush();
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 300 });
        Object.defineProperty(box, 'clientHeight', { configurable: true, value: 200 });
        const fit = () =>
            fireEvent.click(document.querySelector('[data-slot="tree-diagram-fit"]')!);
        fit();
        const zoomed = onZoomChange.mock.calls.at(-1)![0] as number;
        view.again({ defaultQuery: 'Novak', open: ['owner', 'bench'], zoom: zoomed, onZoomChange });
        const fitted = box.scrollLeft;
        box.scrollLeft = 9999;
        fit();
        expect(box.scrollLeft).toBe(fitted);
        box.scrollLeft = 9999;
        fireEvent.keyDown(document.querySelector('input')!, { key: 'Enter' });
        expect(box.scrollLeft).toBeLessThan(9999);
    });

    it('fits the focused branch from the plate', () => {
        const onZoomChange = vi.fn();
        draw({ onZoomChange });
        press('bench', { key: 'ArrowDown' });
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 300 });
        Object.defineProperty(box, 'clientHeight', { configurable: true, value: 200 });
        const plate = document.querySelector<HTMLElement>('[data-slot="tree-diagram-fit-branch"]')!;
        expect(plate.getAttribute('aria-label')).toBe('Fit the branch');
        fireEvent.click(plate);
        // The focused branch is one card, which fits a 300px box at more than 100%.
        expect(onZoomChange.mock.calls.at(-1)![0]).toBeGreaterThan(1);
    });

    it('keeps a two-finger touch from the browser, and one finger scrolls', () => {
        draw();
        const box = document.querySelector('[data-slot="tree-diagram-box"]')!;
        const move = (length: number) => {
            const event = new Event('touchmove', { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'touches', { value: { length } });
            box.dispatchEvent(event);
            return event.defaultPrevented;
        };
        expect(move(2)).toBe(true);
        expect(move(1)).toBe(false);
    });

    it('says a zoom by key under a controlled zoom', () => {
        const onZoomChange = vi.fn();
        draw({ zoom: 1, onZoomChange });
        press('owner', { key: '+' });
        expect(onZoomChange).toHaveBeenLastCalledWith(1.25);
        expect(document.querySelector('[data-slot="tree-diagram-live"]')!.textContent).toBe(
            'Zoom 125%',
        );
    });

    it('follows openDepth while the open set is untouched, a filter at mount included', async () => {
        const view = draw({ query: 'Novak' });
        await flush();
        expect(keys()).toContain('ada');
        view.again({ query: '' });
        await flush();
        view.again({ query: '', openDepth: 2 });
        await flush();
        expect(keys()).toContain('lea');
        press('shop', { key: 'ArrowLeft' });
        await flush();
        view.again({ query: '', openDepth: 3 });
        await flush();
        expect(keys()).not.toContain('lea');
    });

    it('centres the box on the point of the minimap that is pressed', async () => {
        draw({ minimap: true, zoom: 1.5 });
        await flush();
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        box.style.padding = '4px';
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 200 });
        fireEvent.scroll(box);
        const map = document.querySelector<SVGElement>('[data-slot="tree-diagram-minimap"]')!;
        map.style.padding = '6px';
        map.getBoundingClientRect = () => ({ left: 1000, top: 500 }) as DOMRect;
        const owner = map.querySelector('rect')!;
        // A press on the owner's picture: its place, at the zoom, after the box's 4px, centred.
        fireEvent.click(map, {
            clientX: 1000 + 6 + Number(owner.getAttribute('x')),
            clientY: 500 + 6 + Number(owner.getAttribute('y')),
        });
        expect(box.scrollLeft).toBeCloseTo(parseFloat(node('owner').style.left) + 4 - 100, 6);
    });

    it('pans by the page keys towards the start on a right-to-left page', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        render(<TreeDiagram nodes={PEOPLE} label="Workshop people" openDepth={1} />, {
            container: host,
        });
        await flush();
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        box.scrollLeft = 500;
        fireEvent.scroll(box);
        press('owner', { key: 'PageDown', shiftKey: true });
        expect(box.scrollLeft).toBeLessThan(500);
    });

    it('pans with the mouse off the scrollbars, until the button is up', () => {
        draw();
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 300 });
        Object.defineProperty(box, 'clientHeight', { configurable: true, value: 200 });
        box.getBoundingClientRect = () => ({ left: 0, top: 0 }) as DOMRect;
        const at = (on: (el: Element, init: object) => boolean, clientX: number, buttons = 1) =>
            on(box, {
                pointerId: 1,
                pointerType: 'mouse',
                button: 0,
                buttons,
                clientX,
                clientY: 100,
            });
        box.scrollLeft = 200;
        at(fireEvent.pointerDown, 310);
        at(fireEvent.pointerMove, 250);
        expect(box.scrollLeft).toBe(200);
        at(fireEvent.pointerDown, 100);
        at(fireEvent.pointerMove, 50);
        expect(box.scrollLeft).toBe(250);
        at(fireEvent.pointerMove, 0, 0);
        at(fireEvent.pointerMove, 20);
        expect(box.scrollLeft).toBe(250);
    });

    it('opens a branch from its "+n" count, which a press does not turn into a pan', () => {
        draw();
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        const capture = vi.fn();
        box.setPointerCapture = capture;
        box.scrollLeft = 200;
        const badge = [
            ...document.querySelectorAll<HTMLElement>('[data-slot="tree-diagram-more"]'),
        ].at(-1)!;
        const init = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientY: 10 };
        fireEvent.pointerDown(badge, { ...init, clientX: 10 });
        fireEvent.pointerMove(box, { ...init, clientX: 60 });
        expect(capture).not.toHaveBeenCalled();
        expect(box.scrollLeft).toBe(200);
        const before = keys().length;
        fireEvent.click(badge);
        expect(keys().length).toBeGreaterThan(before);
    });

    it('holds the pointer only once a press on the canvas moves past 3px', () => {
        draw();
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        const capture = vi.fn();
        box.setPointerCapture = capture;
        box.getBoundingClientRect = () => ({ left: 0, top: 0 }) as DOMRect;
        const at = (on: (el: Element, init: object) => boolean, clientX: number) =>
            on(box, {
                pointerId: 1,
                pointerType: 'mouse',
                button: 0,
                buttons: 1,
                clientX,
                clientY: 100,
            });
        at(fireEvent.pointerDown, 100);
        at(fireEvent.pointerMove, 102);
        expect(capture).not.toHaveBeenCalled();
        at(fireEvent.pointerMove, 90);
        expect(capture).toHaveBeenCalledWith(1);
    });

    it('keeps the scroll where it was when the caller refuses a zoom', () => {
        const onZoomChange = vi.fn();
        draw({ zoom: 1, onZoomChange });
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        box.scrollLeft = 100;
        fireEvent.scroll(box);
        const wheel = () =>
            act(() => {
                box.dispatchEvent(
                    new WheelEvent('wheel', {
                        bubbles: true,
                        cancelable: true,
                        ctrlKey: true,
                        deltaY: -5,
                        clientX: 50,
                    }),
                );
            });
        wheel();
        expect(box.scrollLeft).toBe(100);
        wheel();
        // Each refused step starts again from the zoom the caller holds.
        expect(onZoomChange.mock.calls.map(([z]) => z)).toEqual([1.01, 1.01]);
    });

    it('draws the minimap at its picture size inside its 6px padding', () => {
        draw({ minimap: true });
        const map = document.querySelector<SVGElement>('[data-slot="tree-diagram-minimap"]')!;
        expect([...map.classList]).toEqual(expect.arrayContaining(['box-content', 'p-1.5']));
        const width = Number(map.getAttribute('width'));
        const height = Number(map.getAttribute('height'));
        // The picture fits 160×100 and fills one of the two; the padding adds 12px to each.
        expect(width <= 160 && height <= 100).toBe(true);
        expect(width === 160 || height === 100).toBe(true);
    });

    it('says a pointer lift under a filter, which the lift clears', async () => {
        draw({ open: ['owner', 'bench'], onMove: () => true, defaultQuery: 'Novak' });
        await flush();
        const at = (type: string, x: number) =>
            new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                pointerId: 1,
                pointerType: 'mouse',
                isPrimary: true,
                button: 0,
                buttons: 1,
                clientX: x,
                clientY: 10,
            });
        act(() => {
            node('ada').dispatchEvent(at('pointerdown', 10));
        });
        await flush();
        act(() => {
            window.dispatchEvent(at('pointermove', 40));
        });
        await flush();
        expect(document.querySelector('[data-slot="tree-diagram-live"]')!.textContent).toBe(
            'Ada Novak picked up, in Repair bench, 2 of 2.',
        );
    });

    it('brings the tab stop into view on Fit when the caller refuses the zoom', async () => {
        draw({ zoom: 1, onZoomChange: () => {} });
        await flush();
        const box = document.querySelector<HTMLElement>('[data-slot="tree-diagram-box"]')!;
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 200 });
        Object.defineProperty(box, 'clientHeight', { configurable: true, value: 100 });
        box.scrollLeft = 5000;
        box.scrollTop = 5000;
        fireEvent.scroll(box);
        fireEvent.click(document.querySelector('[data-slot="tree-diagram-fit"]')!);
        await flush();
        expect(box.scrollLeft).toBeLessThan(5000);
    });
});

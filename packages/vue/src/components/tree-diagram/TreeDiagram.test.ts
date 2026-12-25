import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { h } from 'vue';
import TreeDiagram from './TreeDiagram.vue';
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

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
    vi.useRealTimers();
});

function mountTree(props: Record<string, unknown> = {}, slots = {}) {
    const wrapper = mount(TreeDiagram, {
        attachTo: document.body,
        props: { nodes: PEOPLE, label: 'Workshop people', openDepth: 1, ...props },
        slots,
    });
    mounted.push(wrapper);
    return wrapper;
}
const node = (wrapper: VueWrapper, key: string) =>
    wrapper.get<HTMLElement>(`[data-tree-key="${key}"]`);
const keys = (wrapper: VueWrapper) =>
    wrapper.findAll('[role="treeitem"]').map((el) => el.attributes('data-tree-key'));
async function press(wrapper: VueWrapper, key: string, init: KeyboardEventInit) {
    const el = node(wrapper, key).element;
    el.focus();
    el.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init }));
    await flushPromises();
}

describe('TreeDiagram', () => {
    it('draws a named tree of treeitems in depth-first order, the open levels only', () => {
        const wrapper = mountTree();
        const tree = wrapper.get('[role="tree"]');
        expect(tree.attributes('aria-label')).toBe('Workshop people');
        expect(keys(wrapper)).toEqual(['owner', 'bench', 'shop', 'fleet']);
        const fleet = node(wrapper, 'fleet');
        expect(fleet.attributes('aria-level')).toBe('2');
        expect(fleet.attributes('aria-posinset')).toBe('3');
        expect(fleet.attributes('aria-setsize')).toBe('3');
        expect(fleet.attributes('aria-expanded')).toBe('false');
        expect(fleet.attributes('aria-label')).toBe('Hire fleet, Tom Albers, 2 more');
        expect(node(wrapper, 'owner').attributes('aria-expanded')).toBe('true');
    });

    it('places the cards from the core layout and joins them with connectors', () => {
        const wrapper = mountTree();
        const owner = node(wrapper, 'owner').element;
        const bench = node(wrapper, 'bench').element;
        expect(owner.style.top).toBe('0px');
        expect(Number.parseFloat(bench.style.top)).toBe(64 + 48);
        expect(wrapper.findAll('[data-slot="tree-diagram-link"]')).toHaveLength(3);
        expect(wrapper.findAll('[data-slot="tree-diagram-more"]').map((el) => el.text())).toEqual([
            '+2',
            '+1',
            '+2',
        ]);
    });

    it('draws the tone on the start edge, the face and the matched text', () => {
        const wrapper = mountTree({ query: 'jonas' });
        expect(node(wrapper, 'bench').classes()).toContain('border-s-success');
        expect(node(wrapper, 'owner').text()).toContain('ML');
        expect(wrapper.findAll('mark').map((el) => el.text())).toContain('Jonas');
    });

    it('opens and enters with ArrowRight, climbs with ArrowLeft and walks with the arrows', async () => {
        const wrapper = mountTree();
        await press(wrapper, 'bench', { key: 'ArrowRight' });
        expect(wrapper.emitted('update:open')!.at(-1)).toEqual([['owner', 'bench']]);
        await wrapper.setProps({ open: ['owner', 'bench'] });
        await press(wrapper, 'bench', { key: 'ArrowRight' });
        expect(document.activeElement).toBe(node(wrapper, 'jonas').element);
        await press(wrapper, 'jonas', { key: 'ArrowLeft' });
        expect(document.activeElement).toBe(node(wrapper, 'bench').element);
        await press(wrapper, 'bench', { key: 'End' });
        expect(document.activeElement).toBe(node(wrapper, 'fleet').element);
    });

    it('selects with Space and a press, and opens a node with Enter', async () => {
        const wrapper = mountTree();
        await press(wrapper, 'shop', { key: ' ' });
        expect(wrapper.emitted('update:selected')!.at(-1)).toEqual(['shop']);
        await press(wrapper, 'shop', { key: 'Enter' });
        expect(wrapper.emitted('node-open')![0]![0]).toMatchObject({ key: 'shop' });
        await node(wrapper, 'bench').trigger('click');
        expect(wrapper.emitted('update:selected')!.at(-1)).toEqual(['bench']);
    });

    it('draws the path of a selected node in the primary ink', async () => {
        const wrapper = mountTree({ selected: 'bench' });
        const paths = wrapper.findAll('[data-slot="tree-diagram-link"]');
        expect(paths.filter((el) => el.classes().includes('stroke-primary'))).toHaveLength(1);
        expect(node(wrapper, 'bench').classes()).toContain('ring-primary');
    });

    it('toggles, extends and selects every drawn node under multiple', async () => {
        const wrapper = mountTree({ selection: 'multiple', selected: [] });
        expect(wrapper.get('[role="tree"]').attributes('aria-multiselectable')).toBe('true');
        await press(wrapper, 'bench', { key: ' ' });
        expect(wrapper.emitted('update:selected')!.at(-1)).toEqual([['bench']]);
        await wrapper.setProps({ selected: ['bench'] });
        await press(wrapper, 'bench', { key: 'ArrowDown', shiftKey: true });
        expect(wrapper.emitted('update:selected')!.at(-1)).toEqual([['bench', 'shop']]);
        await press(wrapper, 'bench', { key: 'a', ctrlKey: true });
        expect(wrapper.emitted('update:selected')!.at(-1)).toEqual([
            ['owner', 'bench', 'shop', 'fleet'],
        ]);
    });

    it('hides what the filter does not find, counts the hits and shuts what it opened', async () => {
        const wrapper = mountTree();
        await wrapper.setProps({ query: 'mechanic' });
        expect(wrapper.emitted('update:open')!.at(-1)).toEqual([['owner', 'bench']]);
        await wrapper.setProps({ open: ['owner', 'bench'] });
        expect(keys(wrapper)).toEqual(['owner', 'bench', 'jonas', 'ada']);
        expect(wrapper.get('[data-slot="tree-diagram-live"]').text()).toBe('1 of 2');
        expect(node(wrapper, 'jonas').classes()).toContain('ring-warning');
        expect(wrapper.emitted('match-change')!.at(-1)).toEqual([
            { index: 1, count: 2, key: 'jonas' },
        ]);
        await wrapper.setProps({ query: '' });
        expect(wrapper.emitted('update:open')!.at(-1)).toEqual([['owner']]);
    });

    it('says No match and draws the whole tree for a filter with no hit', async () => {
        const wrapper = mountTree({ query: 'saddle' });
        await flushPromises();
        expect(wrapper.get('[data-slot="tree-diagram-live"]').text()).toBe('No match');
        expect(keys(wrapper)).toEqual(['owner', 'bench', 'shop', 'fleet']);
    });

    it('zooms with the plate and the keys, aria-disabled at the ends', async () => {
        const wrapper = mountTree({ zoom: 2 });
        const zoomIn = wrapper.get('[data-slot="tree-diagram-zoom-in"]');
        expect(zoomIn.attributes('aria-disabled')).toBe('true');
        await zoomIn.trigger('click');
        expect(wrapper.emitted('update:zoom')).toBeUndefined();
        await wrapper.get('[data-slot="tree-diagram-zoom-out"]').trigger('click');
        expect(wrapper.emitted('update:zoom')!.at(-1)).toEqual([1.75]);
        // Without a listener the model is the family's own, so the key steps on from 1.75.
        await press(wrapper, 'owner', { key: '-' });
        expect(wrapper.emitted('update:zoom')!.at(-1)).toEqual([1.5]);
        // The canvas is drawn at the zoom, never scaled: only a node's content is.
        const canvas = wrapper.get<HTMLElement>('[role="tree"]').element;
        expect(canvas.style.transform).toBe('');
        expect(node(wrapper, 'owner').element.style.width).toBe('300px');
        // A keyboard zoom is said politely.
        expect(wrapper.get('[data-slot="tree-diagram-live"]').text()).toBe('Zoom 150%');
    });

    it('opens the menu with Shift+F10 and shows the tree from a node, with a trail back', async () => {
        const wrapper = mountTree();
        await press(wrapper, 'fleet', { key: 'F10', shiftKey: true });
        const show = document.querySelector<HTMLElement>('[data-testid="tree-diagram-show-from"]');
        expect(show).not.toBeNull();
        // A locked node offers no Move.
        expect(document.querySelector('[data-testid="tree-diagram-move"]')).toBeNull();
        show!.click();
        await flushPromises();
        expect(wrapper.emitted('update:root')!.at(-1)).toEqual(['fleet']);
        await wrapper.setProps({ root: 'fleet' });
        expect(keys(wrapper)[0]).toBe('fleet');
        expect(node(wrapper, 'fleet').attributes('aria-level')).toBe('1');
        const crumbs = wrapper.findAll('[data-slot="tree-diagram-crumb"]');
        expect(crumbs.map((el) => el.text())).toEqual(['Workshop people', 'Mara Lind']);
        await crumbs[0]!.trigger('click');
        expect(wrapper.emitted('update:root')!.at(-1)).toEqual([null]);
    });

    it('asks for an unloaded branch, draws a spinner, and a retry card when it fails', async () => {
        let fail: (error: Error) => void = () => {};
        const load = vi.fn(() => new Promise((_resolve, reject) => (fail = reject)));
        const nodes = [
            ...PEOPLE,
            { key: 'stock', parentKey: 'owner', label: 'Stock', unloaded: true },
        ];
        const wrapper = mountTree({ nodes, load });
        await press(wrapper, 'stock', { key: 'ArrowRight' });
        expect(load).toHaveBeenCalledWith('stock');
        expect(node(wrapper, 'stock').attributes('aria-busy')).toBe('true');
        await wrapper.setProps({ open: ['owner', 'stock'] });
        fail(new Error('offline'));
        await flushPromises();
        const failed = wrapper.findAll('[role="treeitem"]').at(-1)!;
        expect(failed.text()).toContain('Could not load this branch');
        await failed.trigger('click');
        expect(load).toHaveBeenCalledTimes(2);
    });

    it('carries a node with the menu and keeps or refuses the move by the answer', async () => {
        const requests: TreeDiagramMoveRequest[] = [];
        let answer: TreeDiagramMoveAnswer = 'The bench is full';
        const wrapper = mountTree({
            open: ['owner', 'bench'],
            move: (request: TreeDiagramMoveRequest) => {
                requests.push(request);
                return answer;
            },
        });
        await press(wrapper, 'ada', { key: 'ContextMenu' });
        document.querySelector<HTMLElement>('[data-testid="tree-diagram-move"]')!.click();
        await flushPromises();
        expect(wrapper.find('[data-slot="tree-diagram-hint"]').exists()).toBe(true);
        await press(wrapper, 'ada', { key: 'ArrowUp' });
        await press(wrapper, 'ada', { key: ' ' });
        expect(requests[0]).toMatchObject({ key: 'ada', parentKey: 'bench', index: 0, by: 'key' });
        expect(wrapper.get('[data-slot="tree-diagram-refusal"]').text()).toBe(
            'Ada Novak was not moved: The bench is full',
        );
        answer = true;
        await press(wrapper, 'ada', { key: 'ContextMenu' });
        document.querySelector<HTMLElement>('[data-testid="tree-diagram-move"]')!.click();
        await flushPromises();
        await press(wrapper, 'ada', { key: 'Escape' });
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await flushPromises();
        expect(requests).toHaveLength(1);
    });

    it('draws the pill template with a tone dot', () => {
        const wrapper = mountTree({ template: 'pill' });
        expect(node(wrapper, 'bench').classes()).toContain('rounded-full');
        expect(node(wrapper, 'bench').find('.bg-success').exists()).toBe(true);
    });

    it("draws a caller's node content and an empty tree's slot", () => {
        const wrapper = mountTree(
            {},
            { node: ({ node: n }: { node: TreeDiagramNode }) => h('b', n.label) },
        );
        expect(node(wrapper, 'owner').find('b').text()).toBe('Mara Lind');
        const empty = mountTree({ nodes: [] }, { empty: () => 'No people yet' });
        expect(empty.get('[data-slot="tree-diagram-empty"]').text()).toBe('No people yet');
        const plain = mountTree({ nodes: [] });
        expect(plain.get('[data-slot="tree-diagram-empty"]').text()).toBe('Nothing to show');
    });

    it('draws only the nodes in view under virtual, and the focused one', () => {
        const many: TreeDiagramNode[] = [{ key: 'top', label: 'Top' }];
        for (let at = 0; at < 300; at++)
            many.push({ key: `n${at}`, parentKey: 'top', label: `Bike ${at}` });
        const wrapper = mountTree({ nodes: many, open: ['top'] });
        const drawn = keys(wrapper).length;
        expect(drawn).toBeGreaterThan(1);
        expect(drawn).toBeLessThan(301);
    });

    it('draws an indented outline below the breakpoint', async () => {
        const mql = { matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() };
        vi.stubGlobal(
            'matchMedia',
            vi.fn(() => mql),
        );
        try {
            const wrapper = mountTree();
            await flushPromises();
            const rows = wrapper.findAll('[data-slot="tree-diagram-row"]');
            expect(rows).toHaveLength(4);
            expect(rows[1]!.attributes('style')).toContain('padding-inline-start: 24px');
            expect(rows[1]!.classes()).toContain('focus-visible:ring-inset');
        } finally {
            vi.unstubAllGlobals();
        }
    });

    it('keeps the rings at 2px at 25%: the box is sized at the zoom and only its content scales', () => {
        const wrapper = mountTree({ zoom: 0.25 });
        const owner = node(wrapper, 'owner').element;
        expect(owner.style.width).toBe('50px');
        expect(owner.style.height).toBe('16px');
        expect(owner.style.transform).toBe('');
        expect(owner.className).toContain('focus-visible:ring-2');
        const box = wrapper.get('[data-slot="tree-diagram-box"]').element;
        for (let at = owner.parentElement; at !== null && at !== box; at = at.parentElement)
            expect(at.style.transform).toBe('');
        const content = owner.querySelector<HTMLElement>(
            '[data-slot="tree-diagram-node-content"]',
        )!;
        expect(content.style.transform).toBe('scale(0.25)');
        // The start edge's 4px stays 4px, so the content is laid out in what is left of the box.
        expect(content.style.width).toBe('184px');
    });

    it('always draws the tab stop under virtual, wherever it is', async () => {
        const many: TreeDiagramNode[] = [{ key: 'top', label: 'Top' }];
        for (let at = 0; at < 300; at++)
            many.push({ key: `n${at}`, parentKey: 'top', label: `Bike ${at}` });
        const wrapper = mountTree({ nodes: many, open: ['top'] });
        await flushPromises();
        const stops = wrapper.findAll('[role="treeitem"][tabindex="0"]');
        expect(stops).toHaveLength(1);
        expect(stops[0]!.attributes('data-tree-key')).toBe('top');
        // A selected node far out of view is the tab stop, and is drawn.
        await wrapper.setProps({ selected: 'n299' });
        expect(
            wrapper
                .findAll('[role="treeitem"][tabindex="0"]')
                .map((el) => el.attributes('data-tree-key')),
        ).toEqual(['n299']);
    });

    it('asks for every unloaded node `*` opens', async () => {
        const load = vi.fn((key: string) => new Promise(() => void key));
        const nodes = [
            { key: 'top', label: 'Stock' },
            { key: 'tyres', parentKey: 'top', label: 'Tyres', unloaded: true },
            { key: 'tubes', parentKey: 'top', label: 'Tubes', unloaded: true },
        ];
        const wrapper = mountTree({ nodes, load, openDepth: 1 });
        await press(wrapper, 'tyres', { key: '*' });
        expect(load.mock.calls.map(([key]) => key).sort()).toEqual(['tubes', 'tyres']);
    });

    it('asks for an unloaded node that is open from the first render, once', async () => {
        const load = vi.fn((key: string) => new Promise(() => void key));
        const nodes = [
            { key: 'top', label: 'Stock' },
            { key: 'tyres', parentKey: 'top', label: 'Tyres', unloaded: true },
        ];
        mountTree({ nodes, load, open: ['top', 'tyres'] });
        await flushPromises();
        expect(load.mock.calls.map(([key]) => key)).toEqual(['tyres']);
    });

    it('opens the nodes that arrive later to openDepth, until the open set is touched', async () => {
        const wrapper = mountTree({ openDepth: 2 });
        const parts = [
            { key: 'parts', parentKey: 'owner', label: 'Parts store' },
            { key: 'bolts', parentKey: 'parts', label: 'Bolts' },
        ];
        await wrapper.setProps({ nodes: [...PEOPLE, ...parts] });
        expect(keys(wrapper)).toContain('bolts');
        await press(wrapper, 'bench', { key: 'ArrowLeft' });
        const more = [
            { key: 'paint', parentKey: 'owner', label: 'Paint shop' },
            { key: 'spray', parentKey: 'paint', label: 'Spray booth' },
        ];
        await wrapper.setProps({ nodes: [...PEOPLE, ...parts, ...more] });
        expect(keys(wrapper)).toContain('paint');
        expect(keys(wrapper)).not.toContain('spray');
    });

    it('zooms smoothly with Ctrl and the wheel, about the pointer past the padding', async () => {
        const wrapper = mountTree();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        box.style.padding = '4px';
        box.scrollLeft = 100;
        box.dispatchEvent(new Event('scroll'));
        const wheel = (init: WheelEventInit) =>
            box.dispatchEvent(
                new WheelEvent('wheel', {
                    bubbles: true,
                    cancelable: true,
                    ctrlKey: true,
                    ...init,
                }),
            );
        wheel({ deltaY: -5, clientX: 54, clientY: 4 });
        await flushPromises();
        wheel({ deltaY: -5, clientX: 54, clientY: 4 });
        await flushPromises();
        // Two small steps add up rather than rounding back to 100%.
        expect(wrapper.emitted('update:zoom')!.map(([z]) => z)).toEqual([1.01, 1.02]);
        // The canvas point under the pointer, 50px past the 4px padding, stays there at each step.
        const first = Math.round((100 + 50) * 1.01 - 50);
        expect(box.scrollLeft).toBe(Math.round(((first + 50) * 1.02) / 1.01 - 50));
        // A wheel that counts lines zooms by as much as its pixels would.
        wheel({ deltaY: 3, deltaMode: 1 });
        await flushPromises();
        expect(wrapper.emitted('update:zoom')!.at(-1)).toEqual([
            Math.round(1.02 * Math.exp(-48 * 0.002) * 100) / 100,
        ]);
    });

    it('pinches with two fingers on the box', async () => {
        const wrapper = mountTree();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        const touch = (type: string, id: number, x: number) =>
            box.dispatchEvent(
                Object.assign(new MouseEvent(type, { bubbles: true, clientX: x, clientY: 50 }), {
                    pointerId: id,
                    pointerType: 'touch',
                }),
            );
        touch('pointerdown', 1, 100);
        touch('pointerdown', 2, 200);
        touch('pointermove', 2, 300);
        await flushPromises();
        expect(wrapper.emitted('update:zoom')!.at(-1)).toEqual([2]);
        touch('pointerup', 2, 300);
        touch('pointermove', 1, 50);
        await flushPromises();
        expect(wrapper.emitted('update:zoom')).toHaveLength(1);
    });

    it('scrolls left to right on a right-to-left page and mirrors the tree inside', () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        host.style.direction = 'rtl';
        document.body.append(host);
        const wrapper = mount(TreeDiagram, {
            attachTo: host,
            props: { nodes: PEOPLE, label: 'Workshop people', openDepth: 1 },
        });
        mounted.push(wrapper);
        expect(wrapper.get('[data-slot="tree-diagram-box"]').attributes('dir')).toBe('ltr');
        return flushPromises().then(() => {
            expect(wrapper.get('[role="tree"]').attributes('dir')).toBe('rtl');
            // The first child is drawn at the inline start, which is the right.
            const left = (key: string) => Number.parseFloat(node(wrapper, key).element.style.left);
            expect(left('bench')).toBeGreaterThan(left('fleet'));
        });
    });

    it('draws the window in view on a right-to-left page, the root revealed at the right', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        const many: TreeDiagramNode[] = [{ key: 'top', label: 'Top' }];
        for (let at = 0; at < 300; at++)
            many.push({ key: `n${at}`, parentKey: 'top', label: `Bike ${at}` });
        const wrapper = mount(TreeDiagram, {
            attachTo: host,
            props: { nodes: many, label: 'Bikes', open: ['top'] },
        });
        mounted.push(wrapper);
        await flushPromises();
        await flushPromises();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        const top = Number.parseFloat(node(wrapper, 'top').element.style.left);
        // The root of a mirrored tree is far to the right, and the box scrolled to it.
        expect(box.scrollLeft).toBeGreaterThan(30_000);
        expect(top).toBeGreaterThanOrEqual(box.scrollLeft);
        for (const el of wrapper.findAll<HTMLElement>('[role="treeitem"]')) {
            const left = Number.parseFloat(el.element.style.left);
            expect(left).toBeGreaterThan(box.scrollLeft - 96 - 200);
            expect(left).toBeLessThan(box.scrollLeft + 1200 + 96);
        }
    });

    it('grows and shrinks a Shift range from its anchor, keeping what was chosen before it', async () => {
        const wrapper = mountTree({ selection: 'multiple', open: ['owner', 'bench'] });
        const last = () => wrapper.emitted('update:selected')!.at(-1)![0] as string[];
        await node(wrapper, 'owner').trigger('click');
        await node(wrapper, 'fleet').trigger('click', { ctrlKey: true });
        expect(last()).toEqual(['owner', 'fleet']);
        await node(wrapper, 'bench').trigger('click', { shiftKey: true });
        expect([...last()].sort()).toEqual(['ada', 'bench', 'fleet', 'jonas', 'owner', 'shop']);
        await node(wrapper, 'shop').trigger('click', { shiftKey: true });
        expect([...last()].sort()).toEqual(['fleet', 'owner', 'shop']);
    });

    it('draws the zoom plate and the minimap on the card ground with surface="card"', () => {
        const wrapper = mountTree({ surface: 'card', minimap: true });
        expect(wrapper.get('[data-slot="tree-diagram-zoom"]').classes()).toContain('bg-card');
        expect(wrapper.get('[data-slot="tree-diagram-minimap"]').classes()).toContain('bg-card');
        const page = mountTree({ minimap: true });
        expect(page.get('[data-slot="tree-diagram-zoom"]').classes()).toContain('bg-background');
    });

    it('drops with Tab, ignores a held Space and puts the node back with Escape', async () => {
        const requests: TreeDiagramMoveRequest[] = [];
        const wrapper = mountTree({
            open: ['owner', 'bench'],
            move: (request: TreeDiagramMoveRequest) => {
                requests.push(request);
                return true;
            },
        });
        const lift = async () => {
            await press(wrapper, 'ada', { key: 'ContextMenu' });
            document.querySelector<HTMLElement>('[data-testid="tree-diagram-move"]')!.click();
            await flushPromises();
        };
        await lift();
        await press(wrapper, 'ada', { key: 'ArrowUp' });
        await press(wrapper, 'ada', { key: ' ', repeat: true });
        expect(wrapper.find('[data-slot="tree-diagram-hint"]').exists()).toBe(true);
        await press(wrapper, 'ada', { key: 'Tab' });
        expect(requests).toHaveLength(1);
        expect(wrapper.find('[data-slot="tree-diagram-hint"]').exists()).toBe(false);
        await lift();
        await press(wrapper, 'ada', { key: 'ArrowDown' });
        node(wrapper, 'ada').element.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        expect(wrapper.find('[data-slot="tree-diagram-hint"]').exists()).toBe(false);
        expect(requests).toHaveLength(1);
    });

    it('clears the filter on a lift, and speaks the count again when the filter changes', async () => {
        const wrapper = mountTree({ open: ['owner', 'bench'], move: () => true, query: 'Novak' });
        await flushPromises();
        await press(wrapper, 'ada', { key: 'ContextMenu' });
        document.querySelector<HTMLElement>('[data-testid="tree-diagram-move"]')!.click();
        await flushPromises();
        expect(wrapper.emitted('update:query')!.at(-1)).toEqual(['']);
        await press(wrapper, 'ada', { key: 'Escape' });
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        await flushPromises();
        await wrapper.setProps({ query: 'Lea' });
        await flushPromises();
        expect(wrapper.get('[data-slot="tree-diagram-live"]').text()).toBe('1 of 2');
    });

    it('lays out a compact stack clear of the branch beside it', async () => {
        const wrapper = mountTree({
            compact: true,
            open: ['owner', 'bench', 'shop', 'fleet', 'tom'],
        });
        await flushPromises();
        const boxes = wrapper.findAll<HTMLElement>('[role="treeitem"]').map((el) => {
            const s = el.element.style;
            return [
                parseFloat(s.left),
                parseFloat(s.top),
                parseFloat(s.width),
                parseFloat(s.height),
            ] as const;
        });
        for (let i = 0; i < boxes.length; i++)
            for (let j = i + 1; j < boxes.length; j++) {
                const [ax, ay, aw, ah] = boxes[i]!;
                const [bx, by, bw, bh] = boxes[j]!;
                expect(ax < bx + bw && bx < ax + aw && ay < by + bh && by < ay + ah).toBe(false);
            }
    });

    it('keeps the drop line when the caller applies the move and the new rows arrive', async () => {
        const wrapper: VueWrapper = mountTree({
            open: ['owner', 'bench'],
            move: () => {
                const ada = PEOPLE.find((n) => n.key === 'ada')!;
                const rest = PEOPLE.filter((n) => n.key !== 'ada');
                const at = rest.findIndex((n) => n.key === 'jonas');
                void wrapper.setProps({ nodes: [...rest.slice(0, at), ada, ...rest.slice(at)] });
                return true;
            },
        });
        const live = () => wrapper.get('[data-slot="tree-diagram-live"]').text();
        await press(wrapper, 'ada', { key: 'ContextMenu' });
        document.querySelector<HTMLElement>('[data-testid="tree-diagram-move"]')!.click();
        await flushPromises();
        await press(wrapper, 'ada', { key: 'ArrowUp' });
        await press(wrapper, 'ada', { key: ' ' });
        await flushPromises();
        expect(keys(wrapper).slice(0, 4)).toEqual(['owner', 'bench', 'ada', 'jonas']);
        expect(live()).toBe('Ada Novak dropped in Repair bench, 1 of 2.');
    });

    it('says the lift under a filter, which the lift clears', async () => {
        const wrapper = mountTree({ open: ['owner', 'bench'], move: () => true, query: 'Novak' });
        await flushPromises();
        await press(wrapper, 'ada', { key: 'ContextMenu' });
        document.querySelector<HTMLElement>('[data-testid="tree-diagram-move"]')!.click();
        await flushPromises();
        expect(wrapper.emitted('update:query')!.at(-1)).toEqual(['']);
        await wrapper.setProps({ query: '' });
        expect(wrapper.get('[data-slot="tree-diagram-live"]').text()).toBe(
            'Ada Novak picked up, in Repair bench, 2 of 2.',
        );
    });

    it('starts a Shift range from what a press chose, with a controlled selection', async () => {
        const wrapper = mountTree({
            selection: 'multiple',
            selected: ['shop'],
            'onUpdate:selected': (value: string[]) => wrapper.setProps({ selected: value }),
        });
        await node(wrapper, 'owner').trigger('click');
        await node(wrapper, 'bench').trigger('click', { shiftKey: true });
        expect(wrapper.emitted('update:selected')!.at(-1)).toEqual([['owner', 'bench']]);
    });

    it('scrolls on Fit and on a single hit when the zoom does not change', async () => {
        const wrapper = mountTree({ query: 'Novak', open: ['owner', 'bench'] });
        await flushPromises();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 300 });
        Object.defineProperty(box, 'clientHeight', { configurable: true, value: 200 });
        const fit = wrapper.get('[data-slot="tree-diagram-fit"]');
        await fit.trigger('click');
        await flushPromises();
        const zoomed = wrapper.emitted('update:zoom')!.at(-1)![0] as number;
        await wrapper.setProps({ zoom: zoomed });
        const fitted = box.scrollLeft;
        box.scrollLeft = 9999;
        await fit.trigger('click');
        await flushPromises();
        expect(box.scrollLeft).toBe(fitted);
        box.scrollLeft = 9999;
        await wrapper.get('input').trigger('keydown', {
            key: 'Enter',
        });
        await flushPromises();
        expect(box.scrollLeft).toBeLessThan(9999);
    });

    it('fits the focused branch from the plate', async () => {
        const wrapper = mountTree();
        await press(wrapper, 'bench', { key: 'ArrowDown' });
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 300 });
        Object.defineProperty(box, 'clientHeight', { configurable: true, value: 200 });
        const plate = wrapper.get('[data-slot="tree-diagram-fit-branch"]');
        expect(plate.attributes('aria-label')).toBe('Fit the branch');
        await plate.trigger('click');
        await flushPromises();
        // The focused branch is one card, which fits a 300px box at more than 100%.
        expect(wrapper.emitted('update:zoom')!.at(-1)![0]).toBeGreaterThan(1);
    });

    it('keeps a two-finger touch from the browser, and one finger scrolls', async () => {
        const wrapper = mountTree();
        await flushPromises();
        const box = wrapper.get('[data-slot="tree-diagram-box"]').element;
        const move = (length: number) => {
            const event = new Event('touchmove', { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'touches', { value: { length } });
            box.dispatchEvent(event);
            return event.defaultPrevented;
        };
        expect(move(2)).toBe(true);
        expect(move(1)).toBe(false);
    });

    it('says a zoom by key under a controlled zoom', async () => {
        // Bound with its listener, so the zoom stays the caller's until it passes it back.
        const wrapper = mountTree({ zoom: 1, 'onUpdate:zoom': () => {} });
        await press(wrapper, 'owner', { key: '+' });
        expect(wrapper.emitted('update:zoom')!.at(-1)).toEqual([1.25]);
        expect(wrapper.get('[data-slot="tree-diagram-live"]').text()).toBe('Zoom 125%');
    });

    it('follows openDepth while the open set is untouched, a filter at mount included', async () => {
        const wrapper = mountTree({ query: 'Novak' });
        await flushPromises();
        expect(keys(wrapper)).toContain('ada');
        await wrapper.setProps({ query: '' });
        await wrapper.setProps({ openDepth: 2 });
        expect(keys(wrapper)).toContain('lea');
        await press(wrapper, 'shop', { key: 'ArrowLeft' });
        await wrapper.setProps({ openDepth: 3 });
        expect(keys(wrapper)).not.toContain('lea');
    });

    it('centres the box on the point of the minimap that is pressed', async () => {
        const wrapper = mountTree({ minimap: true, zoom: 1.5 });
        await flushPromises();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        box.style.padding = '4px';
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 200 });
        box.dispatchEvent(new Event('scroll'));
        const map = wrapper.get<SVGElement>('[data-slot="tree-diagram-minimap"]').element;
        map.style.padding = '6px';
        map.getBoundingClientRect = () => ({ left: 1000, top: 500 }) as DOMRect;
        const owner = map.querySelector('rect')!;
        // A press on the owner's picture: its place, at the zoom, after the box's 4px, centred.
        await wrapper.get('[data-slot="tree-diagram-minimap"]').trigger('click', {
            clientX: 1000 + 6 + Number(owner.getAttribute('x')),
            clientY: 500 + 6 + Number(owner.getAttribute('y')),
        });
        expect(box.scrollLeft).toBeCloseTo(
            parseFloat(node(wrapper, 'owner').element.style.left) + 4 - 100,
            6,
        );
    });

    it('pans by the page keys towards the start on a right-to-left page', async () => {
        const host = document.createElement('div');
        host.dir = 'rtl';
        document.body.append(host);
        const wrapper = mount(TreeDiagram, {
            attachTo: host,
            props: { nodes: PEOPLE, label: 'Workshop people', openDepth: 1 },
        });
        mounted.push(wrapper);
        await flushPromises();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        box.scrollLeft = 500;
        box.dispatchEvent(new Event('scroll'));
        await press(wrapper, 'owner', { key: 'PageDown', shiftKey: true });
        expect(box.scrollLeft).toBeLessThan(500);
    });

    it('pans with the mouse off the scrollbars, until the button is up', async () => {
        const wrapper = mountTree();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]');
        Object.defineProperty(box.element, 'clientWidth', { configurable: true, value: 300 });
        Object.defineProperty(box.element, 'clientHeight', { configurable: true, value: 200 });
        box.element.getBoundingClientRect = () => ({ left: 0, top: 0 }) as DOMRect;
        const at = (type: string, clientX: number, buttons = 1) =>
            box.trigger(type, {
                pointerId: 1,
                pointerType: 'mouse',
                button: 0,
                buttons,
                clientX,
                clientY: 100,
            });
        box.element.scrollLeft = 200;
        await at('pointerdown', 310);
        await at('pointermove', 250);
        expect(box.element.scrollLeft).toBe(200);
        await at('pointerdown', 100);
        await at('pointermove', 50);
        expect(box.element.scrollLeft).toBe(250);
        await at('pointermove', 0, 0);
        await at('pointermove', 20);
        expect(box.element.scrollLeft).toBe(250);
    });

    it('opens a branch from its "+n" count, which a press does not turn into a pan', async () => {
        const wrapper = mountTree();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]');
        const capture = vi.fn();
        box.element.setPointerCapture = capture;
        box.element.scrollLeft = 200;
        const badge = wrapper
            .findAll<HTMLElement>('[data-slot="tree-diagram-more"]')
            .at(-1)!.element;
        const init = { pointerId: 1, pointerType: 'mouse', button: 0, buttons: 1, clientY: 10 };
        badge.dispatchEvent(
            new PointerEvent('pointerdown', { ...init, bubbles: true, clientX: 10 }),
        );
        box.element.dispatchEvent(
            new PointerEvent('pointermove', { ...init, bubbles: true, clientX: 60 }),
        );
        expect(capture).not.toHaveBeenCalled();
        expect(box.element.scrollLeft).toBe(200);
        const before = keys(wrapper).length;
        badge.click();
        await flushPromises();
        expect(keys(wrapper).length).toBeGreaterThan(before);
    });

    it('holds the pointer only once a press on the canvas moves past 3px', async () => {
        const wrapper = mountTree();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]');
        const capture = vi.fn();
        box.element.setPointerCapture = capture;
        box.element.getBoundingClientRect = () => ({ left: 0, top: 0 }) as DOMRect;
        const at = (type: string, clientX: number) =>
            box.trigger(type, {
                pointerId: 1,
                pointerType: 'mouse',
                button: 0,
                buttons: 1,
                clientX,
                clientY: 100,
            });
        await at('pointerdown', 100);
        await at('pointermove', 102);
        expect(capture).not.toHaveBeenCalled();
        await at('pointermove', 90);
        expect(capture).toHaveBeenCalledWith(1);
    });

    it('keeps the scroll where it was when the caller refuses a zoom', async () => {
        const wrapper = mountTree({ zoom: 1, 'onUpdate:zoom': () => {} });
        await flushPromises();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        box.scrollLeft = 100;
        box.dispatchEvent(new Event('scroll'));
        const wheel = () =>
            box.dispatchEvent(
                new WheelEvent('wheel', {
                    bubbles: true,
                    cancelable: true,
                    ctrlKey: true,
                    deltaY: -5,
                    clientX: 50,
                }),
            );
        wheel();
        await flushPromises();
        expect(box.scrollLeft).toBe(100);
        wheel();
        await flushPromises();
        // Each refused step starts again from the zoom the caller holds.
        expect(wrapper.emitted('update:zoom')!.map(([z]) => z)).toEqual([1.01, 1.01]);
    });

    it('draws the minimap at its picture size inside its 6px padding', async () => {
        const wrapper = mountTree({ minimap: true });
        await flushPromises();
        const map = wrapper.get('[data-slot="tree-diagram-minimap"]');
        expect(map.classes()).toEqual(expect.arrayContaining(['box-content', 'p-1.5']));
        const width = Number(map.attributes('width'));
        const height = Number(map.attributes('height'));
        // The picture fits 160×100 and fills one of the two; the padding adds 12px to each.
        expect(width <= 160 && height <= 100).toBe(true);
        expect(width === 160 || height === 100).toBe(true);
    });

    it('says a pointer lift under a filter, which the lift clears', async () => {
        const wrapper = mountTree({ open: ['owner', 'bench'], move: () => true, query: 'Novak' });
        await flushPromises();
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
        node(wrapper, 'ada').element.dispatchEvent(at('pointerdown', 10));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 5));
        window.dispatchEvent(at('pointermove', 40));
        await flushPromises();
        expect(wrapper.emitted('update:query')!.at(-1)).toEqual(['']);
        await wrapper.setProps({ query: '' });
        expect(wrapper.get('[data-slot="tree-diagram-live"]').text()).toBe(
            'Ada Novak picked up, in Repair bench, 2 of 2.',
        );
    });

    it('brings the tab stop into view on Fit when the caller refuses the zoom', async () => {
        const wrapper = mountTree({ zoom: 1, 'onUpdate:zoom': () => {} });
        await flushPromises();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        Object.defineProperty(box, 'clientWidth', { configurable: true, value: 200 });
        Object.defineProperty(box, 'clientHeight', { configurable: true, value: 100 });
        box.scrollLeft = 5000;
        box.scrollTop = 5000;
        box.dispatchEvent(new Event('scroll'));
        await wrapper.get('[data-slot="tree-diagram-fit"]').trigger('click');
        await flushPromises();
        expect(box.scrollLeft).toBeLessThan(5000);
    });

    it('takes its box listeners off when it is unmounted', async () => {
        const wrapper = mountTree();
        await flushPromises();
        const box = wrapper.get<HTMLElement>('[data-slot="tree-diagram-box"]').element;
        const off = vi.spyOn(box, 'removeEventListener');
        mounted.splice(mounted.indexOf(wrapper), 1);
        wrapper.unmount();
        expect(off.mock.calls.map(([type]) => type)).toEqual(
            expect.arrayContaining(['gesturestart', 'gesturechange', 'touchmove']),
        );
    });
});

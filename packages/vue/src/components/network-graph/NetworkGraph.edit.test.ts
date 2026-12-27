import { graphCentres, type GraphChange, type GraphDocument } from '@noix-dev/brix-core';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createUiLabels } from '../../labels';
import NetworkGraph from './NetworkGraph.vue';
import * as C from './networkGraphClasses';

// The workshop's parts map, every position stored, as the read-only suite draws it.
const PARTS: GraphDocument = {
    version: 1,
    nodes: [
        { key: 'road', label: 'Road bike', group: 'Bikes' },
        { key: 'tube', label: 'Inner tube', group: 'Wheels' },
        { key: 'gravel', label: 'Gravel bike', group: 'Bikes' },
        { key: 'bell', label: 'Bell' },
    ],
    edges: [
        { key: 'e1', from: 'road', to: 'tube' },
        { key: 'e2', from: 'gravel', to: 'tube' },
    ],
    positions: {
        road: { x: 100, y: 100 },
        tube: { x: 400, y: 100 },
        gravel: { x: 400, y: 300 },
        bell: { x: 100, y: 300 },
    },
};

const mounted: VueWrapper[] = [];
afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

function mountGraph(props: Record<string, unknown> = {}, attrs: Record<string, unknown> = {}) {
    const wrapper = mount(NetworkGraph, {
        attachTo: document.body,
        props: { modelValue: PARTS, label: 'Parts map', fit: false, editable: true, ...props },
        attrs,
    });
    mounted.push(wrapper);
    return wrapper;
}
const node = (wrapper: VueWrapper, key: string) =>
    wrapper.get<HTMLElement>(`[data-graph-key="${key}"]`);
async function key(wrapper: VueWrapper, at: string, init: KeyboardEventInit) {
    const el = node(wrapper, at).element;
    el.focus();
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    await flushPromises();
    return event;
}
async function menu(wrapper: VueWrapper, at: string, row: string) {
    await key(wrapper, at, { key: 'F10', shiftKey: true });
    document.querySelector<HTMLElement>(`[data-testid="${row}"]`)!.click();
    await flushPromises();
    await new Promise((resolve) => setTimeout(resolve, 10));
    await flushPromises();
}
const docs = (wrapper: VueWrapper) =>
    (wrapper.emitted('update:modelValue') ?? []) as [GraphDocument, GraphChange][];
const last = (wrapper: VueWrapper) => docs(wrapper).at(-1)!;
const live = async (wrapper: VueWrapper) => {
    await new Promise((resolve) => setTimeout(resolve, 0));
    return wrapper.get('[data-slot="network-graph-live"]').text();
};
function pointer(type: string, x: number, y: number) {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
    });
}
/** The lifted edge's own token: the tree diagram's inset shadow, which no other state draws. */
const LIFT = C.NETWORK_NODE_LIFTED.split(' ').find((token) => token.startsWith('shadow-'))!;
const lifted = (el: Element) => el.classList.contains(LIFT);
const where = (wrapper: VueWrapper, at: string) => {
    const style = node(wrapper, at).element.style;
    return [style.left, style.top];
};
const escape = () => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    document.activeElement!.dispatchEvent(event);
    return event;
};
/** The middle of a drawn node, in the canvas's own pixels (jsdom puts the canvas at 0, 0). */
function middle(wrapper: VueWrapper, at: string) {
    const style = node(wrapper, at).element.style;
    return {
        x: parseFloat(style.left) + parseFloat(style.width) / 2,
        y: parseFloat(style.top) + parseFloat(style.height) / 2,
    };
}

describe('NetworkGraph: editing', () => {
    it('edits nothing unless editable: no head buttons, no end dot, Space presses', async () => {
        const wrapper = mountGraph({ editable: false });
        expect(wrapper.find('[data-testid="network-graph-add"]').exists()).toBe(false);
        await key(wrapper, 'road', { key: ' ' });
        expect(wrapper.emitted('node-press')).toHaveLength(1);
        expect(wrapper.find('[data-slot="network-graph-end-dot"]').exists()).toBe(false);
        await key(wrapper, 'road', { key: 'F10', shiftKey: true });
        expect(document.querySelector('[data-testid="network-graph-move"]')).toBeNull();
        expect(wrapper.find('[data-slot="network-graph-link-hit"]').exists()).toBe(false);
    });

    it('lifts a node with Space, moves it 16px or 4px with Shift, and drops and pins it', async () => {
        const wrapper = mountGraph();
        const before = node(wrapper, 'road').element.style.left;
        await key(wrapper, 'road', { key: ' ' });
        expect(node(wrapper, 'road').classes()).toEqual(
            expect.arrayContaining(C.NETWORK_NODE_LIFTED.split(' ')),
        );
        expect(wrapper.get('[data-slot="network-graph-hint"]').text()).toContain('move 16px');
        expect(wrapper.emitted('node-press')).toBeUndefined();
        await key(wrapper, 'road', { key: 'ArrowRight' });
        await key(wrapper, 'road', { key: 'ArrowDown', shiftKey: true });
        expect(node(wrapper, 'road').element.style.left).not.toBe(before);
        expect(docs(wrapper)).toHaveLength(0);
        await key(wrapper, 'road', { key: ' ', repeat: true });
        expect(docs(wrapper)).toHaveLength(0);
        await key(wrapper, 'road', { key: 'Enter' });
        const [doc, change] = last(wrapper);
        expect(change).toEqual({ kind: 'move', keys: ['road'] });
        expect(doc.positions!.road).toEqual({ x: 116, y: 104, pinned: true });
        expect(wrapper.emitted('edit')!.at(-1)).toEqual([change]);
        expect(await live(wrapper)).toBe('Moved Road bike');
        expect(node(wrapper, 'road').attributes('aria-label')).toContain(', pinned');
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(false);
    });

    it('puts a carried node back with Escape, cancelled for a dialog around the graph', async () => {
        const wrapper = mountGraph();
        await menu(wrapper, 'road', 'network-graph-move');
        await key(wrapper, 'road', { key: 'ArrowRight' });
        const escape = await key(wrapper, 'road', { key: 'Escape' });
        expect(escape.defaultPrevented).toBe(true);
        expect(docs(wrapper)).toHaveLength(0);
        expect(await live(wrapper)).toBe('Road bike put back');
        expect(lifted(node(wrapper, 'road').element)).toBe(false);
    });

    it('drops with Tab and moves on', async () => {
        const wrapper = mountGraph();
        await key(wrapper, 'bell', { key: ' ' });
        await key(wrapper, 'bell', { key: 'ArrowUp' });
        const tab = await key(wrapper, 'bell', { key: 'Tab' });
        expect(tab.defaultPrevented).toBe(false);
        expect(last(wrapper)[0].positions!.bell).toEqual({ x: 100, y: 284, pinned: true });
    });

    it('moves a node by a drag, pinning it, and the press it ends presses nothing', async () => {
        const wrapper = mountGraph();
        const at = middle(wrapper, 'gravel');
        const el = node(wrapper, 'gravel').element;
        el.dispatchEvent(pointer('pointerdown', at.x, at.y));
        el.dispatchEvent(pointer('pointermove', at.x + 2, at.y));
        await flushPromises();
        expect(lifted(el)).toBe(false);
        el.dispatchEvent(pointer('pointermove', at.x + 40, at.y - 20));
        await flushPromises();
        expect(lifted(el)).toBe(true);
        el.dispatchEvent(pointer('pointerup', at.x + 40, at.y - 20));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await flushPromises();
        expect(last(wrapper)).toEqual([
            expect.objectContaining({
                positions: expect.objectContaining({ gravel: { x: 440, y: 280, pinned: true } }),
            }),
            { kind: 'move', keys: ['gravel'] },
        ]);
        expect(wrapper.emitted('node-press')).toBeUndefined();
    });

    it('links by "Link to…", walking only the nodes not linked yet, Enter linking', async () => {
        const wrapper = mountGraph();
        await menu(wrapper, 'road', 'network-graph-link-to');
        expect(wrapper.get('[data-slot="network-graph-hint"]').text()).toContain('Enter');
        // Inner tube, right of it, is linked already: the arrow passes over it.
        await key(wrapper, 'road', { key: 'ArrowDown' });
        expect((document.activeElement as HTMLElement).dataset.graphKey).toBe('bell');
        expect(wrapper.find('[data-slot="network-graph-link-preview"]').exists()).toBe(true);
        await key(wrapper, 'bell', { key: 'Enter' });
        const [doc, change] = last(wrapper);
        expect(change).toEqual({ kind: 'link', keys: ['link-1'] });
        expect(doc.edges.at(-1)).toEqual({ key: 'link-1', from: 'road', to: 'bell' });
        expect(await live(wrapper)).toBe('Linked Road bike to Bell');
        expect(wrapper.emitted('node-press')).toBeUndefined();
    });

    it('cancels "Link to…" with Escape and refuses it where every node is linked', async () => {
        const wrapper = mountGraph({
            modelValue: {
                version: 1,
                nodes: [
                    { key: 'a', label: 'Chain' },
                    { key: 'b', label: 'Sprocket' },
                ],
                edges: [{ key: 'e', from: 'a', to: 'b' }],
                positions: { a: { x: 100, y: 100 }, b: { x: 300, y: 100 } },
            },
        });
        await menu(wrapper, 'a', 'network-graph-link-to');
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(false);
        expect(wrapper.get('[data-slot="network-graph-refusal"]').text()).toBe(
            'Every node is linked to Chain already',
        );
        const other = mountGraph();
        await menu(other, 'road', 'network-graph-link-to');
        await key(other, 'road', { key: 'Escape' });
        expect(other.find('[data-slot="network-graph-hint"]').exists()).toBe(false);
        await key(other, 'road', { key: 'Enter' });
        expect(docs(other)).toHaveLength(0);
    });

    it('draws a link from the selected node’s end dot, refusing one that is there', async () => {
        const wrapper = mountGraph();
        node(wrapper, 'road').element.click();
        await flushPromises();
        const dot = wrapper.get('[data-slot="network-graph-end-dot"]').element;
        const from = middle(wrapper, 'road');
        const tube = middle(wrapper, 'tube');
        dot.dispatchEvent(pointer('pointerdown', from.x, from.y));
        dot.dispatchEvent(pointer('pointermove', tube.x, tube.y));
        dot.dispatchEvent(pointer('pointerup', tube.x, tube.y));
        await flushPromises();
        expect(docs(wrapper)).toHaveLength(0);
        expect(wrapper.get('[data-slot="network-graph-refusal"]').text()).toBe(
            'Road bike and Inner tube are linked already',
        );
        const bell = middle(wrapper, 'bell');
        dot.dispatchEvent(pointer('pointerdown', from.x, from.y));
        dot.dispatchEvent(pointer('pointermove', bell.x, bell.y));
        await flushPromises();
        expect(lifted(node(wrapper, 'bell').element)).toBe(true);
        dot.dispatchEvent(pointer('pointerup', bell.x, bell.y));
        await flushPromises();
        expect(last(wrapper)[0].edges.at(-1)).toEqual({ key: 'link-1', from: 'road', to: 'bell' });
    });

    it('removes a link from its own menu and from the node’s submenu', async () => {
        const wrapper = mountGraph();
        const hit = wrapper.get('[data-graph-link="e1"]').element;
        hit.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 5, clientY: 5 }));
        await flushPromises();
        expect(
            document.querySelector('[data-slot="menu-content"]')?.getAttribute('aria-label'),
        ).toBe('Actions for the link between Road bike and Inner tube');
        document.querySelector<HTMLElement>('[data-testid="network-graph-unlink"]')!.click();
        await flushPromises();
        expect(last(wrapper)[1]).toEqual({ kind: 'unlink', keys: ['e1'] });
        expect(await live(wrapper)).toBe('Unlinked Road bike and Inner tube');

        await key(wrapper, 'gravel', { key: 'F10', shiftKey: true });
        const sub = document.querySelector<HTMLElement>(
            '[data-testid="network-graph-remove-link"]',
        )!;
        sub.focus();
        sub.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
        );
        await flushPromises();
        document.querySelector<HTMLElement>('[data-testid="network-graph-unlink-e2"]')!.click();
        await flushPromises();
        expect(last(wrapper)).toEqual([
            expect.objectContaining({ edges: [] }),
            { kind: 'unlink', keys: ['e2'] },
        ]);
    });

    it('adds a node from the head and from a double press, named in a dialog', async () => {
        const wrapper = mountGraph();
        await wrapper.get('[data-testid="network-graph-add"]').trigger('click');
        await flushPromises();
        const save = () =>
            document.querySelector<HTMLElement>('[data-testid="network-graph-name-save"]')!;
        expect(save().getAttribute('aria-disabled')).toBe('true');
        save().click();
        await flushPromises();
        expect(docs(wrapper)).toHaveLength(0);
        const input = document.querySelector<HTMLInputElement>(
            '[data-slot="network-graph-name"] input',
        )!;
        input.value = 'Saddle';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
        save().click();
        await flushPromises();
        expect(last(wrapper)[1]).toEqual({ kind: 'add', keys: ['node-1'] });
        expect(last(wrapper)[0].nodes.at(-1)).toEqual({ key: 'node-1', label: 'Saddle' });
        expect(await live(wrapper)).toBe('Added Saddle');
        expect(wrapper.find('[data-graph-key="node-1"]').exists()).toBe(true);

        await wrapper.get('[data-slot="network-graph-box"]').trigger('dblclick', {
            clientX: 300,
            clientY: 200,
        });
        await flushPromises();
        expect(document.querySelector('[data-slot="network-graph-name"]')).not.toBeNull();
    });

    it('renames from the menu, the dialog holding the name', async () => {
        const wrapper = mountGraph();
        await menu(wrapper, 'bell', 'network-graph-rename');
        const input = document.querySelector<HTMLInputElement>(
            '[data-slot="network-graph-name"] input',
        )!;
        expect(input.value).toBe('Bell');
        input.value = 'Brass bell';
        input.dispatchEvent(new Event('input', { bubbles: true }));
        await flushPromises();
        input.form!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
        await flushPromises();
        expect(last(wrapper)).toEqual([
            expect.objectContaining({
                nodes: expect.arrayContaining([{ key: 'bell', label: 'Brass bell' }]),
            }),
            { kind: 'rename', keys: ['bell'] },
        ]);
        expect(await live(wrapper)).toBe('Renamed to Brass bell');
    });

    it('removes a node with its links, and pins and unpins one, from the menu', async () => {
        const wrapper = mountGraph();
        await menu(wrapper, 'tube', 'network-graph-remove');
        expect(last(wrapper)[1]).toEqual({ kind: 'remove', keys: ['tube', 'e1', 'e2'] });
        expect(last(wrapper)[0].edges).toEqual([]);
        expect(wrapper.find('[data-graph-key="tube"]').exists()).toBe(false);
        expect(await live(wrapper)).toBe('Removed Inner tube');
        await menu(wrapper, 'road', 'network-graph-pin');
        expect(last(wrapper)[1]).toEqual({ kind: 'pin', keys: ['road'] });
        expect(last(wrapper)[0].positions!.road!.pinned).toBe(true);
        await menu(wrapper, 'road', 'network-graph-unpin');
        expect(last(wrapper)[0].positions!.road!.pinned).toBeUndefined();
    });

    it('undoes and redoes with the keys and the head, and a load clears the history', async () => {
        const wrapper = mountGraph();
        const undo = () => wrapper.get('[data-testid="network-graph-undo"]');
        expect(undo().attributes('disabled')).toBeDefined();
        await menu(wrapper, 'tube', 'network-graph-remove');
        expect(undo().attributes('disabled')).toBeUndefined();
        await key(wrapper, 'road', { key: 'z', ctrlKey: true });
        expect(last(wrapper)[1]).toEqual({ kind: 'add', keys: ['tube', 'e1', 'e2'] });
        expect(last(wrapper)[0].edges).toHaveLength(2);
        expect(wrapper.find('[data-graph-key="tube"]').exists()).toBe(true);
        await key(wrapper, 'road', { key: 'Z', ctrlKey: true, shiftKey: true });
        expect(last(wrapper)[1]).toEqual({ kind: 'remove', keys: ['tube', 'e1', 'e2'] });
        await wrapper.get('[data-testid="network-graph-undo"]').trigger('click');
        expect(last(wrapper)[0].nodes).toHaveLength(4);
        // The graph's own document handed back is no load; another one is, and clears it.
        await wrapper.setProps({ modelValue: last(wrapper)[0] });
        expect(
            wrapper.get('[data-testid="network-graph-redo"]').attributes('disabled'),
        ).toBeUndefined();
        await wrapper.setProps({ modelValue: { ...PARTS } });
        expect(undo().attributes('disabled')).toBeDefined();
        expect(
            wrapper.get('[data-testid="network-graph-redo"]').attributes('disabled'),
        ).toBeDefined();
    });

    it('leaves undo to the application with history off', async () => {
        const wrapper = mountGraph({ history: false });
        expect(wrapper.find('[data-testid="network-graph-undo"]').exists()).toBe(false);
        await menu(wrapper, 'tube', 'network-graph-remove');
        const count = docs(wrapper).length;
        const z = await key(wrapper, 'road', { key: 'z', ctrlKey: true });
        expect(z.defaultPrevented).toBe(false);
        expect(docs(wrapper)).toHaveLength(count);
    });
    it('keeps the native change on the root: the edit event is `edit`', async () => {
        const onChange = vi.fn();
        const wrapper = mountGraph({}, { onChange });
        const filter = wrapper.get<HTMLInputElement>('input[type="search"], input').element;
        filter.dispatchEvent(new Event('change', { bubbles: true }));
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(onChange.mock.calls[0]![0]).toBeInstanceOf(Event);
        await menu(wrapper, 'road', 'network-graph-pin');
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(wrapper.emitted('edit')).toEqual([[{ kind: 'pin', keys: ['road'] }]]);
    });

    it.each(['force', 'layered'])(
        'pins a node where %s draws it, by the menu and by a Space drop',
        async (layout) => {
            const layoutName = layout as 'force' | 'layered';
            const drawnAt = (doc: GraphDocument, at: string) =>
                graphCentres(doc.nodes, doc.edges, {
                    positions: doc.positions,
                    layout: layoutName,
                })[at]!;
            const wrapper = mountGraph({ layout });
            const bell = where(wrapper, 'bell');
            const bellAt = drawnAt(PARTS, 'bell');
            await menu(wrapper, 'bell', 'network-graph-pin');
            expect(last(wrapper)[1]).toEqual({ kind: 'pin', keys: ['bell'] });
            // Pinned at the centre the layout drew it at, which the layout then keeps.
            expect(last(wrapper)[0].positions!.bell).toEqual({ ...bellAt, pinned: true });
            expect(drawnAt(last(wrapper)[0], 'bell')).toEqual(bellAt);
            // Layered lays the rest out as before, so nothing on the canvas moves at all.
            if (layout === 'layered') expect(where(wrapper, 'bell')).toEqual(bell);
            const road = where(wrapper, 'road');
            const roadAt = drawnAt(last(wrapper)[0], 'road');
            await key(wrapper, 'road', { key: ' ' });
            await key(wrapper, 'road', { key: ' ' });
            expect(last(wrapper)[1]).toEqual({ kind: 'pin', keys: ['road'] });
            expect(last(wrapper)[0].positions!.road).toEqual({ ...roadAt, pinned: true });
            if (layout === 'layered') expect(where(wrapper, 'road')).toEqual(road);
        },
    );

    it('presses nothing on the release of a drag Escape cancelled', async () => {
        const wrapper = mountGraph();
        const at = middle(wrapper, 'gravel');
        const el = node(wrapper, 'gravel').element;
        el.focus();
        el.dispatchEvent(pointer('pointerdown', at.x, at.y));
        el.dispatchEvent(pointer('pointermove', at.x + 40, at.y));
        await flushPromises();
        expect(escape().defaultPrevented).toBe(true);
        await flushPromises();
        expect(lifted(el)).toBe(false);
        await new Promise((resolve) => setTimeout(resolve, 5));
        el.dispatchEvent(pointer('pointerup', at.x + 40, at.y));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await flushPromises();
        expect(docs(wrapper)).toHaveLength(0);
        expect(wrapper.emitted('node-press')).toBeUndefined();
        // The next press is a press again.
        await new Promise((resolve) => setTimeout(resolve, 5));
        el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        expect(wrapper.emitted('node-press')).toHaveLength(1);
    });

    it('keeps a node under the pointer past the drawing’s start and top', async () => {
        const wrapper = mountGraph();
        const box = wrapper.get<HTMLElement>('[data-slot="network-graph-box"]').element;
        const tube = where(wrapper, 'tube');
        const start = node(wrapper, 'road').element.style;
        const [left, top] = [parseFloat(start.left), parseFloat(start.top)];
        const at = middle(wrapper, 'road');
        const el = node(wrapper, 'road').element;
        el.dispatchEvent(pointer('pointerdown', at.x, at.y));
        el.dispatchEvent(pointer('pointermove', at.x - 200, at.y - 60));
        await flushPromises();
        expect(where(wrapper, 'tube')).toEqual(tube);
        expect(parseFloat(el.style.left)).toBe(left - 200);
        expect(parseFloat(el.style.top)).toBe(top - 60);
        el.dispatchEvent(pointer('pointerup', at.x - 200, at.y - 60));
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 0));
        // The drawing starts at the dropped node again, and the box scrolls by what that moved.
        expect(parseFloat(node(wrapper, 'tube').element.style.left)).toBe(
            parseFloat(tube[0]!) + 200,
        );
        expect(box.scrollLeft).toBe(200);
        expect(box.scrollTop).toBe(60);
    });

    it('ends a carry and "Link to…" whose node leaves the document', async () => {
        const wrapper = mountGraph();
        await key(wrapper, 'road', { key: ' ' });
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(true);
        const without = {
            ...PARTS,
            nodes: PARTS.nodes.filter((n) => n.key !== 'road'),
            edges: PARTS.edges.filter((e) => e.from !== 'road'),
        };
        await wrapper.setProps({ modelValue: without });
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(false);
        node(wrapper, 'bell').element.focus();
        expect(escape().defaultPrevented).toBe(false);
        await menu(wrapper, 'bell', 'network-graph-link-to');
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(true);
        await wrapper.setProps({
            modelValue: { ...without, nodes: without.nodes.filter((n) => n.key !== 'bell') },
        });
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(false);
        node(wrapper, 'tube').element.focus();
        expect(escape().defaultPrevented).toBe(false);
    });

    it('draws the pin glyph on a carried node and on a pinned one, only while editable', async () => {
        const pinned = {
            ...PARTS,
            positions: { ...PARTS.positions, tube: { x: 400, y: 100, pinned: true } },
        };
        const reading = mountGraph({ editable: false, modelValue: pinned });
        expect(reading.find('[data-slot="network-graph-pin"]').exists()).toBe(false);
        const wrapper = mountGraph({ modelValue: pinned });
        const pins = () =>
            wrapper
                .findAll('[data-slot="network-graph-pin"]')
                .map(
                    (pin) => pin.element.closest<HTMLElement>('[data-graph-key]')!.dataset.graphKey,
                );
        expect(pins()).toEqual(['tube']);
        await key(wrapper, 'bell', { key: ' ' });
        expect(pins()).toEqual(['tube', 'bell']);
        const pin = wrapper.get('[data-slot="network-graph-pin"]');
        expect(pin.attributes('aria-hidden')).toBe('true');
        expect(pin.classes()).toEqual(expect.arrayContaining(C.NETWORK_NODE_PIN.split(' ')));
    });

    it('chooses a path end with Space while editable, as Enter does', async () => {
        const wrapper = mountGraph();
        await menu(wrapper, 'road', 'network-graph-path-from');
        await key(wrapper, 'road', { key: 'ArrowRight' });
        await key(wrapper, 'tube', { key: ' ' });
        expect(wrapper.emitted('update:path')!.at(-1)).toEqual([['road', 'tube']]);
        expect(wrapper.find('[data-slot="network-graph-hint"]').exists()).toBe(false);
        expect(lifted(node(wrapper, 'tube').element)).toBe(false);
    });

    it('says the Space key in the application’s words', async () => {
        const wrapper = mount(NetworkGraph, {
            attachTo: document.body,
            props: { modelValue: PARTS, label: 'Parts map', fit: false, editable: true },
            global: { plugins: [createUiLabels({ sortableListKeySpace: 'Leertaste' })] },
        });
        mounted.push(wrapper);
        await key(wrapper, 'road', { key: ' ' });
        expect(wrapper.get('[data-slot="network-graph-hint"]').text()).toContain('Leertaste');
    });

    it('cancels a link drawn from the end dot with Escape', async () => {
        const wrapper = mountGraph();
        node(wrapper, 'road').element.focus();
        node(wrapper, 'road').element.click();
        await flushPromises();
        const dot = wrapper.get('[data-slot="network-graph-end-dot"]').element;
        const from = middle(wrapper, 'road');
        const bell = middle(wrapper, 'bell');
        dot.dispatchEvent(pointer('pointerdown', from.x, from.y));
        dot.dispatchEvent(pointer('pointermove', bell.x, bell.y));
        await flushPromises();
        expect(wrapper.find('[data-slot="network-graph-link-preview"]').exists()).toBe(true);
        expect(escape().defaultPrevented).toBe(true);
        await flushPromises();
        expect(wrapper.find('[data-slot="network-graph-link-preview"]').exists()).toBe(false);
        dot.dispatchEvent(pointer('pointerup', bell.x, bell.y));
        dot.dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await flushPromises();
        expect(docs(wrapper)).toHaveLength(0);
        expect(wrapper.emitted('node-press')).toHaveLength(1);
        await new Promise((resolve) => setTimeout(resolve, 5));
        node(wrapper, 'bell').element.click();
        await flushPromises();
        expect(wrapper.emitted('node-press')).toHaveLength(2);
    });

    it('moves the focus on after Remove, to "Add a node" once the last node goes', async () => {
        const wrapper = mountGraph();
        await menu(wrapper, 'tube', 'network-graph-remove');
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect((document.activeElement as HTMLElement).dataset.graphKey).toBe('bell');
        for (const at of ['road', 'gravel', 'bell']) {
            await menu(wrapper, at, 'network-graph-remove');
            await new Promise((resolve) => setTimeout(resolve, 10));
        }
        expect(last(wrapper)[0].nodes).toEqual([]);
        expect(document.activeElement).toBe(
            wrapper.get('[data-testid="network-graph-add"]').element,
        );
    });

    it('hands the focus back to "Add a node" when its dialog is cancelled', async () => {
        const wrapper = mountGraph();
        const add = wrapper.get<HTMLElement>('[data-testid="network-graph-add"]').element;
        add.focus();
        add.click();
        await flushPromises();
        const cancel = [...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].find(
            (button) => button.textContent?.trim() === 'Cancel',
        )!;
        cancel.click();
        await flushPromises();
        await new Promise((resolve) => setTimeout(resolve, 10));
        expect(document.querySelector('[data-slot="network-graph-name"]')).toBeNull();
        expect(document.activeElement).toBe(add);
    });
});

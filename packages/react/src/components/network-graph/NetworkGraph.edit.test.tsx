import { graphCentres, type GraphChange, type GraphDocument } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState, type ComponentProps } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { NetworkGraph } from './NetworkGraph';
import * as C from './networkGraphClasses';

type Props = ComponentProps<typeof NetworkGraph>;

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

afterEach(() => {
    cleanup();
    document.body.innerHTML = '';
});

function draw(props: Partial<Props> = {}) {
    const onValueChange = vi.fn<(doc: GraphDocument, change: GraphChange) => void>();
    const onEdit = vi.fn<(change: GraphChange) => void>();
    const onNodePress = vi.fn();
    const all = {
        defaultValue: PARTS,
        label: 'Parts map',
        fit: false,
        editable: true,
        onValueChange,
        onEdit,
        onNodePress,
        ...props,
    } as Props;
    const view = render(<NetworkGraph {...all} />);
    return {
        ...view,
        onValueChange,
        onEdit,
        onNodePress,
        last: () => onValueChange.mock.calls.at(-1)!,
    };
}
const node = (key: string) => document.querySelector<HTMLElement>(`[data-graph-key="${key}"]`)!;
const testid = (name: string) => document.querySelector<HTMLElement>(`[data-testid="${name}"]`);
const slot = (name: string) => document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const flush = () =>
    act(async () => {
        await new Promise((resolve) => setTimeout(resolve, 10));
    });
function key(at: string, init: KeyboardEventInit) {
    const el = node(at);
    act(() => el.focus());
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init });
    act(() => {
        el.dispatchEvent(event);
    });
    return event;
}
async function menu(at: string, row: string) {
    key(at, { key: 'F10', shiftKey: true });
    await flush();
    fireEvent.click(document.querySelector(`[data-testid="${row}"]`)!);
    await flush();
    await flush();
}
const live = async () => {
    await flush();
    return slot('network-graph-live')!.textContent;
};
function pointer(el: Element, type: string, x: number, y: number) {
    act(() => {
        el.dispatchEvent(
            new PointerEvent(type, {
                bubbles: true,
                cancelable: true,
                pointerId: 1,
                pointerType: 'mouse',
                button: 0,
                buttons: type === 'pointerup' ? 0 : 1,
                clientX: x,
                clientY: y,
            }),
        );
    });
}
/** The lifted edge's own token: the tree diagram's inset shadow, which no other state draws. */
const LIFT = C.NETWORK_NODE_LIFTED.split(' ').find((token) => token.startsWith('shadow-'))!;
const lifted = (el: Element) => el.classList.contains(LIFT);
const where = (at: string) => [node(at).style.left, node(at).style.top];
function escape() {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    act(() => {
        document.activeElement!.dispatchEvent(event);
    });
    return event;
}
/** The middle of a drawn node, in the canvas's own pixels (jsdom puts the canvas at 0, 0). */
function middle(at: string) {
    const style = node(at).style;
    return {
        x: parseFloat(style.left) + parseFloat(style.width) / 2,
        y: parseFloat(style.top) + parseFloat(style.height) / 2,
    };
}

describe('NetworkGraph: editing', () => {
    it('edits nothing unless editable: no head buttons, no end dot, Space presses', async () => {
        const view = draw({ editable: false });
        expect(testid('network-graph-add')).toBeNull();
        key('road', { key: ' ' });
        expect(view.onNodePress).toHaveBeenCalledTimes(1);
        expect(slot('network-graph-end-dot')).toBeNull();
        key('road', { key: 'F10', shiftKey: true });
        await flush();
        expect(document.querySelector('[data-testid="network-graph-move"]')).toBeNull();
        expect(slot('network-graph-link-hit')).toBeNull();
    });

    it('lifts a node with Space, moves it 16px or 4px with Shift, and drops and pins it', async () => {
        const view = draw();
        const before = node('road').style.left;
        key('road', { key: ' ' });
        expect(node('road').className).toContain(C.NETWORK_NODE_LIFTED.split(' ')[1]);
        expect(slot('network-graph-hint')!.textContent).toContain('move 16px');
        expect(view.onNodePress).not.toHaveBeenCalled();
        key('road', { key: 'ArrowRight' });
        key('road', { key: 'ArrowDown', shiftKey: true });
        expect(node('road').style.left).not.toBe(before);
        key('road', { key: ' ', repeat: true });
        expect(view.onValueChange).not.toHaveBeenCalled();
        key('road', { key: 'Enter' });
        const [doc, change] = view.last();
        expect(change).toEqual({ kind: 'move', keys: ['road'] });
        expect(doc.positions!.road).toEqual({ x: 116, y: 104, pinned: true });
        expect(view.onEdit).toHaveBeenLastCalledWith(change);
        expect(await live()).toBe('Moved Road bike');
        expect(node('road').getAttribute('aria-label')).toContain(', pinned');
        expect(slot('network-graph-hint')).toBeNull();
    });

    it('puts a carried node back with Escape, cancelled for a dialog around the graph', async () => {
        const view = draw();
        await menu('road', 'network-graph-move');
        expect(slot('network-graph-hint')).not.toBeNull();
        key('road', { key: 'ArrowRight' });
        expect(slot('network-graph-hint')).not.toBeNull();
        const escape = key('road', { key: 'Escape' });
        expect(escape.defaultPrevented).toBe(true);
        expect(view.onValueChange).not.toHaveBeenCalled();
        expect(await live()).toBe('Road bike put back');
        expect(lifted(node('road'))).toBe(false);
    });

    it('drops with Tab and moves on', () => {
        const view = draw();
        key('bell', { key: ' ' });
        key('bell', { key: 'ArrowUp' });
        const tab = key('bell', { key: 'Tab' });
        expect(tab.defaultPrevented).toBe(false);
        expect(view.last()[0].positions!.bell).toEqual({ x: 100, y: 284, pinned: true });
    });

    it('moves a node by a drag, pinning it, and the press it ends presses nothing', () => {
        const view = draw();
        const at = middle('gravel');
        const el = node('gravel');
        pointer(el, 'pointerdown', at.x, at.y);
        pointer(el, 'pointermove', at.x + 2, at.y);
        expect(lifted(el)).toBe(false);
        pointer(el, 'pointermove', at.x + 40, at.y - 20);
        expect(lifted(node('gravel'))).toBe(true);
        pointer(el, 'pointerup', at.x + 40, at.y - 20);
        fireEvent.click(node('gravel'));
        expect(view.last()[0].positions!.gravel).toEqual({ x: 440, y: 280, pinned: true });
        expect(view.last()[1]).toEqual({ kind: 'move', keys: ['gravel'] });
        expect(view.onNodePress).not.toHaveBeenCalled();
    });

    it('links by "Link to…", walking only the nodes not linked yet, Enter linking', async () => {
        const view = draw();
        await menu('road', 'network-graph-link-to');
        expect(slot('network-graph-hint')!.textContent).toContain('Enter');
        key('road', { key: 'ArrowDown' });
        await flush();
        expect((document.activeElement as HTMLElement).dataset.graphKey).toBe('bell');
        expect(slot('network-graph-link-preview')).not.toBeNull();
        key('bell', { key: 'Enter' });
        const [doc, change] = view.last();
        expect(change).toEqual({ kind: 'link', keys: ['link-1'] });
        expect(doc.edges.at(-1)).toEqual({ key: 'link-1', from: 'road', to: 'bell' });
        expect(await live()).toBe('Linked Road bike to Bell');
        expect(view.onNodePress).not.toHaveBeenCalled();
    });

    it('cancels "Link to…" with Escape and refuses it where every node is linked', async () => {
        draw({
            defaultValue: {
                version: 1,
                nodes: [
                    { key: 'a', label: 'Chain' },
                    { key: 'b', label: 'Sprocket' },
                ],
                edges: [{ key: 'e', from: 'a', to: 'b' }],
                positions: { a: { x: 100, y: 100 }, b: { x: 300, y: 100 } },
            },
        });
        await menu('a', 'network-graph-link-to');
        expect(slot('network-graph-hint')).toBeNull();
        expect(slot('network-graph-refusal')!.textContent).toBe(
            'Every node is linked to Chain already',
        );
        cleanup();
        const view = draw();
        await menu('road', 'network-graph-link-to');
        key('road', { key: 'Escape' });
        expect(slot('network-graph-hint')).toBeNull();
        key('road', { key: 'Enter' });
        expect(view.onValueChange).not.toHaveBeenCalled();
    });

    it('draws a link from the selected node’s end dot, refusing one that is there', async () => {
        const view = draw();
        fireEvent.click(node('road'));
        const dot = slot('network-graph-end-dot')!;
        const from = middle('road');
        const tube = middle('tube');
        pointer(dot, 'pointerdown', from.x, from.y);
        pointer(dot, 'pointermove', tube.x, tube.y);
        pointer(dot, 'pointerup', tube.x, tube.y);
        expect(view.onValueChange).not.toHaveBeenCalled();
        expect(slot('network-graph-refusal')!.textContent).toBe(
            'Road bike and Inner tube are linked already',
        );
        const bell = middle('bell');
        pointer(dot, 'pointerdown', from.x, from.y);
        pointer(dot, 'pointermove', bell.x, bell.y);
        expect(node('bell').className).toContain(LIFT);
        pointer(dot, 'pointerup', bell.x, bell.y);
        expect(view.last()[0].edges.at(-1)).toEqual({ key: 'link-1', from: 'road', to: 'bell' });
    });

    it('removes a link from its own menu and from the node’s submenu', async () => {
        const view = draw();
        fireEvent.click(document.querySelector('[data-graph-link="e1"]')!, {
            clientX: 5,
            clientY: 5,
        });
        await flush();
        expect(
            document.querySelector(
                '[aria-label="Actions for the link between Road bike and Inner tube"]',
            ),
        ).not.toBeNull();
        fireEvent.click(document.querySelector('[data-testid="network-graph-unlink"]')!);
        await flush();
        expect(view.last()[1]).toEqual({ kind: 'unlink', keys: ['e1'] });
        expect(await live()).toBe('Unlinked Road bike and Inner tube');

        key('gravel', { key: 'F10', shiftKey: true });
        await flush();
        const sub = document.querySelector<HTMLElement>(
            '[data-testid="network-graph-remove-link"]',
        )!;
        act(() => sub.focus());
        fireEvent.keyDown(sub, { key: 'ArrowRight' });
        await flush();
        fireEvent.click(document.querySelector('[data-testid="network-graph-unlink-e2"]')!);
        await flush();
        expect(view.last()[1]).toEqual({ kind: 'unlink', keys: ['e2'] });
        expect(view.last()[0].edges).toEqual([]);
    });

    it('adds a node from the head and from a double press, named in a dialog', async () => {
        const view = draw();
        fireEvent.click(testid('network-graph-add')!);
        await flush();
        const save = () => testid('network-graph-name-save')!;
        expect(save().getAttribute('aria-disabled')).toBe('true');
        fireEvent.click(save());
        expect(view.onValueChange).not.toHaveBeenCalled();
        const input = document.querySelector<HTMLInputElement>(
            '[data-slot="network-graph-name"] input',
        )!;
        fireEvent.change(input, { target: { value: 'Saddle' } });
        fireEvent.click(save());
        await flush();
        expect(view.last()[1]).toEqual({ kind: 'add', keys: ['node-1'] });
        expect(view.last()[0].nodes.at(-1)).toEqual({ key: 'node-1', label: 'Saddle' });
        expect(await live()).toBe('Added Saddle');
        expect(node('node-1')).not.toBeNull();

        fireEvent.doubleClick(slot('network-graph-box')!, { clientX: 300, clientY: 200 });
        await flush();
        expect(slot('network-graph-name')).not.toBeNull();
    });

    it('renames from the menu, the dialog holding the name', async () => {
        const view = draw();
        await menu('bell', 'network-graph-rename');
        const input = document.querySelector<HTMLInputElement>(
            '[data-slot="network-graph-name"] input',
        )!;
        expect(input.value).toBe('Bell');
        fireEvent.change(input, { target: { value: 'Brass bell' } });
        fireEvent.submit(input.form!);
        await flush();
        expect(view.last()[1]).toEqual({ kind: 'rename', keys: ['bell'] });
        expect(view.last()[0].nodes).toContainEqual({ key: 'bell', label: 'Brass bell' });
        expect(await live()).toBe('Renamed to Brass bell');
    });

    it('removes a node with its links, and pins and unpins one, from the menu', async () => {
        const view = draw();
        await menu('tube', 'network-graph-remove');
        expect(view.last()[1]).toEqual({ kind: 'remove', keys: ['tube', 'e1', 'e2'] });
        expect(view.last()[0].edges).toEqual([]);
        expect(node('tube')).toBeNull();
        expect(await live()).toBe('Removed Inner tube');
        await menu('road', 'network-graph-pin');
        expect(view.last()[1]).toEqual({ kind: 'pin', keys: ['road'] });
        expect(view.last()[0].positions!.road!.pinned).toBe(true);
        await menu('road', 'network-graph-unpin');
        expect(view.last()[0].positions!.road!.pinned).toBeUndefined();
    });

    it('undoes and redoes with the keys and the head', async () => {
        const view = draw();
        const undo = () => testid('network-graph-undo') as HTMLButtonElement;
        expect(undo().disabled).toBe(true);
        await menu('tube', 'network-graph-remove');
        expect(undo().disabled).toBe(false);
        key('road', { key: 'z', ctrlKey: true });
        expect(view.last()[1]).toEqual({ kind: 'add', keys: ['tube', 'e1', 'e2'] });
        expect(view.last()[0].edges).toHaveLength(2);
        expect(node('tube')).not.toBeNull();
        key('road', { key: 'Z', ctrlKey: true, shiftKey: true });
        expect(view.last()[1]).toEqual({ kind: 'remove', keys: ['tube', 'e1', 'e2'] });
        fireEvent.click(undo());
        expect(view.last()[0].nodes).toHaveLength(4);
    });

    it('keeps the history for its own document handed back, and a load clears it', async () => {
        let load: (doc: GraphDocument) => void = () => {};
        function Owner() {
            const [doc, setDoc] = useState(PARTS);
            load = setDoc;
            return (
                <NetworkGraph
                    value={doc}
                    onValueChange={setDoc}
                    label="Parts map"
                    fit={false}
                    editable
                />
            );
        }
        render(<Owner />);
        await menu('tube', 'network-graph-remove');
        expect(node('tube')).toBeNull();
        expect((testid('network-graph-undo') as HTMLButtonElement).disabled).toBe(false);
        act(() => load({ ...PARTS }));
        expect(node('tube')).not.toBeNull();
        expect((testid('network-graph-undo') as HTMLButtonElement).disabled).toBe(true);
    });

    it('leaves undo to the application with history off', async () => {
        const view = draw({ history: false });
        expect(testid('network-graph-undo')).toBeNull();
        await menu('tube', 'network-graph-remove');
        const count = view.onValueChange.mock.calls.length;
        const z = key('road', { key: 'z', ctrlKey: true });
        expect(z.defaultPrevented).toBe(false);
        expect(view.onValueChange).toHaveBeenCalledTimes(count);
    });
    it('keeps the native change on the root: the edit event is `onEdit`', async () => {
        const onChange = vi.fn();
        const view = draw({ onChange } as Partial<Props>);
        const filter = document.querySelector<HTMLInputElement>('input')!;
        fireEvent.change(filter, { target: { value: 'Road' } });
        expect(onChange).toHaveBeenCalledTimes(1);
        await menu('road', 'network-graph-pin');
        expect(onChange).toHaveBeenCalledTimes(1);
        expect(view.onEdit).toHaveBeenLastCalledWith({ kind: 'pin', keys: ['road'] });
    });

    it.each(['force', 'layered'] as const)(
        'pins a node where %s draws it, by the menu and by a Space drop',
        async (layout) => {
            const drawnAt = (doc: GraphDocument, at: string) =>
                graphCentres(doc.nodes, doc.edges, { positions: doc.positions, layout })[at]!;
            const view = draw({ layout });
            const bell = where('bell');
            const bellAt = drawnAt(PARTS, 'bell');
            await menu('bell', 'network-graph-pin');
            expect(view.last()[1]).toEqual({ kind: 'pin', keys: ['bell'] });
            expect(view.last()[0].positions!.bell).toEqual({ ...bellAt, pinned: true });
            expect(drawnAt(view.last()[0], 'bell')).toEqual(bellAt);
            if (layout === 'layered') expect(where('bell')).toEqual(bell);
            const road = where('road');
            const roadAt = drawnAt(view.last()[0], 'road');
            key('road', { key: ' ' });
            key('road', { key: ' ' });
            expect(view.last()[1]).toEqual({ kind: 'pin', keys: ['road'] });
            expect(view.last()[0].positions!.road).toEqual({ ...roadAt, pinned: true });
            if (layout === 'layered') expect(where('road')).toEqual(road);
        },
    );

    it('presses nothing on the release of a drag Escape cancelled', async () => {
        const view = draw();
        const at = middle('gravel');
        const el = node('gravel');
        act(() => el.focus());
        pointer(el, 'pointerdown', at.x, at.y);
        pointer(el, 'pointermove', at.x + 40, at.y);
        expect(escape().defaultPrevented).toBe(true);
        expect(lifted(node('gravel'))).toBe(false);
        await flush();
        pointer(node('gravel'), 'pointerup', at.x + 40, at.y);
        fireEvent.click(node('gravel'));
        expect(view.onValueChange).not.toHaveBeenCalled();
        expect(view.onNodePress).not.toHaveBeenCalled();
        await flush();
        fireEvent.click(node('gravel'));
        expect(view.onNodePress).toHaveBeenCalledTimes(1);
    });

    it('keeps a node under the pointer past the drawing’s start and top', async () => {
        draw();
        const box = slot('network-graph-box')!;
        const tube = where('tube');
        const left = parseFloat(node('road').style.left);
        const top = parseFloat(node('road').style.top);
        const at = middle('road');
        pointer(node('road'), 'pointerdown', at.x, at.y);
        pointer(node('road'), 'pointermove', at.x - 200, at.y - 60);
        expect(where('tube')).toEqual(tube);
        expect(parseFloat(node('road').style.left)).toBe(left - 200);
        expect(parseFloat(node('road').style.top)).toBe(top - 60);
        pointer(node('road'), 'pointerup', at.x - 200, at.y - 60);
        await flush();
        expect(parseFloat(node('tube').style.left)).toBe(parseFloat(tube[0]!) + 200);
        expect(box.scrollLeft).toBe(200);
        expect(box.scrollTop).toBe(60);
    });

    it('ends a carry and "Link to…" whose node leaves the document', async () => {
        const without = {
            ...PARTS,
            nodes: PARTS.nodes.filter((n) => n.key !== 'road'),
            edges: PARTS.edges.filter((e) => e.from !== 'road'),
        };
        const fewer = { ...without, nodes: without.nodes.filter((n) => n.key !== 'bell') };
        const view = draw({ value: PARTS });
        key('road', { key: ' ' });
        expect(slot('network-graph-hint')).not.toBeNull();
        view.rerender(<NetworkGraph value={without} label="Parts map" fit={false} editable />);
        await flush();
        expect(slot('network-graph-hint')).toBeNull();
        act(() => node('bell').focus());
        expect(escape().defaultPrevented).toBe(false);
        await menu('bell', 'network-graph-link-to');
        expect(slot('network-graph-hint')).not.toBeNull();
        view.rerender(<NetworkGraph value={fewer} label="Parts map" fit={false} editable />);
        await flush();
        expect(slot('network-graph-hint')).toBeNull();
        act(() => node('tube').focus());
        expect(escape().defaultPrevented).toBe(false);
    });

    it('draws the pin glyph on a carried node and on a pinned one, only while editable', () => {
        const pinned = {
            ...PARTS,
            positions: { ...PARTS.positions, tube: { x: 400, y: 100, pinned: true } },
        };
        draw({ editable: false, defaultValue: pinned });
        expect(slot('network-graph-pin')).toBeNull();
        cleanup();
        draw({ defaultValue: pinned });
        const pins = () =>
            [...document.querySelectorAll('[data-slot="network-graph-pin"]')].map(
                (pin) => pin.closest<HTMLElement>('[data-graph-key]')!.dataset.graphKey,
            );
        expect(pins()).toEqual(['tube']);
        key('bell', { key: ' ' });
        expect(pins()).toEqual(['tube', 'bell']);
        const pin = slot('network-graph-pin')!;
        expect(pin.getAttribute('aria-hidden')).toBe('true');
        for (const token of C.NETWORK_NODE_PIN.split(' ')) expect(pin.classList).toContain(token);
    });

    it('chooses a path end with Space while editable, as Enter does', async () => {
        const onPathChange = vi.fn();
        draw({ onPathChange } as Partial<Props>);
        await menu('road', 'network-graph-path-from');
        key('road', { key: 'ArrowRight' });
        key('tube', { key: ' ' });
        expect(onPathChange).toHaveBeenLastCalledWith(['road', 'tube']);
        expect(slot('network-graph-hint')).toBeNull();
        expect(lifted(node('tube'))).toBe(false);
    });

    it('says the Space key in the application’s words', () => {
        render(
            <UiLabelsProvider labels={{ sortableListKeySpace: 'Leertaste' }}>
                <NetworkGraph defaultValue={PARTS} label="Parts map" fit={false} editable />
            </UiLabelsProvider>,
        );
        key('road', { key: ' ' });
        expect(slot('network-graph-hint')!.textContent).toContain('Leertaste');
    });

    it('cancels a link drawn from the end dot with Escape', async () => {
        const view = draw();
        act(() => node('road').focus());
        fireEvent.click(node('road'));
        const dot = slot('network-graph-end-dot')!;
        const from = middle('road');
        const bell = middle('bell');
        pointer(dot, 'pointerdown', from.x, from.y);
        pointer(dot, 'pointermove', bell.x, bell.y);
        expect(slot('network-graph-link-preview')).not.toBeNull();
        expect(escape().defaultPrevented).toBe(true);
        expect(slot('network-graph-link-preview')).toBeNull();
        pointer(dot, 'pointerup', bell.x, bell.y);
        fireEvent.click(dot);
        await flush();
        expect(view.onValueChange).not.toHaveBeenCalled();
        expect(view.onNodePress).toHaveBeenCalledTimes(1);
        await flush();
        fireEvent.click(node('bell'));
        expect(view.onNodePress).toHaveBeenCalledTimes(2);
    });

    it('moves the focus on after Remove, to "Add a node" once the last node goes', async () => {
        const view = draw();
        await menu('tube', 'network-graph-remove');
        expect((document.activeElement as HTMLElement).dataset.graphKey).toBe('bell');
        for (const at of ['road', 'gravel', 'bell']) await menu(at, 'network-graph-remove');
        expect(view.last()[0].nodes).toEqual([]);
        expect(document.activeElement).toBe(testid('network-graph-add'));
    });

    it('hands the focus back to "Add a node" when its dialog is cancelled', async () => {
        draw();
        const add = testid('network-graph-add')!;
        act(() => add.focus());
        fireEvent.click(add);
        await flush();
        const cancel = [...document.querySelectorAll<HTMLElement>('[role="dialog"] button')].find(
            (button) => button.textContent?.trim() === 'Cancel',
        )!;
        fireEvent.click(cancel);
        await flush();
        expect(slot('network-graph-name')).toBeNull();
        expect(document.activeElement).toBe(add);
    });
});

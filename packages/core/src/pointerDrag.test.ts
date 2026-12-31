import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
    createPointerDrag,
    type DragCancel,
    type DragContainer,
    type DragDrop,
    type DragRect,
    type PointerDragOptions,
} from './pointerDrag';

// jsdom has no layout, no pointer capture and no scrolling, so every rect is injected through
// `rectOf`, every scroller through `scrollerOf`, and the pointer is a stream of synthetic events.

function rect(left: number, top: number, width: number, height: number): DragRect {
    return { left, top, width, height, right: left + width, bottom: top + height };
}

interface Fixture {
    root: HTMLElement;
    containers: DragContainer[];
    rects: Map<Element, DragRect>;
    handles: Map<string, HTMLElement>;
}

/** A vertical list per column: each column 200 wide, rows 40 tall from top 100, columns 220 apart. */
function build(columns: Record<string, string[]>, flow: 'vertical' | 'horizontal' = 'vertical') {
    const root = document.createElement('div');
    document.body.append(root);
    const rects = new Map<Element, DragRect>();
    const handles = new Map<string, HTMLElement>();
    const containers: DragContainer[] = [];
    Object.entries(columns).forEach(([id, ids], column) => {
        const element = document.createElement('ul');
        root.append(element);
        const left = column * 220;
        const length = Math.max(ids.length, 1) * 40;
        rects.set(
            element,
            flow === 'vertical'
                ? rect(left, 100, 200, length)
                : rect(0, 100 + column * 60, length, 40),
        );
        const items = ids.map((itemId, index) => {
            const li = document.createElement('li');
            const handle = document.createElement('button');
            capturable(handle);
            li.append(handle);
            element.append(li);
            handles.set(itemId, handle);
            rects.set(
                li,
                flow === 'vertical'
                    ? rect(left, 100 + index * 40, 200, 40)
                    : rect(index * 40, 100 + column * 60, 40, 40),
            );
            return { id: itemId, element: li };
        });
        containers.push({ id, element, items, flow });
    });
    return { root, containers, rects, handles } satisfies Fixture;
}

/** Gives an element the pointer capture jsdom lacks, held in a set as a browser holds it. */
function capturable(element: HTMLElement) {
    const held = new Set<number>();
    Object.assign(element, {
        setPointerCapture: vi.fn((id: number) => void held.add(id)),
        releasePointerCapture: vi.fn((id: number) => void held.delete(id)),
        hasPointerCapture: (id: number) => held.has(id),
    });
}

function pointer(
    type: string,
    x: number,
    y: number,
    init: Partial<PointerEventInit> = {},
): PointerEvent {
    return new PointerEvent(type, {
        bubbles: true,
        cancelable: true,
        pointerId: 1,
        pointerType: 'mouse',
        isPrimary: true,
        button: 0,
        // A browser reports the main button held on a press and a move, and none on a release.
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: x,
        clientY: y,
        ...init,
    });
}

function setup(fixture: Fixture, options: Partial<PointerDragOptions> = {}) {
    const drops: DragDrop[] = [];
    const cancels: DragCancel[] = [];
    const drag = createPointerDrag({
        containers: () => fixture.containers,
        rectOf: (element) => fixture.rects.get(element) ?? rect(0, 0, 0, 0),
        scrollerOf: () => null,
        reducedMotion: () => false,
        onDrop: (drop) => drops.push(drop),
        onCancel: (cancel) => cancels.push(cancel),
        ...options,
    });
    engines.push(drag);
    /** Presses the handle of `id` at (x, y), as its pointerdown listener would. */
    const press = (id: string, x: number, y: number, init: Partial<PointerEventInit> = {}) => {
        const handle = fixture.handles.get(id)!;
        const event = pointer('pointerdown', x, y, init);
        handle.dispatchEvent(event);
        drag.press(event, id, handle);
        return event;
    };
    const move = (x: number, y: number, init: Partial<PointerEventInit> = {}) =>
        window.dispatchEvent(pointer('pointermove', x, y, init));
    const up = (x: number, y: number, init: Partial<PointerEventInit> = {}) =>
        window.dispatchEvent(pointer('pointerup', x, y, init));
    return { drag, drops, cancels, press, move, up };
}

let fixture: Fixture;
const engines: ReturnType<typeof createPointerDrag>[] = [];

beforeEach(() => {
    fixture = build({ list: ['a', 'b', 'c', 'd'] });
});

afterEach(() => {
    engines.splice(0).forEach((engine) => engine.destroy());
    vi.useRealTimers();
    document.body.replaceChildren();
    document.documentElement.removeAttribute('style');
});

describe('createPointerDrag', () => {
    it('touches nothing when it is created and starts idle', () => {
        const add = vi.spyOn(window, 'addEventListener');
        const drag = createPointerDrag({ containers: () => [] });
        expect(add).not.toHaveBeenCalled();
        expect(drag.state.phase).toBe('idle');
        expect(drag.state.id).toBeNull();
        expect(drag.state.target).toBeNull();
        add.mockRestore();
    });

    describe('a mouse press', () => {
        it('stays a press under 4px of travel and becomes a drag at 4px', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 160);
            expect(drag.state.phase).toBe('pressing');
            move(52, 162);
            expect(drag.state.phase).toBe('pressing');
            move(50, 164);
            expect(drag.state.phase).toBe('dragging');
            expect(drag.state.id).toBe('b');
            expect(drag.state.pointerType).toBe('mouse');
            expect(drag.state.from).toEqual({ container: 'list', index: 1 });
        });

        it('ignores a secondary button and a pointer that is not primary', () => {
            const { drag, press } = setup(fixture);
            press('b', 50, 160, { button: 2 });
            expect(drag.state.phase).toBe('idle');
            press('b', 50, 160, { isPrimary: false });
            expect(drag.state.phase).toBe('idle');
        });

        it('ignores an id that no container holds', () => {
            const { drag } = setup(fixture);
            drag.press(pointer('pointerdown', 0, 0), 'nobody', fixture.handles.get('a')!);
            expect(drag.state.phase).toBe('idle');
        });

        it('starts a press on no item when given an origin', () => {
            const { drag, move } = setup(fixture);
            const handle = fixture.handles.get('a')!;
            const origin = rect(0, 220, 200, 10);
            drag.press(pointer('pointerdown', 50, 225), 'mark', handle, {
                origin: { container: 'list', rect: origin },
            });
            expect(drag.state.phase).toBe('pressing');
            move(50, 229);
            expect(drag.state.phase).toBe('dragging');
            expect(drag.state.id).toBe('mark');
            expect(drag.state.from).toEqual({ container: 'list', index: -1 });
            expect(drag.state.origin).toEqual(origin);
            expect(drag.state.offset).toEqual({ x: 50, y: 5 });
        });

        it('ignores an unknown id without an origin', () => {
            const { drag } = setup(fixture);
            drag.press(pointer('pointerdown', 50, 225), 'mark', fixture.handles.get('a')!, {});
            expect(drag.state.phase).toBe('idle');
        });

        it('reports index -1 on the drop', () => {
            const { drag, drops, move, up } = setup(fixture);
            drag.press(pointer('pointerdown', 50, 225), 'mark', fixture.handles.get('a')!, {
                origin: { container: 'list', rect: rect(0, 220, 200, 10) },
            });
            move(50, 250);
            up(50, 250);
            expect(drops).toEqual([
                {
                    id: 'mark',
                    from: { container: 'list', index: -1 },
                    to: { container: 'list', index: 4, before: null },
                },
            ]);
        });

        it('still clicks when it never became a drag, and calls no outcome', () => {
            const { drag, drops, cancels, press, move, up } = setup(fixture);
            const handle = fixture.handles.get('b')!;
            const clicked = vi.fn();
            handle.addEventListener('click', clicked);
            press('b', 50, 160);
            move(51, 161);
            up(51, 161);
            handle.click();
            expect(clicked).toHaveBeenCalledTimes(1);
            expect(drag.state.phase).toBe('idle');
            expect(drops).toEqual([]);
            expect(cancels).toEqual([]);
        });

        it('captures nothing at the press and captures the pointer when the drag begins', () => {
            const handle = fixture.handles.get('b')!;
            const { press, move, up } = setup(fixture);
            press('b', 50, 160);
            move(51, 162);
            expect(handle.setPointerCapture).not.toHaveBeenCalled();
            move(50, 200);
            expect(handle.setPointerCapture).toHaveBeenCalledWith(1);
            up(50, 200);
            expect(handle.releasePointerCapture).toHaveBeenCalledWith(1);
            expect(handle.hasPointerCapture(1)).toBe(false);
        });

        it('lets a link inside a whole-card handle click when the press never became a drag', () => {
            const handle = fixture.handles.get('b')!;
            const link = document.createElement('a');
            handle.append(link);
            const clicked = vi.fn();
            link.addEventListener('click', clicked);
            const { drag } = setup(fixture);
            const down = pointer('pointerdown', 50, 160);
            link.dispatchEvent(down);
            drag.press(down, 'b', handle);
            window.dispatchEvent(pointer('pointerup', 51, 161));
            link.click();
            expect(handle.setPointerCapture).not.toHaveBeenCalled();
            expect(clicked).toHaveBeenCalledTimes(1);
        });

        it('reads only the pointer that pressed', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 160);
            move(50, 260, { pointerId: 9 });
            expect(drag.state.phase).toBe('pressing');
        });

        it('ends a press quietly on a move with no button held', () => {
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160);
            move(50, 200, { buttons: 0 });
            expect(drag.state.phase).toBe('idle');
            expect(cancels).toEqual([]);
        });

        it('ends a press quietly on a blur of the window', () => {
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160);
            window.dispatchEvent(new Event('blur'));
            expect(drag.state.phase).toBe('idle');
            move(50, 200);
            expect(drag.state.phase).toBe('idle');
            expect(cancels).toEqual([]);
        });

        it('cancels the press on the handle starting a native drag of its own', () => {
            const { press } = setup(fixture);
            press('b', 50, 160);
            const native = new Event('dragstart', { bubbles: true, cancelable: true });
            fixture.handles.get('b')!.dispatchEvent(native);
            expect(native.defaultPrevented).toBe(true);
        });
    });

    describe('the state a family draws from', () => {
        it('reports the origin, the grab offset and the translate locked to the axis', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 160);
            move(80, 190);
            expect(drag.state.origin).toEqual(rect(0, 140, 200, 40));
            expect(drag.state.offset).toEqual({ x: 50, y: 20 });
            expect(drag.state.point).toEqual({ x: 80, y: 190 });
            expect(drag.state.translate).toEqual({ x: 0, y: 30 });
        });

        it('moves on both axes when asked', () => {
            const { drag, press, move } = setup(fixture, { axis: 'both' });
            press('b', 50, 160);
            move(80, 190);
            expect(drag.state.translate).toEqual({ x: 30, y: 30 });
        });

        it('replaces the state object on every change and tells every subscriber', () => {
            const { drag, press, move } = setup(fixture);
            const seen: string[] = [];
            const stop = drag.subscribe((state) => seen.push(state.phase));
            const before = drag.state;
            press('b', 50, 160);
            expect(drag.state).not.toBe(before);
            expect(Object.isFrozen(drag.state)).toBe(true);
            move(50, 170);
            stop();
            move(50, 180);
            expect(seen).toEqual(['pressing', 'dragging']);
        });
    });

    describe('the insertion index', () => {
        it('counts the midpoints above the pointer, with the dragged item left out', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 150);
            move(50, 105); // above a's midpoint
            expect(drag.state.target).toEqual({ container: 'list', index: 0, before: 'a' });
            move(50, 150); // over b itself, below a's midpoint
            expect(drag.state.target).toEqual({ container: 'list', index: 1, before: 'c' });
            move(50, 215); // past c's midpoint (200), before d's (220)
            expect(drag.state.target).toEqual({ container: 'list', index: 2, before: 'd' });
            move(50, 255); // past every midpoint
            expect(drag.state.target).toEqual({ container: 'list', index: 3, before: null });
        });

        it('gives the to of moveItem(items, from, to) on a drop', () => {
            const { drops, press, move, up } = setup(fixture);
            press('a', 50, 110);
            move(50, 215);
            up(50, 215);
            expect(drops).toEqual([
                {
                    id: 'a',
                    from: { container: 'list', index: 0 },
                    to: { container: 'list', index: 2, before: 'd' },
                },
            ]);
        });

        it('places the drop where the pointer was released, not where it last moved', () => {
            const { drops, press, move, up } = setup(fixture);
            press('a', 50, 110);
            move(50, 215);
            up(50, 255);
            expect(drops[0]?.to).toEqual({ container: 'list', index: 3, before: null });
        });

        it('keeps a vertical flow in order when the container is right to left', () => {
            fixture.containers[0]!.dir = 'rtl';
            const { drag, press, move } = setup(fixture);
            press('b', 50, 150);
            move(50, 105);
            expect(drag.state.target).toEqual({ container: 'list', index: 0, before: 'a' });
            move(50, 255);
            expect(drag.state.target).toEqual({ container: 'list', index: 3, before: null });
        });

        it('reads only the axis it moves on, so a list drag does not leave the list sideways', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 150);
            move(900, 215);
            expect(drag.state.target).toEqual({ container: 'list', index: 2, before: 'd' });
        });

        it('reverses a horizontal flow in a right-to-left container', () => {
            fixture = build({ row: ['a', 'b', 'c', 'd'] }, 'horizontal');
            fixture.containers[0]!.dir = 'rtl';
            // Laid out right to left: a is the rightmost item, d the leftmost.
            fixture.containers[0]!.items.forEach((item, index) => {
                fixture.rects.set(item.element, rect(120 - index * 40, 100, 40, 40));
            });
            const { drag, press, move } = setup(fixture, { axis: 'x' });
            press('a', 140, 120);
            move(150, 120); // the far right is the start of the row
            expect(drag.state.target).toEqual({ container: 'row', index: 0, before: 'b' });
            move(70, 120); // past b's midpoint (100), short of c's (60)
            expect(drag.state.target).toEqual({ container: 'row', index: 1, before: 'c' });
            move(5, 120); // the far left is the end
            expect(drag.state.target).toEqual({ container: 'row', index: 3, before: null });
        });

        it('lets the family move or refuse a target', () => {
            const constrain = vi.fn((target) =>
                target.index === 0 ? { ...target, index: 1, before: 'c' } : target,
            );
            const { drag, press, move } = setup(fixture, { constrain });
            press('b', 50, 150);
            move(50, 105);
            expect(drag.state.target).toEqual({ container: 'list', index: 1, before: 'c' });
            expect(constrain).toHaveBeenLastCalledWith(
                { container: 'list', index: 0, before: 'a' },
                'b',
                { container: 'list', index: 1 },
            );
        });

        it('derives before from the index a constraint returns, and clamps that index', () => {
            const constrain = vi.fn((target: { container: string; index: number }) =>
                target.index === 0
                    ? { container: target.container, index: 1 }
                    : { ...target, index: 99 },
            );
            const { drag, press, move } = setup(fixture, { constrain });
            press('b', 50, 150);
            move(50, 105);
            expect(drag.state.target).toEqual({ container: 'list', index: 1, before: 'c' });
            move(50, 215);
            expect(drag.state.target).toEqual({ container: 'list', index: 3, before: null });
        });

        it('refuses a target in a container it does not know', () => {
            const { drag, drops, cancels, press, move, up } = setup(fixture, {
                constrain: () => ({ container: 'nowhere', index: 0 }),
            });
            press('b', 50, 150);
            move(50, 215);
            expect(drag.state.target).toBeNull();
            up(50, 215);
            expect(drops).toEqual([]);
            expect(cancels[0]?.reason).toBe('refused');
        });

        it('reports a release on a refused target as refused, not as outside', () => {
            const { drops, cancels, press, move, up } = setup(fixture, { constrain: () => null });
            press('b', 50, 150);
            move(50, 215);
            up(50, 215);
            expect(drops).toEqual([]);
            expect(cancels).toEqual([
                { id: 'b', from: { container: 'list', index: 1 }, reason: 'refused' },
            ]);
        });
    });

    describe('a wrapped flow', () => {
        /** Chips a to e, 60 wide and 4 apart, three to a line of 26 from top 100, lines 30 apart. */
        const chips = (dir: 'ltr' | 'rtl' = 'ltr') => {
            const wrapped = build({ list: ['a', 'b', 'c', 'd', 'e'] }, 'horizontal');
            const container = wrapped.containers[0]!;
            container.flow = 'wrap';
            container.dir = dir;
            wrapped.rects.set(container.element, rect(0, 100, 188, 56));
            container.items.forEach((item, index) => {
                const start = (index % 3) * 64;
                const left = dir === 'ltr' ? start : 188 - 60 - start;
                wrapped.rects.set(
                    item.element,
                    rect(left, 100 + Math.floor(index / 3) * 30, 60, 26),
                );
            });
            return wrapped;
        };
        const target = (id: string, from: [number, number], to: [number, number], dir?: 'rtl') => {
            fixture.root.remove();
            fixture = chips(dir);
            const { drag, press, move } = setup(fixture, { axis: 'both' });
            press(id, ...from);
            move(...to);
            return drag.state.target;
        };

        it('finds the place in the line under the pointer', () => {
            // Before b, on the first line.
            expect(target('e', [90, 140], [70, 110])).toMatchObject({ index: 1, before: 'b' });
            // Before e, on the second one, at the same distance along the line.
            expect(target('a', [10, 110], [70, 140])).toMatchObject({ index: 3, before: 'e' });
        });

        it('takes the end of a line as after its last item', () => {
            expect(target('e', [90, 140], [180, 110])).toMatchObject({ index: 3, before: 'd' });
            expect(target('a', [10, 110], [180, 140])).toMatchObject({ index: 4, before: null });
        });

        it('keeps an item over its own place where it is, also when it is alone on its line', () => {
            expect(target('b', [70, 110], [120, 112])).toMatchObject({ index: 1 });
            fixture.root.remove();
            fixture = chips();
            const container = fixture.containers[0]!;
            container.items = container.items.slice(0, 4);
            const { drag, press, move } = setup(fixture, { axis: 'both' });
            press('d', 10, 140);
            move(20, 142);
            expect(drag.state.target).toMatchObject({ index: 3, before: null });
        });

        it('takes the nearest line between two and beyond them', () => {
            expect(target('a', [10, 110], [70, 300])).toMatchObject({ index: 3, before: 'e' });
            expect(target('e', [90, 140], [70, 20])).toMatchObject({ index: 1, before: 'b' });
        });

        it('reads the lines from the right in a right-to-left container', () => {
            // a sits at 128..188, b at 64..124, c at 0..60; d and e below a and b.
            expect(target('e', [90, 140], [118, 110], 'rtl')).toMatchObject({
                index: 1,
                before: 'b',
            });
            expect(target('a', [180, 110], [5, 140], 'rtl')).toMatchObject({
                index: 4,
                before: null,
            });
        });

        it('takes an item from another container into its lines', () => {
            fixture.root.remove();
            fixture = chips();
            const other = build({ rest: ['x'] });
            const rest = other.containers[0]!;
            other.rects.set(rest.element, rect(400, 100, 60, 26));
            other.rects.set(rest.items[0]!.element, rect(400, 100, 60, 26));
            other.rects.forEach((box, element) => fixture.rects.set(element, box));
            fixture.handles.set('x', other.handles.get('x')!);
            fixture.containers.push(rest);
            const { drag, press, move } = setup(fixture, { axis: 'both' });
            press('x', 410, 110);
            move(70, 140);
            expect(drag.state.target).toMatchObject({ container: 'list', index: 4, before: 'e' });
            other.root.remove();
        });
    });

    describe('across containers', () => {
        beforeEach(() => {
            fixture = build({ waiting: ['a', 'b'], bench: ['c', 'd', 'e'], parts: [] });
        });

        it('targets the container under the pointer and its index there', () => {
            const { drag, drops, press, move, up } = setup(fixture, { axis: 'both' });
            press('a', 50, 110);
            move(300, 150); // bench: past c's midpoint (120), short of d's (160)
            expect(drag.state.target).toEqual({ container: 'bench', index: 1, before: 'd' });
            up(300, 150);
            expect(drops[0]).toEqual({
                id: 'a',
                from: { container: 'waiting', index: 0 },
                to: { container: 'bench', index: 1, before: 'd' },
            });
        });

        it('targets an empty container at index 0', () => {
            const { drag, press, move } = setup(fixture, { axis: 'both' });
            press('a', 50, 110);
            move(500, 120);
            expect(drag.state.target).toEqual({ container: 'parts', index: 0, before: null });
        });

        it('takes the nearest container from a gap, and none beyond reach', () => {
            const { drag, cancels, press, move, up } = setup(fixture, { axis: 'both', reach: 30 });
            press('a', 50, 110);
            move(205, 120); // the gap between waiting (0-200) and bench (220-420)
            expect(drag.state.target?.container).toBe('waiting');
            move(50, 400); // 240px below waiting's foot
            expect(drag.state.target).toBeNull();
            up(50, 400);
            expect(cancels).toEqual([
                { id: 'a', from: { container: 'waiting', index: 0 }, reason: 'outside' },
            ]);
        });

        it('takes a short column under the pointer over a taller neighbour nearer by distance', () => {
            // waiting 0-200 x 100-180, bench 220-420 x 100-220, parts 440-640 x 100-140 (empty).
            const { drag, drops, press, move, up } = setup(fixture, { axis: 'both' });
            press('a', 50, 110);
            move(500, 400); // under parts' heading band, 260px below its foot; bench is 197px away
            expect(drag.state.target).toEqual({ container: 'parts', index: 0, before: null });
            move(300, 400); // under bench
            expect(drag.state.target?.container).toBe('bench');
            up(500, 400);
            expect(drops[0]?.to).toEqual({ container: 'parts', index: 0, before: null });
        });
    });

    describe('a touch press', () => {
        beforeEach(() => vi.useFakeTimers());

        it('becomes a drag after 250 ms held still, where it is', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            vi.advanceTimersByTime(249);
            expect(drag.state.phase).toBe('pressing');
            move(51, 161, { pointerType: 'touch' });
            vi.advanceTimersByTime(1);
            expect(drag.state.phase).toBe('dragging');
            expect(drag.state.pointerType).toBe('touch');
            expect(drag.state.target).toEqual({ container: 'list', index: 1, before: 'c' });
        });

        it('captures the pointer when the touch drag begins, not at the press', () => {
            const handle = fixture.handles.get('b')!;
            const { press } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            vi.advanceTimersByTime(249);
            expect(handle.setPointerCapture).not.toHaveBeenCalled();
            vi.advanceTimersByTime(1);
            expect(handle.setPointerCapture).toHaveBeenCalledWith(1);
        });

        it('lives through the lost capture a child of the handle reports when it begins', () => {
            const handle = fixture.handles.get('b')!;
            const grip = document.createElement('span');
            handle.append(grip);
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            vi.advanceTimersByTime(250);
            // The finger's implicit capture on the grip moves to the handle; the grip reports it.
            grip.dispatchEvent(pointer('lostpointercapture', 50, 160, { pointerType: 'touch' }));
            move(50, 200, { pointerType: 'touch' });
            expect(drag.state.phase).toBe('dragging');
            expect(cancels).toEqual([]);
        });

        it('is not ended by another finger lifting', () => {
            const { drag, drops, press, move, up } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            vi.advanceTimersByTime(250);
            move(50, 200, { pointerType: 'touch' });
            up(300, 300, { pointerType: 'touch', pointerId: 2, isPrimary: false });
            window.dispatchEvent(
                pointer('pointercancel', 300, 300, { pointerType: 'touch', pointerId: 2 }),
            );
            expect(drag.state.phase).toBe('dragging');
            expect(drops).toEqual([]);
        });

        it('gives way to a new press when the old one stopped hearing its finger', () => {
            const { drag, cancels, press } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            vi.advanceTimersByTime(300); // a drag nothing will ever release
            press('a', 50, 120, { pointerType: 'touch', pointerId: 7 });
            expect(cancels).toEqual([
                { id: 'b', from: { container: 'list', index: 1 }, reason: 'cancel' },
            ]);
            expect(drag.state.phase).toBe('pressing');
            expect(drag.state.id).toBe('a');
            vi.advanceTimersByTime(250);
            expect(drag.state.phase).toBe('dragging');
        });

        it('keeps a touch drag on a move that reports no button held', () => {
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            vi.advanceTimersByTime(250);
            move(50, 200, { pointerType: 'touch', buttons: 0 });
            expect(drag.state.phase).toBe('dragging');
            expect(cancels).toEqual([]);
        });

        it('begins nothing when the handle has left the document before the press is held', () => {
            const handle = fixture.handles.get('b')!;
            const { drag, cancels, press } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            handle.parentElement!.remove();
            vi.advanceTimersByTime(250);
            expect(drag.state.phase).toBe('idle');
            expect(handle.setPointerCapture).not.toHaveBeenCalled();
            expect(cancels).toEqual([]);
        });

        it('is dropped quietly when it travels 4px first, so the list scrolls', () => {
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            move(50, 170, { pointerType: 'touch' });
            expect(drag.state.phase).toBe('idle');
            vi.advanceTimersByTime(300);
            expect(drag.state.phase).toBe('idle');
            expect(cancels).toEqual([]);
        });

        it('is dropped quietly when the browser takes the gesture as a scroll', () => {
            const { drag, cancels, press } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            window.dispatchEvent(pointer('pointercancel', 50, 160, { pointerType: 'touch' }));
            vi.advanceTimersByTime(300);
            expect(drag.state.phase).toBe('idle');
            expect(cancels).toEqual([]);
        });

        it('has the guard cancel touchmove while a touch drag runs, and only then', () => {
            const { drag, press, move } = setup(fixture);
            const stop = drag.guard(fixture.root);
            const touchmove = () => {
                const event = new Event('touchmove', { bubbles: true, cancelable: true });
                fixture.handles.get('b')!.dispatchEvent(event);
                return event.defaultPrevented;
            };
            expect(touchmove()).toBe(false);
            press('b', 50, 160, { pointerType: 'touch' });
            expect(touchmove()).toBe(false);
            vi.advanceTimersByTime(250);
            expect(touchmove()).toBe(true);
            move(50, 200, { pointerType: 'touch' });
            window.dispatchEvent(pointer('pointerup', 50, 200, { pointerType: 'touch' }));
            expect(touchmove()).toBe(false);
            stop();
            press('b', 50, 160, { pointerType: 'touch' });
            vi.advanceTimersByTime(250);
            expect(drag.state.phase).toBe('dragging');
            expect(touchmove()).toBe(false);
        });

        it('has the guard keep the long-press menu away while a touch press is held', () => {
            const { drag, press } = setup(fixture);
            drag.guard(fixture.root);
            press('b', 50, 160, { pointerType: 'touch' });
            const event = new Event('contextmenu', { bubbles: true, cancelable: true });
            fixture.handles.get('b')!.dispatchEvent(event);
            expect(event.defaultPrevented).toBe(true);
        });

        it('registers the guard listener as not passive', () => {
            const { drag } = setup(fixture);
            const add = vi.spyOn(fixture.root, 'addEventListener');
            drag.guard(fixture.root);
            expect(add).toHaveBeenCalledWith('touchmove', expect.any(Function), {
                passive: false,
            });
        });
    });

    describe('while dragging', () => {
        it('blocks text selection and sets the cursor, and restores both', () => {
            document.documentElement.style.cursor = 'help';
            const { press, move, up } = setup(fixture);
            press('b', 50, 160);
            const selection = new Event('selectstart', { bubbles: true, cancelable: true });
            document.body.dispatchEvent(selection);
            expect(selection.defaultPrevented).toBe(false);
            move(50, 200);
            const during = new Event('selectstart', { bubbles: true, cancelable: true });
            document.body.dispatchEvent(during);
            expect(during.defaultPrevented).toBe(true);
            expect(document.documentElement.style.userSelect).toBe('none');
            expect(document.documentElement.style.cursor).toBe('grabbing');
            up(50, 200);
            expect(document.documentElement.style.userSelect).toBe('');
            expect(document.documentElement.style.cursor).toBe('help');
        });

        it("restores the page's own user-select, not an empty one, and clears the selection", () => {
            document.documentElement.style.userSelect = 'text';
            const removeAllRanges = vi.fn();
            const selection = vi.spyOn(window, 'getSelection').mockReturnValue({
                removeAllRanges,
            } as unknown as Selection);
            const { press, move, up } = setup(fixture);
            press('b', 50, 160);
            expect(removeAllRanges).not.toHaveBeenCalled();
            move(50, 200);
            expect(removeAllRanges).toHaveBeenCalledTimes(1);
            expect(document.documentElement.style.userSelect).toBe('none');
            up(50, 200);
            expect(document.documentElement.style.userSelect).toBe('text');
            selection.mockRestore();
        });

        it('holds the document for every drag on the page, restoring it once, after the last', () => {
            document.documentElement.style.userSelect = 'text';
            document.documentElement.style.cursor = 'wait';
            vi.useFakeTimers();
            const other = build({ shelf: ['x', 'y'] });
            other.containers[0]!.items.forEach((item, index) =>
                other.rects.set(item.element, rect(500, 100 + index * 40, 200, 40)),
            );
            const first = setup(fixture);
            const second = setup(other);
            first.press('b', 50, 160);
            first.move(50, 200);
            const touch = { pointerType: 'touch', pointerId: 5 } as const;
            second.press('x', 550, 110, touch);
            vi.advanceTimersByTime(250);
            expect(second.drag.state.phase).toBe('dragging');
            first.up(50, 200);
            expect(document.documentElement.style.userSelect).toBe('none');
            expect(document.documentElement.style.cursor).toBe('grabbing');
            second.up(550, 150, touch);
            expect(document.documentElement.style.userSelect).toBe('text');
            expect(document.documentElement.style.cursor).toBe('wait');
        });

        it('lets the innermost of two nested engines take a press, and the outer not start', () => {
            const outer = setup(fixture);
            const inner = setup(fixture);
            const handle = fixture.handles.get('b')!;
            const row = handle.parentElement!;
            handle.addEventListener('pointerdown', (event) => inner.drag.press(event, 'b', handle));
            row.addEventListener('pointerdown', (event) => outer.drag.press(event, 'b', row));
            handle.dispatchEvent(pointer('pointerdown', 50, 160));
            expect(inner.drag.state.phase).toBe('pressing');
            expect(outer.drag.state.phase).toBe('idle');
            inner.move(50, 200);
            inner.up(50, 200);
            expect(inner.drops).toHaveLength(1);
            expect(outer.drops).toEqual([]);
            expect(document.documentElement.style.userSelect).toBe('');
        });

        it('leaves the cursor alone when the family says so', () => {
            const { press, move } = setup(fixture, { cursor: null });
            press('b', 50, 160);
            move(50, 200);
            expect(document.documentElement.style.cursor).toBe('');
        });

        it('suppresses the one click a release fires, and no later one', () => {
            const { press, move, up } = setup(fixture);
            const handle = fixture.handles.get('b')!;
            const clicked = vi.fn();
            handle.addEventListener('click', clicked);
            press('b', 50, 160);
            move(50, 200);
            up(50, 200);
            handle.click();
            expect(clicked).not.toHaveBeenCalled();
            handle.click();
            expect(clicked).toHaveBeenCalledTimes(1);
        });

        it('lets a later click through when the release fired none', () => {
            vi.useFakeTimers();
            const { press, move, up } = setup(fixture);
            const handle = fixture.handles.get('b')!;
            const clicked = vi.fn();
            handle.addEventListener('click', clicked);
            press('b', 50, 160);
            move(50, 200);
            up(50, 200);
            vi.advanceTimersByTime(1);
            handle.click();
            expect(clicked).toHaveBeenCalledTimes(1);
        });

        it('re-measures on a scroll anywhere and on a resize, and re-targets', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 150);
            move(50, 215);
            expect(drag.state.target?.index).toBe(2);
            // The list scrolled up by 80px: every rect moves.
            for (const [element, value] of fixture.rects) {
                fixture.rects.set(
                    element,
                    rect(value.left, value.top - 80, value.width, value.height),
                );
            }
            fixture.containers[0]!.element.dispatchEvent(new Event('scroll'));
            expect(drag.state.target).toEqual({ container: 'list', index: 3, before: null });
            for (const [element, value] of fixture.rects) {
                fixture.rects.set(
                    element,
                    rect(value.left, value.top + 80, value.width, value.height),
                );
            }
            window.dispatchEvent(new Event('resize'));
            expect(drag.state.target?.index).toBe(2);
        });

        it('reads the containers again on remeasure', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 150);
            move(50, 255);
            expect(drag.state.target).toEqual({ container: 'list', index: 3, before: null });
            fixture.containers[0]!.items = fixture.containers[0]!.items.slice(0, 2);
            drag.remeasure();
            expect(drag.state.target).toEqual({ container: 'list', index: 1, before: null });
        });

        it('ends as a lost release on a mouse move with no button held', () => {
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160);
            move(50, 200);
            move(50, 220, { buttons: 0 });
            expect(cancels).toEqual([
                { id: 'b', from: { container: 'list', index: 1 }, reason: 'lostrelease' },
            ]);
            expect(drag.state.phase).toBe('idle');
            expect(document.documentElement.style.userSelect).toBe('');
        });

        it('ends as a lost release on a pen hovering with no button held', () => {
            const { cancels, press, move } = setup(fixture);
            press('b', 50, 160, { pointerType: 'pen' });
            move(50, 200, { pointerType: 'pen' });
            move(50, 220, { pointerType: 'pen', buttons: 0 });
            expect(cancels[0]?.reason).toBe('lostrelease');
        });

        it('ends as removed when the handle leaves the document, on the next move', () => {
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160);
            move(50, 200);
            fixture.handles.get('b')!.parentElement!.remove();
            move(50, 220);
            expect(cancels[0]?.reason).toBe('removed');
            expect(drag.state.phase).toBe('idle');
        });

        it('ends as removed on the lost capture a browser fires at the document for it', () => {
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160);
            move(50, 200);
            fixture.handles.get('b')!.parentElement!.remove();
            document.dispatchEvent(pointer('lostpointercapture', 0, 0, { bubbles: false }));
            expect(cancels[0]?.reason).toBe('removed');
            expect(drag.state.phase).toBe('idle');
        });

        it('ends as removed on an auto-scroll frame with the pointer standing still', () => {
            vi.useFakeTimers();
            const { drag, cancels, press, move } = setup(fixture);
            press('b', 50, 160);
            move(50, 200);
            fixture.handles.get('b')!.parentElement!.remove();
            vi.advanceTimersByTime(50);
            expect(cancels[0]?.reason).toBe('removed');
            expect(drag.state.phase).toBe('idle');
        });

        it('swallows the click of the release that follows an Escape, and no later one', () => {
            const { drag, press, move, up } = setup(fixture);
            const handle = fixture.handles.get('b')!;
            const clicked = vi.fn();
            handle.addEventListener('click', clicked);
            press('b', 50, 160);
            move(50, 200);
            document.body.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            expect(drag.state.phase).toBe('idle');
            up(50, 200);
            handle.click();
            expect(clicked).not.toHaveBeenCalled();
            handle.click();
            expect(clicked).toHaveBeenCalledTimes(1);
        });

        it('reports reduced motion when the reader asked for it', () => {
            const { drag, press, move } = setup(fixture, { reducedMotion: () => true });
            press('b', 50, 150);
            move(50, 200);
            expect(drag.state.reducedMotion).toBe(true);
        });
    });

    describe('auto-scroll', () => {
        beforeEach(() => vi.useFakeTimers());

        function scroller(box: DragRect) {
            const element = document.createElement('div');
            let top = 0;
            let left = 0;
            Object.defineProperty(element, 'scrollTop', {
                configurable: true,
                get: () => top,
                set: (value: number) => (top = value),
            });
            Object.defineProperty(element, 'scrollLeft', {
                get: () => left,
                set: (value: number) => (left = value),
            });
            fixture.rects.set(element, box);
            return element;
        }

        it('scrolls the nearest scroller within 40px of its edge, faster nearer the edge', () => {
            const box = scroller(rect(0, 100, 200, 160));
            const { press, move } = setup(fixture, {
                scrollerOf: (_, axis) => (axis === 'y' ? box : null),
                maxScrollSpeed: 1000,
            });
            press('b', 50, 150);
            move(50, 200); // 60px from the foot: outside the zone
            vi.advanceTimersByTime(100);
            expect(box.scrollTop).toBe(0);
            move(50, 240); // 20px from the foot: half speed
            vi.advanceTimersByTime(100);
            const half = box.scrollTop;
            expect(half).toBeGreaterThan(30);
            expect(half).toBeLessThan(70);
            move(50, 262); // past the foot: full speed
            vi.advanceTimersByTime(100);
            expect(box.scrollTop - half).toBeGreaterThan(80);
            move(50, 105); // 5px from the top: back up
            const low = box.scrollTop;
            vi.advanceTimersByTime(100);
            expect(box.scrollTop).toBeLessThan(low);
        });

        it('scrolls only on the axes the drag moves on', () => {
            const box = scroller(rect(0, 100, 200, 160));
            const { press, move } = setup(fixture, { scrollerOf: () => box });
            press('b', 50, 150);
            move(195, 200); // near the right edge, but the drag is on y
            vi.advanceTimersByTime(100);
            expect(box.scrollLeft).toBe(0);
        });

        it('re-targets as it scrolls, with the pointer standing still', () => {
            fixture = build({ list: ['a', 'b', 'c', 'd', 'e', 'f'] });
            const box = scroller(rect(0, 100, 200, 160));
            const { drag, press, move } = setup(fixture, {
                scrollerOf: (_, axis) => (axis === 'y' ? box : null),
                maxScrollSpeed: 200,
                rectOf: (element) => {
                    const value = fixture.rects.get(element) ?? rect(0, 0, 0, 0);
                    return element === box
                        ? value
                        : rect(value.left, value.top - box.scrollTop, value.width, value.height);
                },
            });
            press('b', 50, 150);
            move(50, 230); // past a (120) and c (200), short of d (240)
            expect(drag.state.target).toEqual({ container: 'list', index: 2, before: 'd' });
            vi.advanceTimersByTime(1000);
            expect(box.scrollTop).toBeGreaterThan(20);
            expect(drag.state.target?.index).toBeGreaterThan(2);
        });

        it('scrolls the scroller of the container under the pointer, not the one it came from', () => {
            fixture = build({ waiting: ['a', 'b'], bench: ['c', 'd', 'e'] });
            const home = scroller(rect(0, 100, 200, 160));
            const away = scroller(rect(220, 100, 200, 160));
            const [waiting, bench] = fixture.containers.map((container) => container.element);
            const { press, move } = setup(fixture, {
                axis: 'both',
                scrollerOf: (element, axis) =>
                    axis !== 'y'
                        ? null
                        : element === waiting
                          ? home
                          : element === bench
                            ? away
                            : null,
            });
            press('a', 50, 110);
            move(300, 250); // under bench, 10px from its scroller's foot
            vi.advanceTimersByTime(100);
            expect(away.scrollTop).toBeGreaterThan(0);
            expect(home.scrollTop).toBe(0);
        });

        it('takes no step longer than 50 ms from a stalled frame', () => {
            const box = scroller(rect(0, 100, 200, 160));
            let next: ((time: number) => void) | null = null;
            const { press, move } = setup(fixture, {
                scrollerOf: (_, axis) => (axis === 'y' ? box : null),
                maxScrollSpeed: 1000,
                frame: { request: (callback) => (next = callback), cancel: () => (next = null) },
            });
            press('b', 50, 150);
            move(50, 270); // past the foot: full speed
            next!(1000);
            next!(3000); // two seconds late
            expect(box.scrollTop).toBe(50);
        });

        it('stops measuring once the scroller has reached its end', () => {
            const box = scroller(rect(0, 100, 200, 160));
            Object.defineProperty(box, 'scrollTop', { get: () => 0, set: () => undefined });
            let reads = 0;
            const { press, move } = setup(fixture, {
                scrollerOf: (_, axis) => (axis === 'y' ? box : null),
                rectOf: (element) => {
                    reads += 1;
                    return fixture.rects.get(element) ?? rect(0, 0, 0, 0);
                },
            });
            press('b', 50, 150);
            move(50, 255);
            vi.advanceTimersByTime(100);
            const settled = reads;
            vi.advanceTimersByTime(500);
            // Only the scroller itself is read on each frame; no item is measured again.
            expect(reads - settled).toBeLessThanOrEqual(Math.ceil(500 / 16) + 1);
        });

        describe('the default scroller', () => {
            function scrolling(element: HTMLElement) {
                element.style.overflowY = 'auto';
                Object.defineProperty(element, 'scrollHeight', { value: 1000 });
                Object.defineProperty(element, 'clientHeight', { value: 160 });
                let top = 0;
                Object.defineProperty(element, 'scrollTop', {
                    configurable: true,
                    get: () => top,
                    set: (value: number) => (top = value),
                });
                return element;
            }

            let page = 0;
            beforeEach(() => {
                page = 0;
                Object.defineProperty(document.documentElement, 'scrollTop', {
                    configurable: true,
                    get: () => page,
                    set: (value: number) => (page = value),
                });
            });
            afterEach(() => {
                delete (document.documentElement as { scrollTop?: number }).scrollTop;
            });

            it('starts at the container itself, so a list that scrolls scrolls', () => {
                const list = scrolling(fixture.containers[0]!.element as HTMLElement);
                fixture.rects.set(list, rect(0, 100, 200, 160));
                const { press, move } = setup(fixture, { scrollerOf: undefined });
                press('b', 50, 150);
                move(50, 255); // 5px from the list's foot, far from the viewport's
                vi.advanceTimersByTime(100);
                expect(list.scrollTop).toBeGreaterThan(0);
                expect(page).toBe(0);
            });

            it('stops at a fixed panel and never scrolls the page behind it', () => {
                const panel = document.createElement('div');
                panel.style.position = 'fixed';
                document.body.append(panel);
                panel.append(fixture.root);
                const { press, move } = setup(fixture, { scrollerOf: undefined });
                press('b', 50, 150);
                move(50, window.innerHeight - 2); // at the viewport's foot
                vi.advanceTimersByTime(100);
                expect(page).toBe(0);
            });

            it('scrolls a fixed panel that is itself the scroller, and not the page', () => {
                const panel = scrolling(document.createElement('div'));
                panel.style.position = 'fixed';
                document.body.append(panel);
                panel.append(fixture.root);
                fixture.rects.set(panel, rect(0, 100, 200, 160));
                const { press, move } = setup(fixture, { scrollerOf: undefined });
                press('b', 50, 150);
                move(50, 255); // 5px from the panel's foot
                vi.advanceTimersByTime(100);
                expect(panel.scrollTop).toBeGreaterThan(0);
                expect(page).toBe(0);
            });

            it('falls back to the page when nothing fixed stands between', () => {
                const { press, move } = setup(fixture, { scrollerOf: undefined });
                press('b', 50, 150);
                move(50, window.innerHeight - 2);
                vi.advanceTimersByTime(100);
                expect(page).toBeGreaterThan(0);
            });
        });

        it('stops when the drag ends', () => {
            const box = scroller(rect(0, 100, 200, 160));
            const { press, move, up } = setup(fixture, {
                scrollerOf: (_, axis) => (axis === 'y' ? box : null),
            });
            press('b', 50, 150);
            move(50, 255);
            up(50, 255);
            const at = box.scrollTop;
            vi.advanceTimersByTime(500);
            expect(box.scrollTop).toBe(at);
            expect(vi.getTimerCount()).toBe(0);
        });
    });

    describe('the ends that are not a drop', () => {
        function dragging(options: Partial<PointerDragOptions> = {}) {
            const harness = setup(fixture, options);
            harness.press('b', 50, 160);
            harness.move(50, 200);
            expect(harness.drag.state.phase).toBe('dragging');
            return harness;
        }

        function assertClean(drag: ReturnType<typeof createPointerDrag>) {
            expect(drag.state.phase).toBe('idle');
            expect(drag.state.id).toBeNull();
            expect(document.documentElement.style.userSelect).toBe('');
            expect(document.documentElement.style.cursor).toBe('');
            // Every window listener is gone: a further move changes nothing.
            const listener = vi.fn();
            const stop = drag.subscribe(listener);
            window.dispatchEvent(pointer('pointermove', 50, 260));
            window.dispatchEvent(pointer('pointerup', 50, 260));
            expect(listener).not.toHaveBeenCalled();
            stop();
        }

        it('cancels on Escape, consumed so a dialog around it stays open', () => {
            const { drag, cancels, drops } = dragging();
            const outer = vi.fn();
            document.addEventListener('keydown', outer);
            const key = new KeyboardEvent('keydown', {
                key: 'Escape',
                bubbles: true,
                cancelable: true,
            });
            document.body.dispatchEvent(key);
            expect(key.defaultPrevented).toBe(true);
            expect(outer).not.toHaveBeenCalled();
            expect(cancels).toEqual([
                { id: 'b', from: { container: 'list', index: 1 }, reason: 'escape' },
            ]);
            expect(drops).toEqual([]);
            assertClean(drag);
            document.removeEventListener('keydown', outer);
        });

        describe('Escape on a press that is not a drag yet', () => {
            const escape = (init: KeyboardEventInit = {}) => {
                const key = new KeyboardEvent('keydown', {
                    key: 'Escape',
                    bubbles: true,
                    cancelable: true,
                    ...init,
                });
                document.body.dispatchEvent(key);
                return key;
            };

            it('ends the press, consumed, and the press does not become a drag', () => {
                const { drag, press, move, up, cancels, drops } = setup(fixture);
                const outer = vi.fn();
                document.addEventListener('keydown', outer);
                press('b', 50, 160);
                expect(drag.state.phase).toBe('pressing');
                const key = escape();
                expect(key.defaultPrevented).toBe(true);
                expect(outer).not.toHaveBeenCalled();
                expect(drag.state.phase).toBe('idle');
                move(50, 220);
                expect(drag.state.phase).toBe('idle');
                up(50, 220);
                expect(cancels).toEqual([]);
                expect(drops).toEqual([]);
                document.removeEventListener('keydown', outer);
            });

            it('swallows the click of that press release, and no later one', () => {
                const { press, up } = setup(fixture);
                press('b', 50, 160);
                escape();
                up(50, 160);
                const clicked = vi.fn();
                const handle = fixture.handles.get('b')!;
                handle.addEventListener('click', clicked);
                handle.click();
                expect(clicked).not.toHaveBeenCalled();
                handle.click();
                expect(clicked).toHaveBeenCalledTimes(1);
            });

            it('swallows its held repeats until the keyup, and a fresh Escape is the page’s', () => {
                const { press } = setup(fixture);
                const outer = vi.fn();
                document.addEventListener('keydown', outer);
                press('b', 50, 160);
                escape();
                expect(escape({ repeat: true }).defaultPrevented).toBe(true);
                expect(escape({ repeat: true }).defaultPrevented).toBe(true);
                expect(outer).not.toHaveBeenCalled();
                window.dispatchEvent(new KeyboardEvent('keyup', { key: 'Escape' }));
                expect(escape({ repeat: true }).defaultPrevented).toBe(false);
                expect(escape().defaultPrevented).toBe(false);
                expect(outer).toHaveBeenCalledTimes(2);
                document.removeEventListener('keydown', outer);
            });

            it('ends the hold on another key, a fresh Escape and a blur', () => {
                const { press } = setup(fixture);
                const outer = vi.fn();
                document.addEventListener('keydown', outer);
                press('b', 50, 160);
                escape();
                document.body.dispatchEvent(
                    new KeyboardEvent('keydown', { key: 'a', bubbles: true }),
                );
                expect(escape({ repeat: true }).defaultPrevented).toBe(false);
                press('c', 50, 200);
                escape();
                expect(escape().defaultPrevented).toBe(false);
                press('c', 50, 200);
                escape();
                window.dispatchEvent(new Event('blur'));
                expect(escape({ repeat: true }).defaultPrevented).toBe(false);
                expect(outer).toHaveBeenCalledTimes(4);
                document.removeEventListener('keydown', outer);
            });

            it('leaves nothing behind once destroyed', () => {
                const { drag, press } = setup(fixture);
                press('b', 50, 160);
                escape();
                drag.destroy();
                expect(escape({ repeat: true }).defaultPrevented).toBe(false);
            });
        });

        it('leaves other keys alone', () => {
            const { drag } = dragging();
            const key = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
            document.body.dispatchEvent(key);
            expect(key.defaultPrevented).toBe(false);
            expect(drag.state.phase).toBe('dragging');
        });

        it('cancels on pointercancel', () => {
            const { drag, cancels } = dragging();
            window.dispatchEvent(pointer('pointercancel', 50, 200));
            expect(cancels[0]?.reason).toBe('pointercancel');
            assertClean(drag);
        });

        it('cancels on a lost capture of the capture it took', () => {
            const { drag, cancels } = dragging();
            fixture.handles
                .get('b')!
                .dispatchEvent(pointer('lostpointercapture', 50, 200, { bubbles: false }));
            expect(cancels[0]?.reason).toBe('lostcapture');
            assertClean(drag);
        });

        it('ignores a lost capture while it holds none, and one for another pointer', () => {
            const harness = setup(fixture);
            const handle = fixture.handles.get('b')!;
            harness.press('b', 50, 160);
            handle.dispatchEvent(pointer('lostpointercapture', 50, 160, { bubbles: false }));
            expect(harness.drag.state.phase).toBe('pressing');
            harness.move(50, 200);
            handle.dispatchEvent(
                pointer('lostpointercapture', 50, 200, { bubbles: false, pointerId: 4 }),
            );
            expect(harness.drag.state.phase).toBe('dragging');
        });

        it('ignores a lost capture on a handle that could not be captured', () => {
            const handle = fixture.handles.get('b')!;
            Object.assign(handle, { setPointerCapture: undefined });
            const { drag } = dragging();
            handle.dispatchEvent(pointer('lostpointercapture', 50, 200, { bubbles: false }));
            expect(drag.state.phase).toBe('dragging');
        });

        it('cancels on a blur of the window', () => {
            const { drag, cancels } = dragging();
            window.dispatchEvent(new Event('blur'));
            expect(cancels[0]?.reason).toBe('blur');
            assertClean(drag);
        });

        it('cancels when the document is hidden', () => {
            const { drag, cancels } = dragging();
            Object.defineProperty(document, 'visibilityState', {
                configurable: true,
                get: () => 'hidden',
            });
            document.dispatchEvent(new Event('visibilitychange'));
            delete (document as { visibilityState?: unknown }).visibilityState;
            expect(cancels[0]?.reason).toBe('blur');
            assertClean(drag);
        });

        it('cancels on cancel(), and cancel() on a press ends it with no outcome', () => {
            const { drag, cancels } = dragging();
            drag.cancel();
            expect(cancels[0]?.reason).toBe('cancel');
            assertClean(drag);
            const again = setup(fixture);
            again.press('b', 50, 160);
            again.drag.cancel();
            expect(again.drag.state.phase).toBe('idle');
            expect(again.cancels).toEqual([]);
        });

        it('ends on destroy() with no callback, every listener, timer and style removed', () => {
            vi.useFakeTimers();
            const remove = vi.spyOn(window, 'removeEventListener');
            const { drag, cancels } = dragging();
            const stopGuard = drag.guard(fixture.root);
            const told = vi.fn();
            drag.subscribe(told);
            drag.destroy();
            expect(told).not.toHaveBeenCalled();
            expect(cancels).toEqual([]);
            expect(remove).toHaveBeenCalled();
            expect(vi.getTimerCount()).toBe(0);
            assertClean(drag);
            // A press after destroy() does nothing.
            drag.press(pointer('pointerdown', 50, 160), 'b', fixture.handles.get('b')!);
            expect(drag.state.phase).toBe('idle');
            stopGuard();
            remove.mockRestore();
        });

        it('ends a touch press on destroy() with its timer', () => {
            vi.useFakeTimers();
            const { drag, press } = setup(fixture);
            press('b', 50, 160, { pointerType: 'touch' });
            drag.destroy();
            expect(vi.getTimerCount()).toBe(0);
            expect(drag.state.phase).toBe('idle');
        });

        it('removes the guard on destroy() as well', () => {
            const { drag } = setup(fixture);
            drag.guard(fixture.root);
            const remove = vi.spyOn(fixture.root, 'removeEventListener');
            drag.destroy();
            expect(remove).toHaveBeenCalledWith('touchmove', expect.any(Function));
            expect(remove).toHaveBeenCalledWith('contextmenu', expect.any(Function));
        });

        it('stays final after destroy(), and a new engine on the same elements works', () => {
            const first = setup(fixture);
            const stopFirst = first.drag.guard(fixture.root);
            first.drag.destroy();
            stopFirst();
            const second = setup(fixture);
            second.drag.guard(fixture.root);
            second.press('a', 50, 110);
            second.move(50, 215);
            second.up(50, 215);
            expect(first.drag.state.phase).toBe('idle');
            expect(first.drops).toEqual([]);
            expect(second.drops[0]?.to).toEqual({ container: 'list', index: 2, before: 'd' });
            expect(document.documentElement.style.userSelect).toBe('');
        });

        it('cancels a drag that outlived its release when a new press arrives', () => {
            const { drag, cancels, press } = dragging();
            press('c', 50, 220);
            expect(cancels).toEqual([
                { id: 'b', from: { container: 'list', index: 1 }, reason: 'cancel' },
            ]);
            expect(drag.state.phase).toBe('pressing');
            expect(drag.state.id).toBe('c');
        });

        it('stops watching for the release after a cancel by key when a new press arrives', () => {
            const { drag } = dragging();
            document.body.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            // The release was missed: the next press tells the engine so.
            document.body.dispatchEvent(pointer('pointerdown', 10, 10));
            window.dispatchEvent(pointer('pointerup', 10, 10));
            const clicked = vi.fn();
            fixture.handles.get('b')!.addEventListener('click', clicked);
            fixture.handles.get('b')!.click();
            expect(clicked).toHaveBeenCalledTimes(1);
            expect(drag.state.phase).toBe('idle');
        });

        it('suppresses no click before the release after a cancel by key', () => {
            const { drag } = dragging();
            document.body.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }),
            );
            const clicked = vi.fn();
            fixture.handles.get('b')!.addEventListener('click', clicked);
            fixture.handles.get('b')!.click();
            expect(clicked).toHaveBeenCalledTimes(1);
            expect(drag.state.phase).toBe('idle');
        });
    });
    describe('a callback that throws', () => {
        /** Runs `act`, catching what it throws and what a listener it dispatched to reported. */
        function thrown(act: () => void): unknown[] {
            const errors: unknown[] = [];
            const report = (event: ErrorEvent) => {
                errors.push(event.error);
                event.preventDefault();
            };
            window.addEventListener('error', report);
            try {
                act();
            } catch (error) {
                errors.push(error);
            } finally {
                window.removeEventListener('error', report);
            }
            return errors;
        }

        function assertEnded(drag: ReturnType<typeof createPointerDrag>) {
            expect(drag.state.phase).toBe('idle');
            expect(document.documentElement.style.userSelect).toBe('');
            expect(document.documentElement.style.cursor).toBe('');
            const selection = new Event('selectstart', { bubbles: true, cancelable: true });
            document.body.dispatchEvent(selection);
            expect(selection.defaultPrevented).toBe(false);
        }

        const boom = new Error('boom');

        it('ends the drag and rethrows when constrain throws on a move', () => {
            let fail = false;
            const constrain = vi.fn((target) => {
                if (fail) throw boom;
                return target;
            });
            const { drag, cancels, press, move } = setup(fixture, { constrain });
            press('b', 50, 160);
            move(50, 200);
            fail = true;
            expect(thrown(() => move(50, 220))).toEqual([boom]);
            assertEnded(drag);
            expect(cancels).toEqual([]);
        });

        it('ends the drag, with no outcome, when constrain throws on the release', () => {
            let fail = false;
            const constrain = vi.fn((target) => {
                if (fail) throw boom;
                return target;
            });
            const { drag, drops, cancels, press, move, up } = setup(fixture, { constrain });
            press('b', 50, 160);
            move(50, 200);
            fail = true;
            expect(thrown(() => up(50, 220))).toEqual([boom]);
            assertEnded(drag);
            expect(drops).toEqual([]);
            expect(cancels).toEqual([]);
        });

        it('ends the drag and tells the other subscribers when one subscriber throws', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 160);
            move(50, 200);
            const other = vi.fn();
            drag.subscribe(() => {
                throw boom;
            });
            drag.subscribe(other);
            expect(thrown(() => move(50, 220))).toContain(boom);
            assertEnded(drag);
            expect(other).toHaveBeenLastCalledWith(expect.objectContaining({ phase: 'idle' }));
        });

        it('has ended the drag when onDrop throws', () => {
            const { drag, press, move, up } = setup(fixture, {
                onDrop: () => {
                    throw boom;
                },
            });
            press('b', 50, 160);
            move(50, 200);
            expect(thrown(() => up(50, 220))).toEqual([boom]);
            assertEnded(drag);
        });

        it('has ended the drag when onCancel throws', () => {
            const { drag, press, move } = setup(fixture, {
                onCancel: () => {
                    throw boom;
                },
            });
            press('b', 50, 160);
            move(50, 200);
            expect(thrown(() => window.dispatchEvent(new Event('blur')))).toEqual([boom]);
            assertEnded(drag);
        });

        it('ends the drag when containers throws as the drag begins', () => {
            let calls = 0;
            const { drag, press, move } = setup(fixture, {
                containers: () => {
                    calls += 1;
                    if (calls > 1) throw boom;
                    return fixture.containers;
                },
            });
            press('b', 50, 160);
            expect(thrown(() => move(50, 200))).toEqual([boom]);
            assertEnded(drag);
        });

        it('ends the press when containers throws as a held touch press begins its drag', () => {
            vi.useFakeTimers();
            let calls = 0;
            const { drag, press } = setup(fixture, {
                containers: () => {
                    calls += 1;
                    if (calls > 1) throw boom;
                    return fixture.containers;
                },
            });
            press('b', 50, 160, { pointerType: 'touch' });
            expect(thrown(() => vi.advanceTimersByTime(250))).toEqual([boom]);
            assertEnded(drag);
        });

        it('ends the press and rethrows when a subscriber throws as the press begins', () => {
            const { drag, press } = setup(fixture);
            drag.subscribe((state) => {
                if (state.phase === 'pressing') throw boom;
            });
            expect(thrown(() => press('b', 50, 160))).toEqual([boom]);
            assertEnded(drag);
            // Nothing of the press is left listening: a move begins no drag.
            window.dispatchEvent(pointer('pointermove', 50, 220));
            expect(drag.state.phase).toBe('idle');
        });

        it('ends the drag when rectOf throws on a re-measure', () => {
            let fail = false;
            const { drag, press, move } = setup(fixture, {
                rectOf: (element) => {
                    if (fail) throw boom;
                    return fixture.rects.get(element) ?? rect(0, 0, 0, 0);
                },
            });
            press('b', 50, 160);
            move(50, 200);
            fail = true;
            expect(thrown(() => drag.remeasure())).toEqual([boom]);
            assertEnded(drag);
            fail = false;
        });
    });
});

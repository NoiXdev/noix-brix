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

        it('captures the pointer on the handle when the browser offers capture', () => {
            const handle = fixture.handles.get('b')!;
            const capture = vi.fn();
            const release = vi.fn();
            Object.assign(handle, {
                setPointerCapture: capture,
                releasePointerCapture: release,
                hasPointerCapture: () => true,
            });
            const { press, move, up } = setup(fixture);
            press('b', 50, 160);
            expect(capture).toHaveBeenCalledWith(1);
            move(50, 200);
            up(50, 200);
            expect(release).toHaveBeenCalledWith(1);
        });

        it('reads only the pointer that pressed', () => {
            const { drag, press, move } = setup(fixture);
            press('b', 50, 160);
            move(50, 260, { pointerId: 9 });
            expect(drag.state.phase).toBe('pressing');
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

        it('cancels on a lost capture', () => {
            const { drag, cancels } = dragging();
            fixture.handles
                .get('b')!
                .dispatchEvent(pointer('lostpointercapture', 50, 200, { bubbles: false }));
            expect(cancels[0]?.reason).toBe('lostcapture');
            assertClean(drag);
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
            drag.destroy();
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

        it('does not start a second press while one runs', () => {
            const { drag, press } = dragging();
            press('c', 50, 220);
            expect(drag.state.id).toBe('b');
        });

        it('suppresses no click after a cancel by key', () => {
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
});

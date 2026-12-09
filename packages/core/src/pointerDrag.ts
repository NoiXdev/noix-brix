/**
 * The pointer drag engine both component packages drive: a press on a handle becomes a drag, the
 * drag finds a container and an insertion index under the pointer, scrolls the nearest scroller
 * near its edge, and ends in a drop or a cancel (ADR 0027).
 *
 * IT DRAWS NOTHING. It reports a state, and the family draws the ghost, the copy under the
 * pointer, the drop line or the slot from it. The only things it writes to the page are the ones
 * a drag cannot do without, and it removes each of them when the drag ends: `user-select: none`
 * and the cursor on the document element, and the listeners of the drag itself.
 *
 * IT IS SERVER-SAFE. Nothing here reads `window` or `document` when the module loads or when an
 * engine is created; the first DOM access is a press.
 *
 * IT HAS NO KEYBOARD. A family's keyboard reorder stays the family's; both paths end in the one
 * `move(from, to)` the family owns, the keyboard on a drop key and `onDrop` here.
 */

/** A rect in viewport coordinates, the subset of `DOMRect` the engine reads. */
export interface DragRect {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
}

/** A point in viewport coordinates. */
export interface DragPoint {
    x: number;
    y: number;
}

/** The axes a drag moves on: one for a list, both for a board. */
export type DragAxis = 'x' | 'y' | 'both';

/** The kind of pointer that pressed, as `PointerEvent.pointerType` names it. */
export type DragPointerType = 'mouse' | 'pen' | 'touch';

/** An item a container holds, in its order: the element whose rect places it. */
export interface DragItem {
    id: string;
    element: Element;
}

/** A list or a column items can be dropped into. */
export interface DragContainer {
    id: string;
    /** The container's own element: its rect decides whether the pointer is over it. */
    element: Element;
    /** Its items in their order, the dragged one included while it is in this container. */
    items: readonly DragItem[];
    /** How its items run: `vertical` (the default) or `horizontal`. */
    flow?: 'vertical' | 'horizontal';
    /** The reading direction of a horizontal flow; read from the element's style when absent. */
    dir?: 'ltr' | 'rtl';
}

/** A place in a container: the index of an item in its `items`. */
export interface DragPlace {
    container: string;
    index: number;
}

/**
 * Where a drag would land. `index` is the insertion index in the container's items with the
 * dragged item left out, so within one container it is the `to` of `moveItem(items, from, to)`;
 * `before` is the id of the item it lands before, `null` at the end.
 */
export interface DragTarget extends DragPlace {
    before: string | null;
}

/** What a drop reports: the item, where it came from and where it lands. */
export interface DragDrop {
    id: string;
    from: DragPlace;
    to: DragTarget;
}

/** Why a drag ended without a drop. */
export type DragCancelReason =
    'escape' | 'pointercancel' | 'lostcapture' | 'blur' | 'outside' | 'cancel';

/** What a cancelled drag reports. */
export interface DragCancel {
    id: string;
    from: DragPlace;
    reason: DragCancelReason;
}

/** The phase of the engine: at rest, a press that is not a drag yet, or a drag. */
export type DragPhase = 'idle' | 'pressing' | 'dragging';

/** What the engine reports, replaced by a new frozen object on every change. */
export interface DragState {
    readonly phase: DragPhase;
    /** The pressed or dragged item. */
    readonly id: string | null;
    readonly pointerType: DragPointerType | null;
    readonly from: DragPlace | null;
    /** Where a release would land; `null` while nothing is in reach. */
    readonly target: DragTarget | null;
    /** The pointer, in viewport coordinates. */
    readonly point: DragPoint | null;
    /** The pointer's place inside the dragged item when the press began. */
    readonly offset: DragPoint | null;
    /** The pointer's travel since the press, locked to the axis: move the copy by this. */
    readonly translate: DragPoint;
    /** The dragged item's rect when the press began. */
    readonly origin: DragRect | null;
    /** Whether the reader asked for reduced motion: a family then animates no settle. */
    readonly reducedMotion: boolean;
}

/** The animation-frame seam: `requestAnimationFrame` and `cancelAnimationFrame` by default. */
export interface DragFrame {
    request(callback: (time: number) => void): unknown;
    cancel(handle: unknown): void;
}

export interface PointerDragOptions {
    /** The containers, read when a drag starts and on every re-measure. */
    containers: () => readonly DragContainer[];
    /** `y` (the default), `x` or `both`. */
    axis?: DragAxis;
    /** A release over a target, even where the item came from. */
    onDrop?: (drop: DragDrop) => void;
    /** A drag that ended any other way. A press that never became a drag calls neither. */
    onCancel?: (cancel: DragCancel) => void;
    /** Moves a target (past a fixed item) or refuses it (`null`). */
    constrain?: (target: DragTarget, id: string, from: DragPlace) => DragTarget | null;
    /** How far, in px, the pointer may be from every container and still target the nearest. */
    reach?: number;
    /** Travel, in px, that makes a mouse or pen press a drag and drops a touch press: 4. */
    threshold?: number;
    /** How long, in ms, a touch press is held still before it becomes a drag: 250. */
    touchDelay?: number;
    /** The distance, in px, from a scroller's edge within which it scrolls: 40. */
    edge?: number;
    /** The scroll speed at the edge and beyond it, in px per second: 960. */
    maxScrollSpeed?: number;
    /** The document's cursor while dragging: `grabbing`; `null` leaves it. */
    cursor?: string | null;
    /** Measures an element: `getBoundingClientRect` by default. */
    rectOf?: (element: Element) => DragRect;
    /** The nearest ancestor that scrolls on an axis, the page's scroller last; `null` for none. */
    scrollerOf?: (element: Element, axis: 'x' | 'y') => Element | null;
    /** The animation-frame source. */
    frame?: DragFrame;
    /** Whether the reader prefers reduced motion: the media query by default. */
    reducedMotion?: () => boolean;
}

export interface PointerDrag {
    /** The current state. */
    readonly state: DragState;
    /** Calls `listener` on every change; returns the function that stops it. */
    subscribe(listener: (state: DragState) => void): () => void;
    /** Starts a press: call it from the handle's `pointerdown` with the item's id and the handle. */
    press(event: PointerEvent, id: string, handle: HTMLElement): void;
    /**
     * Registers the root the handles live in, once while it is mounted: a non-passive `touchmove`
     * listener that stops the page scrolling under a dragging finger, and a `contextmenu` guard
     * for a held touch. Returns the function that removes both.
     */
    guard(root: Element): () => void;
    /** Ends a press, or a drag with the reason `cancel`. */
    cancel(): void;
    /** Reads the containers and every rect again, and re-targets. */
    remeasure(): void;
    /** Ends everything without a callback and removes every listener: call it on unmount. */
    destroy(): void;
}

const IDLE: DragState = Object.freeze({
    phase: 'idle',
    id: null,
    pointerType: null,
    from: null,
    target: null,
    point: null,
    offset: null,
    translate: Object.freeze({ x: 0, y: 0 }),
    origin: null,
    reducedMotion: false,
});

/** The longest step auto-scroll takes for one frame, in ms, so a stalled frame does not jump. */
const MAX_FRAME_MS = 50;

function domRect(element: Element): DragRect {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    return { left, top, right, bottom, width, height };
}

function scrolls(element: Element, axis: 'x' | 'y'): boolean {
    const style = getComputedStyle(element);
    const overflow = axis === 'y' ? style.overflowY : style.overflowX;
    const room =
        axis === 'y'
            ? element.scrollHeight > element.clientHeight
            : element.scrollWidth > element.clientWidth;
    return room && /(auto|scroll|overlay)/.test(overflow);
}

/** The nearest ancestor of `element` that scrolls on `axis`, the page's scroller last. */
function nearestScroller(element: Element, axis: 'x' | 'y'): Element | null {
    for (let at = element.parentElement; at; at = at.parentElement) {
        if (at === document.body || at === document.documentElement) break;
        if (scrolls(at, axis)) return at;
    }
    return document.scrollingElement ?? document.documentElement;
}

function viewport(): DragRect {
    const width = window.innerWidth;
    const height = window.innerHeight;
    return { left: 0, top: 0, right: width, bottom: height, width, height };
}

/** The distance from a point to a rect, 0 inside it. */
function distance(point: DragPoint, box: DragRect): number {
    const dx = Math.max(box.left - point.x, 0, point.x - box.right);
    const dy = Math.max(box.top - point.y, 0, point.y - box.bottom);
    return Math.hypot(dx, dy);
}

interface Measured {
    container: DragContainer;
    rect: DragRect;
    horizontal: boolean;
    rtl: boolean;
    /** The items with the dragged one left out, each with the midpoint on the flow's axis. */
    items: { id: string; middle: number }[];
}

/**
 * Creates a pointer drag engine for one list, or for a board of several containers. A press on a
 * handle becomes a drag after 4px of travel for a mouse or a pen, and after a 250 ms still press
 * for a finger (earlier travel is a scroll and drops the press). While it drags, the engine
 * reports a `DragState` through `subscribe`: the dragged id, the container and insertion index
 * under the pointer and the copy's translate; it scrolls the nearest scroller within 40px of its
 * edge, and it ends in `onDrop` or in `onCancel` (Escape, `pointercancel`, a lost capture, a blur,
 * a release out of reach). It draws nothing and touches no DOM until a press, so it can be created
 * during a server render. Call `press` from a handle's `pointerdown`, `guard` once per mounted
 * root, and `destroy` on unmount.
 */
export function createPointerDrag(options: PointerDragOptions): PointerDrag {
    const axis = options.axis ?? 'y';
    const threshold = options.threshold ?? 4;
    const touchDelay = options.touchDelay ?? 250;
    const edge = options.edge ?? 40;
    const maxScrollSpeed = options.maxScrollSpeed ?? 960;
    const reach = options.reach ?? Infinity;
    const cursor = options.cursor === undefined ? 'grabbing' : options.cursor;
    const rectOf = options.rectOf ?? domRect;
    const scrollerOf = options.scrollerOf ?? nearestScroller;

    let state: DragState = IDLE;
    let destroyed = false;
    const listeners = new Set<(state: DragState) => void>();

    // The press in progress; everything below is reset by `end`.
    let pointerId = -1;
    let handle: HTMLElement | null = null;
    let start: DragPoint = { x: 0, y: 0 };
    let measured: Measured[] = [];
    let touchTimer: ReturnType<typeof setTimeout> | null = null;
    let frameHandle: unknown = null;
    let lastFrame: number | null = null;
    let saved: { userSelect: string; webkitUserSelect: string; cursor: string } | null = null;
    const removers: (() => void)[] = [];

    const set = (next: Partial<DragState>) => {
        state = Object.freeze({ ...state, ...next });
        for (const listener of [...listeners]) listener(state);
    };

    const frame = (): DragFrame =>
        options.frame ??
        (typeof requestAnimationFrame === 'function'
            ? {
                  request: (callback) => requestAnimationFrame(callback),
                  cancel: (id) => cancelAnimationFrame(id as number),
              }
            : {
                  request: (callback) => setTimeout(() => callback(Date.now()), 16),
                  cancel: (id) => clearTimeout(id as ReturnType<typeof setTimeout>),
              });

    const listen = (
        target: EventTarget,
        type: string,
        listener: (event: Event) => void,
        capture = false,
    ) => {
        target.addEventListener(type, listener, capture);
        removers.push(() => target.removeEventListener(type, listener, capture));
    };

    const locked = (point: DragPoint): DragPoint => ({
        x: axis === 'y' ? start.x : point.x,
        y: axis === 'x' ? start.y : point.y,
    });

    const measure = () => {
        const id = state.id;
        measured = options.containers().map((container) => {
            const horizontal = container.flow === 'horizontal';
            const dir =
                container.dir ??
                (horizontal && typeof getComputedStyle === 'function'
                    ? getComputedStyle(container.element).direction
                    : 'ltr');
            return {
                container,
                rect: rectOf(container.element),
                horizontal,
                rtl: horizontal && dir === 'rtl',
                items: container.items
                    .filter((item) => item.id !== id)
                    .map((item) => {
                        const box = rectOf(item.element);
                        return {
                            id: item.id,
                            middle: horizontal
                                ? box.left + box.width / 2
                                : box.top + box.height / 2,
                        };
                    }),
            };
        });
    };

    const targetAt = (point: DragPoint): DragTarget | null => {
        const probe = locked(point);
        let best: Measured | null = null;
        let bestDistance = Infinity;
        for (const entry of measured) {
            const away = distance(probe, entry.rect);
            if (away < bestDistance) {
                best = entry;
                bestDistance = away;
            }
        }
        if (!best || bestDistance > reach) return null;
        const along = best.horizontal ? probe.x : probe.y;
        const index = best.items.filter((item) =>
            best.rtl ? item.middle > along : item.middle < along,
        ).length;
        const target: DragTarget = {
            container: best.container.id,
            index,
            before: best.items[index]?.id ?? null,
        };
        if (!options.constrain || !state.id || !state.from) return target;
        return options.constrain(target, state.id, state.from);
    };

    const retarget = () => {
        if (state.phase !== 'dragging' || !state.point) return;
        set({ target: targetAt(state.point) });
    };

    const scrollStep = (time: number) => {
        frameHandle = frame().request(scrollStep);
        const elapsed = lastFrame === null ? 0 : Math.min(time - lastFrame, MAX_FRAME_MS);
        lastFrame = time;
        if (state.phase !== 'dragging' || !state.point || elapsed <= 0) return;
        const point = state.point;
        const near = measured.find((entry) => entry.container.id === state.target?.container);
        const from = measured.find((entry) => entry.container.id === state.from?.container);
        const anchor = (near ?? from)?.container.element;
        if (!anchor) return;
        let moved = false;
        for (const which of ['x', 'y'] as const) {
            if (axis !== 'both' && axis !== which) continue;
            const scroller = scrollerOf(anchor, which);
            if (!scroller) continue;
            const page =
                typeof document !== 'undefined' &&
                (scroller === document.scrollingElement || scroller === document.documentElement);
            const box = page ? viewport() : rectOf(scroller);
            const at = which === 'y' ? point.y : point.x;
            const low = which === 'y' ? box.top : box.left;
            const high = which === 'y' ? box.bottom : box.right;
            let speed = 0;
            if (at < low + edge) speed = -Math.min(1, (low + edge - at) / edge);
            else if (at > high - edge) speed = Math.min(1, (at - (high - edge)) / edge);
            if (speed === 0) continue;
            const step = (speed * maxScrollSpeed * elapsed) / 1000;
            if (which === 'y') scroller.scrollTop += step;
            else scroller.scrollLeft += step;
            moved = true;
        }
        if (moved) {
            measure();
            retarget();
        }
    };

    const restoreStyles = () => {
        if (!saved) return;
        const style = document.documentElement.style;
        style.userSelect = saved.userSelect;
        style.setProperty('-webkit-user-select', saved.webkitUserSelect);
        if (cursor !== null) style.cursor = saved.cursor;
        if (!style.cssText) document.documentElement.removeAttribute('style');
        saved = null;
    };

    const releaseCapture = () => {
        if (!handle) return;
        try {
            if (handle.hasPointerCapture?.(pointerId)) handle.releasePointerCapture(pointerId);
        } catch {
            // The pointer is gone already; nothing is held.
        }
    };

    const end = () => {
        if (touchTimer !== null) clearTimeout(touchTimer);
        touchTimer = null;
        if (frameHandle !== null) frame().cancel(frameHandle);
        frameHandle = null;
        lastFrame = null;
        releaseCapture();
        removers.splice(0).forEach((remove) => remove());
        restoreStyles();
        handle = null;
        pointerId = -1;
        measured = [];
        if (state !== IDLE) {
            state = IDLE;
            if (!destroyed) for (const listener of [...listeners]) listener(state);
        }
    };

    const cancelWith = (reason: DragCancelReason) => {
        const { phase, id, from } = state;
        end();
        if (phase === 'dragging' && id && from) options.onCancel?.({ id, from, reason });
    };

    /** Swallows the one click a release fires, wherever the browser dispatches it. */
    const swallowClick = () => {
        const swallow = (event: Event) => {
            event.stopPropagation();
            event.preventDefault();
            stop();
        };
        const timer = setTimeout(() => stop(), 0);
        const stop = () => {
            clearTimeout(timer);
            window.removeEventListener('click', swallow, true);
        };
        window.addEventListener('click', swallow, true);
    };

    const begin = (point: DragPoint) => {
        const style = document.documentElement.style;
        saved = {
            userSelect: style.userSelect,
            webkitUserSelect: style.getPropertyValue('-webkit-user-select'),
            cursor: style.cursor,
        };
        style.userSelect = 'none';
        style.setProperty('-webkit-user-select', 'none');
        if (cursor !== null) style.cursor = cursor;
        window.getSelection?.()?.removeAllRanges();
        listen(document, 'selectstart', (event) => event.preventDefault(), true);
        if (handle && state.pointerType === 'touch') capture();
        const reducedMotion = options.reducedMotion
            ? options.reducedMotion()
            : typeof matchMedia === 'function' &&
              matchMedia('(prefers-reduced-motion: reduce)').matches;
        measure();
        set({ phase: 'dragging', reducedMotion, ...placed(point) });
        lastFrame = null;
        frameHandle = frame().request(scrollStep);
    };

    /** The point, the translate and the target a pointer at `point` gives. */
    const placed = (point: DragPoint): Pick<DragState, 'point' | 'translate' | 'target'> => {
        const travel = locked(point);
        return {
            point,
            translate: { x: travel.x - start.x, y: travel.y - start.y },
            target: targetAt(point),
        };
    };

    const moveTo = (point: DragPoint) => set(placed(point));

    const capture = () => {
        try {
            handle?.setPointerCapture?.(pointerId);
        } catch {
            // The pointer is no longer active; the window listeners still see it.
        }
    };

    const ours = (event: Event): event is PointerEvent =>
        (event as PointerEvent).pointerId === pointerId;

    const onMove = (event: Event) => {
        if (!ours(event)) return;
        const point = { x: event.clientX, y: event.clientY };
        if (state.phase === 'pressing') {
            const travel = Math.hypot(point.x - start.x, point.y - start.y);
            if (travel < threshold) return;
            // A finger that travels before its press is held is scrolling: let it.
            if (state.pointerType === 'touch') return end();
            return begin(point);
        }
        if (state.phase === 'dragging') moveTo(point);
    };

    const onUp = (event: Event) => {
        if (!ours(event)) return;
        if (state.phase !== 'dragging') return end();
        moveTo({ x: event.clientX, y: event.clientY });
        const { id, from, target } = state;
        end();
        swallowClick();
        if (!id || !from) return;
        if (target) options.onDrop?.({ id, from, to: target });
        else options.onCancel?.({ id, from, reason: 'outside' });
    };

    return {
        get state() {
            return state;
        },

        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },

        press(event, id, pressed) {
            if (destroyed || state.phase !== 'idle' || !event.isPrimary) return;
            const type = (event.pointerType || 'mouse') as DragPointerType;
            if (type !== 'touch' && event.button !== 0) return;
            const containers = options.containers();
            let from: DragPlace | null = null;
            let element: Element | null = null;
            for (const container of containers) {
                const index = container.items.findIndex((item) => item.id === id);
                if (index !== -1) {
                    from = { container: container.id, index };
                    element = container.items[index]!.element;
                    break;
                }
            }
            if (!from || !element) return;
            pointerId = event.pointerId;
            handle = pressed;
            start = { x: event.clientX, y: event.clientY };
            const origin = rectOf(element);
            listen(window, 'pointermove', onMove);
            listen(window, 'pointerup', onUp);
            listen(window, 'pointercancel', (cancelled) => {
                if (ours(cancelled)) cancelWith('pointercancel');
            });
            listen(pressed, 'lostpointercapture', (lost) => {
                if (ours(lost) && state.phase === 'dragging') cancelWith('lostcapture');
            });
            listen(
                window,
                'keydown',
                (key) => {
                    if ((key as KeyboardEvent).key !== 'Escape') return;
                    key.stopPropagation();
                    key.preventDefault();
                    cancelWith('escape');
                },
                true,
            );
            listen(window, 'blur', () => cancelWith('blur'));
            listen(document, 'visibilitychange', () => {
                if (document.visibilityState === 'hidden') cancelWith('blur');
            });
            listen(
                window,
                'scroll',
                () => {
                    if (state.phase !== 'dragging') return;
                    measure();
                    retarget();
                },
                true,
            );
            listen(window, 'resize', () => {
                if (state.phase !== 'dragging') return;
                measure();
                retarget();
            });
            listen(pressed, 'dragstart', (native) => native.preventDefault());
            set({
                phase: 'pressing',
                id,
                pointerType: type,
                from,
                target: null,
                point: start,
                offset: { x: start.x - origin.left, y: start.y - origin.top },
                translate: { x: 0, y: 0 },
                origin,
            });
            if (type === 'touch') {
                touchTimer = setTimeout(() => {
                    touchTimer = null;
                    if (state.phase === 'pressing' && state.point) begin(state.point);
                }, touchDelay);
            } else {
                capture();
            }
        },

        guard(root) {
            const touchmove = (event: Event) => {
                if (state.phase === 'dragging' && state.pointerType === 'touch') {
                    event.preventDefault();
                }
            };
            const contextmenu = (event: Event) => {
                if (state.phase !== 'idle' && state.pointerType === 'touch') {
                    event.preventDefault();
                }
            };
            root.addEventListener('touchmove', touchmove, { passive: false });
            root.addEventListener('contextmenu', contextmenu);
            return () => {
                root.removeEventListener('touchmove', touchmove);
                root.removeEventListener('contextmenu', contextmenu);
            };
        },

        cancel() {
            cancelWith('cancel');
        },

        remeasure() {
            if (state.phase !== 'dragging') return;
            measure();
            retarget();
        },

        destroy() {
            destroyed = true;
            end();
            listeners.clear();
        },
    };
}

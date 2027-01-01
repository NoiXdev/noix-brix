/**
 * The pointer drag engine both component packages drive: a press on a handle becomes a drag, the
 * drag finds a container and an insertion index under the pointer, scrolls the nearest scroller
 * near its edge, and ends in a drop or a cancel (ADR 0028).
 *
 * IT DRAWS NOTHING. It reports a state, and the family draws the ghost, the copy under the
 * pointer, the drop line or the slot from it. The only things it writes to the page are the ones
 * a drag cannot do without, and it removes each of them when the drag ends: `user-select: none`
 * and the cursor on the document element (held by every live drag on the page together, and
 * restored once, by the last), the pointer capture, and the listeners of the drag itself.
 *
 * A CALLBACK THAT THROWS ENDS THE DRAG. Whichever of `containers`, `rectOf`, `scrollerOf`,
 * `constrain`, a subscriber, `onDrop` or `onCancel` throws, the engine first ends the drag with no
 * further callback (every listener, the capture, the timer, the frame and the document's styles
 * removed), then rethrows the error synchronously from where it called it: inside an event
 * listener or a frame the browser reports it as it reports any listener's error.
 *
 * IT IS SERVER-SAFE. Nothing here reads `window` or `document` when the module loads or when an
 * engine is created; the first DOM access is a press.
 *
 * IT HAS NO KEYBOARD. A family's keyboard reorder stays the family's; both paths end in the one
 * `move(from, to)` the family owns, the keyboard on a drop key and `onDrop` here.
 */

import { wrappedIndex } from './wrappedIndex';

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
    /**
     * How its items run: `vertical` (the default), `horizontal`, or `wrap` for items that run in
     * the reading direction and go on in the next line, as chips in a field do. A wrapped
     * container finds the line under the pointer first and then the place in it, so give the
     * engine `axis: 'both'`: a pointer locked to one axis never leaves its line.
     */
    flow?: 'vertical' | 'horizontal' | 'wrap';
    /**
     * The reading direction of a horizontal or a wrapped flow; read from the element's style when
     * absent.
     */
    dir?: 'ltr' | 'rtl';
}

/**
 * Where a press on no item starts: a container and the rect that stands for the pressed item,
 * for a family that draws something new where the press lands (a range marked on empty time).
 */
export interface DragOrigin {
    container: string;
    rect: DragRect;
}

/** Options of one press. */
export interface DragPressOptions {
    /**
     * Used when `id` is in no container's items: the press then starts from this container at
     * index -1, and `origin` stands for the item's rect. Without it such a press is ignored.
     */
    origin?: DragOrigin;
}

/**
 * A place in a container: the index of an item in its `items`; -1 for a press that started on no
 * item, from a `DragOrigin`.
 */
export interface DragPlace {
    container: string;
    index: number;
}

/**
 * Where a drag would land. `index` is the insertion index in the container's items with the
 * dragged item left out, so within one container it is the `to` of a move that takes the item
 * out and puts it back in; `before` is the id of the item it lands before, `null` at the end.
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

/**
 * Why a drag ended without a drop: `lostcapture`, the capture the engine took was taken away;
 * `lostrelease`, a mouse or pen moved with no button held, so its release was never heard;
 * `removed`, the handle left the document; `outside`, a release with nothing in reach;
 * `refused`, a release on a target `constrain` refused; `cancel`, `cancel()` or a new press.
 */
export type DragCancelReason =
    | 'escape'
    | 'pointercancel'
    | 'lostcapture'
    | 'lostrelease'
    | 'removed'
    | 'blur'
    | 'outside'
    | 'refused'
    | 'cancel';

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
    /**
     * Moves a target (past a fixed item) or refuses it (`null`). The engine derives `before` from
     * the place returned, clamps its index to the container, and refuses a container it does not
     * know.
     */
    constrain?: (target: DragTarget, id: string, from: DragPlace) => DragPlace | null;
    /**
     * How far, in px, the pointer may be from every container and still target one. Over no
     * container, the target is the nearest of those whose span across their flow holds the
     * pointer (a board column under it, however short), else the nearest of all.
     */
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
    /**
     * The scroller of a container on an axis: by default the container itself or its nearest
     * ancestor that scrolls, else the page's scroller, but `null` past a `position: fixed` or a
     * top-layer element (a dialog, a sheet), so the page behind a panel is never scrolled.
     */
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
    /**
     * Starts a press: call it from the handle's `pointerdown` with the item's id and the handle.
     * The first engine to take an event wins, so of two nested lists the inner one drags and the
     * outer one does not start. A new press while a drag is still live cancels that drag first.
     * An `id` in no container is ignored, unless `options.origin` says where it starts.
     */
    press(event: PointerEvent, id: string, handle: HTMLElement, options?: DragPressOptions): void;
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
    /**
     * Ends everything without a callback and removes every listener, every guard and every
     * subscriber: call it on unmount. It is final, so create the engine where it is destroyed:
     * in React inside the effect whose cleanup destroys it (StrictMode runs that pair twice),
     * never in `useState` or `useRef` with the destroy in an effect.
     */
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

/**
 * The `pointerdown` events an engine has taken. A press bubbles from the innermost handle out, so
 * the engine of a list nested in another list's row sees it first; marking it keeps the outer
 * engine from starting a second drag on the same pointer.
 */
const taken = new WeakSet<Event>();

/**
 * The document's text selection and cursor, held by every live drag on the page together: the
 * first holder saves the page's own values, the last one restores them. Two drags at once (a mouse
 * and a finger, or a drag that outlived its release) therefore never save each other's `none`.
 */
const documentLock = {
    holders: 0,
    saved: null as { userSelect: string; webkitUserSelect: string; cursor: string } | null,
    cursorSet: false,

    take(cursor: string | null) {
        const style = document.documentElement.style;
        if (this.holders++ === 0) {
            this.saved = {
                userSelect: style.userSelect,
                webkitUserSelect: style.getPropertyValue('-webkit-user-select'),
                cursor: style.cursor,
            };
            this.cursorSet = false;
        }
        style.userSelect = 'none';
        style.setProperty('-webkit-user-select', 'none');
        if (cursor !== null) {
            style.cursor = cursor;
            this.cursorSet = true;
        }
    },

    give() {
        if (--this.holders > 0 || !this.saved) return;
        this.holders = 0;
        const style = document.documentElement.style;
        style.userSelect = this.saved.userSelect;
        style.setProperty('-webkit-user-select', this.saved.webkitUserSelect);
        if (this.cursorSet) style.cursor = this.saved.cursor;
        if (!style.cssText) document.documentElement.removeAttribute('style');
        this.saved = null;
    },
};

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

/** Whether `element` is laid out apart from the page: fixed, or in the top layer. */
function standsApart(element: Element): boolean {
    if (getComputedStyle(element).position === 'fixed') return true;
    try {
        return element.matches(':modal, :popover-open');
    } catch {
        // A browser (or jsdom) that knows neither pseudo-class has no top layer to stop at.
        return false;
    }
}

/**
 * The container itself or its nearest ancestor that scrolls on `axis`, else the page's scroller;
 * `null` past a fixed or top-layer element, whose page behind must not move.
 */
function nearestScroller(element: Element, axis: 'x' | 'y'): Element | null {
    for (let at: Element | null = element; at; at = at.parentElement) {
        if (at === document.body || at === document.documentElement) break;
        if (scrolls(at, axis)) return at;
        if (standsApart(at)) return null;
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
    /**
     * A wrapped flow's boxes, the dragged one included at `own` (-1 when it is not here). It is
     * left in, because its place is still drawn: alone on a line, it is that line.
     */
    wrapped: { rects: DragRect[]; own: number } | null;
}

/** Whether the point lies inside the container's span across its flow (a column's left..right). */
function inBand(point: DragPoint, entry: Measured): boolean {
    return entry.horizontal
        ? point.y >= entry.rect.top && point.y <= entry.rect.bottom
        : point.x >= entry.rect.left && point.x <= entry.rect.right;
}

/**
 * Creates a pointer drag engine for one list, or for a board of several containers. A press on a
 * handle becomes a drag after 4px of travel for a mouse or a pen, and after a 250 ms still press
 * for a finger (earlier travel is a scroll and drops the press); the pointer is captured on the
 * handle only then, so a press on a link or a button inside a handle that never drags still
 * clicks. While it drags, the engine reports a `DragState` through `subscribe`: the dragged id,
 * the container and insertion index under the pointer and the copy's translate; it scrolls the
 * target container's scroller within 40px of its edge, and it ends in `onDrop` or in `onCancel`
 * (`DragCancelReason` names every way). A drag never outlives its button: a mouse move with no
 * button held, the handle leaving the document and a new press each end it. It draws nothing and
 * touches no DOM until a press, so it can be created during a server render.
 *
 * Where to create it: Vue, in `setup` with `destroy` in `onBeforeUnmount`; React, inside the
 * `useEffect` whose cleanup destroys it, holding it in a ref the handles read, with the state in
 * `useState` fed by `subscribe` from the same effect and the callbacks reading refs (or lazily, on
 * the first press). `destroy` is final, so an engine created in `useState` or `useRef` and
 * destroyed in an effect is dead after StrictMode's first cleanup.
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
    /** Removers that outlive one drag: the guards, a click swallower, a cancel's release watch. */
    const lasting = new Set<() => void>();

    // The press in progress; everything below is reset by `end`.
    let pointerId = -1;
    let handle: HTMLElement | null = null;
    let start: DragPoint = { x: 0, y: 0 };
    let measured: Measured[] = [];
    let touchTimer: ReturnType<typeof setTimeout> | null = null;
    let frameHandle: unknown = null;
    let lastFrame: number | null = null;
    let holdsDocument = false;
    let captured = false;
    /** Whether the last target looked for was refused by `constrain`, not out of reach. */
    let refused = false;
    const removers: (() => void)[] = [];

    /** Tells every subscriber, all of them even when one throws; the first error is rethrown. */
    const notify = () => {
        let failure: { error: unknown } | null = null;
        for (const listener of [...listeners]) {
            try {
                listener(state);
            } catch (error) {
                failure ??= { error };
            }
        }
        if (failure) throw failure.error;
    };

    const set = (next: Partial<DragState>) => {
        state = Object.freeze({ ...state, ...next });
        notify();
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

    /** Ends everything after a callback threw; the error being rethrown is the first one. */
    const abort = () => {
        try {
            end();
        } catch {
            // A subscriber threw again on the way out; the original error is the one that counts.
        }
    };

    /** Wraps a listener or a timer so that a callback throwing inside it never leaves a drag. */
    const guarded =
        <A extends unknown[]>(run: (...args: A) => void) =>
        (...args: A) => {
            try {
                run(...args);
            } catch (error) {
                abort();
                throw error;
            }
        };

    const listen = (
        target: EventTarget,
        type: string,
        listener: (event: Event) => void,
        capture = false,
    ) => {
        const wrapped = guarded(listener);
        target.addEventListener(type, wrapped, capture);
        removers.push(() => target.removeEventListener(type, wrapped, capture));
    };

    const locked = (point: DragPoint): DragPoint => ({
        x: axis === 'y' ? start.x : point.x,
        y: axis === 'x' ? start.y : point.y,
    });

    const measure = () => {
        const id = state.id;
        measured = options.containers().map((container) => {
            const wraps = container.flow === 'wrap';
            const horizontal = wraps || container.flow === 'horizontal';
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
                wrapped: wraps
                    ? {
                          rects: container.items.map((item) => rectOf(item.element)),
                          own: container.items.findIndex((item) => item.id === id),
                      }
                    : null,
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

    const placeIn = (entry: Measured, index: number): DragTarget => {
        const at = Math.max(0, Math.min(Math.trunc(index), entry.items.length));
        return { container: entry.container.id, index: at, before: entry.items[at]?.id ?? null };
    };

    /** The insertion index under `probe` among the entry's items, the dragged one left out. */
    const indexIn = (entry: Measured, probe: DragPoint): number => {
        if (entry.wrapped) {
            const { rects, own } = entry.wrapped;
            const at = wrappedIndex(probe, rects, entry.rtl ? 'rtl' : 'ltr');
            return own >= 0 && at > own ? at - 1 : at;
        }
        const along = entry.horizontal ? probe.x : probe.y;
        return entry.items.filter((item) => (entry.rtl ? item.middle > along : item.middle < along))
            .length;
    };

    const targetAt = (point: DragPoint): DragTarget | null => {
        refused = false;
        const probe = locked(point);
        let best: Measured | null = null;
        let bestBand = false;
        let bestDistance = Infinity;
        for (const entry of measured) {
            const away = distance(probe, entry.rect);
            const band = inBand(probe, entry);
            if ((band && !bestBand) || (band === bestBand && away < bestDistance)) {
                best = entry;
                bestBand = band;
                bestDistance = away;
            }
        }
        if (!best || bestDistance > reach) return null;
        const target = placeIn(best, indexIn(best, probe));
        if (!options.constrain || !state.id || !state.from) return target;
        const place = options.constrain(target, state.id, state.from);
        const entry = place && measured.find((each) => each.container.id === place.container);
        if (!place || !entry) {
            refused = true;
            return null;
        }
        return placeIn(entry, place.index);
    };

    const retarget = () => {
        if (state.phase !== 'dragging' || !state.point) return;
        set({ target: targetAt(state.point) });
    };

    const scrollStep = guarded((time: number) => {
        frameHandle = frame().request(scrollStep);
        const elapsed = lastFrame === null ? 0 : Math.min(time - lastFrame, MAX_FRAME_MS);
        lastFrame = time;
        if (state.phase !== 'dragging' || !state.point) return;
        if (handle && !handle.isConnected) return cancelWith('removed');
        if (elapsed <= 0) return;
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
            // A scroller at its end does not move: nothing then needs measuring again.
            if (which === 'y') {
                const before = scroller.scrollTop;
                scroller.scrollTop += step;
                moved ||= scroller.scrollTop !== before;
            } else {
                const before = scroller.scrollLeft;
                scroller.scrollLeft += step;
                moved ||= scroller.scrollLeft !== before;
            }
        }
        if (moved) {
            measure();
            retarget();
        }
    });

    const releaseCapture = () => {
        if (!handle || !captured) return;
        captured = false;
        try {
            if (handle.hasPointerCapture?.(pointerId)) handle.releasePointerCapture(pointerId);
        } catch {
            // The pointer is gone already; nothing is held.
        }
    };

    /** Removes everything a press or a drag holds, then tells the subscribers it is idle. */
    function end() {
        if (touchTimer !== null) clearTimeout(touchTimer);
        touchTimer = null;
        if (frameHandle !== null) frame().cancel(frameHandle);
        frameHandle = null;
        lastFrame = null;
        releaseCapture();
        removers.splice(0).forEach((remove) => remove());
        if (holdsDocument) {
            holdsDocument = false;
            documentLock.give();
        }
        handle = null;
        pointerId = -1;
        measured = [];
        refused = false;
        if (state !== IDLE) {
            state = IDLE;
            notify();
        }
    }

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
            lasting.delete(stop);
        };
        window.addEventListener('click', swallow, true);
        lasting.add(stop);
    };

    /**
     * After a drag cancelled with its button still down, swallows the click of that button's
     * release. A new press of any pointer means the release was missed, and ends the watch.
     */
    const swallowAfterRelease = (id: number) => {
        const release = (event: Event) => {
            if ((event as PointerEvent).pointerId !== id) return;
            stop();
            if (event.type === 'pointerup') swallowClick();
        };
        const stop = () => {
            window.removeEventListener('pointerup', release, true);
            window.removeEventListener('pointercancel', release, true);
            window.removeEventListener('pointerdown', stop, true);
            lasting.delete(stop);
        };
        window.addEventListener('pointerup', release, true);
        window.addEventListener('pointercancel', release, true);
        window.addEventListener('pointerdown', stop, true);
        lasting.add(stop);
    };

    /**
     * Hides the held repeats of the Escape that ended a press, until its keyup, the keydown of any
     * other key or of a fresh Escape, or the window losing the focus (`carryEscapeGuard`'s hold),
     * so that holding the key does not close a dialog around the list.
     */
    const holdEscape = () => {
        const onKey = (event: KeyboardEvent) => {
            if (event.key === 'Escape' && event.repeat) {
                event.stopPropagation();
                event.preventDefault();
                return;
            }
            stop();
        };
        const onKeyup = (event: KeyboardEvent) => {
            if (event.key === 'Escape') stop();
        };
        const stop = () => {
            window.removeEventListener('keydown', onKey, true);
            window.removeEventListener('keyup', onKeyup, true);
            window.removeEventListener('blur', stop);
            lasting.delete(stop);
        };
        window.addEventListener('keydown', onKey, true);
        window.addEventListener('keyup', onKeyup, true);
        window.addEventListener('blur', stop);
        lasting.add(stop);
    };

    function cancelWith(reason: DragCancelReason) {
        const { phase, id, from } = state;
        const pressed = pointerId;
        end();
        if (phase !== 'dragging' || !id || !from) return;
        if (reason === 'escape' || reason === 'cancel') swallowAfterRelease(pressed);
        options.onCancel?.({ id, from, reason });
    }

    const capture = () => {
        try {
            handle?.setPointerCapture?.(pointerId);
            captured = !!handle?.setPointerCapture;
        } catch {
            // The pointer is no longer active; the window listeners still see it.
        }
    };

    const begin = (point: DragPoint) => {
        documentLock.take(cursor);
        holdsDocument = true;
        window.getSelection?.()?.removeAllRanges();
        listen(document, 'selectstart', (event) => event.preventDefault(), true);
        capture();
        const reducedMotion = options.reducedMotion
            ? options.reducedMotion()
            : typeof matchMedia === 'function' &&
              matchMedia('(prefers-reduced-motion: reduce)').matches;
        measure();
        lastFrame = null;
        frameHandle = frame().request(scrollStep);
        set({ phase: 'dragging', reducedMotion, ...placed(point) });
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

    const ours = (event: Event): event is PointerEvent =>
        (event as PointerEvent).pointerId === pointerId;

    const onMove = (event: Event) => {
        if (!ours(event)) return;
        const dragging = state.phase === 'dragging';
        if (handle && !handle.isConnected) return dragging ? cancelWith('removed') : end();
        // A mouse or a pen moving with no button held was released where the engine never heard.
        if (state.pointerType !== 'touch' && event.buttons === 0) {
            return dragging ? cancelWith('lostrelease') : end();
        }
        const point = { x: event.clientX, y: event.clientY };
        if (state.phase === 'pressing') {
            const travel = Math.hypot(point.x - start.x, point.y - start.y);
            if (travel < threshold) return;
            // A finger that travels before its press is held is scrolling: let it.
            if (state.pointerType === 'touch') return end();
            return begin(point);
        }
        if (dragging) moveTo(point);
    };

    const onUp = (event: Event) => {
        if (!ours(event)) return;
        if (state.phase !== 'dragging') return end();
        swallowClick();
        moveTo({ x: event.clientX, y: event.clientY });
        const { id, from, target } = state;
        const wasRefused = refused;
        end();
        if (!id || !from) return;
        if (target) options.onDrop?.({ id, from, to: target });
        else options.onCancel?.({ id, from, reason: wasRefused ? 'refused' : 'outside' });
    };

    /** A lost capture ends a drag only when it is the capture the engine took, on its handle. */
    const onLostCapture = (event: Event) => {
        if (!ours(event) || !captured || state.phase !== 'dragging' || !handle) return;
        if (!handle.isConnected) return cancelWith('removed');
        // One that bubbles from a child is the finger's implicit capture moving to the handle.
        if (event.target === handle) cancelWith('lostcapture');
    };

    const onRemeasure = () => {
        if (state.phase !== 'dragging') return;
        measure();
        retarget();
    };

    const startPress = (
        event: PointerEvent,
        id: string,
        pressed: HTMLElement,
        pressOptions?: DragPressOptions,
    ) => {
        const type = (event.pointerType || 'mouse') as DragPointerType;
        if (type !== 'touch' && event.button !== 0) return;
        let from: DragPlace | null = null;
        let element: Element | null = null;
        for (const container of options.containers()) {
            const index = container.items.findIndex((item) => item.id === id);
            if (index !== -1) {
                from = { container: container.id, index };
                element = container.items[index]!.element;
                break;
            }
        }
        let origin: DragRect;
        if (from && element) origin = rectOf(element);
        else if (pressOptions?.origin) {
            // A press on no item: it starts from the named container, before its first item.
            from = { container: pressOptions.origin.container, index: -1 };
            origin = pressOptions.origin.rect;
        } else return;
        // A drag still live here has outlived its release: the new press is the truth.
        if (state.phase !== 'idle') cancelWith('cancel');
        taken.add(event);
        pointerId = event.pointerId;
        handle = pressed;
        start = { x: event.clientX, y: event.clientY };
        listen(window, 'pointermove', onMove);
        listen(window, 'pointerup', onUp);
        listen(window, 'pointercancel', (cancelled) => {
            if (ours(cancelled)) cancelWith('pointercancel');
        });
        listen(pressed, 'lostpointercapture', onLostCapture);
        // A browser fires it at the document when the capturing handle has left the document.
        listen(document, 'lostpointercapture', (lost) => {
            if (lost.target === document) onLostCapture(lost);
        });
        listen(
            window,
            'keydown',
            (key) => {
                if ((key as KeyboardEvent).key !== 'Escape') return;
                key.stopPropagation();
                key.preventDefault();
                if (state.phase === 'dragging') return cancelWith('escape');
                // A press that is not a drag yet ends here and will not become one; its release
                // clicks nothing, and the key's held repeats stay hidden as a carry's do.
                const pressed = pointerId;
                end();
                swallowAfterRelease(pressed);
                holdEscape();
            },
            true,
        );
        listen(window, 'blur', () => cancelWith('blur'));
        listen(document, 'visibilitychange', () => {
            if (document.visibilityState === 'hidden') cancelWith('blur');
        });
        listen(window, 'scroll', onRemeasure, true);
        listen(window, 'resize', onRemeasure);
        listen(pressed, 'dragstart', (native) => native.preventDefault());
        if (type === 'touch') {
            touchTimer = setTimeout(
                guarded(() => {
                    touchTimer = null;
                    if (state.phase !== 'pressing' || !state.point) return;
                    if (handle && !handle.isConnected) return end();
                    begin(state.point);
                }),
                touchDelay,
            );
        }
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
    };

    return {
        get state() {
            return state;
        },

        subscribe(listener) {
            listeners.add(listener);
            return () => listeners.delete(listener);
        },

        press(event, id, pressed, pressOptions) {
            if (destroyed || !event.isPrimary || taken.has(event)) return;
            guarded(startPress)(event, id, pressed, pressOptions);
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
            const stop = () => {
                root.removeEventListener('touchmove', touchmove);
                root.removeEventListener('contextmenu', contextmenu);
                lasting.delete(stop);
            };
            lasting.add(stop);
            return stop;
        },

        cancel() {
            cancelWith('cancel');
        },

        remeasure: guarded(onRemeasure),

        destroy() {
            destroyed = true;
            // Cleared first: that is what keeps the end below from telling anyone.
            listeners.clear();
            end();
            [...lasting].forEach((stop) => stop());
        },
    };
}

/** The attributes a copy must not carry: a second one in the document would be a duplicate. */
const COPY_STRIPPED = new Set([
    'id',
    'name',
    'for',
    'form',
    'list',
    'headers',
    'autofocus',
    'tabindex',
    'is',
    'aria-labelledby',
    'aria-describedby',
    'aria-controls',
    'aria-owns',
    'aria-activedescendant',
    'aria-errormessage',
    'aria-details',
    'aria-flowto',
]);

/** Elements that would load a document or a plugin: drawn as an empty box of their size. */
const COPY_BOXED = new Set(['iframe', 'object', 'embed']);
/** Media that would load and play: kept for the poster, without anything that loads. */
const COPY_MEDIA = new Set(['video', 'audio']);
const COPY_MEDIA_STRIPPED = new Set(['src', 'srcset', 'autoplay']);

/** A plain `div` standing for `source`: its class and its measured size, and what else is asked. */
function copyBox(source: Element, text: string | null): HTMLElement {
    const box = source.ownerDocument.createElement('div');
    const className = source.getAttribute('class');
    if (className !== null) box.setAttribute('class', className);
    const { width, height } = source.getBoundingClientRect();
    box.style.width = `${width}px`;
    box.style.height = `${height}px`;
    if (text !== null) box.textContent = text;
    return box;
}

/** One element of a copy, built without cloning, so that nothing in it is constructed again. */
function copyElement(source: Element): Element | null {
    const document = source.ownerDocument;
    const tag = source.localName;
    if (tag === 'script') return null;
    if (tag.includes('-')) return copyBox(source, source.textContent);
    if (source.namespaceURI === 'http://www.w3.org/1999/xhtml' && COPY_BOXED.has(tag)) {
        return copyBox(source, null);
    }
    const media = COPY_MEDIA.has(tag);
    const copy = document.createElementNS(source.namespaceURI, source.localName);
    for (const attribute of source.attributes) {
        const name = attribute.name.toLowerCase();
        if (COPY_STRIPPED.has(name) || name.startsWith('on')) continue;
        if (media && COPY_MEDIA_STRIPPED.has(name)) continue;
        // The node, cloned: a name set in no namespace (`xmlns:xlink`) cannot be set by name.
        copy.setAttributeNode(attribute.cloneNode() as Attr);
    }
    if (source instanceof HTMLImageElement && source.complete)
        copy.setAttribute('loading', 'eager');
    for (const child of source.childNodes) {
        if (child.nodeType === Node.TEXT_NODE) {
            copy.append(document.createTextNode(child.textContent ?? ''));
        } else if (child instanceof Element) {
            if (media && (child.localName === 'source' || child.localName === 'track')) continue;
            const twin = copyElement(child);
            if (twin !== null) copy.append(twin);
        }
    }
    // What the person typed or chose, set from the source once the element's children are in.
    if (source instanceof HTMLInputElement && copy instanceof HTMLInputElement) {
        if (source.type !== 'file') copy.value = source.value;
        copy.checked = source.checked;
        copy.indeterminate = source.indeterminate;
    } else if (source instanceof HTMLTextAreaElement && copy instanceof HTMLTextAreaElement) {
        copy.value = source.value;
    } else if (source instanceof HTMLSelectElement && copy instanceof HTMLSelectElement) {
        [...source.options].forEach((option, at) => {
            const other = copy.options[at];
            if (other) other.selected = option.selected;
        });
    }
    return copy;
}

/**
 * The picture of a dragged item a family draws under the pointer: a copy of `source` built
 * element by element rather than cloned, so that the caller's content is never rendered a second
 * time and nothing in the copy can load or run anything. Every `id`, `name`, `for`, `form`,
 * `tabindex`, `autofocus` and id reference (`aria-labelledby`, `aria-describedby`,
 * `aria-controls`, `aria-owns` and the like) is left off it and off every element in it, so the
 * document holds no duplicate while it is drawn and no radio in it joins a group of the page;
 * `data-slot` is kept, because styles are keyed on it. Every inline `on…` handler is left off. A
 * `script` is left out. A custom element (a tag name with a hyphen) is drawn as a plain `div` with
 * its class, its measured size and its light-DOM text, so its constructor and its
 * `connectedCallback` do not run again; an `iframe`, an `object` or an `embed` is an empty `div`
 * of its class and size. A `video` or an `audio` loses its `src`, `srcset` and `autoplay` and its
 * `source` and `track` children, and keeps its poster. An `img` keeps its `src`, and is
 * `loading="eager"` when the source had loaded it. What the person typed or chose in its fields
 * is set on the copy from the source. The copy is `inert`, `aria-hidden` and takes no pointer. A
 * canvas is copied as an empty element: its picture is not copied, and neither is a shadow root.
 * Comments are left out. Make it once, when the drag begins, and size it to the source's rect.
 */
export function dragCopyOf(source: Element): HTMLElement {
    const built = copyElement(source);
    const copy = built instanceof HTMLElement ? built : source.ownerDocument.createElement('div');
    copy.setAttribute('inert', '');
    copy.setAttribute('aria-hidden', 'true');
    copy.style.pointerEvents = 'none';
    return copy;
}

import {
    detectOverflow as baseDetectOverflow,
    platform,
    type DetectOverflowOptions,
    type MiddlewareState,
    type Platform,
    type SideObject,
} from '@floating-ui/dom';
import type { PortalTarget } from './portalTarget';
import {
    readPortalRotation,
    screenToTurnedFrame,
    type FrameRect,
    type PortalRotation,
    type TurnedFrame,
} from './turnedFrame';

/**
 * One portal target that says it is turned: the target as a getter (a selector, an element, or
 * nothing, which counts for nothing) and its rotation as a getter, both read each time a panel is
 * placed, so a provider whose values change keeps no stale entry.
 */
interface RotatedTargetEntry {
    target: () => PortalTarget | undefined;
    rotation: () => PortalRotation | undefined;
}

/**
 * The turned targets of the page. It is kept on `globalThis` under a registry symbol for the
 * reason the label key is (invariant 7): two copies of this package in one tree must see one
 * list, or the copy that placed the panel would not know what the other registered.
 */
const ENTRIES_KEY = Symbol.for('noix.brix.rotated-targets');
/** Marks the shared positioning platform as wrapped, so that a second copy does not wrap it again. */
const WRAPPED_KEY = Symbol.for('noix.brix.rotated-platform');

const store = globalThis as unknown as Record<symbol, Set<RotatedTargetEntry> | undefined>;
const entries: Set<RotatedTargetEntry> = (store[ENTRIES_KEY] ??= new Set());

/**
 * Plumbing for the component packages, which ask it before they choose how to place a part; an
 * application has no need of it.
 *
 * The rotation an element is drawn under, from the nearest turned target that holds it (the
 * element itself included), or `null` when no registered target holds it. A target registered
 * with rotation 0 answers 0, which leaves the positioning as it is.
 */
export function rotationOf(element: Element | null | undefined): PortalRotation | null {
    if (entries.size === 0) return null;
    for (let node: Element | null = element ?? null; node; node = node.parentElement) {
        for (const entry of entries) {
            const target = entry.target();
            if (target === null || target === undefined) continue;
            const hit = typeof target === 'string' ? node.matches(target) : node === target;
            if (!hit) continue;
            const rotation = readPortalRotation(entry.rotation());
            if (rotation !== null) return rotation;
        }
    }
    return null;
}

function isHTMLElement(value: unknown): value is HTMLElement {
    return (
        typeof value === 'object' &&
        value !== null &&
        typeof (value as HTMLElement).offsetWidth === 'number' &&
        typeof (value as HTMLElement).getBoundingClientRect === 'function'
    );
}

/**
 * The frame an offset parent draws its children in, measured now. Its size is its border box,
 * read as Floating UI's `getCssDimensions` reads it: the computed `width` and `height`, which keep
 * a fraction `offsetWidth` rounds away, where they round to `offsetWidth` and `offsetHeight`, and
 * those otherwise. The computed size is the content box under `box-sizing: content-box` with a
 * padding or a border (a page without Preflight, a shadow root), and the frame's scale is read
 * against the border box.
 */
function measureFrame(element: HTMLElement, rotation: PortalRotation): TurnedFrame {
    const hull = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    const computedWidth = parseFloat(style.width) || 0;
    const computedHeight = parseFloat(style.height) || 0;
    const rounded =
        Math.round(computedWidth) === element.offsetWidth &&
        Math.round(computedHeight) === element.offsetHeight;
    return {
        hull: { x: hull.left, y: hull.top, width: hull.width, height: hull.height },
        width: rounded ? computedWidth : element.offsetWidth,
        height: rounded ? computedHeight : element.offsetHeight,
        rotation,
    };
}

/**
 * How far the offset parent's padding box is moved against its border box and its scroll, the
 * two things Floating UI adds when it places a child of an element: the child's `left` of 0 is
 * the padding box's edge, and a scrolled container moves its children with it. `<body>` adds its
 * scroll only where the root element scrolls, as Floating UI does.
 */
function innerOffset(element: HTMLElement): { x: number; y: number } {
    let scrollLeft = element.scrollLeft;
    let scrollTop = element.scrollTop;
    if (element.nodeName === 'BODY') {
        const root = getComputedStyle(element.ownerDocument.documentElement);
        const scrolls = /auto|scroll|overlay|hidden|clip/.test(
            `${root.overflow}${root.overflowX}${root.overflowY}`,
        );
        if (!scrolls) {
            scrollLeft = 0;
            scrollTop = 0;
        }
    }
    return { x: scrollLeft - element.clientLeft, y: scrollTop - element.clientTop };
}

function asRect(rect: { x: number; y: number; width: number; height: number }): FrameRect {
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
}

type Wrapped = Platform & { [WRAPPED_KEY]?: true };

/**
 * Plumbing for the component packages' providers; an application calls `registerRotatedTarget`.
 *
 * Wraps the positioning platform the engines share, once for the page; a second call, from this
 * copy of the package or another, does nothing. `registerRotatedTarget` calls it, and a provider
 * calls it as soon as it is given a rotation, while it renders: the engines take their copy of the
 * platform at the moment they start to place a panel, which for a panel open from the start is
 * before any provider's effect has run. Until a target is registered the wrapper answers every
 * positioning with the platform's own functions.
 */
export function wrapPositioningPlatform(): void {
    wrapPlatform();
}

/**
 * The positioning of a panel inside a turned target, done in the target's own frame.
 *
 * Both engines place a panel with Floating UI and hand it no platform of its own, and Floating UI
 * models a transformed ancestor as a translation and an even scale on the screen's axes. So the
 * shared platform object, which Floating UI copies at every positioning, is wrapped once, and the
 * wrapper answers only for a floating element inside a turned target; every other positioning on
 * the page goes to the platform's own functions unchanged. Two functions are wrapped:
 *
 * - `getElementRects` gives the anchor's rectangle in the offset parent's own frame, mapped from
 *   the screen through the quarter turn, where Floating UI would divide the screen's hull by a
 *   scale the turn has swapped.
 * - `detectOverflow`, which every collision step (flip, shift, size, hide) asks, measures the
 *   overflow in that same frame: the clipping box (the viewport and every clipping ancestor, on
 *   the screen) mapped in, against the panel's or the anchor's rectangle there. Its sides are
 *   then the frame's sides, so "below" is below as the target sees it.
 */
function wrapPlatform(): void {
    const shared = platform as Wrapped;
    if (shared[WRAPPED_KEY]) return;
    shared[WRAPPED_KEY] = true;

    const baseRects = shared.getElementRects;
    shared.getElementRects = async function (this: Platform, data) {
        const rotation = rotationOf(data.floating);
        const offsetParent = rotation ? await this.getOffsetParent?.(data.floating) : undefined;
        if (!rotation || !isHTMLElement(offsetParent)) return baseRects.call(this, data);
        const frame = measureFrame(offsetParent, rotation);
        const anchor = screenToTurnedFrame(asRect(data.reference.getBoundingClientRect()), frame);
        const inner = innerOffset(offsetParent);
        const size = await this.getDimensions(data.floating);
        return {
            reference: { ...anchor, x: anchor.x + inner.x, y: anchor.y + inner.y },
            floating: { x: 0, y: 0, width: size.width, height: size.height },
        };
    };

    shared.detectOverflow = async function (
        this: Platform,
        state: MiddlewareState,
        options?: DetectOverflowOptions | ((state: MiddlewareState) => DetectOverflowOptions),
    ): Promise<SideObject> {
        const { elements, rects, strategy } = state;
        const rotation = rotationOf(elements.floating);
        const offsetParent = rotation ? await this.getOffsetParent?.(elements.floating) : undefined;
        if (!rotation || !isHTMLElement(offsetParent)) return baseDetectOverflow(state, options);

        const {
            boundary = 'clippingAncestors',
            rootBoundary = 'viewport',
            elementContext = 'floating',
            altBoundary = false,
            padding = 0,
        } = (typeof options === 'function' ? options(state) : options) ?? {};
        const pad =
            typeof padding === 'number'
                ? { top: padding, right: padding, bottom: padding, left: padding }
                : { top: 0, right: 0, bottom: 0, left: 0, ...padding };
        const context = altBoundary
            ? elementContext === 'floating'
                ? 'reference'
                : 'floating'
            : elementContext;
        const element = elements[context];
        // Asked of the platform, as Floating UI's own `detectOverflow` does, so an element from
        // another realm (a frame) is still taken for one.
        const real = (await this.isElement?.(element)) ?? true;
        const clipping = await this.getClippingRect({
            element: real
                ? (element as Element)
                : ((element as { contextElement?: Element }).contextElement ??
                  elements.floating.ownerDocument.documentElement),
            boundary,
            rootBoundary,
            strategy,
        });

        const frame = measureFrame(offsetParent, rotation);
        const clip = screenToTurnedFrame(asRect(clipping), frame);
        const inner = innerOffset(offsetParent);
        const own =
            elementContext === 'floating'
                ? { ...rects.floating, x: state.x, y: state.y }
                : rects.reference;
        const box = { ...own, x: own.x - inner.x, y: own.y - inner.y };
        return {
            top: clip.y - box.y + pad.top,
            bottom: box.y + box.height - (clip.y + clip.height) + pad.bottom,
            left: clip.x - box.x + pad.left,
            right: box.x + box.width - (clip.x + clip.width) + pad.right,
        };
    };
}

/**
 * Plumbing for the component packages, whose cursor anchor needs it; an application has no need
 * of it.
 *
 * The `left` and `top` that put an element positioned `fixed` or `absolute` at a point given in
 * screen coordinates (a pointer event's `clientX` and `clientY`). Outside every turned target
 * that is the point itself; inside one it is the point mapped into the frame the element is
 * placed in (its offset parent, as the positioning engines pick it), because there `left` and `top`
 * are read along the target's own turned axes. The React row actions' cursor anchor, the box a
 * menu opened at the pointer is placed against, is drawn into the portal target this way.
 */
export function turnedClientPoint(
    element: HTMLElement,
    point: { x: number; y: number },
): { x: number; y: number } {
    const rotation = rotationOf(element);
    if (!rotation) return point;
    const offsetParent = platform.getOffsetParent?.(element) as unknown;
    if (!isHTMLElement(offsetParent)) return point;
    const local = screenToTurnedFrame(
        { ...point, width: 0, height: 0 },
        measureFrame(offsetParent, rotation),
    );
    const inner = innerOffset(offsetParent);
    return { x: local.x + inner.x, y: local.y + inner.y };
}

/**
 * Says that a portal target is turned by a quarter turn against the screen (an ancestor carries
 * `transform: rotate(90deg)`, say, for a screen mounted in portrait), so that every panel anchored
 * inside it is placed beside its anchor as the target sees it: the popover panel and the pickers
 * on it, the select list, the menus and the context menu, the tooltip, the navigation flyout (the
 * combobox draws its list in place, and it turns with its field). Returns the function that takes
 * the entry back.
 *
 * `target` and `rotation` are getters, read each time a panel is placed. A selector is matched
 * against the panel's ancestors, so it need not exist yet; `null` or `undefined` (in place, or the
 * body) counts for nothing, because no element names the turned frame then. The application's
 * provider calls this for you (`createPortalTarget(target, { rotation })`,
 * `providePortalTarget(target, { rotation })`, `<PortalTargetProvider rotation>`); a page with no
 * framework calls it itself.
 *
 * The first call wraps the positioning platform the engines share (it is a dependency of this
 * package for that reason), once for the page; a positioning outside every turned target is not
 * touched. Only the turn between the target and the screen is mapped: an even scale and a
 * translation on top of it are measured, a skew or an uneven scale is not, and the offset parent
 * the engine picks (the nearest transformed ancestor of the panel) has to share the target's
 * turn. Call it in a browser only: on a server it would keep the entry for every request.
 */
export function registerRotatedTarget(
    target: () => PortalTarget | undefined,
    rotation: () => PortalRotation | undefined,
): () => void {
    wrapPlatform();
    const entry: RotatedTargetEntry = { target, rotation };
    entries.add(entry);
    return () => {
        entries.delete(entry);
    };
}

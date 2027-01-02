/**
 * The framework-free half of the row menus (`RowActions`, the data table's row menu and
 * `ContextMenu`, in both component packages): which right-click keeps the browser's own menu, the
 * targets a second right-click can switch to, and the one open menu across every instance. The
 * class strings and the menus themselves stay in the component packages.
 */

/** A point of the window, where a right-click happened. */
export type MenuTargetPoint = { x: number; y: number };

/** What keeps the browser's own menu: a link, an image or a field under the pointer. */
const BROWSER_MENU_SELECTOR = 'a, img, input, textarea, select, [contenteditable]';
/** Of those, what a person types into or picks from. */
const FIELD_SELECTOR = 'input, textarea, select, [contenteditable]';

/** The panel of an open row menu, which a right-click on it is left to. */
const MENU_PANEL_SELECTOR = '[data-slot="menu-content"]';

/** Whether the page runs on an Apple platform, where ctrl+left raises a `contextmenu`. */
function applePlatform(): boolean {
    const nav = (
        globalThis as { navigator?: Navigator & { userAgentData?: { platform?: string } } }
    ).navigator;
    const platform = nav?.userAgentData?.platform ?? nav?.platform ?? '';
    return /mac|iphone|ipad|ipod/i.test(platform);
}

/**
 * Whether a press is the one that raises a `contextmenu`: the secondary button, or ctrl with the
 * primary button on an Apple platform. Elsewhere a ctrl+left press is an ordinary click (the
 * habit of picking several rows), and no `contextmenu` follows it.
 */
export function isMenuPress(event: MouseEvent): boolean {
    return event.button === 2 || (event.button === 0 && event.ctrlKey && applePlatform());
}

// THE SELECTION AT THE PRESS. Chrome and Safari on macOS select the word under the pointer on a
// right-click, and Android selects the word under a long press, before the `contextmenu` is
// dispatched, so the selection read at `contextmenu` is very often one the gesture itself made.
// The selection that counts is the one the secondary press found as it went down: read in the
// capture phase of its `pointerdown`, before the browser's own word selection on `mousedown`.
// Any other press, and any key, forgets it, so a `contextmenu` raised from the keyboard or by a
// long press finds none.

type Press = { doc: Document; x: number; y: number; ranges: Range[] };

/** The secondary press that went down last, with the selection it found; `null` after any other. */
let press: Press | null = null;

function onPress(event: Event): void {
    const mouse = event as MouseEvent;
    press = null;
    if (typeof mouse.button !== 'number' || !isMenuPress(mouse)) {
        return;
    }
    const doc = (event.target as Node | null)?.ownerDocument ?? (event.currentTarget as Document);
    const selection = doc.defaultView?.getSelection() ?? null;
    const ranges: Range[] = [];
    if (selection !== null && !selection.isCollapsed) {
        for (let index = 0; index < selection.rangeCount; index += 1) {
            ranges.push(selection.getRangeAt(index).cloneRange());
        }
    }
    press = { doc, x: mouse.clientX, y: mouse.clientY, ranges };
}

function forgetPress(): void {
    press = null;
}

/** How many registered targets each document holds, so the press is watched while any does. */
const watched = new Map<Document, number>();

function watchPresses(doc: Document, by: 1 | -1): void {
    const count = (watched.get(doc) ?? 0) + by;
    if (count > 0 && !watched.has(doc)) {
        doc.addEventListener('pointerdown', onPress, true);
        doc.addEventListener('keydown', forgetPress, true);
    }
    if (count <= 0) {
        watched.delete(doc);
        doc.removeEventListener('pointerdown', onPress, true);
        doc.removeEventListener('keydown', forgetPress, true);
        // Only this document's press goes with its watch: another document still watched keeps its own.
        if (press?.doc === doc) {
            press = null;
        }
        return;
    }
    watched.set(doc, count);
}

type Box = { left: number; right: number; top: number; bottom: number };

function holds(box: Box, point: MenuTargetPoint): boolean {
    return (
        point.x >= box.left && point.x <= box.right && point.y >= box.top && point.y <= box.bottom
    );
}

/** Whether an element's box holds the point; an element with no box (not laid out) holds none. */
function boxHolds(element: Element, point: MenuTargetPoint): boolean {
    const box = element.getBoundingClientRect();
    return (box.width > 0 || box.height > 0) && holds(box, point);
}

/**
 * Whether the secondary press of this gesture went down inside a selection that reaches into
 * `target`. A range is held by its client rectangles where the platform has them; a DOM without
 * them (a test DOM) holds a range that reaches into the target, so the logic can be pinned there.
 */
function pressInSelection(target: Element): boolean {
    if (press === null) {
        return false;
    }
    const at = press;
    return at.ranges.some((range) => {
        if (!range.intersectsNode(target)) {
            return false;
        }
        if (typeof range.getClientRects !== 'function') {
            return true;
        }
        return Array.from(range.getClientRects()).some((rect) => holds(rect, at));
    });
}

function isPageRoot(node: EventTarget | null): boolean {
    if (!(node instanceof Element)) {
        return false;
    }
    const doc = node.ownerDocument;
    return node === doc.documentElement || node === doc.body;
}

/**
 * Whether the browser's menu belongs at `point` in `target`, for a press whose element under the
 * pointer is `hit`, or is unknown (`null`, a page made inert by a modal menu where the document has
 * no hit test): then the target itself and the links, images and fields inside it are read by
 * their boxes.
 */
function keepsAt(
    hit: Element | null,
    target: Element,
    point: MenuTargetPoint | null,
    options: MenuTargetOptions,
    shift: boolean,
): boolean {
    const { ownLink = false } = options;
    // The row's own link, where the caller gave it to the row menu. Shift leaves it to the browser.
    const rowLink = shift ? undefined : options.rowLink;
    const inRowLink = (from: Element): boolean => {
        const link = rowLink === undefined ? null : from.closest(rowLink);
        if (link === null || link === target || !target.contains(link)) return false;
        const field = from.closest(FIELD_SELECTOR);
        if (field !== null && link.contains(field)) return false;
        return link.parentElement?.closest(BROWSER_MENU_SELECTOR) == null;
    };
    // A target that is itself a link and says so (`ownLink`) is not one of the browser's: only
    // what is inside it, or round it, keeps the browser's menu.
    const browsers = (from: Element): boolean => {
        const found = from.closest(BROWSER_MENU_SELECTOR);
        if (found === null || inRowLink(from)) return false;
        if (!ownLink || found !== target) return true;
        return target.parentElement?.closest(BROWSER_MENU_SELECTOR) != null;
    };
    if (hit !== null) {
        if (browsers(hit)) {
            return true;
        }
    } else {
        if (browsers(target)) {
            return true;
        }
        if (point !== null) {
            for (const each of target.querySelectorAll(BROWSER_MENU_SELECTOR)) {
                if (boxHolds(each, point) && !inRowLink(each)) {
                    return true;
                }
            }
        }
    }
    return pressInSelection(target);
}

/**
 * Whether a right-click on `target` keeps the browser's own menu ("Open link in new tab",
 * "Copy") rather than opening a row menu: true for an event inside an `a`, `img`, `input`,
 * `textarea`, `select` or `[contenteditable]`, and for one whose secondary press went down inside
 * a text selection that existed before the press and reaches into `target`. A selection the
 * gesture made itself (the word a right-click selects on macOS, a long press on Android) does not
 * count, nor does any selection for a `contextmenu` that no secondary press preceded (the
 * ContextMenu key, Shift+F10, a long press): those open the row menu. The press is watched while
 * any menu target is registered on the page (`registerMenuTarget`) or a watch is held
 * (`watchMenuPresses`). With `ownLink` the target is
 * itself a link and is not one of those: only a link, image or field inside it or round it is.
 */
export function keepsBrowserMenu(
    event: Event,
    target: Element,
    options: MenuTargetOptions = {},
): boolean {
    const hit = event.target instanceof Element && !isPageRoot(event.target) ? event.target : null;
    const mouse = event as MouseEvent;
    const point = typeof mouse.clientX === 'number' ? { x: mouse.clientX, y: mouse.clientY } : null;
    return keepsAt(hit, target, point, options, mouse.shiftKey === true);
}

/** How a menu target reads the browser's menu. */
export interface MenuTargetOptions {
    /**
     * The target is itself a link whose right-click opens the row menu, as a navigation row's is:
     * the target does not keep the browser's menu by being a link, and a link, image or field
     * inside it still does.
     */
    ownLink?: boolean;
    /**
     * A selector of the target's own link: a right-click on it, or on a picture in it, opens the
     * row menu. With Shift held it is the browser's, and so is every other link in the target.
     * Read at the press, so a getter follows a caller that changes its mind.
     */
    rowLink?: string;
}

type MenuTarget = {
    element: Element;
    options: MenuTargetOptions;
    /** Opens the target's menu at the point; `false` when there is nothing to open there. */
    open: (point: MenuTargetPoint) => boolean | void;
};

/** Every element whose right-click opens a row menu, for the second right-click below. */
const targets = new Set<MenuTarget>();

/**
 * Registers an element whose right-click opens a row menu, so that a right-click on it while a
 * row menu is open switches to its menu in one gesture (or, on the open menu's own target, moves
 * the menu to the new point). `open` is called with the pointer's point and returns `false` when
 * the element has nothing to open there; the right-click then only closes the open menu and the
 * browser's own menu is left alone. Returns the function that takes the element back out. While
 * any target is registered (or a `watchMenuPresses` watch is held), the secondary press is
 * watched for `keepsBrowserMenu`. With `ownLink`
 * the target is itself a link and the second right-click reads it as `keepsBrowserMenu` does.
 */
export function registerMenuTarget(
    element: Element,
    open: (point: MenuTargetPoint) => boolean | void,
    options: MenuTargetOptions = {},
): () => void {
    const entry: MenuTarget = { element, open, options };
    const doc = element.ownerDocument;
    targets.add(entry);
    watchPresses(doc, 1);
    let held = true;
    return () => {
        if (!held) return;
        held = false;
        targets.delete(entry);
        watchPresses(doc, -1);
    };
}

/**
 * Watches the secondary press on `doc` for `keepsBrowserMenu`, as a registered target does, for
 * an element whose right-click is read by that rule but opens no row menu of its own and so is no
 * target: the data table's rows that hand their right-click to the caller (`rowContextmenu`).
 * Without a watch the press is not read, and a selection that existed before it does not keep the
 * browser's menu. The watch is counted with the targets', so the press is watched while either
 * holds. Returns the function that ends this watch; calling it again does nothing.
 */
export function watchMenuPresses(doc: Document): () => void {
    watchPresses(doc, 1);
    let held = true;
    return () => {
        if (!held) return;
        held = false;
        watchPresses(doc, -1);
    };
}

/**
 * The layer a target sits in while a modal menu is open: its nearest ancestor that carries an
 * inline `pointer-events` value, which is what both menu engines write on every dismissable layer
 * (a dialog's panel, a popover's) while one of them makes the page inert, or the page itself.
 */
function layerOf(element: Element): Element {
    const body = element.ownerDocument.body;
    for (
        let node = element.parentElement;
        node !== null && node !== body;
        node = node.parentElement
    ) {
        if (node instanceof HTMLElement && node.style.pointerEvents !== '') {
            return node;
        }
    }
    return body;
}

/** Whether layer `a` lies above layer `b`: later in the document, or inside it. */
function above(a: Element, b: Element): boolean {
    if (a === b) return false;
    if (b.contains(a)) return true;
    if (a.contains(b)) return false;
    return (b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

/** The innermost of the entries, by containment. */
function innermost(entries: Iterable<MenuTarget>): MenuTarget | null {
    let found: MenuTarget | null = null;
    for (const entry of entries) {
        if (found === null || found.element.contains(entry.element)) {
            found = entry;
        }
    }
    return found;
}

/** Whether an element clips what overflows it on either axis. */
function clips(element: Element): boolean {
    const view = element.ownerDocument.defaultView;
    if (view === null) return false;
    const style = view.getComputedStyle(element);
    return [style.overflowX, style.overflowY, style.overflow].some(
        (value) => value !== '' && value !== 'visible',
    );
}

/**
 * Whether an element's box holds the point, and the box of every ancestor that clips it does too
 * (a row scrolled out of its scroller keeps a box that lies over whatever is drawn there). An
 * ancestor with no box (not laid out) is not read.
 */
function shownAt(element: Element, point: MenuTargetPoint): boolean {
    if (!boxHolds(element, point)) return false;
    const root = element.ownerDocument.documentElement;
    for (
        let node = element.parentElement;
        node !== null && node !== root;
        node = node.parentElement
    ) {
        if (!clips(node)) continue;
        const box = node.getBoundingClientRect();
        if ((box.width > 0 || box.height > 0) && !holds(box, point)) return false;
    }
    return true;
}

/**
 * What the browser draws topmost at the point within `layer`, asked with the page made live for
 * that one call: `pointer-events: auto` is written inline on the body and on `layer` and each of
 * its ancestors, `elementsFromPoint` is called, and every value is put back as it was (value and
 * priority) in the same task, whatever the call does. Nothing is painted and no event runs in
 * between, so the engines' own values are what remains. A layer under the top one keeps its own
 * `none` and is not found. `undefined` where the document has no hit test (a DOM that lays nothing
 * out).
 */
function hitAt(layer: Element, point: MenuTargetPoint): Element | null | undefined {
    const doc = layer.ownerDocument as Document & {
        elementsFromPoint?: (x: number, y: number) => Element[];
    };
    if (typeof doc.elementsFromPoint !== 'function') {
        return undefined;
    }
    const lifted: { style: CSSStyleDeclaration; value: string; priority: string }[] = [];
    const lift = (node: Element): void => {
        if (!(node instanceof HTMLElement)) return;
        const style = node.style;
        lifted.push({
            style,
            value: style.getPropertyValue('pointer-events'),
            priority: style.getPropertyPriority('pointer-events'),
        });
        style.setProperty('pointer-events', 'auto', 'important');
    };
    const body = doc.body;
    try {
        for (
            let node: Element | null = layer;
            node !== null && node !== body;
            node = node.parentElement
        ) {
            lift(node);
        }
        if (body !== null) lift(body);
        return doc.elementsFromPoint(point.x, point.y)[0] ?? null;
    } finally {
        for (const { style, value, priority } of lifted.reverse()) {
            if (value === '') {
                style.removeProperty('pointer-events');
            } else {
                style.setProperty('pointer-events', value, priority);
            }
        }
    }
}

/**
 * The registered target a press or a right-click is aimed at, and the element under the pointer
 * when it is known. A modal menu makes the page inert (`pointer-events: none` on the body and on
 * every layer under the menu), so the event reaches the root element, not the row it was aimed at.
 * The topmost layer under the menu that holds a target is chosen first (a dialog's panel when the
 * menu was opened in one, else the page); a target outside it (a row behind a dialog's scrim)
 * stays inert. Then the browser is asked what it draws at the point with that layer live
 * (`hitAt`), and the innermost target of the layer holding that element is the one: a toolbar or
 * a sticky header over a row, a row scrolled out of view and the lower of two overlapping targets
 * are never found. Only where there is no hit test is the target found by its box, held to every
 * ancestor that clips it, the innermost whose box holds the point.
 */
function targetAt(event: MouseEvent): { entry: MenuTarget; hit: Element | null } | null {
    const hit = event.target;
    if (hit instanceof Element && !isPageRoot(hit)) {
        const entry = innermost([...targets].filter((each) => each.element.contains(hit)));
        return entry === null ? null : { entry, hit };
    }
    const point = { x: event.clientX, y: event.clientY };
    const live = [...targets].filter((each) => each.element.isConnected);
    const layers = new Map<MenuTarget, Element>();
    let top: Element | null = null;
    for (const each of live) {
        const layer = layerOf(each.element);
        layers.set(each, layer);
        if (top === null || above(layer, top)) {
            top = layer;
        }
    }
    if (top === null) {
        return null;
    }
    const inTop = live.filter((each) => layers.get(each) === top);
    const found = hitAt(top, point);
    if (found !== undefined) {
        const entry =
            found === null ? null : innermost(inTop.filter((each) => each.element.contains(found)));
        return entry === null ? null : { entry, hit: found };
    }
    const entry = innermost(inTop.filter((each) => shownAt(each.element, point)));
    return entry === null ? null : { entry, hit: null };
}

/**
 * Whether a press outside an open row menu is aimed at a registered target, so the menu stays
 * open for the `contextmenu` that follows and is switched there rather than dismissed by the
 * press. Called from the panel's outside-interaction handler with the engine's event, whose
 * `detail.originalEvent` is the press; the handler prevents the dismissal when it is true.
 */
export function pressSwitchesMenu(event: Event): boolean {
    const original = (event as CustomEvent<{ originalEvent?: PointerEvent }>).detail?.originalEvent;
    if (original === undefined || !isMenuPress(original)) {
        return false;
    }
    return targetAt(original) !== null;
}

// The second right-click. While a row menu is open, a right-click on a registered target is
// taken here, in the capture phase on the document, because the modal menu has made the page
// inert and the target never hears it: on another target it closes the open menu and opens that
// one at the point, on the open menu's own target it moves the menu there, and where the
// browser's own menu belongs (a link, an image, a field, a selection) or the target has nothing
// to open, it only closes the open menu and leaves the browser's menu alone. It never stops the
// event and ignores a consumer's prevented default, which it runs ahead of.
function onContextmenuWhileOpen(event: MouseEvent): void {
    const on = event.target;
    if (on instanceof Element && on.closest(MENU_PANEL_SELECTOR) !== null) {
        return;
    }
    const found = targetAt(event);
    if (found === null) {
        return;
    }
    const point = { x: event.clientX, y: event.clientY };
    if (keepsAt(found.hit, found.entry.element, point, found.entry.options, event.shiftKey)) {
        active?.close();
        return;
    }
    if (found.entry.open(point) === false) {
        active?.close();
        return;
    }
    event.preventDefault();
}

/** The document the switch listener is on, while one is. */
let listening: Document | null = null;

function listen(on: boolean): void {
    const doc = typeof document === 'undefined' ? null : document;
    if (on && listening === null && doc !== null) {
        doc.addEventListener('contextmenu', onContextmenuWhileOpen, true);
        listening = doc;
    } else if (!on && listening !== null) {
        listening.removeEventListener('contextmenu', onContextmenuWhileOpen, true);
        listening = null;
    }
}

type ActiveMenu = { close: () => void; returnTo?: () => HTMLElement | null };

// Only one row menu may be open at a time across ALL instances. The engines' modal menus already
// dismiss an open one on any pointer press outside it, but an open driven from code (a test, a
// page) presses nothing; this registry is what closes the first in every case.
let active: ActiveMenu | null = null;
/**
 * The menu that claimed the slot last, open or not: in a switch the menu being replaced may have
 * released the slot already when the new one reads where focus came from, while focus still sits
 * in its panel.
 */
let latest: ActiveMenu | null = null;

/**
 * Claims the one open slot for a row menu, closing whichever menu held it. `returnTo` names the
 * element the menu hands focus back to when it closes, for a menu opened while focus sits in this
 * one (`focusBeforeRowMenu`). Returns the release a menu calls when it has closed itself. While
 * the slot is held, the second right-click (`registerMenuTarget`) is listened for, in the capture
 * phase on the document.
 */
export function claimRowMenu(close: () => void, returnTo?: () => HTMLElement | null): () => void {
    if (active !== null && active.close !== close) {
        active.close();
    }
    active = { close, returnTo };
    latest = active;
    listen(true);
    return () => {
        if (active?.close === close) {
            active = null;
            listen(false);
        }
    };
}

/**
 * Whether a row menu other than the one `close` belongs to holds the open slot: true while a menu
 * closes because another took its place (a switch), when focus belongs to the new menu and the
 * closing one must not take it back.
 */
export function rowMenuOpenElsewhere(close: () => void): boolean {
    return active !== null && active.close !== close;
}

/**
 * What held focus before a row menu opens, read as it opens: the document's focused element, or,
 * when focus sits in the panel of a row menu that is closing for this one (a switch), or has
 * fallen to the body while that menu still holds the open slot, the element that menu would have
 * handed it back to. Otherwise `null` for the body or nothing.
 */
export function focusBeforeRowMenu(doc: Document): HTMLElement | null {
    const focused = doc.activeElement;
    if (focused instanceof Element && focused.closest(MENU_PANEL_SELECTOR) !== null) {
        return (active ?? latest)?.returnTo?.() ?? null;
    }
    if (focused instanceof HTMLElement && focused !== doc.body) {
        return focused;
    }
    // The menu being replaced may have taken its panel, and the focus with it, out of the page
    // already while it still holds the slot.
    return active?.returnTo?.() ?? null;
}

/** Where a row menu's anchor was in the window as the menu opened (`rowMenuAnchorPlace`). */
export interface RowMenuAnchorPlace {
    element: Element;
    top: number;
    left: number;
}

/**
 * Where the element a row menu belongs to sits in the window, read as the menu opens and handed to
 * `scrollClosesRowMenu` at every scroll; `null` for a menu with no anchor in the document.
 */
export function rowMenuAnchorPlace(anchor: Element | null): RowMenuAnchorPlace | null {
    if (anchor === null || !anchor.isConnected) return null;
    const { top, left } = anchor.getBoundingClientRect();
    return { element: anchor, top, left };
}

/**
 * Whether a scroll closes an open row menu, whose panel is fixed to the window and would not
 * follow its row. `target` is the scroll event's target and `anchor` the element the menu belongs
 * to: its target or row, else its kebab. A scroll of the window or the document, or of an element
 * that holds the anchor (a scroll container round the row, also across the shadow root the anchor
 * sits in), moves the anchor and closes the menu. A scroll of anything else cannot move it and
 * leaves the menu open: the panel's own, the anchor's own or a box inside it, and a box beside
 * the target, such as a focused field that resets its own scroll as a right-click takes the focus
 * from it. With no anchor in the document every scroll outside the panel closes it.
 *
 * `opened` is the anchor's place as the menu opened (`rowMenuAnchorPlace`). With it a scroll closes
 * the menu only once the anchor has moved by a pixel: a browser reports a scroll up to a frame after
 * it happened, so one from before the menu opened (focus bringing the row into view) still arrives,
 * and a sticky or fixed anchor does not move with its page at all. Without it, or for another
 * anchor than the one it was read from, the tree alone decides.
 *
 * A scroll beside the anchor that reflows the page and moves it (content that grows as it scrolls)
 * leaves the menu open.
 */
export function scrollClosesRowMenu(
    target: EventTarget | null,
    anchor: Element | null,
    opened: RowMenuAnchorPlace | null = null,
): boolean {
    if (target instanceof Element && target.closest(MENU_PANEL_SELECTOR) !== null) {
        return false;
    }
    if (anchor === null || !anchor.isConnected) {
        return true;
    }
    if (opened !== null && opened.element === anchor) {
        const { top, left } = anchor.getBoundingClientRect();
        if (Math.abs(top - opened.top) < 1 && Math.abs(left - opened.left) < 1) {
            return false;
        }
    }
    if (!(target instanceof Node)) {
        return true;
    }
    if (target.nodeType === Node.DOCUMENT_NODE) {
        return true;
    }
    // Up from the anchor, from a shadow root to its host, because `contains` stops at the root.
    // The anchor's own scroll moves what is inside it, not the anchor.
    for (
        let node: Node | null = anchor;
        node !== null;
        node = node.parentNode ?? (node instanceof ShadowRoot ? node.host : null)
    ) {
        if (node === target) {
            return target !== anchor;
        }
    }
    return false;
}

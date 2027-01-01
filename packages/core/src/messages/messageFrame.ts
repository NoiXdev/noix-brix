import { type FrameHeightState, nextFrameHeight } from './messageMail';

/**
 * The page's side of the message reader's frame. The frame is sandboxed with `allow-same-origin`
 * alone, so nothing runs inside it and the page, and only the page, reaches in: it catches every
 * link press, sizes the frame to its content with the loop guard, and notices a navigation the
 * frame should never have made. Both component packages attach a written frame with
 * {@link attachMessageFrame}.
 */

/** What the page does with a link the mail holds, by its address. */
export type MessageLinkRoute = 'anchor' | 'open' | 'mail' | 'drop';

/**
 * How a link in a mail is handled, by its address as written: `#…` scrolls to its target in the
 * mail; an absolute `http:` or `https:` address is opened in a new tab; `mailto:` is reported only;
 * anything else (a relative address, `javascript:`, `data:`, another scheme) is dropped.
 */
export function messageLinkRoute(href: string): MessageLinkRoute {
    const value = href.trim();
    if (value.startsWith('#')) return 'anchor';
    let url: URL;
    try {
        url = new URL(value);
    } catch {
        return 'drop';
    }
    if (url.protocol === 'http:' || url.protocol === 'https:') return 'open';
    if (url.protocol === 'mailto:') return 'mail';
    return 'drop';
}

/** What {@link attachMessageFrame} calls back with. */
export interface MessageFrameHandlers {
    /**
     * A link in the mail that the page would open (`http:`, `https:`) or report (`mailto:`) was
     * pressed, with its parsed address. Called before anything is done with it; the caller cancels
     * it with `event.preventDefault()`, and the frame never follows it either way. A dropped link (a
     * relative address, `javascript:`, any other scheme) and an in-mail anchor are not reported.
     */
    link: (detail: { href: string; event: MouseEvent }) => void;
    /** The frame's content has a new height, in px. `stopped`: the loop guard let it scroll. */
    height: (height: number, stopped: boolean) => void;
    /** Opens an address in a new tab. Defaults to `window.open(href, '_blank', 'noopener,noreferrer')`. */
    open?: (href: string) => void;
}

/** The XLink namespace, which an SVG link may name its address in. */
const XLINK = 'http://www.w3.org/1999/xlink';

/** Whether a node is an `a` or an `area` element, in any namespace. */
function isLink(node: EventTarget): node is Element {
    const element = node as Partial<Element>;
    return (
        typeof element.getAttribute === 'function' &&
        (element.localName === 'a' || element.localName === 'area')
    );
}

/**
 * The link a press landed in, if any: the first `a` or `area` on the event's composed path, so a
 * press inside a shadow tree (retargeted to its host) and an SVG link are found too.
 */
function pressedLink(event: Event): Element | null {
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    for (const node of path) if (isLink(node)) return node;
    let node = event.target as Partial<Element> | null;
    while (node && typeof node.getAttribute === 'function') {
        if (isLink(node as Element)) return node as Element;
        node = (node.parentElement ?? null) as Partial<Element> | null;
    }
    return null;
}

/**
 * A link's address as it is now: an SVG link's animated value first (an animation can set it with
 * no attribute at all), then its `href`, then its `xlink:href`. `''` when it has none.
 */
function linkAddress(link: Element): string {
    const animated = (link as unknown as { href?: { animVal?: unknown } }).href;
    if (animated && typeof animated === 'object' && typeof animated.animVal === 'string') {
        if (animated.animVal.trim() !== '') return animated.animVal.trim();
    }
    return (link.getAttribute('href') ?? link.getAttributeNS(XLINK, 'href') ?? '').trim();
}

/** Scrolls the mail's `#id` or `name` target into view; the page around it scrolls with it. */
function scrollToAnchor(doc: Document, href: string): void {
    let id: string;
    try {
        id = decodeURIComponent(href.slice(1));
    } catch {
        id = href.slice(1);
    }
    if (id === '') return;
    const target = doc.getElementById(id) ?? doc.getElementsByName(id)[0] ?? null;
    target?.scrollIntoView({ block: 'start' });
}

/**
 * Handles one press in the frame's document: a press on any link is always kept from the frame. An
 * in-mail anchor scrolls; an address the page would open or report is reported with its parsed
 * address, then opened by the page unless the report cancelled it; any other is dropped unreported.
 * A middle press (`auxclick`) and a modified one take the same path. Exported for the suites;
 * {@link attachMessageFrame} uses it.
 */
export function handleMessageLinkPress(event: MouseEvent, handlers: MessageFrameHandlers): void {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = pressedLink(event);
    if (link === null) return;
    const href = linkAddress(link);
    const route = messageLinkRoute(href);
    if (route === 'anchor') {
        event.preventDefault();
        scrollToAnchor(link.ownerDocument, href);
        return;
    }
    if (route === 'drop') {
        event.preventDefault();
        return;
    }
    const address = new URL(href).href;
    handlers.link({ href: address, event });
    const cancelled = event.defaultPrevented;
    event.preventDefault();
    if (cancelled || route !== 'open') return;
    const open =
        handlers.open ??
        ((target: string) => {
            if (typeof window !== 'undefined') window.open(target, '_blank', 'noopener,noreferrer');
        });
    open(address);
}

/**
 * The height the frame's content asks for, and any horizontal scrollbar: the tallest of the root's
 * box, the body's box and the body's content (`scrollHeight`), so a mail whose root and body are
 * tied to the window (`html, body { height: 100% }`) is measured by what it holds, never by a
 * window of 0. The root's own `scrollHeight` is left out on purpose: it is never less than the
 * window, so the frame could never shrink to a shorter content.
 */
export function measureMessageFrame(doc: Document): number {
    const root = doc.documentElement;
    const view = doc.defaultView;
    const scrollbar = view ? Math.max(0, view.innerHeight - root.clientHeight) : 0;
    const heights = [root.getBoundingClientRect().height];
    if (doc.body) heights.push(doc.body.getBoundingClientRect().height, doc.body.scrollHeight);
    return Math.ceil(Math.max(...heights) + scrollbar);
}

/**
 * How soon after the frame's own growth a measurement counts as its echo, in ms. A mail sized to
 * its window answers the page's resize within a frame or two; a picture that loads takes longer.
 */
const ECHO_WINDOW_MS = 250;

/**
 * Attaches the page to a frame whose document has loaded: link presses are caught in the capture
 * phase, and the content is measured now and whenever it resizes (a `ResizeObserver` of the page's
 * on the frame's root, where the page has one), starting the loop guard from `initialHeight`. A
 * growth measured within a moment of the last growth the page reported counts as its echo
 * ({@link nextFrameHeight}); once the guard stops, the frame scrolls on its own until its width
 * changes. The width is the frame element's, read on the page's side, so the scrollbar a stopped
 * frame lets in cannot read as a new width and start the guard again. Returns the function that
 * detaches all of it. A frame whose document cannot be read (not loaded, not same-origin) attaches
 * nothing. Call it on every `load`, after
 * {@link messageFrameNavigated} and {@link messageFrameTampered}.
 */
export function attachMessageFrame(
    frame: HTMLIFrameElement,
    handlers: MessageFrameHandlers,
    initialHeight = 0,
): () => void {
    const doc = frame.contentDocument;
    if (doc === null) return () => {};
    const onPress = (event: Event) => handleMessageLinkPress(event as MouseEvent, handlers);
    doc.addEventListener('click', onPress, true);
    doc.addEventListener('auxclick', onPress, true);

    const root = doc.documentElement;
    const now = () => (typeof performance === 'undefined' ? Date.now() : performance.now());
    let state: FrameHeightState = {
        height: initialHeight,
        run: 0,
        width: frame.clientWidth,
        stopped: false,
    };
    let grewAt = -Infinity;
    const measure = () => {
        const wasStopped = state.stopped;
        const next = nextFrameHeight(state, measureMessageFrame(doc), {
            width: frame.clientWidth,
            own: now() - grewAt <= ECHO_WINDOW_MS,
        });
        if (next.height > state.height && !next.stopped) grewAt = now();
        state = next.state;
        if (next.stopped !== wasStopped) root.style.overflowY = next.stopped ? 'auto' : '';
        handlers.height(next.height, next.stopped);
    };
    measure();
    const Observer = typeof ResizeObserver === 'undefined' ? undefined : ResizeObserver;
    const observer = Observer ? new Observer(() => measure()) : null;
    observer?.observe(root);
    // A new width of the frame itself, which a root of a fixed width would not report.
    const widths = Observer
        ? new Observer(() => {
              if (frame.clientWidth !== state.width) measure();
          })
        : null;
    widths?.observe(frame);

    return () => {
        doc.removeEventListener('click', onPress, true);
        doc.removeEventListener('auxclick', onPress, true);
        observer?.disconnect();
        widths?.disconnect();
    };
}

/** What the pass never leaves in a mail, and the frame's document must therefore never hold. */
const NEVER_IN_THE_FRAME =
    'script, template, iframe, frame, frameset, object, embed, applet, portal, base, link';

/**
 * Whether a frame's written document, once loaded, holds anything the pass removed or the frame
 * refuses: a `<script>`, a `<template>`, a nested document, a `<base>`, a `<link>`, a `<meta>` past
 * the policy and the referrer rule, an element with a shadow root, or an `on…` attribute. The frame
 * parses the document again after the pass, and a parser that reads it differently could make one
 * appear; the caller then writes an empty document instead. A frame it cannot read is tampered.
 */
export function messageFrameTampered(frame: HTMLIFrameElement): boolean {
    let doc: Document | null = null;
    try {
        doc = frame.contentDocument;
    } catch {
        return true;
    }
    if (doc === null) return true;
    const policy = doc.head?.firstElementChild;
    if (policy?.getAttribute('http-equiv')?.toLowerCase() !== 'content-security-policy') {
        return true;
    }
    if (doc.querySelector(NEVER_IN_THE_FRAME) !== null) return true;
    const head = Array.from(doc.head.children).slice(0, 2);
    for (const meta of Array.from(doc.querySelectorAll('meta'))) {
        if (!head.includes(meta)) return true;
    }
    for (const element of Array.from(doc.querySelectorAll('*'))) {
        if (element.shadowRoot) return true;
        for (const attribute of Array.from(element.attributes)) {
            if (attribute.name.toLowerCase().startsWith('on')) return true;
        }
    }
    return false;
}

/**
 * Whether a frame that just loaded holds something other than its written document: a navigation
 * the pass should have made impossible. The written document is known by its base style
 * (`style[data-brix-base]`, which the mail cannot reach from the page); a document the page cannot
 * read at all is a navigation too. The caller then writes the document again. A frame with no
 * `srcdoc` yet is not a navigation.
 */
export function messageFrameNavigated(frame: HTMLIFrameElement): boolean {
    if (!frame.hasAttribute('srcdoc')) return false;
    let doc: Document | null = null;
    try {
        doc = frame.contentDocument;
    } catch {
        return true;
    }
    return doc?.querySelector('head > style[data-brix-base]') == null;
}

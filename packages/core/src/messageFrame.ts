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
     * A link in the mail was pressed. Called before anything is done with it; the caller cancels
     * it with `event.preventDefault()`, and the frame never follows it either way.
     */
    link: (detail: { href: string; event: MouseEvent }) => void;
    /** The frame's content has a new height, in px. `stopped`: the loop guard let it scroll. */
    height: (height: number, stopped: boolean) => void;
    /** Opens an address in a new tab. Defaults to `window.open(href, '_blank', 'noopener,noreferrer')`. */
    open?: (href: string) => void;
}

/** The anchor a press landed in, if any. */
function pressedLink(event: Event): HTMLAnchorElement | HTMLAreaElement | null {
    const target = event.target as { closest?: (selector: string) => Element | null } | null;
    const found =
        typeof target?.closest === 'function' ? target.closest('a[href], area[href]') : null;
    return (found as HTMLAnchorElement | HTMLAreaElement | null) ?? null;
}

/** Scrolls the mail's `#id` or `name` target into view; the page around it scrolls with it. */
function scrollToAnchor(doc: Document, href: string): void {
    const id = decodeURIComponent(href.trim().slice(1));
    if (id === '') return;
    const target = doc.getElementById(id) ?? doc.getElementsByName(id)[0] ?? null;
    target?.scrollIntoView({ block: 'start' });
}

/**
 * Handles one press in the frame's document: a press on a link is reported, then always kept from
 * the frame, then opened by the page unless the report cancelled it. A middle press (`auxclick`)
 * and a modified one take the same path. Exported for the suites; {@link attachMessageFrame} uses it.
 */
export function handleMessageLinkPress(event: MouseEvent, handlers: MessageFrameHandlers): void {
    if (event.type === 'auxclick' && event.button !== 1) return;
    const link = pressedLink(event);
    if (link === null) return;
    const href = (link.getAttribute('href') ?? '').trim();
    const route = messageLinkRoute(href);
    if (route === 'anchor') {
        event.preventDefault();
        scrollToAnchor(link.ownerDocument, href);
        return;
    }
    handlers.link({ href, event });
    const cancelled = event.defaultPrevented;
    event.preventDefault();
    if (cancelled || route !== 'open') return;
    const open =
        handlers.open ??
        ((address: string) => {
            if (typeof window !== 'undefined')
                window.open(address, '_blank', 'noopener,noreferrer');
        });
    open(href);
}

/** The height the frame's content asks for: its root's box and any horizontal scrollbar. */
export function measureMessageFrame(doc: Document): number {
    const root = doc.documentElement;
    const view = doc.defaultView;
    const scrollbar = view ? Math.max(0, view.innerHeight - root.clientHeight) : 0;
    return Math.ceil(root.getBoundingClientRect().height + scrollbar);
}

/**
 * Attaches the page to a frame whose document has loaded: link presses are caught in the capture
 * phase, and the content is measured now and whenever it resizes (a `ResizeObserver` of the page's
 * on the frame's root, where the page has one), starting the loop guard from `initialHeight`.
 * Returns the function that detaches all of it. A frame whose document cannot be read (not loaded,
 * not same-origin) attaches nothing. Call it on every `load`, after {@link messageFrameNavigated}.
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

    let state: FrameHeightState = { height: initialHeight, step: 0, run: 0 };
    let observer: ResizeObserver | null = null;
    const measure = () => {
        const next = nextFrameHeight(state, measureMessageFrame(doc));
        state = next.state;
        if (next.stopped) {
            observer?.disconnect();
            observer = null;
            doc.documentElement.style.overflowY = 'auto';
        }
        handlers.height(next.height, next.stopped);
    };
    measure();
    const Observer = typeof ResizeObserver === 'undefined' ? undefined : ResizeObserver;
    if (Observer && doc.documentElement.style.overflowY !== 'auto') {
        observer = new Observer(() => measure());
        observer.observe(doc.documentElement);
    }

    return () => {
        doc.removeEventListener('click', onPress, true);
        doc.removeEventListener('auxclick', onPress, true);
        observer?.disconnect();
        observer = null;
    };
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

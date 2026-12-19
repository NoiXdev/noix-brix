import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    attachMessageFrame,
    handleMessageLinkPress,
    measureMessageFrame,
    messageFrameNavigated,
    messageFrameTampered,
    messageLinkRoute,
} from './messageFrame';

describe('messageLinkRoute', () => {
    it('opens http and https, reports mailto, scrolls an anchor and drops the rest', () => {
        expect(messageLinkRoute('https://parts.example/track')).toBe('open');
        expect(messageLinkRoute(' http://parts.example ')).toBe('open');
        expect(messageLinkRoute('mailto:orders@parts.example')).toBe('mail');
        expect(messageLinkRoute('#order')).toBe('anchor');
        expect(messageLinkRoute('/account')).toBe('drop');
        expect(messageLinkRoute('javascript:alert(1)')).toBe('drop');
        expect(messageLinkRoute('data:text/html,x')).toBe('drop');
    });
});

/** A jsdom frame's own document, filled by hand: jsdom loads no `srcdoc`. */
function frameWith(html: string): HTMLIFrameElement {
    const frame = document.createElement('iframe');
    document.body.appendChild(frame);
    frame.contentDocument!.body.innerHTML = html;
    return frame;
}

function press(target: Element, init: MouseEventInit & { type?: string } = {}): MouseEvent {
    const event = new MouseEvent(init.type ?? 'click', {
        bubbles: true,
        cancelable: true,
        ...init,
    });
    target.dispatchEvent(event);
    return event;
}

describe('attachMessageFrame', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    it('reports a link, keeps it from the frame and opens it with the page', () => {
        const frame = frameWith('<a href="https://parts.example/track"><b>Track</b></a>');
        const link = vi.fn();
        const open = vi.fn();
        const detach = attachMessageFrame(frame, { link, height: () => {}, open });
        const event = press(frame.contentDocument!.querySelector('b')!);
        expect(link).toHaveBeenCalledWith({ href: 'https://parts.example/track', event });
        expect(event.defaultPrevented).toBe(true);
        expect(open).toHaveBeenCalledWith('https://parts.example/track');
        detach();
        press(frame.contentDocument!.querySelector('b')!);
        expect(link).toHaveBeenCalledTimes(1);
    });

    it('opens nothing when the caller cancels the press', () => {
        const frame = frameWith('<a href="https://parts.example/track">Track</a>');
        const open = vi.fn();
        attachMessageFrame(frame, {
            link: ({ event }) => event.preventDefault(),
            height: () => {},
            open,
        });
        expect(press(frame.contentDocument!.querySelector('a')!).defaultPrevented).toBe(true);
        expect(open).not.toHaveBeenCalled();
    });

    it('reports mailto without opening it, and drops a relative address unreported', () => {
        const frame = frameWith(
            '<a href="mailto:orders@parts.example">Mail</a><a href="/x">Rel</a>',
        );
        const link = vi.fn();
        const open = vi.fn();
        attachMessageFrame(frame, { link, height: () => {}, open });
        const [mail, relative] = Array.from(frame.contentDocument!.querySelectorAll('a'));
        press(mail!);
        expect(press(relative!).defaultPrevented).toBe(true);
        expect(link).toHaveBeenCalledTimes(1);
        expect(link.mock.calls[0]![0].href).toBe('mailto:orders@parts.example');
        expect(open).not.toHaveBeenCalled();
    });

    it('takes a middle press the same way, and ignores another button', () => {
        const frame = frameWith('<a href="https://parts.example">P</a>');
        const open = vi.fn();
        attachMessageFrame(frame, { link: () => {}, height: () => {}, open });
        const anchor = frame.contentDocument!.querySelector('a')!;
        press(anchor, { type: 'auxclick', button: 1 });
        press(anchor, { type: 'auxclick', button: 2 });
        expect(open).toHaveBeenCalledTimes(1);
    });

    it('scrolls to an in-mail anchor without reporting it', () => {
        const frame = frameWith('<a href="#parts">Parts</a><h2 id="parts">Parts</h2>');
        const target = frame.contentDocument!.getElementById('parts')!;
        const scroll = vi.fn();
        target.scrollIntoView = scroll;
        const link = vi.fn();
        attachMessageFrame(frame, { link, height: () => {} });
        expect(press(frame.contentDocument!.querySelector('a')!).defaultPrevented).toBe(true);
        expect(scroll).toHaveBeenCalled();
        expect(link).not.toHaveBeenCalled();
    });

    it('ignores a press that is not on a link', () => {
        const frame = frameWith('<p>Text</p>');
        const link = vi.fn();
        attachMessageFrame(frame, { link, height: () => {} });
        expect(press(frame.contentDocument!.querySelector('p')!).defaultPrevented).toBe(false);
        expect(link).not.toHaveBeenCalled();
    });

    it('measures the content once on attaching', () => {
        const frame = frameWith('<p>Text</p>');
        const height = vi.fn();
        attachMessageFrame(frame, { link: () => {}, height });
        expect(height).toHaveBeenCalledWith(expect.any(Number), false);
    });

    it('handles a press directly, for a caller with its own listener', () => {
        const frame = frameWith('<a href="https://parts.example">P</a>');
        const open = vi.fn();
        const event = new MouseEvent('click', { cancelable: true });
        Object.defineProperty(event, 'target', {
            value: frame.contentDocument!.querySelector('a'),
        });
        handleMessageLinkPress(event, { link: () => {}, height: () => {}, open });
        expect(open).toHaveBeenCalledWith('https://parts.example/');
    });

    it('opens and reports the parsed address, never the attribute as written', () => {
        const frame = frameWith('<a href="  HTTPS://Parts.Example/a/../track  ">Track</a>');
        const link = vi.fn();
        const open = vi.fn();
        attachMessageFrame(frame, { link, height: () => {}, open });
        press(frame.contentDocument!.querySelector('a')!);
        expect(link.mock.calls[0]![0].href).toBe('https://parts.example/track');
        expect(open).toHaveBeenCalledWith('https://parts.example/track');
    });

    it('keeps javascript:, data: and other schemes from the frame without reporting them', () => {
        const frame = frameWith(
            '<a href="javascript:void(0)">J</a><a href="data:text/html,x">D</a><a href="ftp://x">F</a>',
        );
        const link = vi.fn();
        attachMessageFrame(frame, { link, height: () => {} });
        for (const anchor of Array.from(frame.contentDocument!.querySelectorAll('a'))) {
            expect(press(anchor).defaultPrevented).toBe(true);
        }
        expect(link).not.toHaveBeenCalled();
    });

    it('catches a link inside a shadow tree, whose press reaches the document retargeted', () => {
        const frame = frameWith('<div id="host"></div>');
        const host = frame.contentDocument!.getElementById('host')!;
        const shadow = host.attachShadow({ mode: 'open' });
        shadow.innerHTML = '<a href="/logout"><b>Go</b></a><a href="https://parts.example/">P</a>';
        const link = vi.fn();
        const open = vi.fn();
        attachMessageFrame(frame, { link, height: () => {}, open });
        const [relative, absolute] = Array.from(shadow.querySelectorAll('a'));
        expect(press(relative!.querySelector('b')!, { composed: true }).defaultPrevented).toBe(
            true,
        );
        expect(press(absolute!, { composed: true }).defaultPrevented).toBe(true);
        expect(open).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledWith('https://parts.example/');
    });

    it('catches an SVG link written with xlink:href, href, or none at all', () => {
        const frame = frameWith(
            '<svg><a xlink:href="/delete?id=1"><text>X</text></a>' +
                '<a href="https://parts.example/svg"><text>H</text></a>' +
                '<a><text>N</text></a></svg>',
        );
        const link = vi.fn();
        const open = vi.fn();
        attachMessageFrame(frame, { link, height: () => {}, open });
        const texts = Array.from(frame.contentDocument!.querySelectorAll('text'));
        for (const text of texts) expect(press(text).defaultPrevented).toBe(true);
        expect(link).toHaveBeenCalledTimes(1);
        expect(open).toHaveBeenCalledWith('https://parts.example/svg');
    });

    it("reads an SVG link's animated address at the press", () => {
        const frame = frameWith('<svg><a href="https://parts.example/a"><text>A</text></a></svg>');
        const anchor = frame.contentDocument!.querySelector('a')!;
        Object.defineProperty(anchor, 'href', {
            value: { baseVal: 'https://parts.example/a', animVal: 'https://other.example/b' },
        });
        const open = vi.fn();
        attachMessageFrame(frame, { link: () => {}, height: () => {}, open });
        press(frame.contentDocument!.querySelector('text')!);
        expect(open).toHaveBeenCalledWith('https://other.example/b');
    });

    it('survives an anchor with a broken escape', () => {
        const frame = frameWith('<a href="#%E0%A4%A">Broken</a><p id="%E0%A4%A">Target</p>');
        const target = frame.contentDocument!.querySelector('p')!;
        target.scrollIntoView = vi.fn();
        attachMessageFrame(frame, { link: () => {}, height: () => {} });
        expect(() => press(frame.contentDocument!.querySelector('a')!)).not.toThrow();
        expect(target.scrollIntoView).toHaveBeenCalled();
    });
});

describe('the height guard on a frame', () => {
    let fire: (() => void) | null = null;
    afterEach(() => {
        vi.unstubAllGlobals();
        vi.useRealTimers();
        fire = null;
        document.body.innerHTML = '';
    });

    /** A frame whose content measures `content()`, with resize observers the suite fires. */
    function sized(content: () => number) {
        const callbacks: Array<() => void> = [];
        fire = () => callbacks.forEach((callback) => callback());
        vi.stubGlobal(
            'ResizeObserver',
            class {
                constructor(callback: () => void) {
                    callbacks.push(callback);
                }
                observe() {}
                disconnect() {}
            },
        );
        const frame = frameWith('<p>Text</p>');
        const root = frame.contentDocument!.documentElement;
        root.getBoundingClientRect = () => ({ height: content() }) as DOMRect;
        // No horizontal scrollbar: the root's box is as tall as the window.
        Object.defineProperty(root, 'clientHeight', {
            get: () => frame.contentWindow!.innerHeight,
        });
        return { frame, root };
    }

    it('stops a window-sized mail whose every echo is larger, and lets it scroll', () => {
        vi.useFakeTimers();
        let viewport = 400;
        const { frame, root } = sized(() => Math.round(viewport * 1.1));
        const heights: Array<[number, boolean]> = [];
        attachMessageFrame(frame, {
            link: () => {},
            height: (next, stopped) => {
                heights.push([next, stopped]);
                viewport = next;
            },
        });
        for (let round = 0; round < 5; round += 1) {
            vi.advanceTimersByTime(16);
            fire!();
        }
        expect(heights.slice(0, 4)).toEqual([
            [440, false],
            [484, false],
            [532, false],
            [532, true],
        ]);
        expect(root.style.overflowY).toBe('auto');
    });

    it('stays stopped while the scrollbar it lets in narrows the root, and follows a new width', () => {
        vi.useFakeTimers();
        let viewport = 400;
        const { frame, root } = sized(() => Math.round(viewport * 1.1));
        let frameWidth = 600;
        Object.defineProperty(frame, 'clientWidth', { get: () => frameWidth });
        // A classic scrollbar takes 15px of the root once the frame scrolls on its own.
        Object.defineProperty(root, 'clientWidth', {
            get: () => frameWidth - (root.style.overflowY === 'auto' ? 15 : 0),
        });
        const heights: Array<[number, boolean]> = [];
        attachMessageFrame(frame, {
            link: () => {},
            height: (next, stopped) => {
                heights.push([next, stopped]);
                viewport = next;
            },
        });
        for (let round = 0; round < 12; round += 1) {
            vi.advanceTimersByTime(16);
            fire!();
        }
        expect(heights.slice(3)).toEqual(Array.from({ length: 10 }, () => [532, true]));
        frameWidth = 480;
        vi.advanceTimersByTime(1000);
        fire!();
        expect(heights.at(-1)).toEqual([585, false]);
    });

    it('stops at the ceiling a mail whose every echo comes too late to count', () => {
        vi.useFakeTimers();
        let viewport = 400;
        const { frame, root } = sized(() => viewport + 900);
        const heights: Array<[number, boolean]> = [];
        attachMessageFrame(frame, {
            link: () => {},
            height: (next, stopped) => {
                heights.push([next, stopped]);
                viewport = next;
            },
        });
        for (let round = 0; round < 40; round += 1) {
            vi.advanceTimersByTime(300);
            fire!();
        }
        expect(heights.at(-1)).toEqual([20000, true]);
        expect(Math.max(...heights.map(([height]) => height))).toBe(20000);
        expect(root.style.overflowY).toBe('auto');
    });

    it('follows pictures that load one after another, far apart', () => {
        vi.useFakeTimers();
        let content = 300;
        const { frame } = sized(() => content);
        const stops: boolean[] = [];
        attachMessageFrame(frame, { link: () => {}, height: (_, stopped) => stops.push(stopped) });
        for (let round = 0; round < 5; round += 1) {
            vi.advanceTimersByTime(1000);
            content += 120;
            fire!();
        }
        expect(stops).toEqual([false, false, false, false, false, false]);
    });
});

describe('messageFrameNavigated', () => {
    it('is false with no written document yet, and true without the base style', () => {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        expect(messageFrameNavigated(frame)).toBe(false);
        frame.setAttribute('srcdoc', '<p>x</p>');
        // jsdom loads no srcdoc: the frame still holds about:blank, which is not the document.
        expect(messageFrameNavigated(frame)).toBe(true);
        frame.contentDocument!.head.innerHTML = '<style data-brix-base></style>';
        expect(messageFrameNavigated(frame)).toBe(false);
    });
});

describe('messageFrameTampered', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    const written =
        '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'">' +
        '<meta name="referrer" content="no-referrer"><style data-brix-base></style>';

    function loaded(head: string, body: string): HTMLIFrameElement {
        const frame = document.createElement('iframe');
        document.body.appendChild(frame);
        frame.contentDocument!.head.innerHTML = head;
        frame.contentDocument!.body.innerHTML = body;
        return frame;
    }

    it('passes the written document, and one with no policy first fails', () => {
        expect(messageFrameTampered(loaded(written, '<p>Hi</p>'))).toBe(false);
        expect(messageFrameTampered(loaded('<style data-brix-base></style>', '<p>Hi</p>'))).toBe(
            true,
        );
    });

    it('fails on anything the pass removed, should the frame parse it back', () => {
        for (const body of [
            '<script>x()</script>',
            '<template><p>t</p></template>',
            '<iframe></iframe>',
            '<object></object>',
            '<embed>',
            '<link rel="prefetch" href="https://t.example/">',
            '<base href="https://t.example/">',
            '<meta http-equiv="refresh" content="0">',
            '<p onclick="x()">A</p>',
        ]) {
            expect(messageFrameTampered(loaded(written, body)), body).toBe(true);
        }
    });

    it('fails on an element that holds a shadow root', () => {
        const frame = loaded(written, '<div></div>');
        frame.contentDocument!.querySelector('div')!.attachShadow({ mode: 'open' });
        expect(messageFrameTampered(frame)).toBe(true);
    });
});

describe('measureMessageFrame', () => {
    afterEach(() => {
        document.body.innerHTML = '';
    });

    /**
     * A frame `viewport` tall whose mail is `content` tall, measured as a browser reports it: the
     * root's `scrollHeight` is never less than the window, and `tied` boxes take the window's
     * height.
     */
    function laidOut(viewport: number, content: number, tied: { root: boolean; body: boolean }) {
        const frame = frameWith('<p>Text</p>');
        const doc = frame.contentDocument!;
        const root = doc.documentElement;
        const body = doc.body;
        const rootBox = tied.root ? viewport : Math.max(content, tied.body ? viewport : 0);
        const bodyBox = tied.body ? viewport : content;
        root.getBoundingClientRect = () => ({ height: rootBox }) as DOMRect;
        body.getBoundingClientRect = () => ({ height: bodyBox }) as DOMRect;
        Object.defineProperty(root, 'scrollHeight', { get: () => Math.max(viewport, content) });
        Object.defineProperty(body, 'scrollHeight', { get: () => Math.max(bodyBox, content) });
        Object.defineProperty(root, 'clientHeight', {
            get: () => frame.contentWindow!.innerHeight,
        });
        return doc;
    }

    it('measures a mail whose root and body are tied to the window, which a frame of 0 hides', () => {
        expect(measureMessageFrame(laidOut(0, 700, { root: true, body: true }))).toBe(700);
        expect(measureMessageFrame(laidOut(0, 700, { root: true, body: false }))).toBe(700);
    });

    it('measures an ordinary mail, and lets the frame shrink to a shorter one', () => {
        expect(measureMessageFrame(laidOut(0, 640, { root: false, body: false }))).toBe(640);
        expect(measureMessageFrame(laidOut(900, 300, { root: false, body: false }))).toBe(300);
    });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import {
    attachMessageFrame,
    handleMessageLinkPress,
    messageFrameNavigated,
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

    it('reports mailto without opening it, and drops a relative address', () => {
        const frame = frameWith(
            '<a href="mailto:orders@parts.example">Mail</a><a href="/x">Rel</a>',
        );
        const link = vi.fn();
        const open = vi.fn();
        attachMessageFrame(frame, { link, height: () => {}, open });
        const [mail, relative] = Array.from(frame.contentDocument!.querySelectorAll('a'));
        press(mail!);
        expect(press(relative!).defaultPrevented).toBe(true);
        expect(link).toHaveBeenCalledTimes(2);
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
        expect(open).toHaveBeenCalledWith('https://parts.example');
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

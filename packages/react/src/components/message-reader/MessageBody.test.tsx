import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MessageBody, type MessageBodyProps } from './MessageBody';

const HTML =
    '<p>The chain still skips on the climb.</p><img src="https://spokeworks.example/chain.jpg" alt="The chain" width="320" height="200"><p><a href="https://spokeworks.example/booking">Book a slot</a></p>';

afterEach(() => {
    cleanup();
    document.documentElement.className = '';
});

function draw(props: Partial<MessageBodyProps> = {}) {
    return render(<MessageBody html={HTML} subject="Gravel bike" {...props} />).container
        .firstElementChild as HTMLElement;
}

const frameOf = (body: HTMLElement) =>
    body.querySelector<HTMLIFrameElement>('[data-slot="message-body-frame"]')!;

/** Draws the body and hands back a way to draw it again with other props. */
function mountBody(props: Partial<MessageBodyProps> = {}) {
    const view = render(<MessageBody html={HTML} subject="Gravel bike" {...props} />);
    return {
        body: view.container.firstElementChild as HTMLElement,
        redraw: (next: Partial<MessageBodyProps>) =>
            view.rerender(<MessageBody html={HTML} subject="Gravel bike" {...next} />),
    };
}

/** Loads a document into the frame by hand, as a browser would from `srcdoc` (jsdom does not). */
function load(frame: HTMLIFrameElement, html = frame.getAttribute('srcdoc')!) {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const doc = frame.contentDocument!;
    doc.head.innerHTML = parsed.head.innerHTML;
    doc.body.innerHTML = parsed.body.innerHTML;
    act(() => {
        fireEvent.load(frame);
    });
}

/** A page the frame navigated to: no written head at all. */
const FOREIGN = '<html><body><p>Signed out</p></body></html>';

describe('MessageBody', () => {
    it('sandboxes the frame with allow-same-origin alone, whatever the caller passes', () => {
        const body = draw({ ...({ sandbox: 'allow-scripts allow-same-origin' } as object) });
        const frame = frameOf(body);
        expect(frame.getAttribute('sandbox')).toBe('allow-same-origin');
        expect(frame.getAttribute('title')).toBe('Message: Gravel bike');
        expect(body.hasAttribute('sandbox')).toBe(true);
    });

    it('writes a document with the policy first, and no remote picture address while blocked', () => {
        const onBlocked = vi.fn();
        const body = draw({ onBlocked });
        const doc = frameOf(body).getAttribute('srcdoc')!;
        expect(doc.indexOf('Content-Security-Policy')).toBeLessThan(doc.indexOf('<style'));
        expect(doc).toContain('img-src data: blob:;');
        expect(doc).not.toContain('chain.jpg');
        expect(doc).toContain('data-brix-blocked');
        expect(onBlocked).toHaveBeenCalledWith(1);
    });

    it('offers the blocked pictures in a neutral banner and calls onShowRemote', () => {
        const onShowRemote = vi.fn();
        const body = draw({ allowAlways: true, onShowRemote });
        const banner = body.querySelector('[data-slot="message-body-banner"]')!;
        expect(banner.textContent).toContain('Images on another server: 1');
        fireEvent.click(banner.querySelector('[data-remote="show"]')!);
        fireEvent.click(banner.querySelector('[data-remote="always"]')!);
        expect(onShowRemote.mock.calls).toEqual([[{ always: false }], [{ always: true }]]);
    });

    it('draws no banner once remote content is on, and moves focus to the body', () => {
        function Host() {
            const [remote, setRemote] = useState(false);
            return (
                <MessageBody
                    html={HTML}
                    remoteContent={remote}
                    onShowRemote={() => setRemote(true)}
                />
            );
        }
        const body = render(<Host />).container.firstElementChild as HTMLElement;
        expect(body.querySelector('[data-remote="always"]')).toBeNull();
        fireEvent.click(body.querySelector('[data-remote="show"]')!);
        expect(body.querySelector('[data-slot="message-body-banner"]')).toBeNull();
        const doc = frameOf(body).getAttribute('srcdoc')!;
        expect(doc).toContain('chain.jpg');
        expect(doc).toContain('img-src data: blob: https:;');
        expect(document.activeElement).toBe(body);
        expect(body.querySelector('[role="status"]')!.textContent).toBe('Images shown');
    });

    it('draws the plain text when there is no HTML, and one line when there is neither', () => {
        const body = draw({ html: null, text: 'Ready on Thursday <b>after 3</b>.' });
        expect(frameOf(body).getAttribute('srcdoc')).toContain('&lt;b&gt;after 3&lt;/b&gt;');
        cleanup();
        const empty = draw({ html: null, text: null });
        expect(empty.querySelector('iframe')).toBeNull();
        expect(empty.textContent).toContain('This message has no content.');
    });

    it('stands four skeleton lines in for the frame until it is measured, and while loading', () => {
        const body = draw({ loading: true });
        expect(body.querySelector('[data-slot="message-body-banner"]')).toBeNull();
        expect(body.querySelectorAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
        expect(frameOf(body).classList.contains('invisible')).toBe(true);
    });

    it('routes a link press through onLink, and opens it unless the caller cancels', () => {
        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        const onLink = vi.fn();
        const body = draw({ onLink });
        const frame = frameOf(body);
        load(frame);
        const doc = frame.contentDocument!;
        doc.querySelector('a')!.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true }),
        );
        expect(onLink.mock.calls[0]?.[0]).toMatchObject({
            href: 'https://spokeworks.example/booking',
        });
        expect(open).toHaveBeenCalledWith(
            'https://spokeworks.example/booking',
            '_blank',
            'noopener,noreferrer',
        );
        open.mockRestore();
    });

    it('undoes every navigation, and writes the empty document when a rewrite is moved too', () => {
        const body = draw();
        const frame = frameOf(body);
        const written = frame.getAttribute('srcdoc')!;
        load(frame);
        const set = vi.spyOn(frame, 'setAttribute');
        load(frame, FOREIGN);
        expect(set).toHaveBeenLastCalledWith('srcdoc', written);
        load(frame, written);
        load(frame, FOREIGN);
        expect(set).toHaveBeenCalledTimes(2);
        expect(set).toHaveBeenLastCalledWith('srcdoc', written);
        load(frame, FOREIGN);
        expect(set).toHaveBeenCalledTimes(3);
        const empty = set.mock.calls[2]![1] as string;
        expect(empty).toContain('data-brix-base');
        expect(empty).toContain('<div data-brix-text></div>');
    });

    it('writes the empty document with a status when the loaded one holds what the pass removed', () => {
        const { body, redraw } = mountBody();
        const frame = frameOf(body);
        const html = frame
            .getAttribute('srcdoc')!
            .replace('</body>', '<script>x()</script></body>');
        load(frame);
        const set = vi.spyOn(frame, 'setAttribute');
        load(frame, html);
        expect(set.mock.calls[0]![1]).toContain('<div data-brix-text></div>');
        const status = body.querySelector('[role="status"]')!;
        expect(status.textContent).toBe('This message could not be shown safely.');
        redraw({ html: '<p>Next</p>' });
        expect(status.textContent).toBe('');
    });

    it('writes a re-theme into the document a later rewrite uses', async () => {
        const body = draw({ html: '<p>Plain</p>' });
        const frame = frameOf(body);
        load(frame);
        const base = () => frame.contentDocument!.querySelector('style[data-brix-base]')!;
        expect(base().textContent).toContain('color-scheme:light');
        await act(async () => {
            document.documentElement.classList.add('dark');
            await Promise.resolve();
        });
        expect(base().textContent).toContain('color-scheme:dark');
        expect(frame.style.colorScheme).toBe('dark');
        load(frame);
        const set = vi.spyOn(frame, 'setAttribute');
        load(frame, FOREIGN);
        expect(set.mock.calls[0]![1]).toContain('color-scheme:dark');
    });

    it('puts a coloured mail on a white paper on a dark page with no readable light rule', () => {
        document.documentElement.classList.add('dark');
        const body = draw({ html: '<p style="color:#222">Order 1042 is ready.</p>' });
        const frame = frameOf(body);
        expect(frame.getAttribute('data-scheme')).toBe('paper');
        const doc = frame.getAttribute('srcdoc')!;
        expect(doc).toContain('color-scheme:light');
        expect(doc).toContain('--brix-background:#ffffff');
        expect(doc).toContain('--brix-foreground:#1a1a1a');
    });

    it("shows only pictures of another origin, never the page's own", () => {
        const onBlocked = vi.fn();
        const body = draw({
            html: '<img src="/api/mark-read?id=1"><img src="https://parts.example/a.png">',
            remoteContent: true,
            onBlocked,
        });
        const doc = frameOf(body).getAttribute('srcdoc')!;
        expect(doc).not.toContain('mark-read');
        expect(doc).toContain('https://parts.example/a.png');
        expect(onBlocked).toHaveBeenCalledWith(1);
    });

    it('writes nothing again for inline pictures with the same entries, in any order', () => {
        const onBlocked = vi.fn();
        const { redraw } = mountBody({
            onBlocked,
            inlineImages: { a: 'blob:https://app.example/1', b: 'blob:https://app.example/2' },
        });
        redraw({
            onBlocked,
            inlineImages: { b: 'blob:https://app.example/2', a: 'blob:https://app.example/1' },
        });
        expect(onBlocked).toHaveBeenCalledTimes(1);
        redraw({ onBlocked, inlineImages: { a: 'blob:https://app.example/3' } });
        expect(onBlocked).toHaveBeenCalledTimes(2);
    });

    it('forgets a press on Show them once the mail changes', () => {
        const { body, redraw } = mountBody();
        fireEvent.click(body.querySelector('[data-remote="show"]')!);
        redraw({ html: '<p>Another message</p>' });
        redraw({ html: '<p>Another message</p>', remoteContent: true });
        expect(document.activeElement).not.toBe(body);
        expect(body.querySelector('[role="status"]')!.textContent).toBe('');
    });

    it('takes the frame name from title, and hands other props and className to the root', () => {
        const body = draw({ title: 'Repair note', id: 'reader-body', className: 'mt-2' });
        expect(frameOf(body).getAttribute('title')).toBe('Repair note');
        expect(body.id).toBe('reader-body');
        expect(body.classList.contains('mt-2')).toBe(true);
        expect(frameOf(body).getAttribute('id')).toBeNull();
    });
});

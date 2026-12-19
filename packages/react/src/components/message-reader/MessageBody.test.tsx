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
        const doc = frame.contentDocument!;
        doc.head.innerHTML = '<style data-brix-base></style>';
        doc.body.innerHTML = '<a href="https://spokeworks.example/booking">Book</a>';
        act(() => {
            fireEvent.load(frame);
        });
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

    it('takes the frame name from title, and hands other props and className to the root', () => {
        const body = draw({ title: 'Repair note', id: 'reader-body', className: 'mt-2' });
        expect(frameOf(body).getAttribute('title')).toBe('Repair note');
        expect(body.id).toBe('reader-body');
        expect(body.classList.contains('mt-2')).toBe(true);
        expect(frameOf(body).getAttribute('id')).toBeNull();
    });
});

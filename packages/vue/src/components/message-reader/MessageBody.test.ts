import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSSRApp, h } from 'vue';
import { renderToString } from 'vue/server-renderer';
import MessageBody from './MessageBody.vue';

const HTML =
    '<p>The chain still skips on the climb.</p><img src="https://spokeworks.example/chain.jpg" alt="The chain" width="320" height="200"><p><a href="https://spokeworks.example/booking">Book a slot</a></p>';

let wrapper: VueWrapper | undefined;
afterEach(() => {
    wrapper?.unmount();
    wrapper = undefined;
    document.body.innerHTML = '';
    document.documentElement.className = '';
});

async function render(props: Record<string, unknown> = {}) {
    wrapper = mount(MessageBody, {
        props: { html: HTML, subject: 'Gravel bike', ...props },
        attachTo: document.body,
    });
    await flushPromises();
    return wrapper;
}

const frameOf = (body: VueWrapper) =>
    body.get('[data-slot="message-body-frame"]').element as HTMLIFrameElement;

describe('MessageBody', () => {
    it('sandboxes the frame with allow-same-origin alone, whatever the caller passes', async () => {
        const body = await render({
            sandbox: 'allow-scripts allow-same-origin',
            srcdoc: '<p>x</p>',
        });
        const frame = frameOf(body);
        expect(frame.getAttribute('sandbox')).toBe('allow-same-origin');
        expect(frame.getAttribute('srcdoc')).not.toBe('<p>x</p>');
        expect(frame.getAttribute('title')).toBe('Message: Gravel bike');
    });

    it('writes a document with the policy first, and no remote picture address while blocked', async () => {
        const body = await render();
        const doc = frameOf(body).getAttribute('srcdoc')!;
        expect(doc.indexOf('Content-Security-Policy')).toBeLessThan(doc.indexOf('<style'));
        expect(doc).toContain('img-src data: blob:;');
        expect(doc).not.toContain('chain.jpg');
        expect(doc).toContain('data-brix-blocked');
        expect(body.emitted('blocked')).toEqual([[1]]);
    });

    it('offers the blocked pictures in a neutral banner and emits show-remote', async () => {
        const body = await render({ allowAlways: true });
        const banner = body.get('[data-slot="message-body-banner"]');
        expect(banner.text()).toContain('Images on another server: 1');
        await banner.get('[data-remote="show"]').trigger('click');
        await banner.get('[data-remote="always"]').trigger('click');
        expect(body.emitted('show-remote')).toEqual([[{ always: false }], [{ always: true }]]);
    });

    it('draws no "Always" without allowAlways and no banner once remote content is on', async () => {
        const body = await render();
        expect(body.find('[data-remote="always"]').exists()).toBe(false);
        await body.get('[data-remote="show"]').trigger('click');
        await body.setProps({ remoteContent: true });
        await flushPromises();
        expect(body.find('[data-slot="message-body-banner"]').exists()).toBe(false);
        const doc = frameOf(body).getAttribute('srcdoc')!;
        expect(doc).toContain('chain.jpg');
        expect(doc).toContain('img-src data: blob: https:;');
        expect(document.activeElement).toBe(body.element);
        expect(body.get('[role="status"]').text()).toBe('Images shown');
    });

    it('draws the plain text when there is no HTML, and one line when there is neither', async () => {
        const body = await render({ html: null, text: 'Ready on Thursday <b>after 3</b>.' });
        expect(frameOf(body).getAttribute('srcdoc')).toContain('&lt;b&gt;after 3&lt;/b&gt;');
        wrapper!.unmount();
        const empty = await render({ html: null, text: null });
        expect(empty.find('iframe').exists()).toBe(false);
        expect(empty.text()).toContain('This message has no content.');
    });

    it('stands four skeleton lines in for the frame until it is measured, and while loading', async () => {
        const body = await render({ loading: true });
        expect(body.find('[data-slot="message-body-banner"]').exists()).toBe(false);
        expect(body.findAll('[data-slot="skeleton"]').length).toBeGreaterThan(0);
        expect(frameOf(body).classList.contains('invisible')).toBe(true);
    });

    it('routes a link press through link, and opens it unless the caller cancels', async () => {
        const open = vi.spyOn(window, 'open').mockReturnValue(null);
        const body = await render();
        const frame = frameOf(body);
        const doc = frame.contentDocument!;
        doc.head.innerHTML = '<style data-brix-base></style>';
        doc.body.innerHTML = '<a href="https://spokeworks.example/booking">Book</a>';
        frame.dispatchEvent(new Event('load'));
        await flushPromises();
        doc.querySelector('a')!.dispatchEvent(
            new MouseEvent('click', { bubbles: true, cancelable: true }),
        );
        expect(body.emitted('link')?.[0]?.[0]).toMatchObject({
            href: 'https://spokeworks.example/booking',
        });
        expect(open).toHaveBeenCalledWith(
            'https://spokeworks.example/booking',
            '_blank',
            'noopener,noreferrer',
        );
        open.mockRestore();
    });

    it('takes the frame name from title, and hands attributes and class to the root', async () => {
        const body = await render({ title: 'Repair note', id: 'reader-body', class: 'mt-2' });
        expect(frameOf(body).getAttribute('title')).toBe('Repair note');
        expect(body.attributes('id')).toBe('reader-body');
        expect(body.classes()).toContain('mt-2');
        expect(frameOf(body).getAttribute('id')).toBeNull();
    });
});

describe('MessageBody under a server', () => {
    it('renders the frame with no document and hydrates without a warning', async () => {
        const Probe = { render: () => h(MessageBody, { html: HTML, subject: 'Gravel bike' }) };
        const html = await renderToString(createSSRApp(Probe));
        expect(html).toContain('data-slot="message-body-frame"');
        expect(html).not.toContain('srcdoc');
        const warn = vi.spyOn(console, 'warn');
        const error = vi.spyOn(console, 'error');
        const host = document.createElement('div');
        host.innerHTML = html;
        document.body.append(host);
        const app = createSSRApp(Probe);
        app.config.warnHandler = (message) => console.warn(message);
        app.mount(host);
        await flushPromises();
        expect(warn).not.toHaveBeenCalled();
        expect(error).not.toHaveBeenCalled();
        app.unmount();
    });
});

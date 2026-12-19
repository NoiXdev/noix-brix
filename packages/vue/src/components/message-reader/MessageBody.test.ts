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

/** Loads a document into the frame by hand, as a browser would from `srcdoc` (jsdom does not). */
async function load(frame: HTMLIFrameElement, html = frame.getAttribute('srcdoc')!) {
    const parsed = new DOMParser().parseFromString(html, 'text/html');
    const doc = frame.contentDocument!;
    doc.head.innerHTML = parsed.head.innerHTML;
    doc.body.innerHTML = parsed.body.innerHTML;
    frame.dispatchEvent(new Event('load'));
    await flushPromises();
}

/** A page the frame navigated to: no written head at all. */
const FOREIGN = '<html><body><p>Signed out</p></body></html>';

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
        await load(frame);
        const doc = frame.contentDocument!;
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

    it('undoes every navigation, and writes the empty document when a rewrite is moved too', async () => {
        const body = await render();
        const frame = frameOf(body);
        const written = frame.getAttribute('srcdoc')!;
        await load(frame);
        const set = vi.spyOn(frame, 'setAttribute');
        await load(frame, FOREIGN);
        expect(set).toHaveBeenLastCalledWith('srcdoc', written);
        await load(frame);
        await load(frame, FOREIGN);
        expect(set).toHaveBeenCalledTimes(2);
        expect(set).toHaveBeenLastCalledWith('srcdoc', written);
        await load(frame, FOREIGN);
        expect(set).toHaveBeenCalledTimes(3);
        const empty = set.mock.calls[2]![1] as string;
        expect(empty).toContain('data-brix-base');
        expect(empty).toContain('<div data-brix-text></div>');
    });

    it('writes the empty document with a status when the loaded one holds what the pass removed', async () => {
        const body = await render();
        const frame = frameOf(body);
        const html = frame
            .getAttribute('srcdoc')!
            .replace('</body>', '<script>x()</script></body>');
        await load(frame);
        const set = vi.spyOn(frame, 'setAttribute');
        await load(frame, html);
        expect(set.mock.calls[0]![1]).toContain('<div data-brix-text></div>');
        expect(body.get('[role="status"]').text()).toBe('This message could not be shown safely.');
        await body.setProps({ html: '<p>Next</p>' });
        await flushPromises();
        expect(body.get('[role="status"]').text()).toBe('');
    });

    it('writes a re-theme into the document a later rewrite uses', async () => {
        const body = await render({ html: '<p>Plain</p>' });
        const frame = frameOf(body);
        await load(frame);
        expect(
            frame.contentDocument!.querySelector('style[data-brix-base]')!.textContent,
        ).toContain('color-scheme:light');
        document.documentElement.classList.add('dark');
        await flushPromises();
        expect(
            frame.contentDocument!.querySelector('style[data-brix-base]')!.textContent,
        ).toContain('color-scheme:dark');
        expect(frame.style.colorScheme).toBe('dark');
        await load(frame);
        const set = vi.spyOn(frame, 'setAttribute');
        await load(frame, FOREIGN);
        expect(set.mock.calls[0]![1]).toContain('color-scheme:dark');
    });

    it('puts a coloured mail on a white paper on a dark page with no readable light rule', async () => {
        document.documentElement.classList.add('dark');
        const body = await render({ html: '<p style="color:#222">Order 1042 is ready.</p>' });
        const frame = frameOf(body);
        expect(frame.getAttribute('data-scheme')).toBe('paper');
        const doc = frame.getAttribute('srcdoc')!;
        expect(doc).toContain('color-scheme:light');
        expect(doc).toContain('--brix-background:#ffffff');
        expect(doc).toContain('--brix-foreground:#1a1a1a');
    });

    it("shows only pictures of another origin, never the page's own", async () => {
        const body = await render({
            html: '<img src="/api/mark-read?id=1"><img src="https://parts.example/a.png">',
            remoteContent: true,
        });
        const doc = frameOf(body).getAttribute('srcdoc')!;
        expect(doc).not.toContain('mark-read');
        expect(doc).toContain('https://parts.example/a.png');
        expect(body.emitted('blocked')).toEqual([[1]]);
    });

    it('writes nothing again for inline pictures with the same entries', async () => {
        const body = await render({ inlineImages: { a: 'blob:https://app.example/1' } });
        await body.setProps({ inlineImages: { a: 'blob:https://app.example/1' } });
        await flushPromises();
        expect(body.emitted('blocked')).toHaveLength(1);
        await body.setProps({ inlineImages: { a: 'blob:https://app.example/2' } });
        await flushPromises();
        expect(body.emitted('blocked')).toHaveLength(2);
    });

    it('forgets a press on Show them once the mail changes', async () => {
        const body = await render();
        await body.get('[data-remote="show"]').trigger('click');
        await body.setProps({ html: '<p>Another message</p>' });
        await flushPromises();
        await body.setProps({ remoteContent: true });
        await flushPromises();
        expect(document.activeElement).not.toBe(body.element);
        expect(body.get('[role="status"]').text()).toBe('');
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

import { claimedDrop } from '@noix-dev/brix-core';
import { type Editor, Extension, Node } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RichEditor from './RichEditor.vue';
import type { RichEditorUpload } from './presets';

/** The upload preset, through the editor that draws its block. The real libraries throughout. */

const mounted: VueWrapper[] = [];

beforeEach(() => {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    return () => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    };
});

afterEach(() => {
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((yes, no) => {
        resolve = yes;
        reject = no;
    });
    return { promise, resolve, reject };
}

async function mountEditor(upload: RichEditorUpload, props: Record<string, unknown> = {}) {
    const wrapper = mount(RichEditor, {
        props: { modelValue: '<p>The crack runs along the flange:</p>', upload, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
        await settle();
    }
    return wrapper;
}

const editorOf = (wrapper: VueWrapper): Editor =>
    (wrapper.vm as unknown as { editor: Editor }).editor;

/** A paste that carries files, through the library's own paste path. */
async function paste(editor: Editor, ...files: File[]) {
    editor.commands.focus('end');
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', {
        value: { files, types: ['Files'], getData: () => '', items: [] },
    });
    editor.view.dom.dispatchEvent(event);
    await flushPromises();
    await settle();
}

const PHOTO = () => new File(['x'], 'rear-hub-crack.jpg', { type: 'image/jpeg' });
const block = () => document.querySelector<HTMLElement>('[data-slot="rich-editor-upload"]');

describe('the upload in the text', () => {
    it('draws a running block with the name, the figure and the bar once a fraction arrives', async () => {
        const answer = deferred<{ src: string }>();
        const upload = vi.fn<RichEditorUpload>((_file, { progress }) => {
            queueMicrotask(() => progress(0.42));
            return answer.promise;
        });
        const wrapper = await mountEditor(upload);
        await paste(editorOf(wrapper), PHOTO());

        expect(upload).toHaveBeenCalledTimes(1);
        expect(block()?.getAttribute('role')).toBe('group');
        expect(block()?.getAttribute('aria-label')).toBe('Uploading rear-hub-crack.jpg');
        expect(block()?.className).toContain('bg-muted/40');
        expect(block()?.textContent).toContain('42 %');
        const bar = block()?.querySelector('[role="progressbar"]');
        expect(bar?.getAttribute('aria-valuenow')).toBe('42');
        expect(wrapper.get('[role="status"]').text()).toBe('Uploading rear-hub-crack.jpg');
        // A decoration, never content.
        expect(editorOf(wrapper).getHTML()).toBe('<p>The crack runs along the flange:</p>');
    });

    it('leaves the bar out while no fraction has been reported', async () => {
        const wrapper = await mountEditor(() => new Promise(() => {}));
        await paste(editorOf(wrapper), PHOTO());
        expect(block()).not.toBeNull();
        expect(block()?.querySelector('[role="progressbar"]')).toBeNull();
    });

    it('inserts a picture on success and says so', async () => {
        const wrapper = await mountEditor(async () => ({
            src: 'https://cdn.example.test/hub.jpg',
            alt: 'The rear hub',
        }));
        await paste(editorOf(wrapper), PHOTO());

        expect(block()).toBeNull();
        expect(editorOf(wrapper).getHTML()).toBe(
            // The kit's trailing node keeps a paragraph after a block at the end.
            '<p>The crack runs along the flange:</p><img src="https://cdn.example.test/hub.jpg" alt="The rear hub"><p></p>',
        );
        expect(wrapper.get('[role="status"]').text()).toBe('Picture added');
    });

    it('inserts any other file as a link named by the file', async () => {
        const wrapper = await mountEditor(async () => ({ src: 'https://cdn.example.test/q.pdf' }));
        await paste(
            editorOf(wrapper),
            new File(['x'], 'quote-freehub.pdf', { type: 'application/pdf' }),
        );
        expect(editorOf(wrapper).getHTML()).toContain(
            '<p><a target="_blank" rel="noreferrer noopener" href="https://cdn.example.test/q.pdf">quote-freehub.pdf</a></p>',
        );
        expect(wrapper.get('[role="status"]').text()).toBe('quote-freehub.pdf added');
    });

    it('turns the block to the danger tone on a failure, and tries again or removes it', async () => {
        let attempt = deferred<{ src: string }>();
        const upload = vi.fn<RichEditorUpload>(() => attempt.promise);
        const wrapper = await mountEditor(upload);
        await paste(editorOf(wrapper), PHOTO());
        attempt.reject(new Error('The file is larger than 10 MB.'));
        await flushPromises();
        await settle();

        expect(block()?.className).toContain('bg-destructive/10');
        expect(block()?.className).toContain('text-destructive-on-wash');
        expect(block()?.getAttribute('aria-label')).toBe(
            'rear-hub-crack.jpg could not be uploaded',
        );
        expect(block()?.textContent).toContain('The file is larger than 10 MB.');
        expect(wrapper.get('[role="status"]').text()).toBe(
            'rear-hub-crack.jpg could not be uploaded',
        );
        expect(editorOf(wrapper).getHTML()).not.toContain('could not');

        attempt = deferred<{ src: string }>();
        const retry = [...block()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Try again',
        )!;
        retry.click();
        await settle();
        expect(upload).toHaveBeenCalledTimes(2);
        expect(block()?.className).toContain('bg-muted/40');

        attempt.reject(new Error('Still too large.'));
        await flushPromises();
        await settle();
        const remove = [...block()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Remove',
        )!;
        remove.click();
        await settle();
        expect(block()).toBeNull();
        expect(editorOf(wrapper).getHTML()).toBe('<p>The crack runs along the flange:</p>');
    });

    it('aborts the signal and drops the block on cancel', async () => {
        const signals: AbortSignal[] = [];
        const wrapper = await mountEditor((_file, { signal }) => {
            signals.push(signal);
            return new Promise(() => {});
        });
        await paste(editorOf(wrapper), PHOTO());
        const cancel = block()!.querySelector<HTMLButtonElement>('button')!;
        expect(cancel.getAttribute('aria-label')).toBe('Cancel the upload of rear-hub-crack.jpg');
        cancel.click();
        await settle();
        expect(signals[0]?.aborted).toBe(true);
        expect(block()).toBeNull();
    });

    it('takes files from insertFiles, as a paste would', async () => {
        const upload = vi.fn<RichEditorUpload>(() => new Promise(() => {}));
        const wrapper = await mountEditor(upload);
        editorOf(wrapper).commands.focus('end');
        (wrapper.vm as unknown as { insertFiles: (files: File[]) => void }).insertFiles([PHOTO()]);
        await settle();
        expect(upload).toHaveBeenCalledTimes(1);
        expect(block()).not.toBeNull();
    });

    it('inserts nothing for an answer whose source a link could not carry', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = await mountEditor(async () => ({ src: 'javascript:alert(1)' }));
        await paste(editorOf(wrapper), PHOTO());
        expect(editorOf(wrapper).getHTML()).toBe('<p>The crack runs along the flange:</p>');
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('fails the block, rather than dropping it unsaid, for a refused or missing answer', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        for (const answer of [{ src: 'blob:https://x.test/1' }, undefined]) {
            const wrapper = await mountEditor(async () => answer as unknown as { src: string });
            await paste(editorOf(wrapper), PHOTO());
            expect(block()?.className).toContain('bg-destructive/10');
            expect(wrapper.get('[role="status"]').text()).toBe(
                'rear-hub-crack.jpg could not be uploaded',
            );
            wrapper.unmount();
            mounted.splice(0);
            document.body.innerHTML = '';
        }
    });

    it('gives the focus back to the text on cancel and remove, and to the new cancel on retry', async () => {
        let attempt = deferred<{ src: string }>();
        const wrapper = await mountEditor(() => attempt.promise);
        const editor = editorOf(wrapper);
        await paste(editor, PHOTO());
        const cancel = block()!.querySelector<HTMLButtonElement>('button')!;
        cancel.focus();
        cancel.click();
        await settle();
        expect(document.activeElement).toBe(editor.view.dom);

        attempt = deferred<{ src: string }>();
        await paste(editor, PHOTO());
        attempt.reject(new Error('Too large.'));
        await flushPromises();
        await settle();
        const retry = [...block()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Try again',
        )!;
        attempt = deferred<{ src: string }>();
        retry.focus();
        retry.click();
        await settle();
        expect(document.activeElement?.getAttribute('aria-label')).toBe(
            'Cancel the upload of rear-hub-crack.jpg',
        );

        attempt.reject(new Error('Still too large.'));
        await flushPromises();
        await settle();
        const remove = [...block()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Remove',
        )!;
        remove.focus();
        remove.click();
        await settle();
        expect(document.activeElement).toBe(editor.view.dom);
    });

    it('aborts and stops saying an upload whose block was deleted from the text', async () => {
        const signals: AbortSignal[] = [];
        const wrapper = await mountEditor((_file, { signal }) => {
            signals.push(signal);
            return new Promise(() => {});
        });
        const editor = editorOf(wrapper);
        await paste(editor, PHOTO());
        expect(wrapper.get('[role="status"]').text()).toBe('Uploading rear-hub-crack.jpg');
        editor.commands.selectAll();
        editor.commands.deleteSelection();
        await settle();
        expect(block()).toBeNull();
        expect(signals[0]?.aborted).toBe(true);
        expect(wrapper.get('[role="status"]').text()).toBe('');
    });

    it('keeps a pasted picture only with an allowed source, and only its src and alt', async () => {
        // Every source is let through the paste, so the schema's own rule is what is read.
        const wrapper = await mountEditor(async () => ({ src: '' }), { allowImageSrc: () => true });
        const editor = editorOf(wrapper);
        editor.commands.setContent('');
        editor.view.pasteHTML(
            '<img src="javascript:alert(1)" alt="a"><img src="blob:https://x.test/1" alt="b">' +
                '<img src="data:image/png;base64,AAAA" alt="c">' +
                '<img src="https://x.test/d.jpg" alt="d" title="t" width="9" style="border:1px" onerror="x()">',
            new Event('paste') as ClipboardEvent,
        );
        await settle();
        expect(editor.getHTML()).toBe('<img src="https://x.test/d.jpg" alt="d"><p></p>');
    });

    it('aborts what runs when the editor is unmounted', async () => {
        const signals: AbortSignal[] = [];
        const wrapper = await mountEditor((_file, { signal }) => {
            signals.push(signal);
            return new Promise(() => {});
        });
        await paste(editorOf(wrapper), PHOTO());
        wrapper.unmount();
        mounted.splice(0);
        expect(signals[0]?.aborted).toBe(true);
    });

    describe('what a paste brings', () => {
        /** A paste through the library's own path, carrying files and the given clipboard types. */
        async function pasteWith(editor: Editor, data: Record<string, string>, ...files: File[]) {
            editor.commands.focus('end');
            const event = new Event('paste', { bubbles: true, cancelable: true });
            Object.defineProperty(event, 'clipboardData', {
                value: {
                    files,
                    types: [...Object.keys(data), ...(files.length > 0 ? ['Files'] : [])],
                    getData: (type: string) => data[type] ?? '',
                    items: [],
                },
            });
            editor.view.dom.dispatchEvent(event);
            await flushPromises();
            await settle();
        }

        it('keeps the HTML of a paste that carries HTML and a picture of it, and uploads nothing', async () => {
            const upload = vi.fn(async () => ({ src: 'https://x.test/sheet.png' }));
            const wrapper = await mountEditor(upload);
            const editor = editorOf(wrapper);
            // What a spreadsheet puts on the clipboard: the cells as HTML and text, and a picture.
            await pasteWith(
                editor,
                {
                    'text/html': '<p>Spoke tension 1150 N</p>',
                    'text/plain': 'Spoke tension\t1150 N',
                },
                new File(['x'], 'image.png', { type: 'image/png' }),
            );
            expect(upload).not.toHaveBeenCalled();
            expect(block()).toBeNull();
            expect(editor.getHTML()).toContain('Spoke tension 1150 N');
        });

        it('still uploads the files of a paste that carries no HTML', async () => {
            const upload = vi.fn(() => new Promise<{ src: string }>(() => {}));
            const wrapper = await mountEditor(upload);
            await pasteWith(editorOf(wrapper), { 'text/plain': 'rear-hub-crack.jpg' }, PHOTO());
            expect(upload).toHaveBeenCalledTimes(1);
        });

        it('uploads the picture file of a paste that carries HTML of it, and keeps the rest', async () => {
            const answer = deferred<{ src: string }>();
            const upload = vi.fn(() => answer.promise);
            // Every source is let through, so only the rule "the file wins" keeps one picture.
            const editor = editorOf(await mountEditor(upload, { allowImageSrc: () => true }));
            // What a browser's Copy image puts on the clipboard, with a line of text beside it.
            await pasteWith(
                editor,
                {
                    'text/html':
                        '<meta charset="utf-8"><p>Rear hub</p><img src="https://elsewhere.test/hub.jpg" alt="Hub">',
                },
                PHOTO(),
            );
            expect(upload).toHaveBeenCalledTimes(1);
            expect(editor.getHTML()).toContain('Rear hub');
            expect(editor.getHTML()).not.toContain('elsewhere.test');
            answer.resolve({ src: 'https://x.test/crack.jpg' });
            await flushPromises();
            await settle();
            const html = editor.getHTML();
            expect(html.match(/<img/g)).toHaveLength(1);
            expect(html).toContain('src="https://x.test/crack.jpg"');
        });

        it('uploads the file of a paste whose HTML is the picture alone, and inserts it once', async () => {
            const upload = vi.fn(async () => ({ src: 'https://x.test/crack.jpg' }));
            const editor = editorOf(await mountEditor(upload));
            const before = editor.getHTML();
            await pasteWith(
                editor,
                { 'text/html': '<img src="https://elsewhere.test/hub.jpg" alt="Hub">' },
                PHOTO(),
            );
            await flushPromises();
            await settle();
            expect(upload).toHaveBeenCalledTimes(1);
            const html = editor.getHTML();
            expect(html.match(/<img/g)).toHaveLength(1);
            expect(html.startsWith(before)).toBe(true);
        });

        it('uploads nothing for a paste with HTML and no file', async () => {
            const upload = vi.fn(async () => ({ src: 'https://x.test/crack.jpg' }));
            const editor = editorOf(await mountEditor(upload));
            await pasteWith(editor, {
                'text/html': '<p>Hub</p><img src="https://elsewhere.test/hub.jpg" alt="Hub">',
            });
            expect(upload).not.toHaveBeenCalled();
            expect(editor.getHTML()).toContain('Hub');
        });

        it('keeps a picture of its own document through a cut and a paste', async () => {
            const editor = editorOf(
                await mountEditor(async () => ({ src: '' }), {
                    modelValue:
                        '<p>start</p><img src="https://cdn.test/hub.jpg" alt="Hub"><p>end</p>',
                }),
            );
            const clipboard = new Map<string, string>();
            const data = {
                files: [],
                items: [],
                get types() {
                    return [...clipboard.keys()];
                },
                clearData: () => clipboard.clear(),
                setData: (type: string, value: string) => clipboard.set(type, value),
                getData: (type: string) => clipboard.get(type) ?? '',
            };
            const fire = (type: string) => {
                const event = new Event(type, { bubbles: true, cancelable: true });
                Object.defineProperty(event, 'clipboardData', { value: data });
                editor.view.dom.dispatchEvent(event);
            };
            editor.commands.selectAll();
            fire('cut');
            expect(editor.getHTML()).not.toContain('<img');
            fire('paste');
            await settle();
            expect(editor.getHTML()).toContain('<img src="https://cdn.test/hub.jpg" alt="Hub">');
            // A picture from outside is still dropped.
            editor.view.pasteHTML(
                '<img src="https://elsewhere.test/c.jpg" alt="c">',
                new Event('paste') as ClipboardEvent,
            );
            await settle();
            expect(editor.getHTML()).not.toContain('elsewhere.test');
        });

        it('drops a pasted picture from a source the upload never answered', async () => {
            const wrapper = await mountEditor(async () => ({ src: '' }));
            const editor = editorOf(wrapper);
            editor.commands.setContent('');
            editor.view.pasteHTML(
                '<p>Hub</p><img src="https://elsewhere.test/hub.jpg" alt="Hub">',
                new Event('paste') as ClipboardEvent,
            );
            await settle();
            expect(editor.getHTML()).not.toContain('<img');
            expect(editor.getHTML()).toContain('Hub');
        });

        it('keeps a pasted picture whose source the upload answered, or that allowImageSrc takes', async () => {
            const allowImageSrc = vi.fn((src: string) => src.startsWith('https://cdn.test/'));
            const wrapper = await mountEditor(async () => ({ src: 'https://x.test/crack.jpg' }), {
                allowImageSrc,
            });
            const editor = editorOf(wrapper);
            await paste(editor, PHOTO());
            expect(editor.getHTML()).toContain('<img src="https://x.test/crack.jpg"');
            editor.commands.setContent('');
            editor.view.pasteHTML(
                '<img src="https://x.test/crack.jpg" alt="a"><img src="https://cdn.test/b.jpg" alt="b">' +
                    '<img src="https://elsewhere.test/c.jpg" alt="c">',
                new Event('paste') as ClipboardEvent,
            );
            await settle();
            const html = editor.getHTML();
            expect(html).toContain('src="https://x.test/crack.jpg"');
            expect(html).toContain('src="https://cdn.test/b.jpg"');
            expect(html).not.toContain('elsewhere.test');
            expect(allowImageSrc).toHaveBeenCalledWith('https://elsewhere.test/c.jpg');
        });

        it('keeps the pictures of a document set as the value', async () => {
            const wrapper = await mountEditor(async () => ({ src: '' }), {
                modelValue: '<img src="https://elsewhere.test/hub.jpg" alt="Hub">',
            });
            expect(editorOf(wrapper).getHTML()).toContain('src="https://elsewhere.test/hub.jpg"');
        });
    });

    describe('an upload that answers with a node', () => {
        const Sheet = Node.create({
            name: 'sheet',
            group: 'block',
            atom: true,
            addAttributes: () => ({ sheetId: { validate: 'string' } }),
            parseHTML: () => [{ tag: 'div[data-sheet]' }],
            renderHTML: ({ node }) => ['div', { 'data-sheet': String(node.attrs.sheetId) }],
        });
        const Tag = Node.create({
            name: 'tag',
            group: 'inline',
            inline: true,
            atom: true,
            parseHTML: () => [{ tag: 'span[data-tag]' }],
            renderHTML: () => ['span', { 'data-tag': '' }],
        });
        const extensions = [Sheet, Tag];
        const PDF = () => new File(['x'], 'torque.pdf', { type: 'application/pdf' });

        it('puts the node where the file went and says so', async () => {
            const answer = async () => ({ type: 'sheet', attrs: { sheetId: 's-12' } });
            const wrapper = await mountEditor(answer, { extensions });
            const editor = editorOf(wrapper);
            await paste(editor, PDF());
            expect(block()).toBeNull();
            expect(editor.getHTML()).toContain(':</p><div data-sheet="s-12"></div>');
            expect(wrapper.get('[role="status"]').text()).toBe('torque.pdf added');
        });

        it('gives an inline node a paragraph of its own', async () => {
            const answer = async () => ({ type: 'tag' });
            const wrapper = await mountEditor(answer, { extensions });
            const editor = editorOf(wrapper);
            await paste(editor, PDF());
            expect(editor.getHTML()).toContain('<p><span data-tag=""></span></p>');
        });

        it('fails the block for a node the text cannot take', async () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            for (const refused of [
                { type: 'nowhere' },
                { type: 'sheet' },
                { type: 'doc' },
                { type: 'text' },
                { type: 'listItem' },
                { type: 'image', attrs: { src: 'javascript:alert(1)' } },
            ]) {
                const answer = async () => refused;
                const wrapper = await mountEditor(answer, { extensions });
                const editor = editorOf(wrapper);
                const before = editor.getHTML();
                await paste(editor, PDF());
                expect(block()?.getAttribute('aria-label'), refused.type).toBe(
                    'torque.pdf could not be uploaded',
                );
                expect(editor.getHTML(), refused.type).toBe(before);
                mounted.splice(0).forEach((made) => made.unmount());
            }
            expect(warn).toHaveBeenCalledTimes(6);
        });

        it('reads an answer with a src as a source, whatever else it carries', async () => {
            const answer = async () => ({ src: '/files/torque.pdf', type: 'application/pdf' });
            const wrapper = await mountEditor(answer, { extensions });
            const editor = editorOf(wrapper);
            await paste(editor, PDF());
            expect(editor.getHTML()).toContain('href="/files/torque.pdf"');
        });

        describe('with a node named `image` of the caller', () => {
            const picture = (attributes: Record<string, object>) =>
                Node.create({
                    name: 'image',
                    group: 'block',
                    atom: true,
                    addAttributes: () => attributes,
                    parseHTML: () => [{ tag: 'img' }],
                    renderHTML: ({ HTMLAttributes }) => ['img', HTMLAttributes],
                });
            const ById = picture({ attachmentId: { default: null } });

            it('takes an answer with it, without a src, and leaves the preset picture out', async () => {
                const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
                const answer = async () => ({ type: 'image', attrs: { attachmentId: 'a1' } });
                // Brought by an extension of the caller's rather than named in the list itself.
                const Kit = Extension.create({ name: 'pictures', addExtensions: () => [ById] });
                const wrapper = await mountEditor(answer, { extensions: [Kit] });
                const editor = editorOf(wrapper);
                await paste(editor, PHOTO());
                expect(block()).toBeNull();
                expect(editor.getHTML()).toContain('<img attachmentid="a1">');
                expect(Object.keys(editor.schema.nodes.image!.spec.attrs ?? {})).toEqual([
                    'attachmentId',
                ]);
                expect(warn).not.toHaveBeenCalled();
            });

            it('refuses an address the node has nowhere to keep, and takes one it has', async () => {
                const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
                const answer = async () => ({ src: '/files/hub.jpg', alt: 'Hub' });
                const wrapper = await mountEditor(answer, { extensions: [ById] });
                await paste(editorOf(wrapper), PHOTO());
                expect(block()?.getAttribute('aria-label')).toBe(
                    'rear-hub-crack.jpg could not be uploaded',
                );
                expect(warn).toHaveBeenCalledTimes(1);
                mounted.splice(0).forEach((made) => made.unmount());
                const BySrc = picture({ src: { default: null }, width: { default: null } });
                const second = await mountEditor(answer, { extensions: [BySrc] });
                const editor = editorOf(second);
                await paste(editor, PHOTO());
                expect(editor.getHTML()).toContain('<img src="/files/hub.jpg">');
            });

            it('keeps a pasted picture that names no source, and no foreign one', async () => {
                const answer = async () => ({ type: 'image' });
                const wrapper = await mountEditor(answer, { extensions: [ById] });
                const editor = editorOf(wrapper);
                const read = (html: string) => {
                    let out = html;
                    editor.view.someProp('transformPastedHTML', (transform) => {
                        out = transform(out, editor.view);
                    });
                    return out;
                };
                expect(read('<img attachmentid="a1">')).toBe('<img attachmentid="a1">');
                expect(read('<p>x</p><img src="https://else.example/x.png">')).toBe('<p>x</p>');
            });
        });
    });

    describe('a file dropped where the library takes none', () => {
        /** A drag of files over an element, and what the drop's own `files` hold. */
        async function drag(el: Element, type: string, ...files: File[]) {
            const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
            Object.defineProperty(event, 'dataTransfer', {
                value: { files, types: ['Files'], items: [], getData: () => '' },
            });
            el.dispatchEvent(event);
            await flushPromises();
            await settle();
            return event;
        }
        const answer = async () => ({ src: '/files/hub.jpg' });

        it('uploads one dropped beside the text, where a paste would go', async () => {
            const upload = vi.fn(answer);
            for (const on of ['the text, at no position', 'the box']) {
                const wrapper = await mountEditor(upload, {});
                const editor = editorOf(wrapper);
                const box = wrapper.element as HTMLElement;
                vi.spyOn(editor.view, 'posAtCoords').mockReturnValue(null);
                const target = on === 'the box' ? box : editor.view.dom;
                expect((await drag(box, 'dragover')).defaultPrevented, on).toBe(true);
                const event = await drag(target, 'drop', PHOTO());
                expect(event.defaultPrevented, on).toBe(true);
                expect(editor.getHTML(), on).toContain('<img src="/files/hub.jpg"');
                expect(claimedDrop(event), on).toEqual({ name: '' });
                mounted.splice(0).forEach((made) => made.unmount());
            }
            expect(upload).toHaveBeenCalledTimes(2);
        });

        it('uploads one dropped on the text once, where it was dropped', async () => {
            const upload = vi.fn(answer);
            const wrapper = await mountEditor(upload, {});
            const editor = editorOf(wrapper);
            const box = wrapper.element as HTMLElement;
            vi.spyOn(editor.view, 'posAtCoords').mockReturnValue({
                pos: 1,
                inside: 0,
                affinity: 1,
            });
            const event = await drag(editor.view.dom, 'drop', PHOTO());
            expect(event.defaultPrevented).toBe(true);
            expect(upload).toHaveBeenCalledTimes(1);
            expect(box.querySelectorAll('img')).toHaveLength(1);
        });

        it('cancels it and does nothing without an upload, or while it is read-only', async () => {
            const upload = vi.fn(answer);
            for (const props of [{ upload: undefined }, { readonly: true }]) {
                const wrapper = await mountEditor(upload, props);
                const editor = editorOf(wrapper);
                const box = wrapper.element as HTMLElement;
                const before = editor.getHTML();
                for (const target of [box, editor.view.dom]) {
                    vi.spyOn(editor.view, 'posAtCoords').mockReturnValue(null);
                    const over = await drag(target, 'dragover');
                    const event = await drag(target, 'drop', PHOTO());
                    expect(over.defaultPrevented).toBe(true);
                    expect(event.defaultPrevented).toBe(true);
                    // An area round it may take what this editor does not.
                    expect(claimedDrop(event)).toBeNull();
                }
                expect(editor.getHTML()).toBe(before);
                mounted.splice(0).forEach((made) => made.unmount());
            }
            expect(upload).not.toHaveBeenCalled();
        });

        it('stands back for a listener of the caller that took it, and for no files', async () => {
            const upload = vi.fn(answer);
            const onDrop = (event: { preventDefault: () => void }) => event.preventDefault();
            const wrapper = await mountEditor(upload, { onDrop });
            const editor = editorOf(wrapper);
            const box = wrapper.element as HTMLElement;
            await drag(box, 'drop', PHOTO());
            expect(upload).not.toHaveBeenCalled();
            expect(editor.isEditable).toBe(true);
            const text = new Event('dragover', { bubbles: true, cancelable: true });
            Object.defineProperty(text, 'dataTransfer', { value: { types: ['text/plain'] } });
            box.dispatchEvent(text);
            expect(text.defaultPrevented).toBe(false);
        });
    });
});

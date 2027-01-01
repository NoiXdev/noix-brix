import { claimedDrop } from '@noix-dev/brix-core';
import { type Editor, Extension, Node } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RichEditor } from './RichEditor';
import type { RichEditorUpload } from './presets';

/** The upload preset, through the editor that draws its block. The Vue suite's cases. */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));
const flushPromises = settle;

function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((yes, no) => {
        resolve = yes;
        reject = no;
    });
    return { promise, resolve, reject };
}

interface Handle {
    readonly editor: Editor | null;
    insertFiles(files: readonly File[]): void;
}

async function mountEditor(upload: RichEditorUpload, props: Record<string, unknown> = {}) {
    const handle: { current: Handle | null } = { current: null };
    const view = render(
        <RichEditor
            ref={handle as never}
            defaultValue="<p>The crack runs along the flange:</p>"
            upload={upload}
            {...props}
        />,
    );
    for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
        await settle();
    }
    const region = () => view.container.querySelector('[role="status"]')!;
    return { ...view, handle, region, editor: handle.current!.editor! };
}

/** A paste that carries files, through the library's own paste path. */
async function paste(editor: Editor, ...files: File[]) {
    await act(async () => {
        editor.commands.focus('end');
        const event = new Event('paste', { bubbles: true, cancelable: true });
        Object.defineProperty(event, 'clipboardData', {
            value: { files, types: ['Files'], getData: () => '', items: [] },
        });
        editor.view.dom.dispatchEvent(event);
    });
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
        const view = await mountEditor(upload);
        await paste(view.editor, PHOTO());

        expect(upload).toHaveBeenCalledTimes(1);
        expect(block()?.getAttribute('role')).toBe('group');
        expect(block()?.getAttribute('aria-label')).toBe('Uploading rear-hub-crack.jpg');
        expect(block()?.className).toContain('bg-muted/40');
        expect(block()?.textContent).toContain('42 %');
        const bar = block()?.querySelector('[role="progressbar"]');
        expect(bar?.getAttribute('aria-valuenow')).toBe('42');
        expect(view.region().textContent).toBe('Uploading rear-hub-crack.jpg');
        // A decoration, never content.
        expect(view.editor.getHTML()).toBe('<p>The crack runs along the flange:</p>');
    });

    it('leaves the bar out while no fraction has been reported', async () => {
        const view = await mountEditor(() => new Promise(() => {}));
        await paste(view.editor, PHOTO());
        expect(block()).not.toBeNull();
        expect(block()?.querySelector('[role="progressbar"]')).toBeNull();
    });

    it('inserts a picture on success and says so', async () => {
        const view = await mountEditor(async () => ({
            src: 'https://cdn.example.test/hub.jpg',
            alt: 'The rear hub',
        }));
        await paste(view.editor, PHOTO());

        expect(block()).toBeNull();
        expect(view.editor.getHTML()).toBe(
            // The kit's trailing node keeps a paragraph after a block at the end.
            '<p>The crack runs along the flange:</p><img src="https://cdn.example.test/hub.jpg" alt="The rear hub"><p></p>',
        );
        expect(view.region().textContent).toBe('Picture added');
    });

    it('inserts any other file as a link named by the file', async () => {
        const view = await mountEditor(async () => ({ src: 'https://cdn.example.test/q.pdf' }));
        await paste(view.editor, new File(['x'], 'quote-freehub.pdf', { type: 'application/pdf' }));
        expect(view.editor.getHTML()).toContain(
            '<p><a target="_blank" rel="noreferrer noopener" href="https://cdn.example.test/q.pdf">quote-freehub.pdf</a></p>',
        );
        expect(view.region().textContent).toBe('quote-freehub.pdf added');
    });

    it('turns the block to the danger tone on a failure, and tries again or removes it', async () => {
        let attempt = deferred<{ src: string }>();
        const upload = vi.fn<RichEditorUpload>(() => attempt.promise);
        const view = await mountEditor(upload);
        await paste(view.editor, PHOTO());
        act(() => attempt.reject(new Error('The file is larger than 10 MB.')));
        await flushPromises();
        await settle();

        expect(block()?.className).toContain('bg-destructive/10');
        expect(block()?.className).toContain('text-destructive-on-wash');
        expect(block()?.getAttribute('aria-label')).toBe(
            'rear-hub-crack.jpg could not be uploaded',
        );
        expect(block()?.textContent).toContain('The file is larger than 10 MB.');
        expect(view.region().textContent).toBe('rear-hub-crack.jpg could not be uploaded');
        expect(view.editor.getHTML()).not.toContain('could not');

        attempt = deferred<{ src: string }>();
        const retry = [...block()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Try again',
        )!;
        act(() => retry.click());
        await settle();
        expect(upload).toHaveBeenCalledTimes(2);
        expect(block()?.className).toContain('bg-muted/40');

        act(() => attempt.reject(new Error('Still too large.')));
        await flushPromises();
        await settle();
        const remove = [...block()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Remove',
        )!;
        act(() => remove.click());
        await settle();
        expect(block()).toBeNull();
        expect(view.editor.getHTML()).toBe('<p>The crack runs along the flange:</p>');
    });

    it('aborts the signal and drops the block on cancel', async () => {
        const signals: AbortSignal[] = [];
        const view = await mountEditor((_file, { signal }) => {
            signals.push(signal);
            return new Promise(() => {});
        });
        await paste(view.editor, PHOTO());
        const cancel = block()!.querySelector<HTMLButtonElement>('button')!;
        expect(cancel.getAttribute('aria-label')).toBe('Cancel the upload of rear-hub-crack.jpg');
        act(() => cancel.click());
        await settle();
        expect(signals[0]?.aborted).toBe(true);
        expect(block()).toBeNull();
    });

    it('takes files from insertFiles, as a paste would', async () => {
        const upload = vi.fn<RichEditorUpload>(() => new Promise(() => {}));
        const view = await mountEditor(upload);
        act(() => {
            view.editor.commands.focus('end');
            view.handle.current!.insertFiles([PHOTO()]);
        });
        await settle();
        expect(upload).toHaveBeenCalledTimes(1);
        expect(block()).not.toBeNull();
    });

    it('inserts nothing for an answer whose source a link could not carry', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const view = await mountEditor(async () => ({ src: 'javascript:alert(1)' }));
        await paste(view.editor, PHOTO());
        expect(view.editor.getHTML()).toBe('<p>The crack runs along the flange:</p>');
        expect(warn).toHaveBeenCalledTimes(1);
    });

    it('fails the block, rather than dropping it unsaid, for a refused or missing answer', async () => {
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        for (const answer of [{ src: 'blob:https://x.test/1' }, undefined]) {
            const view = await mountEditor(async () => answer as unknown as { src: string });
            await paste(view.editor, PHOTO());
            expect(block()?.className).toContain('bg-destructive/10');
            expect(view.region().textContent).toBe('rear-hub-crack.jpg could not be uploaded');
            view.unmount();
            document.body.innerHTML = '';
        }
    });

    it('gives the focus back to the text on cancel and remove, and to the new cancel on retry', async () => {
        let attempt = deferred<{ src: string }>();
        const { editor } = await mountEditor(() => attempt.promise);
        await paste(editor, PHOTO());
        const cancel = block()!.querySelector<HTMLButtonElement>('button')!;
        act(() => {
            cancel.focus();
            cancel.click();
        });
        await settle();
        expect(document.activeElement).toBe(editor.view.dom);

        attempt = deferred<{ src: string }>();
        await paste(editor, PHOTO());
        await act(async () => attempt.reject(new Error('Too large.')));
        await settle();
        const retry = [...block()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Try again',
        )!;
        attempt = deferred<{ src: string }>();
        act(() => {
            retry.focus();
            retry.click();
        });
        await settle();
        expect(document.activeElement?.getAttribute('aria-label')).toBe(
            'Cancel the upload of rear-hub-crack.jpg',
        );

        await act(async () => attempt.reject(new Error('Still too large.')));
        await settle();
        const remove = [...block()!.querySelectorAll('button')].find(
            (b) => b.textContent === 'Remove',
        )!;
        act(() => {
            remove.focus();
            remove.click();
        });
        await settle();
        expect(document.activeElement).toBe(editor.view.dom);
    });

    it('aborts and stops saying an upload whose block was deleted from the text', async () => {
        const signals: AbortSignal[] = [];
        const view = await mountEditor((_file, { signal }) => {
            signals.push(signal);
            return new Promise(() => {});
        });
        await paste(view.editor, PHOTO());
        expect(view.region().textContent).toBe('Uploading rear-hub-crack.jpg');
        act(() => {
            view.editor.commands.selectAll();
            view.editor.commands.deleteSelection();
        });
        await settle();
        expect(block()).toBeNull();
        expect(signals[0]?.aborted).toBe(true);
        expect(view.region().textContent).toBe('');
    });

    it('keeps a pasted picture only with an allowed source, and only its src and alt', async () => {
        // Every source is let through the paste, so the schema's own rule is what is read.
        const view = await mountEditor(async () => ({ src: '' }), { allowImageSrc: () => true });
        const editor = view.editor;
        act(() => {
            editor.commands.setContent('');
        });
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
        const view = await mountEditor((_file, { signal }) => {
            signals.push(signal);
            return new Promise(() => {});
        });
        await paste(view.editor, PHOTO());
        view.unmount();
        expect(signals[0]?.aborted).toBe(true);
    });

    describe('what a paste brings', () => {
        /** A paste through the library's own path, carrying files and the given clipboard types. */
        async function pasteWith(editor: Editor, data: Record<string, string>, ...files: File[]) {
            await act(async () => {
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
            });
            await settle();
        }

        it('keeps the HTML of a paste that carries HTML and a picture of it, and uploads nothing', async () => {
            const upload = vi.fn(async () => ({ src: 'https://x.test/sheet.png' }));
            const { editor } = await mountEditor(upload);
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
            expect(document.querySelector('[data-slot="rich-editor-upload"]')).toBeNull();
            expect(editor.getHTML()).toContain('Spoke tension 1150 N');
        });

        it('still uploads the files of a paste that carries no HTML', async () => {
            const upload = vi.fn(() => new Promise<{ src: string }>(() => {}));
            const { editor } = await mountEditor(upload);
            await pasteWith(editor, { 'text/plain': 'rear-hub-crack.jpg' }, PHOTO());
            expect(upload).toHaveBeenCalledTimes(1);
        });

        it('uploads the picture file of a paste that carries HTML of it, and keeps the rest', async () => {
            const answer = deferred<{ src: string }>();
            const upload = vi.fn(() => answer.promise);
            // Every source is let through, so only the rule "the file wins" keeps one picture.
            const { editor } = await mountEditor(upload, { allowImageSrc: () => true });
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
            await act(async () => answer.resolve({ src: 'https://x.test/crack.jpg' }));
            await settle();
            const html = editor.getHTML();
            expect(html.match(/<img/g)).toHaveLength(1);
            expect(html).toContain('src="https://x.test/crack.jpg"');
        });

        it('uploads the file of a paste whose HTML is the picture alone, and inserts it once', async () => {
            const upload = vi.fn(async () => ({ src: 'https://x.test/crack.jpg' }));
            const { editor } = await mountEditor(upload);
            const before = editor.getHTML();
            await pasteWith(
                editor,
                { 'text/html': '<img src="https://elsewhere.test/hub.jpg" alt="Hub">' },
                PHOTO(),
            );
            await settle();
            expect(upload).toHaveBeenCalledTimes(1);
            const html = editor.getHTML();
            expect(html.match(/<img/g)).toHaveLength(1);
            expect(html.startsWith(before)).toBe(true);
        });

        it('uploads nothing for a paste with HTML and no file', async () => {
            const upload = vi.fn(async () => ({ src: 'https://x.test/crack.jpg' }));
            const { editor } = await mountEditor(upload);
            await pasteWith(editor, {
                'text/html': '<p>Hub</p><img src="https://elsewhere.test/hub.jpg" alt="Hub">',
            });
            expect(upload).not.toHaveBeenCalled();
            expect(editor.getHTML()).toContain('Hub');
        });

        it('keeps a picture of its own document through a cut and a paste', async () => {
            const { editor } = await mountEditor(async () => ({ src: '' }), {
                defaultValue:
                    '<p>start</p><img src="https://cdn.test/hub.jpg" alt="Hub"><p>end</p>',
            });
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
            act(() => {
                editor.commands.selectAll();
                fire('cut');
            });
            expect(editor.getHTML()).not.toContain('<img');
            act(() => {
                fire('paste');
            });
            await settle();
            expect(editor.getHTML()).toContain('<img src="https://cdn.test/hub.jpg" alt="Hub">');
            // A picture from outside is still dropped.
            act(() => {
                editor.view.pasteHTML(
                    '<img src="https://elsewhere.test/c.jpg" alt="c">',
                    new Event('paste') as ClipboardEvent,
                );
            });
            await settle();
            expect(editor.getHTML()).not.toContain('elsewhere.test');
        });

        it('drops a pasted picture from a source the upload never answered', async () => {
            const { editor } = await mountEditor(async () => ({ src: '' }));
            act(() => {
                editor.commands.setContent('');
                editor.view.pasteHTML(
                    '<p>Hub</p><img src="https://elsewhere.test/hub.jpg" alt="Hub">',
                    new Event('paste') as ClipboardEvent,
                );
            });
            await settle();
            expect(editor.getHTML()).not.toContain('<img');
            expect(editor.getHTML()).toContain('Hub');
        });

        it('keeps a pasted picture whose source the upload answered, or that allowImageSrc takes', async () => {
            const allowImageSrc = vi.fn((src: string) => src.startsWith('https://cdn.test/'));
            const { editor } = await mountEditor(
                async () => ({ src: 'https://x.test/crack.jpg' }),
                {
                    allowImageSrc,
                },
            );
            await paste(editor, PHOTO());
            expect(editor.getHTML()).toContain('<img src="https://x.test/crack.jpg"');
            act(() => {
                editor.commands.setContent('');
                editor.view.pasteHTML(
                    '<img src="https://x.test/crack.jpg" alt="a"><img src="https://cdn.test/b.jpg" alt="b">' +
                        '<img src="https://elsewhere.test/c.jpg" alt="c">',
                    new Event('paste') as ClipboardEvent,
                );
            });
            await settle();
            const html = editor.getHTML();
            expect(html).toContain('src="https://x.test/crack.jpg"');
            expect(html).toContain('src="https://cdn.test/b.jpg"');
            expect(html).not.toContain('elsewhere.test');
            expect(allowImageSrc).toHaveBeenCalledWith('https://elsewhere.test/c.jpg');
        });

        it('keeps the pictures of a document set as the value', async () => {
            const { editor } = await mountEditor(async () => ({ src: '' }), {
                defaultValue: '<img src="https://elsewhere.test/hub.jpg" alt="Hub">',
            });
            expect(editor.getHTML()).toContain('src="https://elsewhere.test/hub.jpg"');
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
            const { editor, region } = await mountEditor(answer, { extensions });
            await paste(editor, PDF());
            expect(block()).toBeNull();
            expect(editor.getHTML()).toContain(':</p><div data-sheet="s-12"></div>');
            expect(region().textContent).toBe('torque.pdf added');
        });

        it('gives an inline node a paragraph of its own', async () => {
            const answer = async () => ({ type: 'tag' });
            const { editor } = await mountEditor(answer, { extensions });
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
                const { editor, unmount } = await mountEditor(answer, { extensions });
                const before = editor.getHTML();
                await paste(editor, PDF());
                expect(block()?.getAttribute('aria-label'), refused.type).toBe(
                    'torque.pdf could not be uploaded',
                );
                expect(editor.getHTML(), refused.type).toBe(before);
                unmount();
            }
            expect(warn).toHaveBeenCalledTimes(6);
        });

        it('reads an answer with a src as a source, whatever else it carries', async () => {
            const answer = async () => ({ src: '/files/torque.pdf', type: 'application/pdf' });
            const { editor } = await mountEditor(answer, { extensions });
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
                const { editor } = await mountEditor(answer, { extensions: [Kit] });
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
                const { editor } = await mountEditor(answer, { extensions: [ById] });
                await paste(editor, PHOTO());
                expect(block()?.getAttribute('aria-label')).toBe(
                    'rear-hub-crack.jpg could not be uploaded',
                );
                expect(warn).toHaveBeenCalledTimes(1);
                cleanup();
                const BySrc = picture({ src: { default: null }, width: { default: null } });
                const second = await mountEditor(answer, { extensions: [BySrc] });
                await paste(second.editor, PHOTO());
                expect(second.editor.getHTML()).toContain('<img src="/files/hub.jpg">');
            });

            it('keeps a pasted picture that names no source, and no foreign one', async () => {
                const answer = async () => ({ type: 'image' });
                const { editor } = await mountEditor(answer, { extensions: [ById] });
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
                const { editor, container } = await mountEditor(upload, {});
                const box = container.querySelector<HTMLElement>('[data-slot="rich-editor"]')!;
                vi.spyOn(editor.view, 'posAtCoords').mockReturnValue(null);
                const target = on === 'the box' ? box : editor.view.dom;
                expect((await drag(box, 'dragover')).defaultPrevented, on).toBe(true);
                const event = await drag(target, 'drop', PHOTO());
                expect(event.defaultPrevented, on).toBe(true);
                expect(editor.getHTML(), on).toContain('<img src="/files/hub.jpg"');
                expect(claimedDrop(event), on).toEqual({ name: '' });
                cleanup();
            }
            expect(upload).toHaveBeenCalledTimes(2);
        });

        it('uploads one dropped on the text once, where it was dropped', async () => {
            const upload = vi.fn(answer);
            const { editor, container } = await mountEditor(upload, {});
            const box = container.querySelector<HTMLElement>('[data-slot="rich-editor"]')!;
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
                const { editor, container } = await mountEditor(upload, props);
                const box = container.querySelector<HTMLElement>('[data-slot="rich-editor"]')!;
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
                cleanup();
            }
            expect(upload).not.toHaveBeenCalled();
        });

        it('stands back for a listener of the caller that took it, and for no files', async () => {
            const upload = vi.fn(answer);
            const onDrop = (event: { preventDefault: () => void }) => event.preventDefault();
            const { editor, container } = await mountEditor(upload, { onDrop });
            const box = container.querySelector<HTMLElement>('[data-slot="rich-editor"]')!;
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

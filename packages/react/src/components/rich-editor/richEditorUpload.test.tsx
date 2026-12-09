import type { Editor } from '@tiptap/core';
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

    it('keeps a pasted picture only with an allowed source, and only its src and alt', async () => {
        const view = await mountEditor(async () => ({ src: '' }));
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
});

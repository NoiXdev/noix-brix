import { claimedDrop } from '@noix-dev/brix-core';
import type { Editor } from '@tiptap/core';
import { Node } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { RichEditorExposed, RichEditorJson } from '../rich-editor';
import { CommentComposer, type CommentComposerProps } from './CommentComposer';

/**
 * What the composer hands the editor inside and what it asks of it: a body as JSON, the editor's
 * own props, and the caller's actions. The real editor; the Vue suite's cases.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
afterEach(cleanup);

/** jsdom lays nothing out, so a `Range` has no rectangles; the library asks for them. */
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

/** A drawing pinned to the comment: a leaf that carries no text. */
const Drawing = Node.create({
    name: 'drawing',
    group: 'block',
    atom: true,
    addAttributes: () => ({ drawingId: { default: null } }),
    parseHTML: () => [{ tag: 'div[data-drawing]' }],
    renderHTML: ({ node }) => ['div', { 'data-drawing': String(node.attrs.drawingId) }],
});

const doc = (words: string): RichEditorJson => ({
    type: 'doc',
    content: [{ type: 'paragraph', content: [{ type: 'text', text: words }] }],
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

type Props = Partial<CommentComposerProps<'html'>> | Partial<CommentComposerProps<'json'>>;

async function at(first: Props) {
    const onSubmit = vi.fn();
    const onValueChange = vi.fn();
    let props = first;
    const draw = () => (
        <CommentComposer
            value="<p>the chain was slipping</p>"
            onSubmit={onSubmit}
            onValueChange={onValueChange}
            {...(props as CommentComposerProps)}
        />
    );
    const view = render(draw());
    const root = view.container;
    const area = () => root.querySelector<HTMLElement>('[role="textbox"]')!;
    for (let tries = 0; tries < 200 && area() === null; tries += 1) await settle();
    const run = async (edit: () => unknown) => {
        await act(async () => {
            await edit();
        });
        await settle();
    };
    return {
        root,
        area,
        run,
        editor: () => (area() as HTMLElement & { editor: Editor }).editor,
        press: () =>
            run(() => root.querySelector<HTMLElement>('[data-testid="comment-send"]')!.click()),
        key: (key: string, init: KeyboardEventInit = {}) =>
            run(() =>
                area().dispatchEvent(
                    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
                ),
            ),
        give: (next: Props) =>
            run(() => {
                props = { ...props, ...next } as Props;
                view.rerender(draw());
            }),
        sent: () => onSubmit.mock.calls.map(([payload]) => payload),
        reported: () => onValueChange.mock.lastCall?.[0] as string | RichEditorJson | undefined,
    };
}

describe('CommentComposer, the editor inside', () => {
    describe('a body as JSON', () => {
        it('sends the document, by the button and by the key', async () => {
            const box = await at({ format: 'json', value: doc('True the wheel') });
            await box.press();
            expect(box.sent()).toEqual([{ body: doc('True the wheel'), level: undefined }]);
            await box.give({ value: doc('Then the brakes') });
            await box.key('Enter', { ctrlKey: true });
            expect(box.sent()).toHaveLength(2);
        });

        it('reports an edit as a document', async () => {
            const box = await at({ format: 'json', value: doc('True') });
            await box.run(() => box.editor().commands.insertContentAt(5, ' it'));
            expect(box.reported()).toEqual(doc('True it'));
        });

        it.each([
            ['null', null],
            ['an empty paragraph', { type: 'doc', content: [{ type: 'paragraph' }] }],
            [
                'an empty list',
                {
                    type: 'doc',
                    content: [
                        {
                            type: 'bulletList',
                            content: [{ type: 'listItem', content: [{ type: 'paragraph' }] }],
                        },
                    ],
                },
            ],
        ])('sends nothing for %s', async (_name, value) => {
            const box = await at({ format: 'json', value: value });
            await box.press();
            await box.key('Enter', { ctrlKey: true });
            expect(box.sent()).toEqual([]);
        });

        it('sends once for a draft built anew without a change, and again after an edit', async () => {
            const box = await at({ format: 'json', value: doc('True the wheel') });
            await box.press();
            await box.give({ value: doc('True the wheel') });
            await box.press();
            expect(box.sent()).toHaveLength(1);
            await box.give({ value: doc('True both wheels') });
            await box.press();
            expect(box.sent()).toHaveLength(2);
        });

        it('is cleared with null, which reports nothing back', async () => {
            const box = await at({ format: 'json', value: doc('True the wheel') });
            await box.press();
            await box.give({ value: null });
            expect(box.editor().getText()).toBe('');
            expect(box.reported()).toBeUndefined();
            await box.press();
            expect(box.sent()).toHaveLength(1);
        });

        it('counts the text of the document against the limit', async () => {
            const box = await at({ format: 'json', value: doc('True it'), limit: 40 });
            expect(box.root.querySelector('[data-slot="comment-footer"]')?.textContent).toContain(
                '7 / 40',
            );
        });
    });

    describe('editorProps', () => {
        it('reach the editor', async () => {
            const box = await at({
                value: '',
                editorProps: {
                    features: ['bold'],
                    placeholder: 'What was done?',
                    submitKey: 'enter',
                },
            });
            expect(box.root.querySelectorAll('[data-testid^="rich-editor-"] button')).toHaveLength(
                1,
            );
            expect(box.area().getAttribute('data-placeholder')).toBe('What was done?');
            await box.give({ value: '<p>Trued</p>' });
            await box.key('Enter');
            expect(box.sent()).toEqual([{ body: '<p>Trued</p>', level: undefined }]);
        });

        it('never outrank what is the composer’s', async () => {
            const box = await at({
                disabled: true,
                editorProps: {
                    readonly: false,
                    format: 'json',
                    contentAttributes: { 'aria-label': 'Other' },
                } as never,
            });
            expect(box.area().getAttribute('contenteditable')).toBe('false');
            expect(box.area().getAttribute('aria-label')).toBe('Comment');
            expect(box.area().textContent).toBe('the chain was slipping');
        });
    });

    describe('actions', () => {
        it.each(['html', 'json'] as const)(
            'sit before the send button and reach the upload, whose node alone can be sent (%s)',
            async (format) => {
                const file = new File(['x'], 'fork.dwg');
                const box = await at({
                    format: format as 'html',
                    value: (format === 'json' ? null : '') as string,
                    editorProps: {
                        extensions: [Drawing],
                        upload: async () => ({ type: 'drawing', attrs: { drawingId: 'd-7' } }),
                    },
                    actions: ({ handle }: { handle: RichEditorExposed }) => (
                        <button
                            type="button"
                            data-testid="pin"
                            onClick={() => handle.insertFiles([file])}
                        />
                    ),
                });
                const pin = box.root.querySelector<HTMLElement>('[data-testid="pin"]')!;
                expect(pin.nextElementSibling?.getAttribute('data-testid')).toBe('comment-send');
                await box.press();
                expect(box.sent()).toEqual([]);

                await box.run(() => pin.click());
                const body = box.reported();
                if (format === 'json') {
                    expect(body).toMatchObject({
                        content: expect.arrayContaining([
                            { type: 'drawing', attrs: { drawingId: 'd-7' } },
                        ]),
                    });
                } else expect(body).toContain('<div data-drawing="d-7"></div>');
                await box.give({ value: body as string });
                await box.press();
                expect(box.sent()).toEqual([{ body, level: undefined }]);
            },
        );
    });

    /** A drag of one file over an element, or its drop there. */
    function fileDrag(type: string): DragEvent {
        const file = new File(['x'], 'hub.jpg', { type: 'image/jpeg' });
        const event = new Event(type, { bubbles: true, cancelable: true }) as DragEvent;
        Object.defineProperty(event, 'dataTransfer', {
            value: { files: [file], types: ['Files'], items: [], getData: () => '' },
        });
        return event;
    }

    describe('a file dropped beside the editor', () => {
        const answer = async () => ({ src: '/files/hub.jpg' });
        const SEND = '[data-testid="comment-send"]';

        it('goes where a paste would, with an upload', async () => {
            const upload = vi.fn(answer);
            const box = await at({ editorProps: { upload } });
            const over = fileDrag('dragover');
            const drop = fileDrag('drop');
            await box.run(() => box.root.querySelector(SEND)!.dispatchEvent(over));
            expect(over.defaultPrevented).toBe(true);
            expect(upload).not.toHaveBeenCalled();
            await box.run(() => box.root.querySelector(SEND)!.dispatchEvent(drop));
            expect(drop.defaultPrevented).toBe(true);
            expect(claimedDrop(drop)).toEqual({ name: '' });
            expect(upload).toHaveBeenCalledTimes(1);
            expect(box.editor().getHTML()).toContain('<img src="/files/hub.jpg"');
        });

        it('is uploaded once when it is dropped on the editor itself', async () => {
            const upload = vi.fn(answer);
            const box = await at({ editorProps: { upload } });
            await box.run(() =>
                box.root
                    .querySelector('[data-slot="rich-editor"]')!
                    .dispatchEvent(fileDrag('drop')),
            );
            expect(upload).toHaveBeenCalledTimes(1);
        });

        it('is only cancelled without an upload, and while disabled', async () => {
            const upload = vi.fn(answer);
            for (const props of [{}, { editorProps: { upload }, disabled: true }]) {
                const box = await at(props);
                const before = box.editor().getHTML();
                const drop = fileDrag('drop');
                await box.run(() =>
                    box.root.querySelector('[data-slot="comment-footer"]')!.dispatchEvent(drop),
                );
                expect(drop.defaultPrevented).toBe(true);
                expect(claimedDrop(drop)).toBeNull();
                expect(box.editor().getHTML()).toBe(before);
            }
            expect(upload).not.toHaveBeenCalled();
        });

        it('stays with a listener of the caller that took it', async () => {
            const upload = vi.fn(answer);
            const onDrop = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
            const box = await at({ editorProps: { upload }, onDrop } as Props);
            await box.run(() => box.root.querySelector(SEND)!.dispatchEvent(fileDrag('drop')));
            expect(onDrop).toHaveBeenCalledTimes(1);
            expect(upload).not.toHaveBeenCalled();
        });
    });
});

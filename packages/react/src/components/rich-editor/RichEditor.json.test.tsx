import { act, cleanup, render } from '@testing-library/react';
import { type ComponentProps, type Ref, StrictMode, useState } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { RichEditorExposed, RichEditorJson } from './index';
import { RichEditor, type RichEditorProps } from './RichEditor';

/**
 * `format="json"`: the value is the library's own document. It seeds the editor as JSON, every
 * edit reports `getJSON()`, and a value from outside is compared as a structure, never as text.
 * The Vue suite's cases.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    document.body.innerHTML = '';
});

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

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

/** Settles to wait for the editor: a cold load of the presets is slow under a full run. */
const LOAD_TRIES = 200;

type Handle = RichEditorExposed;
type JsonProps = Omit<RichEditorProps<'json'>, 'format' | 'ref'>;

/** Mounts a JSON editor and waits for it to be built. */
async function mountJson(props: JsonProps) {
    const handle: { current: Handle | null } = { current: null };
    const view = render(<RichEditor ref={handle} format="json" {...props} />);
    for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
        await settle();
    }
    await settle();
    return {
        ...view,
        editor: handle.current!.editor!,
        rerender: (next: JsonProps) =>
            view.rerender(<RichEditor ref={handle} format="json" {...next} />),
    };
}

const doc = (...content: RichEditorJson[]): RichEditorJson => ({ type: 'doc', content });
const paragraph = (...content: RichEditorJson[]): RichEditorJson => ({
    type: 'paragraph',
    content,
});
const text = (value: string, marks?: RichEditorJson['marks']): RichEditorJson =>
    marks === undefined ? { type: 'text', text: value } : { type: 'text', text: value, marks };

/** A deep copy with every object's keys in reverse order, as a store may hand a document back. */
function reordered(value: unknown): unknown {
    if (Array.isArray(value)) return value.map(reordered);
    if (value === null || typeof value !== 'object') return value;
    return Object.fromEntries(
        Object.entries(value)
            .reverse()
            .map(([key, entry]) => [key, reordered(entry)]),
    );
}

describe('RichEditor with format="json"', () => {
    it('reads a stored node that preserve keeps, and holds it when preserve does not', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const value = doc({ type: 'heading', attrs: { level: 2 }, content: [text('Chain wear')] });
        const kept = await mountJson({ value, features: ['bold'], preserve: ['heading2'] });

        expect(kept.editor.isEditable).toBe(true);
        expect(kept.editor.getHTML()).toContain('<h2>Chain wear</h2>');
        expect(error).not.toHaveBeenCalled();
        kept.unmount();

        const held = await mountJson({ value, features: ['bold'] });
        expect(held.editor.isEditable).toBe(false);
        expect(error).toHaveBeenCalledTimes(1);
    });

    it('reports the empty document, never null, for a document typed in and cleared', async () => {
        const onValueChange = vi.fn();
        const { editor, rerender } = await mountJson({ value: null, onValueChange });
        act(() => {
            editor.commands.insertContent('Spoke');
        });
        act(() => {
            editor.commands.selectAll();
            editor.commands.deleteSelection();
        });

        expect(onValueChange.mock.lastCall?.[0]).toEqual({
            type: 'doc',
            content: [{ type: 'paragraph' }],
        });
        const before = editor.state.doc;
        rerender({ value: null, onValueChange });
        expect(editor.state.doc).toBe(before);
    });

    it('seeds the document from JSON and reports getJSON() after an edit', async () => {
        const onValueChange = vi.fn();
        const value = doc(paragraph(text('Rim '), text('tape', [{ type: 'bold' }])));
        const { editor } = await mountJson({ value, onValueChange });

        expect(editor.getHTML()).toBe('<p>Rim <strong>tape</strong></p>');
        expect(onValueChange).not.toHaveBeenCalled();

        act(() => {
            editor.commands.insertContent('X');
        });
        const emitted = onValueChange.mock.lastCall?.[0] as RichEditorJson | undefined;
        expect(typeof emitted).toBe('object');
        expect(emitted).toEqual(editor.getJSON());
        expect(emitted?.content?.[0]?.content?.[0]).toEqual(text('XRim '));
    });

    it('leaves the caret where it is when a parent stores the document and hands it back', async () => {
        const handle: { current: Handle | null } = { current: null };
        function Parent() {
            const [value, setValue] = useState<RichEditorJson | null>(
                doc(paragraph(text('Rim tape'))),
            );
            // A store hands back a copy: a new object, its keys in another order.
            return (
                <RichEditor
                    ref={handle}
                    format="json"
                    value={value}
                    onValueChange={(next) => setValue(reordered(next) as RichEditorJson)}
                />
            );
        }
        render(<Parent />);
        await settle();
        const editor = handle.current!.editor!;
        const setContent = vi.spyOn(editor.commands, 'setContent');

        act(() => {
            editor.commands.setTextSelection(1);
            editor.commands.insertContent('X');
        });

        expect(editor.getHTML()).toBe('<p>XRim tape</p>');
        expect(editor.state.selection.from).toBe(2);
        expect(setContent).not.toHaveBeenCalled();
    });

    it('treats keys in another order and a default attribute left out as the same document', async () => {
        const list: RichEditorJson = {
            type: 'orderedList',
            content: [{ type: 'listItem', content: [paragraph(text('Hub'))] }],
        };
        const { editor, rerender } = await mountJson({ value: doc(list, paragraph()) });
        act(() => {
            editor.commands.setTextSelection(3);
        });
        const setContent = vi.spyOn(editor.commands, 'setContent');
        // `getJSON()` writes the list's `start` and `type`; the value given leaves them out.
        expect(editor.getJSON().content?.[0]?.attrs).toBeDefined();
        rerender({ value: { content: [{ ...list }, { type: 'paragraph' }], type: 'doc' } });
        await settle();
        expect(setContent).not.toHaveBeenCalled();
        expect(editor.state.selection.from).toBe(3);
    });

    it('re-seeds a changed document without reporting it, and clears on null', async () => {
        const onValueChange = vi.fn();
        const { editor, rerender } = await mountJson({
            value: doc(paragraph(text('Rear wheel truing'))),
            onValueChange,
        });

        rerender({ value: doc(paragraph(text('Front hub'))), onValueChange });
        await settle();
        expect(editor.getHTML()).toBe('<p>Front hub</p>');

        rerender({ value: null, onValueChange });
        await settle();
        expect(editor.isEmpty).toBe(true);
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('seeds from defaultValue as JSON', async () => {
        const { editor } = await mountJson({ defaultValue: doc(paragraph(text('Brake pads'))) });
        expect(editor.getHTML()).toBe('<p>Brake pads</p>');
    });

    it('shows a JSON value read-only and reports nothing', async () => {
        const onValueChange = vi.fn();
        const { editor, container } = await mountJson({
            value: doc(paragraph(text('Spoke tension'))),
            readonly: true,
            onValueChange,
        });
        expect(editor.isEditable).toBe(false);
        expect(container.textContent).toContain('Spoke tension');
        act(() => {
            editor.commands.insertContent('x');
        });
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('keeps every preset node with its attributes in the JSON it reports', async () => {
        const value = doc(
            paragraph(
                text('Ask '),
                { type: 'mention', attrs: { id: 'jb', label: 'Jonas Brandt' } },
                text(' to pay '),
                { type: 'mergeField', attrs: { token: 'total' } },
            ),
            {
                type: 'table',
                content: [
                    {
                        type: 'tableRow',
                        content: [
                            {
                                type: 'tableHeader',
                                attrs: { colspan: 2, rowspan: 1 },
                                content: [paragraph(text('Part'))],
                            },
                        ],
                    },
                    {
                        type: 'tableRow',
                        content: [
                            {
                                type: 'tableCell',
                                attrs: { colspan: 1, rowspan: 1 },
                                content: [paragraph(text('Spoke'))],
                            },
                            {
                                type: 'tableCell',
                                attrs: { colspan: 1, rowspan: 1 },
                                content: [paragraph(text('32'))],
                            },
                        ],
                    },
                ],
            },
            { type: 'image', attrs: { src: 'https://cdn.test/hub.jpg', alt: 'Hub' } },
            paragraph(text('end')),
        );
        const onValueChange = vi.fn();
        const { editor } = await mountJson({
            value,
            onValueChange,
            mentions: { items: async () => [] },
            tables: true,
            upload: async () => ({ src: 'https://cdn.test/a.jpg' }),
            mergeFields: { fields: [{ token: 'total', label: 'Total' }] },
        });

        expect(editor.isEditable).toBe(true);
        expect(editor.getJSON()).toEqual(value);
        act(() => {
            editor.commands.setTextSelection(editor.state.doc.content.size - 1);
            editor.commands.insertContent('!');
        });
        const emitted = onValueChange.mock.lastCall?.[0] as RichEditorJson | undefined;
        const first = emitted?.content?.[0]?.content;
        expect(first?.[1]).toEqual({ type: 'mention', attrs: { id: 'jb', label: 'Jonas Brandt' } });
        expect(first?.[3]).toEqual({ type: 'mergeField', attrs: { token: 'total' } });
        expect(emitted?.content?.[1]).toEqual(value.content?.[1]);
        expect(emitted?.content?.[2]).toEqual(value.content?.[2]);
    });

    it('holds a value its schema cannot read read-only, and reports nothing', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        // The library warns for content it cannot read: the value never reaches it.
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const onValueChange = vi.fn();
        const { editor, container } = await mountJson({
            value: doc(
                paragraph(text('Ask '), {
                    type: 'mention',
                    attrs: { id: 'jb', label: 'Jonas Brandt' },
                }),
            ),
            onValueChange,
        });

        expect(editor.isEditable).toBe(false);
        expect(editor.isEmpty).toBe(true);
        expect(warn).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledTimes(1);
        expect(String(error.mock.calls[0]?.[0])).toContain('could not read its JSON value');
        expect(
            container.querySelector<HTMLButtonElement>('[data-testid="rich-editor-bold"]')
                ?.disabled,
        ).toBe(true);
        act(() => {
            editor.commands.insertContent('x');
        });
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('lets the hold go when a value it reads arrives, and holds again for one it cannot', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const onValueChange = vi.fn();
        const unread = doc(paragraph({ type: 'mention', attrs: { id: 'jb', label: 'Jonas' } }));
        const { editor, container, rerender } = await mountJson({ value: unread, onValueChange });
        const bold = () =>
            (container.querySelector('[data-testid="rich-editor-bold"]') as HTMLButtonElement)
                .disabled;
        expect(editor.isEditable).toBe(false);

        rerender({ value: doc(paragraph(text('Brake pads'))), onValueChange });
        await settle();
        expect(editor.isEditable).toBe(true);
        expect(bold()).toBe(false);
        expect(editor.getHTML()).toBe('<p>Brake pads</p>');
        expect(onValueChange).not.toHaveBeenCalled();
        act(() => {
            editor.commands.insertContent('X');
        });
        expect(onValueChange).toHaveBeenCalledTimes(1);

        rerender({ value: unread, onValueChange });
        await settle();
        expect(editor.isEditable).toBe(false);
        expect(editor.isEmpty).toBe(true);
        expect(bold()).toBe(true);
        expect(error).toHaveBeenCalledTimes(2);
        expect(warn).not.toHaveBeenCalled();
        expect(onValueChange).toHaveBeenCalledTimes(1);
    });

    it('lets the hold go for null, the empty document it already draws', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { editor, rerender } = await mountJson({
            value: doc(paragraph({ type: 'mention', attrs: { id: 'jb', label: 'Jonas' } })),
        });
        expect(editor.isEditable).toBe(false);
        rerender({ value: null });
        await settle();
        expect(editor.isEditable).toBe(true);
    });

    it('keeps a read-only editor read-only when the hold is let go', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const unread = doc(paragraph({ type: 'mention', attrs: { id: 'jb', label: 'Jonas' } }));
        const { editor, rerender } = await mountJson({ value: unread, readonly: true });
        const good = doc(paragraph(text('Brake pads')));
        rerender({ value: good, readonly: true });
        await settle();
        expect(editor.getHTML()).toBe('<p>Brake pads</p>');
        expect(editor.isEditable).toBe(false);
        rerender({ value: good, readonly: false });
        await settle();
        expect(editor.isEditable).toBe(true);
    });

    it('names an unreadable value once under StrictMode, whose second build holds it too', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const handle: { current: Handle | null } = { current: null };
        render(
            <StrictMode>
                <RichEditor
                    ref={handle}
                    format="json"
                    value={doc(paragraph({ type: 'mention', attrs: { id: 'jb', label: 'Jonas' } }))}
                />
            </StrictMode>,
        );
        for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
            await settle();
        }
        await settle();
        const editor = handle.current!.editor!;
        expect(editor.isEditable).toBe(false);
        expect(editor.isEmpty).toBe(true);
        expect(warn).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledTimes(1);
        expect(String(error.mock.calls[0]?.[0])).toContain('could not read its JSON value');
    });

    it('clears two blank paragraphs and an empty list on null', async () => {
        const { editor, rerender } = await mountJson({ value: doc(paragraph(), paragraph()) });
        expect(editor.state.doc.childCount).toBe(2);
        rerender({ value: null });
        await settle();
        expect(editor.state.doc.childCount).toBe(1);
        expect(editor.getHTML()).toBe('<p></p>');

        rerender({
            value: doc({
                type: 'bulletList',
                content: [{ type: 'listItem', content: [paragraph()] }],
            }),
        });
        await settle();
        expect(editor.getHTML()).toContain('<ul>');
        rerender({ value: null });
        await settle();
        expect(editor.getHTML()).toBe('<p></p>');
    });

    it('draws no script link and no refused picture from a JSON value', async () => {
        const { editor } = await mountJson({
            value: doc(
                paragraph(
                    text('notes', [{ type: 'link', attrs: { href: 'javascript:alert(1)' } }]),
                ),
                { type: 'image', attrs: { src: 'javascript:alert(1)', alt: 'Hub' } },
            ),
            upload: async () => ({ src: 'https://cdn.test/a.jpg' }),
        });
        const dom = editor.view.dom;
        expect(dom.innerHTML).not.toContain('javascript:');
        expect(dom.querySelector('img')?.hasAttribute('src') ?? false).toBe(false);
    });

    it('binds HTML without the prop, as before', async () => {
        const onValueChange = vi.fn();
        const handle: { current: Handle | null } = { current: null };
        render(<RichEditor ref={handle} value="<p>Rim tape</p>" onValueChange={onValueChange} />);
        await settle();
        act(() => {
            handle.current!.editor!.commands.insertContent('X');
        });
        expect(onValueChange).toHaveBeenLastCalledWith('<p>XRim tape</p>');
    });

    it('keeps a numbered list’s start and a code block’s language under features and preserve', async () => {
        const list = (attrs: Record<string, unknown>): RichEditorJson => ({
            type: 'orderedList',
            attrs,
            content: [{ type: 'listItem', content: [paragraph(text('True the wheel'))] }],
        });
        const code: RichEditorJson = {
            type: 'codeBlock',
            attrs: { language: 'yaml' },
            content: [text('stem: 5')],
        };
        for (const lists of [
            { features: ['bold', 'orderedList', 'codeBlock'] as const },
            { features: ['bold'] as const, preserve: ['orderedList', 'codeBlock'] as const },
        ]) {
            const value = doc(paragraph(text('Order')), list({ start: 4, type: 'a' }), code);
            const onValueChange = vi.fn();
            const { editor, unmount } = await mountJson({ value, onValueChange, ...lists });
            act(() => {
                editor.commands.insertContentAt(1, 'X');
            });
            const reported = onValueChange.mock.lastCall?.[0] as RichEditorJson | undefined;
            unmount();
            expect(reported?.content?.slice(1, 3)).toEqual([list({ start: 4 }), code]);
        }
    });

    it('keeps neither in HTML under features', async () => {
        const handle: { current: Handle | null } = { current: null };
        render(
            <RichEditor
                ref={handle}
                defaultValue={
                    '<ol start="4"><li><p>True</p></li></ol><pre><code class="language-yaml">stem</code></pre>'
                }
                features={['orderedList', 'codeBlock']}
            />,
        );
        await settle();
        const html = handle.current!.editor!.getHTML();
        expect(html).toContain('<ol><li><p>True</p></li></ol><pre><code>stem</code></pre>');
    });
});

/** The value's type follows `format`; never rendered, only type-checked. */
export function typed(): void {
    void (<RichEditor value="<p>Spoke</p>" onValueChange={(html: string) => html} />);
    void (<RichEditor format="json" value={null} onValueChange={(next: RichEditorJson) => next} />);
    // @ts-expect-error — without `format="json"` the editor binds HTML, never a document
    void (<RichEditor value={{ type: 'doc' }} />);
    // @ts-expect-error — with `format="json"` the editor binds a document, never HTML
    void (<RichEditor format="json" value="<p>Spoke</p>" />);
    // @ts-expect-error — with `format="json"` the editor reports a document, never HTML
    void (<RichEditor format="json" onValueChange={(html: string) => html} />);
    // The component's props, read the way a caller reads them, are the HTML form's, as before
    // `format`, and its ref is the exported handle.
    const props: ComponentProps<typeof RichEditor> = { onValueChange: (html: string) => html };
    const ref: Ref<RichEditorExposed> | undefined = undefined as ComponentProps<
        typeof RichEditor
    >['ref'];
    void [props, ref];
}

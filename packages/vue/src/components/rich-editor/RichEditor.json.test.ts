import type { Editor } from '@tiptap/vue-3';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { RichEditorJson } from './index';
import RichEditor from './RichEditor.vue';

/**
 * `format="json"`: the value is the library's own document. It seeds the editor as JSON, every
 * edit emits `getJSON()`, and a value from outside is compared as a structure, never as text.
 */

const mounted: VueWrapper[] = [];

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

afterEach(() => {
    vi.restoreAllMocks();
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
    document.body.innerHTML = '';
});

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

/** Settles to wait for the editor: a cold load of the presets is slow under a full run. */
const LOAD_TRIES = 200;

/** The JSON form's props. */
type JsonProps = Parameters<typeof RichEditor<'json'>>[0];

const editorOf = (wrapper: VueWrapper): Editor | undefined =>
    (wrapper.vm as unknown as { editor: Editor | undefined }).editor;

/** Mounts a JSON editor and waits for it to be built. */
async function mountJson(props: Omit<JsonProps, 'format'>) {
    const wrapper = mount(RichEditor<'json'>, {
        props: { format: 'json', ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    for (let tries = 0; tries < LOAD_TRIES && editorOf(wrapper) === undefined; tries += 1) {
        await settle();
    }
    await settle();
    return { wrapper, editor: editorOf(wrapper)! };
}

const doc = (...content: RichEditorJson[]): RichEditorJson => ({ type: 'doc', content });
const paragraph = (...content: RichEditorJson[]): RichEditorJson => ({
    type: 'paragraph',
    content,
});
const text = (value: string, marks?: RichEditorJson['marks']): RichEditorJson =>
    marks === undefined ? { type: 'text', text: value } : { type: 'text', text: value, marks };

const lastEmitted = (wrapper: VueWrapper) =>
    wrapper.emitted('update:modelValue')?.at(-1)?.[0] as RichEditorJson | undefined;

describe('RichEditor with format="json"', () => {
    it('seeds the document from JSON and emits getJSON() after an edit', async () => {
        const value = doc(paragraph(text('Rim '), text('tape', [{ type: 'bold' }])));
        const { wrapper, editor } = await mountJson({ modelValue: value });

        expect(editor.getHTML()).toBe('<p>Rim <strong>tape</strong></p>');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();

        editor.commands.insertContent('X');
        const emitted = lastEmitted(wrapper);
        expect(typeof emitted).toBe('object');
        expect(emitted).toEqual(editor.getJSON());
        expect(emitted?.content?.[0]?.content?.[0]).toEqual(text('XRim '));
    });

    it('leaves the caret where it is for an equal document in a new object', async () => {
        const { wrapper, editor } = await mountJson({
            modelValue: doc(paragraph(text('Rim tape'))),
        });
        // Typed at the start, where a re-seed's jump to the end of the document is visible.
        editor.commands.setTextSelection(1);
        editor.commands.insertContent('X');
        expect(editor.state.selection.from).toBe(2);

        // The same document, written as a store would hand it back: keys in another order.
        await wrapper.setProps({
            modelValue: {
                content: [{ content: [{ text: 'XRim tape', type: 'text' }], type: 'paragraph' }],
                type: 'doc',
            },
        });
        await settle();
        expect(editor.state.selection.from).toBe(2);
        expect(editor.getHTML()).toBe('<p>XRim tape</p>');
    });

    it('treats a default attribute left out as the same document', async () => {
        const list: RichEditorJson = {
            type: 'orderedList',
            content: [{ type: 'listItem', content: [paragraph(text('Hub'))] }],
        };
        const { wrapper, editor } = await mountJson({ modelValue: doc(list, paragraph()) });
        editor.commands.setTextSelection(3);
        const before = editor.state.selection.from;
        // `getJSON()` writes the list's `start` and `type`; the value given leaves them out.
        expect(editor.getJSON().content?.[0]?.attrs).toBeDefined();
        await wrapper.setProps({ modelValue: doc({ ...list }, paragraph()) });
        await settle();
        expect(editor.state.selection.from).toBe(before);
    });

    it('re-seeds a changed document without emitting it, and clears on null', async () => {
        const { wrapper, editor } = await mountJson({
            modelValue: doc(paragraph(text('Rear wheel truing'))),
        });

        await wrapper.setProps({ modelValue: doc(paragraph(text('Front hub'))) });
        await settle();
        expect(editor.getHTML()).toBe('<p>Front hub</p>');

        await wrapper.setProps({ modelValue: null });
        await settle();
        expect(editor.isEmpty).toBe(true);
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('shows a JSON value read-only and emits nothing', async () => {
        const { wrapper, editor } = await mountJson({
            modelValue: doc(paragraph(text('Spoke tension'))),
            readonly: true,
        });
        expect(editor.isEditable).toBe(false);
        expect(wrapper.text()).toContain('Spoke tension');
        editor.commands.insertContent('x');
        await settle();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('keeps every preset node with its attributes in the JSON it emits', async () => {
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
        const { wrapper, editor } = await mountJson({
            modelValue: value,
            mentions: { items: async () => [] },
            tables: true,
            upload: async () => ({ src: 'https://cdn.test/a.jpg' }),
            mergeFields: { fields: [{ token: 'total', label: 'Total' }] },
        });

        expect(editor.isEditable).toBe(true);
        expect(editor.getJSON()).toEqual(value);
        editor.commands.setTextSelection(editor.state.doc.content.size - 1);
        editor.commands.insertContent('!');
        const emitted = lastEmitted(wrapper);
        const first = emitted?.content?.[0]?.content;
        expect(first?.[1]).toEqual({ type: 'mention', attrs: { id: 'jb', label: 'Jonas Brandt' } });
        expect(first?.[3]).toEqual({ type: 'mergeField', attrs: { token: 'total' } });
        expect(emitted?.content?.[1]).toEqual(value.content?.[1]);
        expect(emitted?.content?.[2]).toEqual(value.content?.[2]);
    });

    it('reads a stored node that preserve keeps, and holds it when preserve does not', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const value = doc({ type: 'heading', attrs: { level: 2 }, content: [text('Chain wear')] });
        const kept = await mountJson({
            modelValue: value,
            features: ['bold'],
            preserve: ['heading2'],
        });

        expect(kept.editor.isEditable).toBe(true);
        expect(kept.editor.getHTML()).toContain('<h2>Chain wear</h2>');
        expect(error).not.toHaveBeenCalled();

        const held = await mountJson({ modelValue: value, features: ['bold'] });
        expect(held.editor.isEditable).toBe(false);
        expect(error).toHaveBeenCalledTimes(1);
    });

    it('holds a value its schema cannot read read-only, and emits nothing', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        // The library warns for content it cannot read: the value never reaches it.
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { wrapper, editor } = await mountJson({
            modelValue: doc(
                paragraph(text('Ask '), {
                    type: 'mention',
                    attrs: { id: 'jb', label: 'Jonas Brandt' },
                }),
            ),
        });

        expect(editor.isEditable).toBe(false);
        expect(editor.isEmpty).toBe(true);
        expect(warn).not.toHaveBeenCalled();
        expect(error).toHaveBeenCalledTimes(1);
        expect(String(error.mock.calls[0]?.[0])).toContain('could not read its JSON value');
        expect(
            (wrapper.get('[data-testid="rich-editor-bold"]').element as HTMLButtonElement).disabled,
        ).toBe(true);
        editor.commands.insertContent('x');
        await settle();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('lets the hold go when a value it reads arrives, and holds again for one it cannot', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const unread = doc(paragraph({ type: 'mention', attrs: { id: 'jb', label: 'Jonas' } }));
        const { wrapper, editor } = await mountJson({ modelValue: unread });
        const bold = () =>
            (wrapper.get('[data-testid="rich-editor-bold"]').element as HTMLButtonElement).disabled;
        expect(editor.isEditable).toBe(false);

        await wrapper.setProps({ modelValue: doc(paragraph(text('Brake pads'))) });
        await settle();
        expect(editor.isEditable).toBe(true);
        expect(bold()).toBe(false);
        expect(editor.getHTML()).toBe('<p>Brake pads</p>');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        editor.commands.insertContent('X');
        expect(lastEmitted(wrapper)?.content?.[0]?.content?.[0]).toEqual(text('Brake padsX'));

        await wrapper.setProps({ modelValue: unread });
        await settle();
        expect(editor.isEditable).toBe(false);
        expect(editor.isEmpty).toBe(true);
        expect(bold()).toBe(true);
        expect(error).toHaveBeenCalledTimes(2);
        expect(warn).not.toHaveBeenCalled();
        expect(wrapper.emitted('update:modelValue')).toHaveLength(1);
    });

    it('lets the hold go for null, the empty document it already draws', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { wrapper, editor } = await mountJson({
            modelValue: doc(paragraph({ type: 'mention', attrs: { id: 'jb', label: 'Jonas' } })),
        });
        expect(editor.isEditable).toBe(false);
        await wrapper.setProps({ modelValue: null });
        await settle();
        expect(editor.isEditable).toBe(true);
    });

    it('keeps a read-only editor read-only when the hold is let go', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const { wrapper, editor } = await mountJson({
            modelValue: doc(paragraph({ type: 'mention', attrs: { id: 'jb', label: 'Jonas' } })),
            readonly: true,
        });
        await wrapper.setProps({ modelValue: doc(paragraph(text('Brake pads'))) });
        await settle();
        expect(editor.getHTML()).toBe('<p>Brake pads</p>');
        expect(editor.isEditable).toBe(false);
        await wrapper.setProps({ readonly: false });
        await settle();
        expect(editor.isEditable).toBe(true);
    });

    it('emits the empty document, never null, for a document typed in and cleared', async () => {
        const { wrapper, editor } = await mountJson({ modelValue: null });
        editor.commands.insertContent('Spoke');
        await settle();
        editor.commands.selectAll();
        editor.commands.deleteSelection();
        await settle();

        expect(lastEmitted(wrapper)).toEqual({ type: 'doc', content: [{ type: 'paragraph' }] });
        const before = editor.state.doc;
        await wrapper.setProps({ modelValue: null });
        await settle();
        expect(editor.state.doc).toBe(before);
    });

    it('clears two blank paragraphs and an empty list on null', async () => {
        const { wrapper, editor } = await mountJson({ modelValue: doc(paragraph(), paragraph()) });
        expect(editor.state.doc.childCount).toBe(2);
        await wrapper.setProps({ modelValue: null });
        await settle();
        expect(editor.state.doc.childCount).toBe(1);
        expect(editor.getHTML()).toBe('<p></p>');

        await wrapper.setProps({
            modelValue: doc({
                type: 'bulletList',
                content: [{ type: 'listItem', content: [paragraph()] }],
            }),
        });
        await settle();
        expect(editor.getHTML()).toContain('<ul>');
        await wrapper.setProps({ modelValue: null });
        await settle();
        expect(editor.getHTML()).toBe('<p></p>');
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('draws no script link and no refused picture from a JSON value', async () => {
        const { editor } = await mountJson({
            modelValue: doc(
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
        const wrapper = mount(RichEditor, {
            props: { modelValue: '<p>Rim tape</p>' },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await settle();
        editorOf(wrapper)!.commands.insertContent('X');
        expect(wrapper.emitted('update:modelValue')?.at(-1)?.[0]).toBe('<p>XRim tape</p>');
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
            const { wrapper, editor } = await mountJson({ modelValue: value, ...lists });
            editor.commands.insertContentAt(1, 'X');
            const reported = lastEmitted(wrapper);
            expect(reported?.content?.slice(1, 3)).toEqual([list({ start: 4 }), code]);
        }
    });

    it('keeps neither in HTML under features', async () => {
        const wrapper = mount(RichEditor, {
            props: {
                modelValue:
                    '<ol start="4"><li><p>True</p></li></ol><pre><code class="language-yaml">stem</code></pre>',
                features: ['orderedList', 'codeBlock'],
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        await settle();
        const html = editorOf(wrapper)!.getHTML();
        expect(html).toContain('<ol><li><p>True</p></li></ol><pre><code>stem</code></pre>');
    });
});

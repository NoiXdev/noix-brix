import type { Editor } from '@tiptap/vue-3';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { RichEditorJson } from './index';
import RichEditor from './RichEditor.vue';

/**
 * `trailingParagraph`: whether the editor keeps an empty paragraph after a last block that is not
 * one, and how a person gets below that block without it.
 */

const mounted: VueWrapper[] = [];

afterEach(() => {
    mounted.splice(0).forEach((wrapper) => wrapper.unmount());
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

const settle = () => new Promise((resolve) => setTimeout(resolve, 15));

type Props = Omit<Parameters<typeof RichEditor<'json'>>[0], 'format'>;

const editorOf = (wrapper: VueWrapper): Editor | undefined =>
    (wrapper.vm as unknown as { editor: Editor | undefined }).editor;

/** Mounts a JSON editor, waits for it, and reads what it reported last. */
async function mountEditor(props: Props) {
    const wrapper = mount(RichEditor<'json'>, {
        props: { format: 'json', ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    for (let tries = 0; tries < 200 && editorOf(wrapper) === undefined; tries += 1) await settle();
    await settle();
    return {
        editor: editorOf(wrapper)!,
        last: () => wrapper.emitted('update:modelValue')?.at(-1)?.[0] as RichEditorJson | undefined,
    };
}

const key = (editor: Editor, name: string) =>
    editor.view.dom.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );

const paragraph = (text: string): RichEditorJson => ({
    type: 'paragraph',
    content: [{ type: 'text', text }],
});
const doc = (...content: RichEditorJson[]): RichEditorJson => ({ type: 'doc', content });
const types = (value: RichEditorJson | undefined) => value?.content?.map((node) => node.type);

const TORQUE: RichEditorJson = {
    type: 'codeBlock',
    content: [{ type: 'text', text: 'stem 5 Nm' }],
};

describe('RichEditor trailingParagraph', () => {
    it('adds a paragraph after a last code block when it is not given, as before', async () => {
        const { editor, last } = await mountEditor({
            modelValue: doc(paragraph('Torque'), TORQUE),
        });
        editor.commands.insertContentAt(1, 'X');
        expect(types(last())).toEqual(['paragraph', 'codeBlock', 'paragraph']);
    });

    it('reports no extra paragraph for an edit elsewhere when it is false', async () => {
        const { editor, last } = await mountEditor({
            modelValue: doc(paragraph('Torque'), TORQUE),
            trailingParagraph: false,
        });
        editor.commands.setTextSelection(1);
        expect(last()).toBeUndefined();
        editor.commands.insertContentAt(1, 'X');
        expect(types(last())).toEqual(['paragraph', 'codeBlock']);
    });

    it('leaves a last code block by ArrowDown at its end', async () => {
        const { editor, last } = await mountEditor({
            modelValue: doc(TORQUE),
            trailingParagraph: false,
        });
        editor.commands.setTextSelection(editor.state.doc.content.size - 1);
        key(editor, 'ArrowDown');
        expect(types(last())).toEqual(['codeBlock', 'paragraph']);
        expect(editor.state.selection.$from.parent.type.name).toBe('paragraph');
    });

    it.each([
        ['a rule', { type: 'horizontalRule' }],
        ['a picture', { type: 'image', attrs: { src: '/bench.png' } }],
        [
            'a table',
            {
                type: 'table',
                content: [
                    {
                        type: 'tableRow',
                        content: [{ type: 'tableCell', content: [{ type: 'paragraph' }] }],
                    },
                ],
            },
        ],
    ])('reaches the cursor after %s with ArrowDown', async (_, node: RichEditorJson) => {
        const { editor, last } = await mountEditor({
            modelValue: doc(paragraph('Torque'), node),
            trailingParagraph: false,
            tables: true,
            upload: async () => ({ src: '/bench.png' }),
        });
        // The table from the end of its last cell, the others selected as a block.
        if (node.type === 'table') {
            editor.commands.setTextSelection(editor.state.doc.content.size - 4);
        } else editor.commands.setNodeSelection(8);
        key(editor, 'ArrowDown');
        const { selection } = editor.state;
        expect((selection.toJSON() as { type: string }).type).toBe('gapcursor');
        expect(selection.head).toBe(editor.state.doc.content.size);
        editor.commands.insertContent('Checked');
        expect(types(last())).toEqual(['paragraph', node.type, 'paragraph']);
    });
});

import type { Editor } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import type { RichEditorExposed, RichEditorJson } from './index';
import { RichEditor, type RichEditorProps } from './RichEditor';

/**
 * `trailingParagraph`: whether the editor keeps an empty paragraph after a last block that is not
 * one, and how a person gets below that block without it. The Vue suite's cases.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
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

type Props = Omit<RichEditorProps<'json'>, 'format' | 'ref' | 'onValueChange'>;

/** Mounts a JSON editor, waits for it, and collects what it reports. */
async function mountEditor(props: Props) {
    const handle: { current: RichEditorExposed | null } = { current: null };
    const reported = vi.fn<(value: RichEditorJson) => void>();
    render(<RichEditor ref={handle} format="json" onValueChange={reported} {...props} />);
    for (let tries = 0; tries < 200 && handle.current?.editor == null; tries += 1) await settle();
    await settle();
    return { editor: handle.current!.editor!, last: () => reported.mock.lastCall?.[0] };
}

const key = (editor: Editor, name: string) =>
    act(() => {
        editor.view.dom.dispatchEvent(
            new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
        );
    });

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
        const { editor, last } = await mountEditor({ value: doc(paragraph('Torque'), TORQUE) });
        act(() => void editor.commands.insertContentAt(1, 'X'));
        expect(types(last())).toEqual(['paragraph', 'codeBlock', 'paragraph']);
    });

    it('reports no extra paragraph for an edit elsewhere when it is false', async () => {
        const { editor, last } = await mountEditor({
            value: doc(paragraph('Torque'), TORQUE),
            trailingParagraph: false,
        });
        act(() => void editor.commands.setTextSelection(1));
        expect(last()).toBeUndefined();
        act(() => void editor.commands.insertContentAt(1, 'X'));
        expect(types(last())).toEqual(['paragraph', 'codeBlock']);
    });

    it('leaves a last code block by ArrowDown at its end', async () => {
        const { editor, last } = await mountEditor({
            value: doc(TORQUE),
            trailingParagraph: false,
        });
        act(() => void editor.commands.setTextSelection(editor.state.doc.content.size - 1));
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
            value: doc(paragraph('Torque'), node),
            trailingParagraph: false,
            tables: true,
            upload: async () => ({ src: '/bench.png' }),
        });
        act(() => {
            // The table from the end of its last cell, the others selected as a block.
            if (node.type === 'table') {
                editor.commands.setTextSelection(editor.state.doc.content.size - 4);
            } else editor.commands.setNodeSelection(8);
        });
        key(editor, 'ArrowDown');
        const { selection } = editor.state;
        expect((selection.toJSON() as { type: string }).type).toBe('gapcursor');
        expect(selection.head).toBe(editor.state.doc.content.size);
        act(() => void editor.commands.insertContent('Checked'));
        expect(types(last())).toEqual(['paragraph', node.type, 'paragraph']);
    });
});

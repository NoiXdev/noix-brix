import type { Editor } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RichEditor } from './RichEditor';

/**
 * A preset whose library cannot be loaded: the table library stands for one that is not
 * installed, so its `import()` rejects. The editor must still appear, without the presets. The
 * Vue suite's case.
 */
vi.mock('@tiptap/extension-table', () => {
    throw new Error('Cannot find package @tiptap/extension-table');
});

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

describe('RichEditor with a preset that cannot be loaded', () => {
    it('draws today’s editor, says which package to install and calls onPresetError', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const onPresetError = vi.fn();
        const handle: { current: { editor: Editor | null } | null } = { current: null };
        const { container } = render(
            <RichEditor
                ref={handle as never}
                defaultValue="<p>Bench 3</p>"
                tables
                onPresetError={onPresetError}
            />,
        );
        for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
            await settle();
        }
        await settle();

        const editor = handle.current?.editor;
        expect(editor).toBeTruthy();
        expect(editor!.getHTML()).toBe('<p>Bench 3</p>');
        expect(Object.keys(editor!.schema.nodes)).not.toContain('table');
        expect(container.querySelector('[contenteditable="true"]')).not.toBeNull();
        // No table menu for a schema without tables, and none of the table's content styles.
        expect(container.querySelector('[data-testid="rich-editor-table"]')).toBeNull();
        expect(editor!.view.dom.className).not.toContain('[&_th]');

        const said = error.mock.calls.filter(([first]) => String(first).includes('RichEditor'));
        expect(said).toHaveLength(1);
        expect(String(said[0]?.[0])).toContain('@tiptap/extension-table');
        expect(onPresetError).toHaveBeenCalledTimes(1);
        // The reason is the rejected import's, handed on as it came.
        expect(onPresetError.mock.calls[0]?.[0]).toBeInstanceOf(Error);
        expect(said[0]?.[1]).toBe(onPresetError.mock.calls[0]?.[0]);
    });
});

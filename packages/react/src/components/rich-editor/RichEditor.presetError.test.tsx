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

    /** Mounts a controlled editor with all three presets and waits for the failed load. */
    async function mountFailed(value: string) {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const onPresetError = vi.fn();
        const onValueChange = vi.fn();
        const handle: { current: { editor: Editor | null } | null } = { current: null };
        const view = render(
            <RichEditor
                ref={handle as never}
                value={value}
                onValueChange={onValueChange}
                mentions={{ items: async () => [] }}
                tables
                upload={async () => ({ src: 'https://x.test/a.jpg' })}
                onPresetError={onPresetError}
            />,
        );
        for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
            await settle();
        }
        await settle();
        return { ...view, editor: handle.current!.editor!, onPresetError, onValueChange };
    }

    it('holds a value the plain schema would flatten read-only, and emits nothing', async () => {
        const value =
            '<p>Bench 3 <span data-type="mention" data-id="jb" data-label="Jonas Brandt">@Jonas Brandt</span></p>' +
            '<table><tbody><tr><th><p>Part</p></th><th><p>Qty</p></th></tr>' +
            '<tr><td><p>Spoke</p></td><td><p>32</p></td></tr></tbody></table>' +
            '<img src="https://cdn.test/hub.jpg" alt="Hub"><p>end</p>';
        const { container, editor, onPresetError, onValueChange } = await mountFailed(value);

        expect(onPresetError).toHaveBeenCalledTimes(1);
        expect(editor.isEditable).toBe(false);
        expect(container.querySelector('[contenteditable="true"]')).toBeNull();
        // The text is shown as the plain schema can show it.
        expect(container.textContent).toContain('Spoke');

        // Every way an edit could reach the parent: a command, a toolbar press, a typed key.
        act(() => {
            editor.commands.insertContent('x');
        });
        const bold = container.querySelector<HTMLButtonElement>(
            '[data-testid="rich-editor-bold"]',
        )!;
        expect(bold.disabled).toBe(true);
        act(() => bold.click());
        act(() => {
            editor.view.dom.dispatchEvent(
                new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true }),
            );
        });
        await settle();
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('offers the plain editor when the value loses nothing under the plain schema', async () => {
        const { container, editor, onPresetError, onValueChange } = await mountFailed(
            '<p>Bench 3 <strong>today</strong></p>',
        );
        expect(onPresetError).toHaveBeenCalledTimes(1);
        expect(editor.isEditable).toBe(true);
        expect(container.querySelector('[contenteditable="true"]')).not.toBeNull();
        // Made editable without a word to the parent; an edit is then reported.
        expect(onValueChange).not.toHaveBeenCalled();
        act(() => {
            editor.commands.insertContent('x');
        });
        expect(onValueChange).toHaveBeenCalledTimes(1);
    });
});

import type { Editor } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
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
// The suggestion library stands for one that is not installed as well, and so does the mention
// library, which needs it: the merge fields' typed trigger cannot be loaded, and with the mention
// preset beside it the mention's failure is the one that decides.
vi.mock('@tiptap/suggestion', () => {
    throw new Error('Cannot find package @tiptap/suggestion');
});
vi.mock('@tiptap/extension-mention', () => {
    throw new Error('Cannot find package @tiptap/suggestion');
});

// The menu a toolbar action with `items` opens stands for a chunk that could not be fetched.
vi.mock('./RichEditorActionMenu', () => {
    throw new Error('Failed to fetch dynamically imported module');
});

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
        for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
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
        for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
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

    it('holds a JSON value read-only when it holds a preset node, and offers a plain one', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const mountJson = async (value: object) => {
            const onPresetError = vi.fn();
            const onValueChange = vi.fn();
            const handle: { current: { editor: Editor | null } | null } = { current: null };
            render(
                <RichEditor
                    ref={handle as never}
                    format="json"
                    value={value}
                    tables
                    onPresetError={onPresetError}
                    onValueChange={onValueChange}
                />,
            );
            for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
                await settle();
            }
            await settle();
            return { editor: handle.current!.editor!, onPresetError, onValueChange };
        };
        const cell = { type: 'tableCell', content: [{ type: 'paragraph' }] };
        const held = await mountJson({
            type: 'doc',
            content: [{ type: 'table', content: [{ type: 'tableRow', content: [cell] }] }],
        });
        expect(held.onPresetError).toHaveBeenCalledTimes(1);
        expect(held.editor.isEditable).toBe(false);
        act(() => {
            held.editor.commands.insertContent('x');
        });
        expect(held.onValueChange).not.toHaveBeenCalled();

        const plain = await mountJson({
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Bench 3' }] }],
        });
        expect(plain.editor.isEditable).toBe(true);
        act(() => {
            plain.editor.commands.insertContent('x');
        });
        expect(typeof plain.onValueChange.mock.calls[0]?.[0]).toBe('object');
    });

    describe('the merge fields, whose typed trigger cannot be loaded', () => {
        const FIELDS = [{ token: 'total', label: 'Total', group: 'Job' }];

        async function mountFields(extra: Record<string, unknown> = {}) {
            const onPresetError = vi.fn();
            const handle: { current: { editor: Editor | null } | null } = { current: null };
            const view = render(
                <RichEditor
                    ref={handle as never}
                    defaultValue="<p>Pay {{total}}</p>"
                    mergeFields={{ fields: FIELDS }}
                    onPresetError={onPresetError}
                    {...extra}
                />,
            );
            for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
                await settle();
            }
            await settle();
            return { ...view, onPresetError, editor: handle.current!.editor! };
        }

        it('keeps the chips, the menu and the typed braces, says so once and stays editable', async () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const { container, editor, onPresetError } = await mountFields();
            expect(editor.isEditable).toBe(true);
            expect(editor.view.dom.querySelectorAll('[data-type="merge-field"]')).toHaveLength(1);
            expect(container.querySelector('[data-testid="rich-editor-fields"]')).not.toBeNull();
            const said = error.mock.calls.filter(([first]) => String(first).includes('RichEditor'));
            expect(said).toHaveLength(1);
            expect(String(said[0]?.[0])).toContain('@tiptap/suggestion');
            expect(String(said[0]?.[0])).toContain('@tiptap/pm');
            expect(onPresetError).toHaveBeenCalledTimes(1);

            await act(async () => {
                editor.commands.focus('end');
                editor.commands.insertContent(' {{to');
            });
            await settle();
            expect(
                document.body.querySelector('[data-slot="rich-editor-mention-list"]'),
            ).toBeNull();
            await act(async () => {
                const { view } = editor;
                for (const character of 'tal}}') {
                    const from = view.state.selection.from;
                    const handled = view.someProp('handleTextInput', (handle) =>
                        handle(view, from, from, character, () =>
                            view.state.tr.insertText(character, from, from),
                        ),
                    );
                    if (handled !== true) {
                        view.dispatch(view.state.tr.insertText(character, from, from));
                    }
                }
            });
            expect(editor.view.dom.querySelectorAll('[data-type="merge-field"]')).toHaveLength(2);
            expect(editor.getHTML()).toBe('<p>Pay {{total}} {{total}}</p>');
        });

        it('keeps the existing rule with the mention preset beside it', async () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            const { container, editor, onPresetError } = await mountFields({
                mentions: { items: async () => [] },
            });
            expect(Object.keys(editor.schema.nodes)).not.toContain('mergeField');
            expect(editor.isEditable).toBe(true);
            expect(editor.getHTML()).toBe('<p>Pay {{total}}</p>');
            expect(onPresetError).toHaveBeenCalledTimes(1);
            expect(container.querySelector('[data-testid="rich-editor-fields"]')).toBeNull();
        });
    });
});

describe('RichEditor with a toolbar menu that cannot be loaded', () => {
    it('keeps the action disabled and says so once', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const action = {
            key: 'snippets',
            label: 'Snippets',
            icon: null,
            items: [{ key: 'hours', label: 'Opening hours paragraph', run: () => undefined }],
        };
        const { rerender } = render(
            <RichEditor defaultValue="<p>Bench 3</p>" toolbarActions={[action]} />,
        );
        for (let tries = 0; tries < 10; tries += 1) await settle();
        // A new list that still wants the menu asks for nothing again and says nothing again.
        rerender(<RichEditor defaultValue="<p>Bench 3</p>" toolbarActions={[{ ...action }]} />);
        for (let tries = 0; tries < 5; tries += 1) await settle();
        const button = document.body.querySelector<HTMLButtonElement>(
            '[data-testid="rich-editor-action"]',
        )!;
        expect(button.disabled).toBe(true);
        expect(button.getAttribute('aria-haspopup')).toBe('menu');
        expect(error).toHaveBeenCalledTimes(1);
        expect(String(error.mock.calls[0]?.[0])).toContain('toolbar actions with `items`');
    });
});

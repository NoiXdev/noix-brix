import type { Editor } from '@tiptap/vue-3';
import { mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import RichEditor from './RichEditor.vue';
import type { RichEditorJson } from './value';

/**
 * A preset whose library cannot be loaded: the table library stands for one that is not
 * installed, so its `import()` rejects. The editor must still appear, without the presets.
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
vi.mock('./RichEditorActionMenu.vue', () => {
    throw new Error('Failed to fetch dynamically imported module');
});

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

const editorOf = (wrapper: VueWrapper): Editor | undefined =>
    (wrapper.vm as unknown as { editor: Editor | undefined }).editor;

describe('RichEditor with a preset that cannot be loaded', () => {
    it('draws today’s editor, says which package to install and emits preset-error', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const wrapper = mount(RichEditor, {
            props: { modelValue: '<p>Bench 3</p>', tables: true },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        for (let tries = 0; tries < LOAD_TRIES && editorOf(wrapper) === undefined; tries += 1) {
            await settle();
        }

        const editor = editorOf(wrapper);
        expect(editor).toBeDefined();
        expect(editor!.getHTML()).toBe('<p>Bench 3</p>');
        expect(Object.keys(editor!.schema.nodes)).not.toContain('table');
        expect(wrapper.find('[contenteditable="true"]').exists()).toBe(true);
        // No table menu for a schema without tables, and none of the table's content styles.
        expect(wrapper.find('[data-testid="rich-editor-table"]').exists()).toBe(false);
        expect(editor!.view.dom.className).not.toContain('[&_th]');

        expect(error).toHaveBeenCalledTimes(1);
        expect(String(error.mock.calls[0]?.[0])).toContain('@tiptap/extension-table');
        const emitted = wrapper.emitted('preset-error');
        expect(emitted).toHaveLength(1);
        // The reason is the rejected import's, handed on as it came.
        expect(emitted?.[0]?.[0]).toBeInstanceOf(Error);
        expect(error.mock.calls[0]?.[1]).toBe(emitted?.[0]?.[0]);
    });

    /** Mounts an editor with all three presets and waits for the failed load. */
    async function mountFailed(modelValue: string) {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        const wrapper = mount(RichEditor, {
            props: {
                modelValue,
                mentions: { items: async () => [] },
                tables: true,
                upload: async () => ({ src: 'https://x.test/a.jpg' }),
            },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        for (let tries = 0; tries < LOAD_TRIES && editorOf(wrapper) === undefined; tries += 1) {
            await settle();
        }
        await settle();
        return { wrapper, editor: editorOf(wrapper)! };
    }

    it('holds a value the plain schema would flatten read-only, and emits nothing', async () => {
        const value =
            '<p>Bench 3 <span data-type="mention" data-id="jb" data-label="Jonas Brandt">@Jonas Brandt</span></p>' +
            '<table><tbody><tr><th><p>Part</p></th><th><p>Qty</p></th></tr>' +
            '<tr><td><p>Spoke</p></td><td><p>32</p></td></tr></tbody></table>' +
            '<img src="https://cdn.test/hub.jpg" alt="Hub"><p>end</p>';
        const { wrapper, editor } = await mountFailed(value);

        expect(wrapper.emitted('preset-error')).toHaveLength(1);
        expect(editor.isEditable).toBe(false);
        expect(wrapper.find('[contenteditable="true"]').exists()).toBe(false);
        // The text is shown as the plain schema can show it.
        expect(wrapper.text()).toContain('Spoke');

        // Every way an edit could reach the parent: a command, a toolbar press, a typed key.
        editor.commands.insertContent('x');
        const bold = wrapper.find('[data-testid="rich-editor-bold"]');
        expect((bold.element as HTMLButtonElement).disabled).toBe(true);
        (bold.element as HTMLButtonElement).click();
        editor.view.dom.dispatchEvent(
            new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true }),
        );
        await settle();
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
    });

    it('offers the plain editor when the value loses nothing under the plain schema', async () => {
        const { wrapper, editor } = await mountFailed('<p>Bench 3 <strong>today</strong></p>');
        expect(wrapper.emitted('preset-error')).toHaveLength(1);
        expect(editor.isEditable).toBe(true);
        expect(wrapper.find('[contenteditable="true"]').exists()).toBe(true);
        // Made editable without a word to the parent; an edit is then reported.
        expect(wrapper.emitted('update:modelValue')).toBeUndefined();
        editor.commands.insertContent('x');
        expect(wrapper.emitted('update:modelValue')).toHaveLength(1);
    });

    it('holds a JSON value read-only when it holds a preset node, and offers a plain one', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => {});
        vi.spyOn(console, 'warn').mockImplementation(() => {});
        const mountJson = async (modelValue: RichEditorJson) => {
            const wrapper = mount(RichEditor<'json'>, {
                props: { format: 'json', modelValue, tables: true },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            for (let tries = 0; tries < LOAD_TRIES && editorOf(wrapper) === undefined; tries += 1) {
                await settle();
            }
            await settle();
            return { wrapper, editor: editorOf(wrapper)! };
        };
        const cell = { type: 'tableCell', content: [{ type: 'paragraph' }] };
        const held = await mountJson({
            type: 'doc',
            content: [{ type: 'table', content: [{ type: 'tableRow', content: [cell] }] }],
        });
        expect(held.wrapper.emitted('preset-error')).toHaveLength(1);
        expect(held.editor.isEditable).toBe(false);
        held.editor.commands.insertContent('x');
        await settle();
        expect(held.wrapper.emitted('update:modelValue')).toBeUndefined();

        const plain = await mountJson({
            type: 'doc',
            content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Bench 3' }] }],
        });
        expect(plain.editor.isEditable).toBe(true);
        plain.editor.commands.insertContent('x');
        expect(typeof plain.wrapper.emitted('update:modelValue')?.[0]?.[0]).toBe('object');
    });

    describe('the merge fields, whose typed trigger cannot be loaded', () => {
        const FIELDS = [{ token: 'total', label: 'Total', group: 'Job' }];

        it('keeps the chips, the menu and the typed braces, says so once and stays editable', async () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const wrapper = mount(RichEditor, {
                props: { modelValue: '<p>Pay {{total}}</p>', mergeFields: { fields: FIELDS } },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            for (let tries = 0; tries < LOAD_TRIES && editorOf(wrapper) === undefined; tries += 1) {
                await settle();
            }
            await settle();
            const editor = editorOf(wrapper)!;
            expect(editor.isEditable).toBe(true);
            expect(editor.view.dom.querySelectorAll('[data-type="merge-field"]')).toHaveLength(1);
            expect(wrapper.find('[data-testid="rich-editor-fields"]').exists()).toBe(true);
            expect(error).toHaveBeenCalledTimes(1);
            expect(String(error.mock.calls[0]?.[0])).toContain('@tiptap/suggestion');
            expect(String(error.mock.calls[0]?.[0])).toContain('@tiptap/pm');
            expect(wrapper.emitted('preset-error')).toHaveLength(1);

            editor.commands.focus('end');
            editor.commands.insertContent(' {{to');
            await settle();
            expect(
                document.body.querySelector('[data-slot="rich-editor-mention-list"]'),
            ).toBeNull();
            expect(editor.view.dom.querySelectorAll('[data-type="merge-field"]')).toHaveLength(1);
            const { view } = editor;
            for (const character of 'tal}}') {
                const from = view.state.selection.from;
                const handled = view.someProp('handleTextInput', (handle) =>
                    handle(view, from, from, character, () =>
                        view.state.tr.insertText(character, from, from),
                    ),
                );
                if (handled !== true)
                    view.dispatch(view.state.tr.insertText(character, from, from));
            }
            expect(editor.view.dom.querySelectorAll('[data-type="merge-field"]')).toHaveLength(2);
            expect(editor.getHTML()).toBe('<p>Pay {{total}} {{total}}</p>');
        });

        it('says nothing and emits nothing once unmounted before the failure arrives', async () => {
            const error = vi.spyOn(console, 'error').mockImplementation(() => {});
            const wrapper = mount(RichEditor, {
                props: { modelValue: '<p>Pay {{total}}</p>', mergeFields: { fields: FIELDS } },
                attachTo: document.body,
            });
            wrapper.unmount();
            for (let tries = 0; tries < 10; tries += 1) await settle();
            expect(error).not.toHaveBeenCalled();
            expect(wrapper.emitted('preset-error')).toBeUndefined();
        });

        it('keeps the existing rule with the mention preset beside it', async () => {
            vi.spyOn(console, 'error').mockImplementation(() => {});
            const wrapper = mount(RichEditor, {
                props: {
                    modelValue: '<p>Pay {{total}}</p>',
                    mergeFields: { fields: FIELDS },
                    mentions: { items: async () => [] },
                },
                attachTo: document.body,
            });
            mounted.push(wrapper);
            for (let tries = 0; tries < LOAD_TRIES && editorOf(wrapper) === undefined; tries += 1) {
                await settle();
            }
            await settle();
            const editor = editorOf(wrapper)!;
            expect(Object.keys(editor.schema.nodes)).not.toContain('mergeField');
            expect(editor.isEditable).toBe(true);
            expect(editor.getHTML()).toBe('<p>Pay {{total}}</p>');
            expect(wrapper.emitted('preset-error')).toHaveLength(1);
            expect(wrapper.find('[data-testid="rich-editor-fields"]').exists()).toBe(false);
        });
    });
});

describe('RichEditor with a toolbar menu that cannot be loaded', () => {
    it('keeps the action disabled and says so once', async () => {
        const error = vi.spyOn(console, 'error').mockImplementation(() => {});
        const action = {
            key: 'snippets',
            label: 'Snippets',
            icon: { render: () => null },
            items: [{ key: 'hours', label: 'Opening hours paragraph', run: () => undefined }],
        };
        const wrapper = mount(RichEditor, {
            props: { modelValue: '<p>Bench 3</p>', toolbarActions: [action] },
            attachTo: document.body,
        });
        mounted.push(wrapper);
        for (let tries = 0; tries < 10; tries += 1) await settle();
        // A new list that still wants the menu asks for nothing again and says nothing again.
        await wrapper.setProps({ toolbarActions: [{ ...action }] });
        for (let tries = 0; tries < 5; tries += 1) await settle();
        const button = wrapper.get('[data-testid="rich-editor-action"]');
        expect(button.attributes('disabled')).toBeDefined();
        expect(button.attributes('aria-haspopup')).toBe('menu');
        expect(error).toHaveBeenCalledTimes(1);
        expect(String(error.mock.calls[0]?.[0])).toContain('toolbar actions with `items`');
    });
});

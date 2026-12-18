import type { Editor } from '@tiptap/vue-3';
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { defineComponent, h, ref } from 'vue';
import { RICH_MERGE_FIELD_RULES } from '../prose/contentRules';
import RichEditor from './RichEditor.vue';
import type { RichEditorMergeFields } from './presets';

/**
 * The merge-field preset, through the editor: the value holds plain `{{token}}` text, and every
 * token outside code is drawn as a chip. The real libraries throughout, with each optional one
 * recorded as it is loaded.
 */

const { loaded } = vi.hoisted(() => ({ loaded: new Set<string>() }));
for (const name of [
    '@tiptap/extension-mention',
    '@tiptap/extension-table',
    '@tiptap/extension-image',
    '@tiptap/suggestion',
    '@tiptap/pm/state',
    '@tiptap/pm/view',
]) {
    vi.doMock(name, async (importOriginal) => {
        loaded.add(name);
        return importOriginal();
    });
}

const mounted: VueWrapper[] = [];

afterEach(() => {
    vi.restoreAllMocks();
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

/** The bicycle workshop's fields, as the approved page lists them. */
const FIELDS = [
    { token: 'first_name', label: 'First name', group: 'Customer' },
    { token: 'last_name', label: 'Last name', group: 'Customer' },
    { token: 'job_number', label: 'Job number', group: 'Job' },
    { token: 'bike', label: 'Bike', group: 'Job' },
    { token: 'total', label: 'Total', group: 'Job' },
    { token: 'ready_on', label: 'Ready on', group: 'Job' },
    { token: 'workshop_name', label: 'Workshop name', group: 'Workshop' },
    { token: 'opening_hours', label: 'Opening hours', group: 'Workshop' },
] as const;

const NOTICE = '<p>Hello {{first_name}}, your {{bike}} is ready.</p>';

const editorOf = (wrapper: VueWrapper): Editor =>
    (wrapper.vm as unknown as { editor: Editor }).editor;

async function mountFields(
    props: Partial<InstanceType<typeof RichEditor>['$props']> = {},
    mergeFields: RichEditorMergeFields = { fields: FIELDS, trigger: false },
) {
    const wrapper = mount(RichEditor, {
        props: { modelValue: NOTICE, mergeFields, ...props },
        attachTo: document.body,
    });
    mounted.push(wrapper);
    for (let tries = 0; tries < 40 && editorOf(wrapper) === undefined; tries += 1) {
        await settle();
    }
    await settle();
    return wrapper;
}

/** Types `text` one character at a time through the library's text input, as a keyboard does. */
async function typeText(editor: Editor, text: string) {
    for (const character of text) {
        const { view } = editor;
        const { from, to } = view.state.selection;
        const handled = view.someProp('handleTextInput', (handle) =>
            handle(view, from, to, character, () => view.state.tr.insertText(character, from, to)),
        );
        if (handled !== true) view.dispatch(view.state.tr.insertText(character, from, to));
    }
    await flushPromises();
    await settle();
}

async function key(editor: Editor, name: string) {
    editor.view.dom.dispatchEvent(
        new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
    );
    await flushPromises();
    await settle();
}

const chips = (editor: Editor) => [
    ...editor.view.dom.querySelectorAll<HTMLElement>('[data-type="merge-field"]'),
];
const shown = (chip: Element | undefined) =>
    chip?.querySelector('span[aria-hidden="true"]')?.textContent;
const said = (wrapper: VueWrapper) => wrapper.get('[role="status"]').text();
const updates = (wrapper: VueWrapper) =>
    (wrapper.emitted('update:modelValue') ?? []).map((call) => String(call[0]));

describe('RichEditor merge fields', () => {
    it('draws a stored value as chips, and writes it back unchanged', async () => {
        const wrapper = await mountFields();
        const editor = editorOf(wrapper);
        expect(chips(editor).map(shown)).toEqual(['First name', 'Bike']);
        expect(editor.getHTML()).toBe(NOTICE);
        expect(updates(wrapper)).toEqual([]);
    });

    it('reads spaces inside the braces, and writes none at the first edit', async () => {
        const wrapper = await mountFields({ modelValue: '<p>Hello {{ first_name }}</p>' });
        const editor = editorOf(wrapper);
        expect(chips(editor).map(shown)).toEqual(['First name']);
        expect(updates(wrapper)).toEqual([]);
        editor.commands.focus('end');
        editor.commands.insertContent('!');
        expect(updates(wrapper).at(-1)).toBe('<p>Hello {{first_name}}!</p>');
    });

    it('never writes the chip as an element, with or without a feature list', async () => {
        for (const features of [undefined, ['bold'] as const]) {
            const wrapper = await mountFields({
                modelValue: '<p>Job total <strong>{{total}}</strong></p>',
                ...(features === undefined ? {} : { features: [...features] }),
            });
            const editor = editorOf(wrapper);
            expect(editor.getHTML()).toBe('<p>Job total <strong>{{total}}</strong></p>');
            expect(
                editor.view.dom.querySelector('strong [data-type="merge-field"]'),
            ).not.toBeNull();
            editor.commands.focus('end');
            editor.commands.insertContent(' ok');
            expect(updates(wrapper).join()).not.toContain('data-type');
        }
    });

    it('marks a token the list does not hold, and writes it back unchanged', async () => {
        const value = '<p>Size {{frame_size}}</p>';
        const wrapper = await mountFields({ modelValue: value });
        const editor = editorOf(wrapper);
        const [chip] = chips(editor);
        expect(chip?.hasAttribute('data-unknown')).toBe(true);
        expect(shown(chip)).toBe('frame_size');
        expect(chip?.querySelector('[data-merge-field-name]')?.textContent).toBe(
            'frame_size, unknown field',
        );
        expect(editor.getHTML()).toBe(value);
    });

    it('re-seeds a value from outside with chips, and reports nothing', async () => {
        const wrapper = await mountFields();
        const editor = editorOf(wrapper);
        await wrapper.setProps({ modelValue: '<p>Ready on {{ready_on}}</p>' });
        await settle();
        expect(chips(editor).map(shown)).toEqual(['Ready on']);
        expect(editor.getHTML()).toBe('<p>Ready on {{ready_on}}</p>');
        expect(updates(wrapper)).toEqual([]);
    });

    it('leaves a token in inline code and in a code block as text', async () => {
        const value = '<p><code>{{bike}}</code></p><pre><code>{{total}}</code></pre>';
        const wrapper = await mountFields({ modelValue: value });
        const editor = editorOf(wrapper);
        expect(chips(editor)).toHaveLength(0);
        expect(editor.getHTML()).toBe(value);
    });

    it('steps over a chip in one press and removes it whole in one press', async () => {
        const wrapper = await mountFields({ modelValue: '<p>A {{bike}} B</p>' });
        const editor = editorOf(wrapper);
        // The caret right before the chip: the paragraph opens at 1, "A " takes two positions.
        editor.commands.setTextSelection(3);
        await key(editor, 'ArrowRight');
        expect(editor.state.selection.from).toBe(4);
        await key(editor, 'ArrowLeft');
        expect(editor.state.selection.from).toBe(3);
        editor.commands.setTextSelection(4);
        await key(editor, 'Backspace');
        expect(editor.getHTML()).toBe('<p>A  B</p>');
    });

    it('copies a chip as its {{token}} text', async () => {
        const wrapper = await mountFields({ modelValue: '<p>A {{bike}} B</p>' });
        const editor = editorOf(wrapper);
        editor.commands.setNodeSelection(3);
        const { dom, text } = editor.view.serializeForClipboard(editor.state.selection.content());
        expect(text).toBe('{{bike}}');
        expect(dom.innerHTML).toContain('{{bike}}');
        expect(dom.innerHTML).not.toContain('data-token');
    });

    it('marks a selected chip as the library selects a node', async () => {
        const wrapper = await mountFields({ modelValue: '<p>A {{bike}} B</p>' });
        const editor = editorOf(wrapper);
        editor.commands.setNodeSelection(3);
        await settle();
        expect(editor.state.selection.constructor.name).toBe('NodeSelection');
        expect(chips(editor)[0]?.classList.contains('ProseMirror-selectednode')).toBe(true);
    });

    it('turns a typed token into a chip as the second brace is typed, and says so', async () => {
        const wrapper = await mountFields({ modelValue: '<p></p>' });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        await typeText(editor, 'Pay {{total}');
        expect(chips(editor)).toHaveLength(0);
        await typeText(editor, '}');
        expect(chips(editor).map(shown)).toEqual(['Total']);
        expect(editor.getHTML()).toBe('<p>Pay {{total}}</p>');
        expect(said(wrapper)).toBe('Field Total inserted');
        await typeText(editor, ' {{frame_size}}');
        expect(said(wrapper)).toBe('Unknown field frame_size');
        expect(chips(editor)[1]?.hasAttribute('data-unknown')).toBe(true);
    });

    it('leaves a token typed in inline code as text', async () => {
        const wrapper = await mountFields({ modelValue: '<p><code>x</code></p>' });
        const editor = editorOf(wrapper);
        editor.commands.setTextSelection(2);
        await typeText(editor, '{{total}}');
        expect(chips(editor)).toHaveLength(0);
        expect(editor.getHTML()).toContain('{{total}}');
    });

    it('turns a pasted token into a chip, as text and as HTML, and says nothing', async () => {
        const wrapper = await mountFields({ modelValue: '<p></p>' });
        const editor = editorOf(wrapper);
        editor.commands.focus('end');
        editor.view.pasteText('Job {{job_number}}', new Event('paste') as ClipboardEvent);
        await settle();
        expect(chips(editor).map(shown)).toEqual(['Job number']);
        editor.view.pasteHTML('<p>Bike {{bike}}</p>', new Event('paste') as ClipboardEvent);
        await settle();
        expect(chips(editor).map(shown)).toEqual(['Job number', 'Bike']);
        expect(said(wrapper)).toBe('');
        expect(updates(wrapper).join()).not.toContain('data-type');
    });

    it('inserts a field at the caret with insertMergeField, and says so', async () => {
        const wrapper = await mountFields({ modelValue: '<p>Pay:</p>' });
        const editor = editorOf(wrapper);
        editor.commands.setTextSelection(5);
        const insert = (wrapper.vm as unknown as { insertMergeField(token: string): void })
            .insertMergeField;
        insert('total');
        await settle();
        expect(editor.getHTML()).toBe('<p>Pay:{{total}}</p>');
        expect(editor.state.selection.from).toBe(6);
        expect(editor.isFocused).toBe(true);
        expect(said(wrapper)).toBe('Field Total inserted');
        insert('1a');
        expect(editor.getHTML()).toBe('<p>Pay:{{total}}</p>');
    });

    it('inserts nothing with insertMergeField without the preset, or while read-only', async () => {
        const plain = mount(RichEditor, {
            props: { modelValue: '<p>Pay</p>' },
            attachTo: document.body,
        });
        mounted.push(plain);
        await settle();
        (plain.vm as unknown as { insertMergeField(token: string): void }).insertMergeField(
            'total',
        );
        expect(editorOf(plain).getHTML()).toBe('<p>Pay</p>');

        const held = await mountFields({ modelValue: '<p>Pay</p>', readonly: true });
        (held.vm as unknown as { insertMergeField(token: string): void }).insertMergeField('total');
        expect(editorOf(held).getHTML()).toBe('<p>Pay</p>');
    });

    it('draws a chip again when the list changes, and reports nothing', async () => {
        const fields = ref<RichEditorMergeFields['fields']>(FIELDS);
        const Host = defineComponent({
            setup: () => () =>
                h(RichEditor, {
                    modelValue: '<p>{{bike}} {{frame_size}}</p>',
                    mergeFields: { fields: fields.value, trigger: false },
                }),
        });
        const wrapper = mount(Host, { attachTo: document.body });
        mounted.push(wrapper);
        const inner = wrapper.findComponent(RichEditor);
        for (let tries = 0; tries < 40 && editorOf(inner) === undefined; tries += 1) {
            await settle();
        }
        const editor = editorOf(inner);
        fields.value = [
            ...FIELDS.map((field) =>
                field.token === 'bike' ? { ...field, label: 'Bicycle' } : field,
            ),
            { token: 'frame_size', label: 'Frame size' },
        ];
        await settle();
        expect(chips(editor).map(shown)).toEqual(['Bicycle', 'Frame size']);
        expect(chips(editor)[1]?.hasAttribute('data-unknown')).toBe(false);
        expect(inner.emitted('update:modelValue')).toBeUndefined();
    });

    it('names a token of the wrong shape once in development, and leaves it out', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const wrapper = await mountFields(
            { modelValue: '<p>{{bike}}</p>' },
            {
                fields: [...FIELDS, { token: 'frame size', label: 'Frame size' }],
                trigger: false,
            },
        );
        editorOf(wrapper).commands.focus('end');
        editorOf(wrapper).commands.insertContent('x');
        await settle();
        const named = warn.mock.calls.filter((call) => String(call[0]).includes('frame size'));
        expect(named).toHaveLength(1);
    });

    it('draws chips at full strength while read-only, and runs no input rule', async () => {
        const wrapper = await mountFields({ readonly: true });
        const editor = editorOf(wrapper);
        expect(chips(editor)).toHaveLength(2);
        expect(editor.view.dom.className).not.toContain('opacity');
        expect(editor.isEditable).toBe(false);
        const handled = editor.view.someProp('handleTextInput', (handle) =>
            handle(editor.view, 1, 1, '}', () => editor.view.state.tr.insertText('}', 1, 1)),
        );
        expect(handled).not.toBe(true);
    });

    it('draws the chip’s rules and its selected ring only with the preset', async () => {
        const wrapper = await mountFields();
        const classes = editorOf(wrapper).view.dom.className.split(' ');
        for (const token of RICH_MERGE_FIELD_RULES.split(' ')) expect(classes).toContain(token);
        expect(classes).toContain('[&_[data-type=merge-field].ProseMirror-selectednode]:ring-2');
        expect(classes).toContain(
            '[&_[data-type=merge-field].ProseMirror-selectednode]:ring-primary',
        );

        const plain = mount(RichEditor, { props: { modelValue: '' }, attachTo: document.body });
        mounted.push(plain);
        await settle();
        const plainClasses = editorOf(plain).view.dom.className;
        expect(plainClasses).not.toContain('merge-field');
    });

    it('loads no optional library without the trigger', async () => {
        loaded.clear();
        await mountFields();
        expect([...loaded]).toEqual([]);
    });
});

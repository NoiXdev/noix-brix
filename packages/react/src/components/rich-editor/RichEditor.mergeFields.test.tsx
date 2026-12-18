import type { Editor } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { type ComponentProps, StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { installDomShims } from '../../test/dom';
import { RICH_MERGE_FIELD_RULES } from '../prose/contentRules';
import { RichEditor } from './RichEditor';
import type { RichEditorMergeFields } from './presets';

/**
 * The merge-field preset, through the editor: the value holds plain `{{token}}` text, and every
 * token outside code is drawn as a chip. The Vue suite's cases; the real libraries throughout,
 * with each optional one recorded as it is loaded.
 */

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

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

interface Handle {
    readonly editor: Editor | null;
    readonly insertMergeField: (token: string) => void;
}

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
    cleanup();
    document.body.innerHTML = '';
});

const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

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

type Props = Partial<ComponentProps<typeof RichEditor>>;

async function mountFields(
    props: Props = {},
    mergeFields: RichEditorMergeFields = { fields: FIELDS, trigger: false },
) {
    const handle: { current: Handle | null } = { current: null };
    const onValueChange = vi.fn<(html: string) => void>();
    const draw = (next: Props, fields: RichEditorMergeFields) => (
        <RichEditor
            ref={handle as never}
            value={NOTICE}
            onValueChange={onValueChange}
            mergeFields={fields}
            {...next}
        />
    );
    const view = render(draw(props, mergeFields));
    for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
        await settle();
    }
    await settle();
    return {
        ...view,
        handle: handle.current!,
        editor: handle.current!.editor!,
        onValueChange,
        redraw: (next: Props, fields: RichEditorMergeFields) =>
            view.rerender(draw({ ...props, ...next }, fields)),
    };
}

/** Types `text` one character at a time through the library's text input, as a keyboard does. */
async function typeText(editor: Editor, text: string) {
    await act(async () => {
        for (const character of text) {
            const { view } = editor;
            const { from, to } = view.state.selection;
            const handled = view.someProp('handleTextInput', (handle) =>
                handle(view, from, to, character, () =>
                    view.state.tr.insertText(character, from, to),
                ),
            );
            if (handled !== true) view.dispatch(view.state.tr.insertText(character, from, to));
        }
    });
    await settle();
}

async function key(editor: Editor, name: string) {
    await act(async () => {
        editor.view.dom.dispatchEvent(
            new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
        );
    });
    await settle();
}

const chips = (editor: Editor) => [
    ...editor.view.dom.querySelectorAll<HTMLElement>('[data-type="merge-field"]'),
];
const shown = (chip: Element | undefined) =>
    chip?.querySelector('span[aria-hidden="true"]')?.textContent;
const said = () => document.body.querySelector('[role="status"]')?.textContent ?? '';
const updates = (spy: ReturnType<typeof vi.fn>) => spy.mock.calls.map((call) => String(call[0]));

describe('RichEditor merge fields', () => {
    it('draws a stored value as chips, and writes it back unchanged', async () => {
        const { editor, onValueChange } = await mountFields();
        expect(chips(editor).map(shown)).toEqual(['First name', 'Bike']);
        expect(editor.getHTML()).toBe(NOTICE);
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('builds one editor with chips under StrictMode', async () => {
        const handle: { current: Handle | null } = { current: null };
        render(
            <StrictMode>
                <RichEditor
                    ref={handle as never}
                    defaultValue={NOTICE}
                    mergeFields={{ fields: FIELDS, trigger: false }}
                />
            </StrictMode>,
        );
        for (let tries = 0; tries < 40 && handle.current?.editor == null; tries += 1) {
            await settle();
        }
        expect(document.body.querySelectorAll('.ProseMirror')).toHaveLength(1);
        expect(chips(handle.current!.editor!).map(shown)).toEqual(['First name', 'Bike']);
    });

    it('reads spaces inside the braces, and writes none at the first edit', async () => {
        const { editor, onValueChange } = await mountFields({
            value: '<p>Hello {{ first_name }}</p>',
        });
        expect(chips(editor).map(shown)).toEqual(['First name']);
        expect(onValueChange).not.toHaveBeenCalled();
        await act(async () => {
            editor.commands.focus('end');
            editor.commands.insertContent('!');
        });
        expect(updates(onValueChange).at(-1)).toBe('<p>Hello {{first_name}}!</p>');
    });

    it('never writes the chip as an element, with or without a feature list', async () => {
        for (const features of [undefined, ['bold'] as const]) {
            const { editor, onValueChange, unmount } = await mountFields({
                value: '<p>Job total <strong>{{total}}</strong></p>',
                ...(features === undefined ? {} : { features: [...features] }),
            });
            expect(editor.getHTML()).toBe('<p>Job total <strong>{{total}}</strong></p>');
            expect(
                editor.view.dom.querySelector('strong [data-type="merge-field"]'),
            ).not.toBeNull();
            await act(async () => {
                editor.commands.focus('end');
                editor.commands.insertContent(' ok');
            });
            expect(updates(onValueChange).join()).not.toContain('data-type');
            unmount();
        }
    });

    it('marks a token the list does not hold, and writes it back unchanged', async () => {
        const value = '<p>Size {{frame_size}}</p>';
        const { editor } = await mountFields({ value });
        const [chip] = chips(editor);
        expect(chip?.hasAttribute('data-unknown')).toBe(true);
        expect(shown(chip)).toBe('frame_size');
        expect(chip?.querySelector('[data-merge-field-name]')?.textContent).toBe(
            'frame_size, unknown field',
        );
        expect(editor.getHTML()).toBe(value);
    });

    it('re-seeds a value from outside with chips, and reports nothing', async () => {
        const { editor, onValueChange, redraw } = await mountFields();
        redraw({ value: '<p>Ready on {{ready_on}}</p>' }, { fields: FIELDS, trigger: false });
        await settle();
        expect(chips(editor).map(shown)).toEqual(['Ready on']);
        expect(editor.getHTML()).toBe('<p>Ready on {{ready_on}}</p>');
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('leaves a token in inline code and in a code block as text', async () => {
        const value = '<p><code>{{bike}}</code></p><pre><code>{{total}}</code></pre>';
        const { editor } = await mountFields({ value });
        expect(chips(editor)).toHaveLength(0);
        expect(editor.getHTML()).toBe(value);
    });

    it('steps over a chip in one press and removes it whole in one press', async () => {
        const { editor } = await mountFields({ value: '<p>A {{bike}} B</p>' });
        await act(async () => {
            editor.commands.setTextSelection(3);
        });
        await key(editor, 'ArrowRight');
        expect(editor.state.selection.from).toBe(4);
        await key(editor, 'ArrowLeft');
        expect(editor.state.selection.from).toBe(3);
        await act(async () => {
            editor.commands.setTextSelection(4);
        });
        await key(editor, 'Backspace');
        expect(editor.getHTML()).toBe('<p>A  B</p>');
    });

    it('copies a chip as its {{token}} text', async () => {
        const { editor } = await mountFields({ value: '<p>A {{bike}} B</p>' });
        await act(async () => {
            editor.commands.setNodeSelection(3);
        });
        const { dom, text } = editor.view.serializeForClipboard(editor.state.selection.content());
        expect(text).toBe('{{bike}}');
        expect(dom.innerHTML).toContain('{{bike}}');
        expect(dom.innerHTML).not.toContain('data-token');
    });

    it('marks a selected chip as the library selects a node', async () => {
        const { editor } = await mountFields({ value: '<p>A {{bike}} B</p>' });
        await act(async () => {
            editor.commands.setNodeSelection(3);
        });
        expect(chips(editor)[0]?.classList.contains('ProseMirror-selectednode')).toBe(true);
    });

    it('turns a typed token into a chip as the second brace is typed, and says so', async () => {
        const { editor } = await mountFields({ value: '<p></p>' });
        await act(async () => {
            editor.commands.focus('end');
        });
        await typeText(editor, 'Pay {{total}');
        expect(chips(editor)).toHaveLength(0);
        await typeText(editor, '}');
        expect(chips(editor).map(shown)).toEqual(['Total']);
        expect(editor.getHTML()).toBe('<p>Pay {{total}}</p>');
        expect(said()).toBe('Field Total inserted');
        await typeText(editor, ' {{frame_size}}');
        expect(said()).toBe('Unknown field frame_size');
        expect(chips(editor)[1]?.hasAttribute('data-unknown')).toBe(true);
    });

    it('leaves a token typed in inline code as text', async () => {
        const { editor } = await mountFields({ value: '<p><code>x</code></p>' });
        await act(async () => {
            editor.commands.setTextSelection(2);
        });
        await typeText(editor, '{{total}}');
        expect(chips(editor)).toHaveLength(0);
        expect(editor.getHTML()).toContain('{{total}}');
    });

    it('turns a pasted token into a chip, as text and as HTML, and says nothing', async () => {
        const { editor, onValueChange } = await mountFields({ value: '<p></p>' });
        await act(async () => {
            editor.commands.focus('end');
            editor.view.pasteText('Job {{job_number}}', new Event('paste') as ClipboardEvent);
        });
        await settle();
        expect(chips(editor).map(shown)).toEqual(['Job number']);
        await act(async () => {
            editor.view.pasteHTML('<p>Bike {{bike}}</p>', new Event('paste') as ClipboardEvent);
        });
        await settle();
        expect(chips(editor).map(shown)).toEqual(['Job number', 'Bike']);
        expect(said()).toBe('');
        expect(updates(onValueChange).join()).not.toContain('data-type');
    });

    it('inserts a field at the caret with insertMergeField, and says so', async () => {
        const { editor, handle } = await mountFields({ value: '<p>Pay:</p>' });
        await act(async () => {
            editor.commands.setTextSelection(5);
            handle.insertMergeField('total');
        });
        await settle();
        expect(editor.getHTML()).toBe('<p>Pay:{{total}}</p>');
        expect(editor.state.selection.from).toBe(6);
        expect(editor.isFocused).toBe(true);
        expect(said()).toBe('Field Total inserted');
        await act(async () => handle.insertMergeField('1a'));
        expect(editor.getHTML()).toBe('<p>Pay:{{total}}</p>');
    });

    it('inserts nothing with insertMergeField without the preset, or while read-only', async () => {
        const handle: { current: Handle | null } = { current: null };
        render(<RichEditor ref={handle as never} defaultValue="<p>Pay</p>" />);
        await settle();
        await act(async () => handle.current!.insertMergeField('total'));
        expect(handle.current!.editor!.getHTML()).toBe('<p>Pay</p>');
        cleanup();

        const held = await mountFields({ value: '<p>Pay</p>', readonly: true });
        await act(async () => held.handle.insertMergeField('total'));
        expect(held.editor.getHTML()).toBe('<p>Pay</p>');
    });

    it('draws a chip again when the list changes, and reports nothing', async () => {
        const { editor, onValueChange, redraw } = await mountFields({
            value: '<p>{{bike}} {{frame_size}}</p>',
        });
        redraw(
            {},
            {
                fields: [
                    ...FIELDS.map((field) =>
                        field.token === 'bike' ? { ...field, label: 'Bicycle' } : field,
                    ),
                    { token: 'frame_size', label: 'Frame size' },
                ],
                trigger: false,
            },
        );
        await settle();
        expect(chips(editor).map(shown)).toEqual(['Bicycle', 'Frame size']);
        expect(chips(editor)[1]?.hasAttribute('data-unknown')).toBe(false);
        expect(onValueChange).not.toHaveBeenCalled();
    });

    it('names a token of the wrong shape once in development, and leaves it out', async () => {
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
        const { editor } = await mountFields(
            { value: '<p>{{bike}}</p>' },
            { fields: [...FIELDS, { token: 'frame size', label: 'Frame size' }], trigger: false },
        );
        await act(async () => {
            editor.commands.focus('end');
            editor.commands.insertContent('x');
        });
        await settle();
        const named = warn.mock.calls.filter((call) => String(call[0]).includes('frame size'));
        expect(named).toHaveLength(1);
    });

    it('draws chips at full strength while read-only, and runs no input rule', async () => {
        const { editor } = await mountFields({ readonly: true });
        expect(chips(editor)).toHaveLength(2);
        expect(editor.view.dom.className).not.toContain('opacity');
        expect(editor.isEditable).toBe(false);
        const handled = editor.view.someProp('handleTextInput', (handle) =>
            handle(editor.view, 1, 1, '}', () => editor.view.state.tr.insertText('}', 1, 1)),
        );
        expect(handled).not.toBe(true);
    });

    it('draws the chip’s rules and its selected ring only with the preset', async () => {
        const { editor } = await mountFields();
        const classes = editor.view.dom.className.split(' ');
        for (const token of RICH_MERGE_FIELD_RULES.split(' ')) expect(classes).toContain(token);
        expect(classes).toContain('[&_[data-type=merge-field].ProseMirror-selectednode]:ring-2');
        expect(classes).toContain(
            '[&_[data-type=merge-field].ProseMirror-selectednode]:ring-primary',
        );
        cleanup();

        const handle: { current: Handle | null } = { current: null };
        render(<RichEditor ref={handle as never} defaultValue="" />);
        await settle();
        expect(handle.current!.editor!.view.dom.className).not.toContain('merge-field');
    });

    it('loads no optional library without the trigger', async () => {
        loaded.clear();
        await mountFields();
        expect([...loaded]).toEqual([]);
    });
});

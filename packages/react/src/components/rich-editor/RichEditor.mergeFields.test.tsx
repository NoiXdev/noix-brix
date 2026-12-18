import type { Editor } from '@tiptap/core';
import { act, cleanup, render } from '@testing-library/react';
import { type ComponentProps, StrictMode, useState } from 'react';
import { Dialog } from '../dialog';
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
    readonly insertMergeField: (token: string) => boolean;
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

/** Settles to wait for the editor: a cold load of the presets is slow under a full run. */
const LOAD_TRIES = 200;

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
    for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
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
        for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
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

    it('steps over a chip on its own side of the screen when the text reads right to left', async () => {
        document.documentElement.setAttribute('dir', 'rtl');
        try {
            const { editor } = await mountFields({ value: '<p>A {{bike}} B</p>' });
            // Right before the chip in the document, which is to its right on the screen.
            await act(async () => {
                editor.commands.setTextSelection(3);
            });
            await key(editor, 'ArrowLeft');
            expect(editor.state.selection.from).toBe(4);
            await key(editor, 'ArrowRight');
            expect(editor.state.selection.from).toBe(3);
        } finally {
            document.documentElement.removeAttribute('dir');
        }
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

    it('keeps a selected chip marked when the list changes under it', async () => {
        const { editor, redraw } = await mountFields({ value: '<p>A {{bike}} B</p>' });
        await act(async () => {
            editor.commands.setNodeSelection(3);
        });
        expect(chips(editor)[0]?.classList.contains('ProseMirror-selectednode')).toBe(true);
        // What else the library writes on a selected node stays too.
        const drag = chips(editor)[0]?.getAttribute('draggable');
        expect(drag).not.toBeNull();
        redraw(
            {},
            {
                fields: FIELDS.map((field) =>
                    field.token === 'bike' ? { ...field, label: 'Bicycle' } : field,
                ),
                trigger: false,
            },
        );
        await settle();
        expect(shown(chips(editor)[0])).toBe('Bicycle');
        expect(chips(editor)[0]?.classList.contains('ProseMirror-selectednode')).toBe(true);
        expect(chips(editor)[0]?.getAttribute('draggable')).toBe(drag);
    });

    it('refuses insertMergeField in code and disables the Field menu there', async () => {
        const { editor, handle } = await mountFields({
            value: '<p>Pay</p><pre><code>x</code></pre>',
        });
        const trigger = () =>
            document.body.querySelector<HTMLButtonElement>('[data-testid="rich-editor-fields"]')!;
        await act(async () => {
            editor.commands.setTextSelection(7);
        });
        await settle();
        // The library adds a paragraph after a closing code block at the first transaction.
        const before = editor.getHTML();
        expect(editor.state.selection.$from.parent.type.name).toBe('codeBlock');
        expect(trigger().disabled).toBe(true);
        let inserted: boolean | undefined;
        await act(async () => {
            inserted = handle.insertMergeField('total');
        });
        expect(inserted).toBe(false);
        expect(editor.getHTML()).toBe(before);

        await act(async () => {
            editor.commands.setTextSelection(4);
        });
        await settle();
        expect(trigger().disabled).toBe(false);
        await act(async () => {
            inserted = handle.insertMergeField('total');
        });
        expect(inserted).toBe(true);
        expect(editor.getHTML()).toBe(before.replace('Pay', 'Pay{{total}}'));
        await act(async () => {
            inserted = handle.insertMergeField('1a');
        });
        expect(inserted).toBe(false);
    });

    it('refuses insertMergeField in inline code and disables the Field menu there', async () => {
        const { editor, handle } = await mountFields({ value: '<p>Pay <code>abcd</code> x</p>' });
        const trigger = () =>
            document.body.querySelector<HTMLButtonElement>('[data-testid="rich-editor-fields"]')!;
        // Between "ab" and "cd" inside the code span.
        await act(async () => {
            editor.commands.setTextSelection(7);
        });
        await settle();
        const before = editor.getHTML();
        expect(trigger().disabled).toBe(true);
        let inserted: boolean | undefined;
        await act(async () => {
            inserted = handle.insertMergeField('total');
        });
        expect(inserted).toBe(false);
        expect(editor.getHTML()).toBe(before);

        // An empty caret whose next character would take the code mark.
        await act(async () => {
            editor.commands.setTextSelection(2);
            editor.commands.setMark('code');
        });
        await settle();
        expect(editor.state.storedMarks?.map((mark) => mark.type.name)).toEqual(['code']);
        expect(trigger().disabled).toBe(true);
        await act(async () => {
            inserted = handle.insertMergeField('total');
        });
        expect(inserted).toBe(false);
        expect(editor.getHTML()).toBe(before);
    });

    it('leaves a token pasted into inline code as text', async () => {
        const { editor } = await mountFields({ value: '<p>Pay <code>abcd</code> x</p>' });
        await act(async () => {
            editor.commands.setTextSelection(7);
            editor.view.pasteText('{{total}}', new Event('paste') as ClipboardEvent);
        });
        await settle();
        expect(chips(editor)).toHaveLength(0);
        expect(editor.getHTML()).toBe('<p>Pay <code>ab{{total}}cd</code> x</p>');
    });

    it('disables the Field menu for an empty list', async () => {
        await mountFields({}, { fields: [], trigger: false });
        expect(
            document.body.querySelector<HTMLButtonElement>('[data-testid="rich-editor-fields"]')
                ?.disabled,
        ).toBe(true);
    });

    it('names a token of the wrong shape once in development, and leaves it out', async () => {
        // Whether the warning was given from inside a render, which React's development build
        // names on the stack: it never is, it comes from an effect after the commit.
        const inRender: boolean[] = [];
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => {
            inRender.push(/renderWithHooks/.test(new Error().stack ?? ''));
        });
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

        // A list that gains a bad token once the editor is drawn: the render that draws the
        // Field menu reads it first.
        const later = await mountFields({ value: '<p>{{bike}}</p>' });
        later.redraw(
            {},
            { fields: [...FIELDS, { token: 'wheel size', label: 'Wheel size' }], trigger: false },
        );
        await settle();
        const again = warn.mock.calls.filter((call) => String(call[0]).includes('wheel size'));
        expect(again).toHaveLength(1);
        expect(inRender).toEqual([false, false]);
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

describe('RichEditor merge fields: the typed trigger', () => {
    async function type(editor: Editor, text: string) {
        await act(async () => {
            editor.commands.focus('end');
            editor.commands.insertContent(text);
        });
        await settle();
    }
    const list = () =>
        document.body.querySelector<HTMLElement>('[data-slot="rich-editor-mention-list"]');
    const lists = () => document.body.querySelectorAll('[data-slot="rich-editor-mention-list"]');
    const options = () => [...document.body.querySelectorAll<HTMLElement>('[role="option"]')];
    const withTrigger = (extra: Partial<RichEditorMergeFields> = {}) => ({
        fields: FIELDS,
        ...extra,
    });

    it('opens on {{to with Total first and highlighted', async () => {
        const { editor } = await mountFields({ value: '<p></p>' }, withTrigger());
        await type(editor, '{{to');
        expect(list()).not.toBeNull();
        expect(options()[0]?.textContent).toContain('Total');
        expect(options()[0]?.getAttribute('aria-selected')).toBe('true');
    });

    it('makes the text a combobox that names the list and the active option', async () => {
        const { editor } = await mountFields({ value: '<p></p>' }, withTrigger());
        await type(editor, '{{to');
        const listbox = document.body.querySelector('[role="listbox"]')!;
        expect(editor.view.dom.getAttribute('aria-controls')).toBe(listbox.id);
        expect(editor.view.dom.getAttribute('aria-expanded')).toBe('true');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[0]?.id);
        expect(options()[0]?.getAttribute('aria-label')).toBe('Total, {{total}}');
        const tile = options()[0]?.querySelector('[data-slot="rich-editor-field-tile"]');
        expect(tile?.getAttribute('aria-hidden')).toBe('true');
        expect(options()[0]?.querySelector('.font-mono')?.textContent).toBe('{{total}}');
    });

    it('moves with the arrows and clamps at both ends', async () => {
        const { editor } = await mountFields({ value: '<p></p>' }, withTrigger());
        await type(editor, '{{name');
        expect(options()).toHaveLength(3);
        await key(editor, 'ArrowUp');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[0]?.id);
        for (let step = 0; step < 4; step += 1) await key(editor, 'ArrowDown');
        expect(editor.view.dom.getAttribute('aria-activedescendant')).toBe(options()[2]?.id);
    });

    for (const how of ['Enter', 'Tab', 'press'] as const) {
        it(`inserts the chip over {{to with ${how}, and says so`, async () => {
            const { editor } = await mountFields({ value: '<p>Pay </p>' }, withTrigger());
            await type(editor, ' {{to');
            if (how === 'press') {
                await act(async () => {
                    options()[0]!.click();
                });
            } else await key(editor, how);
            await settle();
            expect(editor.getHTML()).toBe('<p>Pay {{total}}</p>');
            expect(list()).toBeNull();
            expect(said()).toBe('Field Total inserted');
        });
    }

    it('closes on Escape, leaves {{to as text and reports no escape', async () => {
        const onEscape = vi.fn();
        const { editor } = await mountFields({ value: '<p></p>', onEscape }, withTrigger());
        await type(editor, '{{to');
        await key(editor, 'Escape');
        expect(list()).toBeNull();
        expect(editor.getHTML()).toBe('<p>{{to</p>');
        expect(onEscape).not.toHaveBeenCalled();
    });

    it('opens after any character, and not on a query nothing matches', async () => {
        const { editor } = await mountFields({ value: '<p></p>' }, withTrigger());
        await type(editor, '(frame {{');
        expect(list()).not.toBeNull();
        expect(options()).toHaveLength(FIELDS.length);
        await type(editor, 'frame');
        expect(list()).toBeNull();
    });

    it('never opens with trigger: false, and opens on a trigger of its own', async () => {
        const off = await mountFields({ value: '<p></p>' }, withTrigger({ trigger: false }));
        await type(off.editor, '{{to');
        expect(list()).toBeNull();
        cleanup();

        const own = await mountFields({ value: '<p></p>' }, withTrigger({ trigger: '[[' }));
        await type(own.editor, '{{to');
        expect(list()).toBeNull();
        await type(own.editor, ' [[to');
        expect(options()[0]?.textContent).toContain('Total');
    });

    it('opens the mention list on @ and the field list on {{, never both', async () => {
        const { editor } = await mountFields(
            {
                value: '<p></p>',
                mentions: { items: async () => [{ id: 'jb', label: 'Jonas Brandt' }] },
            },
            withTrigger(),
        );
        await type(editor, '@jo');
        expect(lists()).toHaveLength(1);
        expect(options()[0]?.textContent).toContain('Jonas Brandt');
        expect(editor.view.dom.getAttribute('aria-expanded')).toBe('true');
        await type(editor, ' {{to');
        expect(lists()).toHaveLength(1);
        expect(options()[0]?.textContent).toContain('Total');
        expect(editor.view.dom.getAttribute('aria-expanded')).toBe('true');
        expect(editor.view.dom.getAttribute('aria-controls')).toBe(
            document.body.querySelector('[role="listbox"]')?.id,
        );
        await key(editor, 'Escape');
        expect(lists()).toHaveLength(0);
        expect(editor.view.dom.getAttribute('aria-expanded')).toBe('false');
    });

    it('opens nothing in inline code, in a code block or while read-only', async () => {
        const code = await mountFields({ value: '<p><code>x</code></p>' }, withTrigger());
        await act(async () => {
            code.editor.commands.setTextSelection(2);
            code.editor.commands.insertContent('{{to');
        });
        await settle();
        expect(list()).toBeNull();
        cleanup();

        const block = await mountFields({ value: '<pre><code>x</code></pre>' }, withTrigger());
        await type(block.editor, '{{to');
        expect(list()).toBeNull();
        cleanup();

        const held = await mountFields({ value: '<p></p>', readonly: true }, withTrigger());
        await type(held.editor, '{{to');
        expect(list()).toBeNull();
    });

    // The recorder sees a library's first load in this file only, and the cases above the trigger's
    // load none: the trigger's own cases are what brought it in.
    it('loads the suggestion library for the trigger', async () => {
        await mountFields({ value: '<p></p>' }, withTrigger());
        expect(loaded.has('@tiptap/suggestion')).toBe(true);
    });

    describe('inside a modal Dialog', () => {
        it('closes the list and keeps the dialog on one Escape, and closes it on the next', async () => {
            const asked: boolean[] = [];
            const handle: { current: Handle | null } = { current: null };
            function Host() {
                const [open, setOpen] = useState(true);
                return (
                    <Dialog
                        open={open}
                        onOpenChange={(next) => {
                            asked.push(next);
                            setOpen(next);
                        }}
                        title="Job 1042"
                    >
                        <RichEditor
                            ref={handle as never}
                            defaultValue="<p></p>"
                            mergeFields={{ fields: FIELDS }}
                        />
                    </Dialog>
                );
            }
            render(<Host />);
            for (let tries = 0; tries < LOAD_TRIES && handle.current?.editor == null; tries += 1) {
                await settle();
            }
            const editor = handle.current!.editor!;
            await type(editor, '{{to');
            expect(list()).not.toBeNull();
            const escape = async () => {
                await act(async () => {
                    editor.view.dom.dispatchEvent(
                        new KeyboardEvent('keydown', {
                            key: 'Escape',
                            bubbles: true,
                            cancelable: true,
                        }),
                    );
                });
                await settle();
            };
            await escape();
            expect(list()).toBeNull();
            expect(asked).toEqual([]);
            await escape();
            expect(asked).toEqual([false]);
        });
    });
});

import { Editor, Extension } from '@tiptap/core';
import { DEFAULT_UI_LABELS, type RichEditorFeature, type UiLabels } from '@noix-dev/brix-core';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { type ComponentProps, StrictMode, useState } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { UiLabelsProvider } from '../../labels';
import { installDomShims } from '../../test/dom';
import { RichEditor } from './RichEditor';

/**
 * The Vue suite's cases, case for case, with the React translation of the binding (`value`,
 * `onValueChange`) and of the slots (one node prop per glyph); then the cases this port owes on
 * top: a value set from outside while the user types, `value` withdrawn, and the lifetime under
 * StrictMode.
 */

/**
 * The real library, with one thing added: a count of the editors built and destroyed. The
 * component imports `@tiptap/core` statically and builds the editor synchronously in an effect,
 * so there is no concurrent import for the mock to answer twice (the hazard the code editor's
 * suite met), and every lifetime case counts the same way, here. The subclass inherits
 * everything the component uses, so nothing else about the suite changes.
 */
const { life } = vi.hoisted(() => ({ life: { built: 0, destroyed: 0 } }));
vi.mock('@tiptap/core', async (importOriginal) => {
    const real = await importOriginal<typeof import('@tiptap/core')>();
    class CountingEditor extends real.Editor {
        constructor(...args: ConstructorParameters<typeof real.Editor>) {
            life.built += 1;
            super(...args);
        }
        override destroy(): void {
            life.destroyed += 1;
            super.destroy();
        }
    }
    return { ...real, Editor: CountingEditor };
});

/**
 * The presets' libraries, recorded as they are loaded: an editor given none of the three presets
 * must load none of them. Each is the real module; the factory only notes that it was asked for.
 */
const { loaded } = vi.hoisted(() => ({ loaded: new Set<string>() }));
vi.mock('@tiptap/extension-mention', async (importOriginal) => {
    loaded.add('@tiptap/extension-mention');
    return importOriginal();
});
vi.mock('@tiptap/extension-table', async (importOriginal) => {
    loaded.add('@tiptap/extension-table');
    return importOriginal();
});
vi.mock('@tiptap/extension-image', async (importOriginal) => {
    loaded.add('@tiptap/extension-image');
    return importOriginal();
});
vi.mock('@tiptap/pm/state', async (importOriginal) => {
    loaded.add('@tiptap/pm/state');
    return importOriginal();
});
vi.mock('@tiptap/pm/view', async (importOriginal) => {
    loaded.add('@tiptap/pm/view');
    return importOriginal();
});
// The presets' run time: the list, the table menu and the upload block, reached by `import()`.
vi.mock('./presetRuntime', async (importOriginal) => {
    loaded.add('./presetRuntime');
    return importOriginal();
});

installDomShims();
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

type Props = ComponentProps<typeof RichEditor>;
interface Handle {
    readonly editor: Editor | null;
    insertText(text: string): void;
    insertFiles(files: readonly File[]): void;
    insertMergeField(token: string): boolean;
    closeSuggestions(): void;
}

afterEach(() => {
    // The globals go back first: one case takes `document` away, and everything below needs it.
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    cleanup();
    document.body.innerHTML = '';
});

/** Everything waits a real tick: the dialog's focus return is scheduled on a timer. */
const settle = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 15)));

/**
 * And a frame after it: the library's `focus` command moves the focus in an animation frame, so
 * a focus asked for when the dialog closes lands one frame after the dialog's own timer. Read
 * after the timer alone, the cancel case failed about one run in three.
 */
const nextFrame = () =>
    act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

function mountEditor(props: Props = { value: '<p>Rear wheel truing</p>' }): {
    container: HTMLElement;
    handle: { current: Handle | null };
    rerender: (next: Props) => void;
    unmount: () => void;
} {
    const handle: { current: Handle | null } = { current: null };
    const view = render(<RichEditor ref={handle} {...props} />);
    return {
        container: view.container,
        handle,
        rerender: (next) => view.rerender(<RichEditor ref={handle} {...next} />),
        unmount: view.unmount,
    };
}

function editorOf(handle: { current: Handle | null }): Editor {
    const editor = handle.current?.editor;
    if (!editor) throw new Error('the handle holds no editor');
    return editor;
}

/**
 * jsdom lays nothing out, so a `Range` has no rectangles; the library asks one for them when it
 * scrolls the selection into view after a focused command. Both are taken off again.
 */
function shimRangeRects(): void {
    const range = Range.prototype as Partial<Range>;
    if (typeof range.getClientRects === 'function') return;
    range.getClientRects = () => [] as unknown as DOMRectList;
    range.getBoundingClientRect = () => new DOMRect();
    onTestFinished(() => {
        delete range.getClientRects;
        delete range.getBoundingClientRect;
    });
}

function editableArea(container: HTMLElement): HTMLElement {
    const area = container.querySelector('[contenteditable="true"]');
    if (!(area instanceof HTMLElement)) throw new Error('no editable area was rendered');
    return area;
}

const TOOLS = [
    ['bold', 'editorBold', 'boldIcon'],
    ['italic', 'editorItalic', 'italicIcon'],
    ['underline', 'editorUnderline', 'underlineIcon'],
    ['bullet-list', 'editorBulletList', 'bulletListIcon'],
    ['ordered-list', 'editorOrderedList', 'orderedListIcon'],
    ['link', 'editorLink', 'linkIcon'],
] as const satisfies readonly (readonly [string, keyof UiLabels, keyof Props])[];

function tool(container: HTMLElement, name: string): HTMLButtonElement {
    const button = container.querySelector<HTMLButtonElement>(
        `[data-testid="rich-editor-${name}"]`,
    );
    if (!button) throw new Error(`no ${name} button`);
    return button;
}

/** Why no link goes here, as the button describes itself. */
const linkReason = (container: HTMLElement) =>
    tool(container, 'link').querySelector('[data-slot="button-reason"]')?.textContent;

function toolbar(container: HTMLElement): HTMLElement {
    return container.querySelector<HTMLElement>('[data-testid="rich-editor-toolbar"]')!;
}

/** The link dialog is portaled to the body, so it is read off the document. */
const linkField = () => document.querySelector<HTMLInputElement>('[role="dialog"] input');
const linkButton = (name: 'confirm' | 'cancel') =>
    document.querySelector<HTMLButtonElement>(`[data-testid="rich-editor-link-${name}"]`);

/** Open the dialog from the toolbar, type a URL into it, and answer it. */
async function askForLink(
    container: HTMLElement,
    answer: { url?: string; press: 'confirm' | 'cancel' },
): Promise<void> {
    act(() => tool(container, 'link').click());
    await settle();
    const field = linkField();
    if (!field) throw new Error('the link button opened no dialog');
    if (answer.url !== undefined) {
        fireEvent.change(field, { target: { value: answer.url } });
    }
    const button = linkButton(answer.press);
    if (!button) throw new Error(`the dialog has no ${answer.press} button`);
    act(() => button.click());
    await settle();
    await nextFrame();
}

describe('RichEditor', () => {
    describe('what it renders', () => {
        it('renders the toolbar and an editable area', () => {
            const { container } = mountEditor();

            // `type="button"` is read because an editor inside a form is the ordinary case and a
            // toolbar button without it submits that form.
            for (const [name] of TOOLS) {
                expect(tool(container, name).getAttribute('type'), name).toBe('button');
            }
            expect(container.querySelector('[data-slot="rich-editor"]')).toBeInstanceOf(
                HTMLElement,
            );
            expect(editableArea(container).getAttribute('contenteditable')).toBe('true');
            expect(container.innerHTML).toContain('Rear wheel truing');
        });

        it('puts the editable area inside the content element, as the Vue family does', () => {
            const { container } = mountEditor();
            const content = container.querySelector('[data-testid="rich-editor-content"]');

            expect(content?.children).toHaveLength(1);
            expect(content?.firstElementChild).toBe(editableArea(container));
            // The library's own two classes, which the Vue family's area carries as well.
            expect(editableArea(container).classList.contains('tiptap')).toBe(true);
            expect(editableArea(container).classList.contains('ProseMirror')).toBe(true);
        });

        it('names the toolbar, so a reader is told what the six buttons are', () => {
            const { container } = mountEditor();

            expect(toolbar(container).getAttribute('role')).toBe('toolbar');
            expect(toolbar(container).getAttribute('aria-label')).toBe('Formatting');
        });

        it('draws the six actions as icons, with no letter and no character in the toolbar', () => {
            const { container } = mountEditor();

            expect(toolbar(container).querySelectorAll('svg')).toHaveLength(TOOLS.length);
            expect(toolbar(container).textContent).toBe('');
        });

        /*
         * What is read here is that brix's own rules reach the element the LIBRARY creates. It is
         * not a reading of what is drawn: jsdom compiles no Tailwind and resolves no `var()`.
         */
        it('hands the editable area brix’s own content styles, and no plugin’s', () => {
            const { container } = mountEditor();
            const classes = new Set(editableArea(container).className.split(/\s+/));

            for (const rule of [
                '[&_:is(h1,h2,h3,h4,h5,h6)]:font-bold',
                '[&_ul]:list-disc',
                '[&_ol]:list-decimal',
                '[&_li::marker]:text-muted-foreground',
                '[&_a]:text-primary',
                '[&_code]:bg-muted',
                '[&_blockquote]:border-border',
            ]) {
                expect(classes.has(rule), rule).toBe(true);
            }
            for (const inert of [...classes]) {
                expect(inert, 'a typography plugin’s class is back').not.toMatch(/^(dark:)?prose/);
            }
        });

        // ADR 0013's price for drawing an icon: a node prop, and a case that it overrides the
        // default. A typo in one prop's name is invisible to every other case here.
        it.each(TOOLS.map(([name, , prop]) => [name, prop] as const))(
            'lets a consumer replace the %s glyph through its own prop',
            (name, prop) => {
                const { container } = mountEditor({
                    value: '<p>Rear wheel truing</p>',
                    [prop]: <b data-testid="mine">v</b>,
                });

                const button = tool(container, name);
                expect(button.querySelector('[data-testid="mine"]')).not.toBeNull();
                expect(button.querySelector('svg')).toBeNull();
                expect(toolbar(container).querySelectorAll('svg')).toHaveLength(TOOLS.length - 1);
            },
        );

        it('names every button from the label contract', () => {
            const { container } = mountEditor();

            for (const [name, key] of TOOLS) {
                expect(tool(container, name).getAttribute('aria-label'), name).toBe(
                    DEFAULT_UI_LABELS[key],
                );
            }
        });

        it('follows a catalogue the application provides', () => {
            const { container } = render(
                <UiLabelsProvider
                    labels={{ editorBold: 'Heavy', editorLink: 'Attach a reference' }}
                >
                    <RichEditor value="<p>Rear wheel truing</p>" />
                </UiLabelsProvider>,
            );

            expect(tool(container, 'bold').getAttribute('aria-label')).toBe('Heavy');
            expect(tool(container, 'link').getAttribute('aria-label')).toBe('Attach a reference');
        });
    });

    describe('the box', () => {
        it('takes attributes and a class on the box, and keeps its slot', () => {
            const { container } = mountEditor({
                value: '<p>Rim tape</p>',
                className: 'max-w-2xl',
                id: 'notes',
                ...({ 'data-slot': 'mine' } as object),
            });

            const box = container.firstElementChild as HTMLElement;
            expect(box.getAttribute('data-slot')).toBe('rich-editor');
            expect(box.id).toBe('notes');
            expect(box.className).toContain('max-w-2xl');
            expect(box.className).toContain('border-muted-foreground');
        });
    });

    describe('the two-way binding', () => {
        it('reports the document as HTML when the content changes', () => {
            const onValueChange = vi.fn();
            const { handle } = mountEditor({ value: '', onValueChange });

            act(() => {
                editorOf(handle).commands.setContent('<p>Bench 3</p>');
            });

            expect(onValueChange.mock.calls.at(-1)?.[0]).toContain('Bench 3');
        });

        it('keeps its own document when no value is given', () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({
                defaultValue: '<p>Rim tape</p>',
                onValueChange,
            });

            act(() => {
                editorOf(handle).commands.insertContent('X');
            });

            expect(editableArea(container).textContent).toBe('XRim tape');
            expect(onValueChange.mock.calls).toEqual([['<p>XRim tape</p>']]);
        });

        /*
         * The whole of the loop guard is the comparison, and this is the case that holds it: under
         * a parent that writes back what it heard, every keystroke comes straight back. Without
         * the comparison that write-back re-seeds the document in the middle of typing, with
         * content identical to what is there, so only the selection can tell. The caret is typed
         * at the start, because a re-seed maps the selection to the END of the replacement, and a
         * caret already at the end would not appear to move.
         */
        it('leaves the selection where it is when a parent writes the HTML back verbatim', () => {
            const handle: { current: Handle | null } = { current: null };
            function Parent() {
                const [value, setValue] = useState('<p>Rim tape</p>');
                return <RichEditor ref={handle} value={value} onValueChange={setValue} />;
            }
            render(<Parent />);
            const editor = editorOf(handle);
            const setContent = vi.spyOn(editor.commands, 'setContent');

            act(() => {
                editor.commands.insertContent('X');
            });

            expect(editor.getHTML()).toBe('<p>XRim tape</p>');
            expect(editor.state.selection.from).toBe(2);
            expect(setContent).not.toHaveBeenCalled();
        });

        it('reports an empty string for a document typed in and cleared, as an untouched one holds', () => {
            const onValueChange = vi.fn();
            const { handle } = mountEditor({ value: '', onValueChange });
            const editor = editorOf(handle);

            act(() => {
                editor.commands.insertContent('Spoke');
            });
            act(() => {
                editor.commands.selectAll();
                editor.commands.deleteSelection();
            });

            expect(onValueChange.mock.calls.at(-2)?.[0]).toBe('<p>Spoke</p>');
            expect(onValueChange.mock.calls.at(-1)?.[0]).toBe('');
        });

        it('re-seeds nothing when an emptied document is written back, so undo still brings it back', () => {
            const handle: { current: Handle | null } = { current: null };
            const heard: string[] = [];
            function Parent() {
                const [value, setValue] = useState('<p>Brake pads</p>');
                return (
                    <RichEditor
                        ref={handle}
                        value={value}
                        onValueChange={(html) => {
                            heard.push(html);
                            setValue(html);
                        }}
                    />
                );
            }
            render(<Parent />);
            const editor = editorOf(handle);

            act(() => {
                editor.commands.selectAll();
                editor.commands.deleteSelection();
            });
            expect(heard).toEqual(['']);
            act(() => {
                editor.commands.undo();
            });

            expect(editor.getHTML()).toBe('<p>Brake pads</p>');
        });

        it('takes the library’s own empty HTML as the empty document, and re-seeds nothing', () => {
            const { handle, rerender } = mountEditor({ value: '<p>Valve</p>' });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
                editor.commands.deleteSelection();
            });
            const before = editor.state.doc;

            act(() => rerender({ value: '<p></p>' }));

            expect(editor.state.doc).toBe(before);
        });

        it('syncs when the parent resets the value, without reporting it back', () => {
            const onValueChange = vi.fn();
            const { handle, rerender } = mountEditor({
                value: '<p>Rear wheel truing</p>',
                onValueChange,
            });

            act(() => rerender({ value: '', onValueChange }));

            expect(editorOf(handle).getHTML()).not.toContain('Rear wheel truing');
            // The parent already knows what it wrote.
            expect(onValueChange).not.toHaveBeenCalled();
        });

        /*
         * The Vue family's rule for a changed write-back, kept deliberately: it wins. The parent
         * here upper-cases what it hears, so the document is re-seeded with the parent's value
         * and the editor and the parent agree about what was written; the re-seed is not
         * reported, so it cannot start a loop.
         */
        it('takes a parent’s changed answer to an edit as the document, without reporting it', () => {
            const handle: { current: Handle | null } = { current: null };
            const heard: string[] = [];
            function Parent() {
                const [value, setValue] = useState('<p>rim tape</p>');
                return (
                    <RichEditor
                        ref={handle}
                        value={value}
                        onValueChange={(html) => {
                            heard.push(html);
                            setValue(html.replace('rim', 'RIM'));
                        }}
                    />
                );
            }
            render(<Parent />);
            const editor = editorOf(handle);

            act(() => {
                editor.commands.insertContent('x');
            });

            expect(editor.getHTML()).toBe('<p>xRIM tape</p>');
            // The edit, once: the re-seed that followed it was the parent's own value.
            expect(heard).toEqual(['<p>xrim tape</p>']);

            // And the next edit is the parent's value plus the keystroke, not a lost one.
            act(() => {
                editor.commands.insertContent('y', { updateSelection: true });
            });
            expect(heard.at(-1)).toContain('RIM tape');
            expect(editor.getHTML()).toContain('y');
        });

        /*
         * A value set from outside while the user types (review focus 3). The parent here holds
         * its value and does not take the edits, so the document runs ahead of it; what it then
         * writes is external, and is held against what the document already says.
         */
        describe('a value set from outside after an edit', () => {
            it('moves neither the caret nor the callback when it equals the document', () => {
                const onValueChange = vi.fn();
                const { handle, rerender } = mountEditor({ value: '<p>abc</p>', onValueChange });
                const editor = editorOf(handle);
                act(() => {
                    editor.commands.insertContent('d');
                });
                act(() => {
                    editor.commands.setTextSelection(3);
                });
                const setContent = vi.spyOn(editor.commands, 'setContent');

                act(() => rerender({ value: '<p>dabc</p>', onValueChange }));

                expect(editor.getHTML()).toBe('<p>dabc</p>');
                expect(editor.state.selection.from).toBe(3);
                expect(setContent).not.toHaveBeenCalled();
                expect(onValueChange.mock.calls).toEqual([['<p>dabc</p>']]);
            });

            it('replaces the content when it differs, and does not report it back', () => {
                const onValueChange = vi.fn();
                const { handle, rerender } = mountEditor({ value: '<p>abc</p>', onValueChange });
                const editor = editorOf(handle);
                act(() => {
                    editor.commands.insertContent('x');
                });

                act(() => rerender({ value: '<p>Fresh</p>', onValueChange }));

                expect(editor.getHTML()).toBe('<p>Fresh</p>');
                expect(onValueChange.mock.calls).toEqual([['<p>xabc</p>']]);
            });

            // An outside value in the very commit that would have carried the answer to an
            // edit: it is not taken for an echo and dropped, it is the document.
            it('is not dropped when it lands in the commit right after an edit', () => {
                const handle: { current: Handle | null } = { current: null };
                function Parent() {
                    const [value, setValue] = useState('<p>abc</p>');
                    return (
                        <RichEditor
                            ref={handle}
                            value={value}
                            onValueChange={() => setValue('<p>Loaded from the bench</p>')}
                        />
                    );
                }
                render(<Parent />);
                const editor = editorOf(handle);

                act(() => {
                    editor.commands.insertContent('x');
                });

                expect(editor.getHTML()).toBe('<p>Loaded from the bench</p>');
            });

            // The Vue watch fires when the value changes and at no other time, so a render that
            // leaves the value where it was does not hold the document to it.
            it('is not reapplied by a render that leaves the value where it was', () => {
                const onValueChange = vi.fn();
                const { handle, rerender } = mountEditor({ value: '<p>abc</p>', onValueChange });
                const editor = editorOf(handle);
                act(() => {
                    editor.commands.insertContent('x');
                });
                const setContent = vi.spyOn(editor.commands, 'setContent');

                act(() => rerender({ value: '<p>abc</p>', onValueChange, className: 'max-w-xl' }));

                expect(editor.getHTML()).toBe('<p>xabc</p>');
                expect(setContent).not.toHaveBeenCalled();
            });
        });

        /*
         * Decided, not inherited: a Vue `v-model` cannot be withdrawn, so the Vue family has no
         * rule. Here a parent that stops giving a value hands the document to the editor as it
         * is: nothing is re-seeded (not to `defaultValue`, not to the empty string), edits are
         * still reported, and a later string is a value from outside again.
         */
        it('keeps the document as it is when the value is withdrawn', () => {
            const onValueChange = vi.fn();
            const { handle, rerender } = mountEditor({
                value: '<p>Rim tape</p>',
                defaultValue: '<p>Spokes</p>',
                onValueChange,
            });
            const editor = editorOf(handle);

            act(() => rerender({ value: undefined, defaultValue: '<p>Spokes</p>', onValueChange }));
            expect(editor.getHTML()).toBe('<p>Rim tape</p>');

            act(() => {
                editor.commands.insertContent('X');
            });
            expect(editor.getHTML()).toBe('<p>XRim tape</p>');
            expect(onValueChange.mock.calls).toEqual([['<p>XRim tape</p>']]);

            act(() => rerender({ value: '<p>Bench 3</p>', onValueChange }));
            expect(editor.getHTML()).toBe('<p>Bench 3</p>');
            expect(onValueChange).toHaveBeenCalledTimes(1);
        });
    });

    describe('the consumer’s content attributes', () => {
        it('puts them on the editable area the field has to name', () => {
            const { container } = mountEditor({
                value: '<p>Rim tape</p>',
                contentAttributes: {
                    id: 'job-notes',
                    'aria-label': 'Job notes',
                    'aria-describedby': 'job-notes-note',
                },
            });

            const area = editableArea(container);
            expect(area.id).toBe('job-notes');
            expect(area.getAttribute('aria-label')).toBe('Job notes');
            expect(area.getAttribute('aria-describedby')).toBe('job-notes-note');
        });

        it('applies a change to the running editor, and drops what is no longer named', () => {
            const { container, rerender } = mountEditor({
                value: '<p>Rim tape</p>',
                contentAttributes: { id: 'job-notes', 'aria-describedby': 'job-notes-note' },
            });

            act(() =>
                rerender({
                    value: '<p>Rim tape</p>',
                    contentAttributes: { id: 'job-notes', 'aria-label': 'Renamed' },
                }),
            );

            const area = editableArea(container);
            expect(area.getAttribute('aria-label')).toBe('Renamed');
            expect(area.getAttribute('aria-describedby')).toBeNull();
        });

        it('does not reconfigure the editor for a rebuilt object that says the same', () => {
            const { handle, rerender } = mountEditor({
                value: '<p>Rim tape</p>',
                contentAttributes: { id: 'job-notes' },
            });
            const setOptions = vi.spyOn(editorOf(handle), 'setOptions');

            act(() =>
                rerender({ value: '<p>Rim tape</p>', contentAttributes: { id: 'job-notes' } }),
            );

            expect(setOptions).not.toHaveBeenCalled();
        });

        // Built with them, so the effect that keeps them live has nothing to do at the mount.
        it('does not reconfigure the editor it has just built with them', () => {
            const setOptions = vi.spyOn(Editor.prototype, 'setOptions');

            mountEditor({ value: '<p>Rim tape</p>', contentAttributes: { id: 'job-notes' } });

            // The library's constructor sets the whole options object itself; a reconfiguration
            // is a call with nothing but `editorProps`.
            const reconfigured = setOptions.mock.calls.filter(
                ([options]) => options !== undefined && !('extensions' in options),
            );
            expect(reconfigured).toEqual([]);
        });

        it('merges a consumer’s class into the content styles rather than over them', () => {
            const { container } = mountEditor({
                value: '<p>Rim tape</p>',
                contentAttributes: { class: 'min-h-40' },
            });

            const classes = new Set(editableArea(container).className.split(/\s+/));
            expect(classes.has('min-h-40')).toBe(true);
            expect(classes.has('min-h-14')).toBe(false);
            expect(classes.has('[&_li::marker]:text-muted-foreground')).toBe(true);
        });
    });

    describe('the toolbar', () => {
        it('toggles bold over the selection', () => {
            const { container, handle } = mountEditor({ value: '<p>Rear wheel truing</p>' });
            const editor = editorOf(handle);

            act(() => {
                editor.commands.selectAll();
            });
            act(() => tool(container, 'bold').click());

            expect(editor.getHTML()).toContain('<strong>Rear wheel truing</strong>');
        });

        it('toggles underline over the selection, which the kit brings with it', () => {
            const { container, handle } = mountEditor({ value: '<p>Bench 3</p>' });
            const editor = editorOf(handle);

            act(() => {
                editor.commands.selectAll();
            });
            act(() => tool(container, 'underline').click());

            expect(editor.getHTML()).toContain('<u>Bench 3</u>');
        });

        it('reflects the active mark after toggling', () => {
            const { container, handle } = mountEditor({ value: '<p>Rear wheel truing</p>' });
            const editor = editorOf(handle);

            expect(tool(container, 'bold').getAttribute('data-active')).toBe('false');
            expect(tool(container, 'bold').getAttribute('aria-pressed')).toBe('false');

            act(() => {
                editor.commands.selectAll();
            });
            act(() => tool(container, 'bold').click());

            expect(tool(container, 'bold').getAttribute('data-active')).toBe('true');
            expect(tool(container, 'bold').getAttribute('aria-pressed')).toBe('true');
        });
    });

    describe('the link flow', () => {
        it('sets the dialog’s URL on the selection, with the configured attributes', async () => {
            const { container, handle } = mountEditor({ value: '<p>Rim tape</p>' });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
            });

            await askForLink(container, { url: 'https://example.com/rim-tape', press: 'confirm' });

            const html = editor.getHTML();
            expect(html).toContain('href="https://example.com/rim-tape"');
            expect(html).toContain('rel="noreferrer noopener"');
            expect(html).toContain('target="_blank"');
            expect(html).toContain('Rim tape</a>');
        });

        it('leaves the document and the selection alone when the dialog is cancelled', async () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({ value: '<p>Rim tape</p>', onValueChange });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
            });
            const before = { ...editor.state.selection.toJSON() };

            await askForLink(container, { url: 'https://example.com/rim-tape', press: 'cancel' });

            expect(editor.getHTML()).not.toContain('<a ');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(editor.state.selection.toJSON()).toEqual(before);
        });

        it('keeps the selection while the dialog is open, before anything is answered', async () => {
            const { container, handle } = mountEditor({ value: '<p>Rim tape</p>' });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
            });
            const before = { ...editor.state.selection.toJSON() };

            act(() => tool(container, 'link').click());
            await settle();

            expect(linkField()).not.toBeNull();
            expect(editor.state.selection.toJSON()).toEqual(before);
        });

        it.each(['confirm', 'cancel'] as const)(
            'puts the focus back in the editor after a %s',
            async (press) => {
                const { container, handle } = mountEditor({ value: '<p>Rim tape</p>' });
                act(() => {
                    editorOf(handle).commands.selectAll();
                });

                await askForLink(container, { url: 'https://example.com/rim-tape', press });

                expect(document.activeElement).toBe(editableArea(container));
            },
        );

        /*
         * A fence on the configuration, not on this family's code: the dialog hands any trimmed
         * string to `setLink`, and the link extension's default is what refuses a script URL,
         * there and when HTML is parsed. A change to the configuration that let one through (an
         * `isAllowedUri` that allows everything, a protocol added) fails here.
         */
        it('refuses a javascript: URL from the dialog, and leaves the selection unlinked', async () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({ value: '<p>Rim tape</p>', onValueChange });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
            });

            await askForLink(container, { url: 'javascript:alert(1)', press: 'confirm' });

            expect(editor.getHTML()).toBe('<p>Rim tape</p>');
            expect(onValueChange).not.toHaveBeenCalled();
        });

        it('draws no link for a javascript: href in a value it is given', () => {
            const { container, handle } = mountEditor({
                value: '<p><a href="javascript:alert(1)">Rim tape</a></p>',
            });

            expect(editorOf(handle).getHTML()).toBe('<p>Rim tape</p>');
            expect(editableArea(container).querySelector('a')).toBeNull();
        });

        it('keeps the dialog open on a refused target, and a later valid one sets the link', async () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({ value: '<p>Rim tape</p>', onValueChange });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
            });
            const before = { ...editor.state.selection.toJSON() };

            await askForLink(container, { url: 'javascript:alert(1)', press: 'confirm' });

            expect(editor.getHTML()).toBe('<p>Rim tape</p>');
            expect(onValueChange).not.toHaveBeenCalled();
            expect(editor.state.selection.toJSON()).toEqual(before);
            expect(linkField()).not.toBeNull();
            expect(linkField()?.getAttribute('aria-invalid')).toBe('true');
            expect(document.activeElement).toBe(linkField());

            fireEvent.change(linkField()!, { target: { value: 'https://example.test' } });
            act(() => linkButton('confirm')?.click());
            await settle();
            await nextFrame();

            expect(editor.getHTML()).toContain('href="https://example.test"');
            expect(linkField()).toBeNull();
            expect(document.activeElement).toBe(editableArea(container));
        });

        it('marks the link button active while the caret sits in a link', () => {
            const { container, handle } = mountEditor({
                value: '<p><a href="https://example.com/rim-tape">Rim tape</a></p>',
            });

            act(() => {
                editorOf(handle).commands.selectAll();
            });

            expect(tool(container, 'link').getAttribute('data-active')).toBe('true');
        });

        /**
         * Where the mark cannot go, a link is refused whatever the target, and the dialog would
         * say the target is not allowed. So the button is not offered there, and it follows the
         * selection as it moves.
         */
        it('disables the link button inside a code block, and enables it in a paragraph', async () => {
            const { container, handle } = mountEditor({
                value: '<pre><code>Rim tape</code></pre><p>Spoke key</p>',
            });
            const editor = editorOf(handle);

            act(() => {
                editor.commands.setTextSelection({ from: 2, to: 6 });
            });
            expect(tool(container, 'link').getAttribute('aria-disabled')).toBe('true');

            act(() => tool(container, 'link').click());
            await settle();
            expect(linkField()).toBeNull();

            act(() => {
                editor.commands.setTextSelection({ from: 12, to: 16 });
            });
            expect(tool(container, 'link').hasAttribute('aria-disabled')).toBe(false);
        });

        /**
         * PROBED: with a selection that starts in a code block and ends in a paragraph, the
         * library's `can().setMark('link')` is true, and `setLink` with a good target returns
         * true and links the words in the paragraph only, leaving the code block's text bare.
         * The two readings agree, so the button stays enabled there and its good target is
         * never refused.
         */
        it('keeps the link button enabled across a code block and a paragraph, and the link goes on the paragraph words', async () => {
            // jsdom lays nothing out, so a `Range` has no rectangles; the library asks one for them
            // when it scrolls the selection into view after the link is set. Both are taken off again.
            const range = Range.prototype as Partial<Range>;
            if (typeof range.getClientRects !== 'function') {
                range.getClientRects = () => [] as unknown as DOMRectList;
                range.getBoundingClientRect = () => new DOMRect();
                onTestFinished(() => {
                    delete range.getClientRects;
                    delete range.getBoundingClientRect;
                });
            }
            const { container, handle } = mountEditor({
                value: '<pre><code>Rim tape</code></pre><p>Spoke key</p>',
            });
            const editor = editorOf(handle);

            act(() => {
                editor.commands.setTextSelection({ from: 2, to: 16 });
            });
            expect(tool(container, 'link').hasAttribute('aria-disabled')).toBe(false);
            expect(linkReason(container)).toBeUndefined();

            await askForLink(container, { url: 'https://example.test', press: 'confirm' });

            expect(linkField()).toBeNull();
            expect(editor.getHTML()).toContain('<pre><code>Rim tape</code></pre>');
            expect(editor.getHTML()).toMatch(
                /<a [^>]*href="https:\/\/example.test"[^>]*>Spoke<\/a> key/,
            );
        });

        it('describes why the link button is disabled, and describes nothing where it is enabled', () => {
            const { container, handle } = mountEditor({
                value: '<pre><code>Rim tape</code></pre><p>Spoke key</p>',
            });
            const editor = editorOf(handle);

            act(() => {
                editor.commands.setTextSelection({ from: 2, to: 6 });
            });
            expect(tool(container, 'link').getAttribute('aria-disabled')).toBe('true');
            expect(linkReason(container)).toBe('Links cannot be added here.');
            expect(tool(container, 'link').getAttribute('aria-label')).toBe(
                DEFAULT_UI_LABELS.editorLink,
            );

            act(() => {
                editor.commands.setTextSelection({ from: 12, to: 16 });
            });
            expect(tool(container, 'link').hasAttribute('aria-disabled')).toBe(false);
            expect(linkReason(container)).toBeUndefined();
        });

        it('takes the words for it from a catalogue the application provides', () => {
            const handle: { current: Handle | null } = { current: null };
            const { container } = render(
                <UiLabelsProvider labels={{ editorLinkUnavailable: 'No links in code' }}>
                    <RichEditor ref={handle} value="<pre><code>Rim tape</code></pre>" />
                </UiLabelsProvider>,
            );

            act(() => {
                editorOf(handle).commands.setTextSelection({ from: 2, to: 6 });
            });

            expect(linkReason(container)).toBe('No links in code');
        });

        it('disables the link button inside inline code', () => {
            const { container, handle } = mountEditor({
                value: '<p>Rim <code>tape</code> now</p>',
            });

            act(() => {
                editorOf(handle).commands.setTextSelection({ from: 6, to: 9 });
            });

            expect(tool(container, 'link').getAttribute('aria-disabled')).toBe('true');
        });
    });

    /*
     * A fence, not a measurement of this family: it holds what the editor library's schema does
     * with pasted HTML, and nothing in this component's own code decides it.
     */
    it('keeps what its schema allows from pasted HTML and drops the rest', () => {
        const { handle } = mountEditor({ value: '' });
        const editor = editorOf(handle);

        expect(() =>
            act(() => {
                editor.view.pasteHTML(
                    [
                        '<h2 style="color:#ff00ff">Wheel build, rear</h2>',
                        '<table><tbody><tr><td>Spoke tension</td><td>110 kgf</td></tr></tbody></table>',
                        '<p style="font-family:Comic Sans MS">Rim tape last.</p>',
                    ].join(''),
                    // jsdom implements no `ClipboardEvent` constructor; nothing in the paste path
                    // reads a property of it that a plain event does not have.
                    new Event('paste') as ClipboardEvent,
                );
            }),
        ).not.toThrow();

        const html = editor.getHTML();
        expect(html).toContain('Wheel build, rear');
        expect(html).toContain('Spoke tension');
        expect(html).toContain('Rim tape last.');
        expect(html).not.toContain('<table');
        expect(html).not.toContain('style=');
    });

    /**
     * The opt-in props of stage 3, case for case with the Vue suite. The first holds that a
     * consumer who gives none of them gets today's editor.
     */
    describe('features, extensions and actions', () => {
        beforeEach(shimRangeRects);

        const ALLOWED = [
            'bold',
            'italic',
            'strike',
            'bulletList',
            'orderedList',
            'heading2',
            'heading3',
            'blockquote',
            'code',
            'link',
        ] as const;

        const buttonsOf = (container: HTMLElement) =>
            [...toolbar(container).querySelectorAll('button')].map((button) =>
                button.getAttribute('data-testid'),
            );

        const separatorsOf = (container: HTMLElement) =>
            toolbar(container).querySelectorAll('[aria-hidden="true"].bg-input');

        /** The library's own paste path, as the paste case below drives it. */
        const paste = (editor: Editor, html: string) =>
            act(() => {
                editor.view.pasteHTML(html, new Event('paste') as ClipboardEvent);
            });

        /** A shortcut, through the editable area's own keydown, as the keymap hears it. */
        const press = (editor: Editor, key: string, extra: KeyboardEventInit = {}) =>
            act(() => {
                editor.view.dom.dispatchEvent(
                    new KeyboardEvent('keydown', { key, ctrlKey: true, bubbles: true, ...extra }),
                );
            });

        /** Types text one character at a time through the view, as a keyboard does, rules and all. */
        const typeText = (editor: Editor, text: string) =>
            act(() => {
                for (const character of text) {
                    const { from, to } = editor.state.selection;
                    const insert = () => editor.state.tr.insertText(character, from, to);
                    const handled = editor.view.someProp('handleTextInput', (handler) =>
                        handler(editor.view, from, to, character, insert),
                    );
                    if (handled !== true) editor.view.dispatch(insert());
                }
            });

        const action = (overrides: Partial<NonNullable<Props['toolbarActions']>[number]> = {}) => ({
            key: 'placeholder',
            label: 'Insert the customer’s name',
            icon: <svg data-testid="glyph" />,
            run: vi.fn(),
            ...overrides,
        });

        it('changes nothing when no new prop is given', () => {
            const { container, handle } = mountEditor({ value: '' });
            const editor = editorOf(handle);

            expect(buttonsOf(container)).toEqual(TOOLS.map(([name]) => `rich-editor-${name}`));
            expect(separatorsOf(container)).toHaveLength(2);
            expect(toolbar(container).classList.contains('flex-wrap')).toBe(false);
            expect(
                container.querySelector('[data-slot="rich-editor"]')?.getAttribute('aria-invalid'),
            ).toBeNull();
            paste(editor, '<p><u>Rim</u> tape</p><h1>Wheel</h1>');
            expect(editor.getHTML()).toContain('<u>Rim</u>');
            expect(editor.getHTML()).toContain('<h1>Wheel</h1>');
        });

        it('builds only the features it is given', () => {
            const { container } = mountEditor({ value: '<p>Bench 3</p>', features: ALLOWED });

            expect(buttonsOf(container)).toEqual([
                'rich-editor-bold',
                'rich-editor-italic',
                'rich-editor-strike',
                'rich-editor-code',
                'rich-editor-heading-2',
                'rich-editor-heading-3',
                'rich-editor-bullet-list',
                'rich-editor-ordered-list',
                'rich-editor-blockquote',
                'rich-editor-link',
            ]);
            expect(tool(container, 'heading-2').getAttribute('aria-label')).toBe('Heading 2');
            expect(tool(container, 'strike').getAttribute('aria-label')).toBe('Strikethrough');
            expect(tool(container, 'code').getAttribute('aria-label')).toBe('Inline code');
            expect(tool(container, 'blockquote').getAttribute('aria-label')).toBe('Quote');
            expect(toolbar(container).querySelectorAll('svg')).toHaveLength(10);
            expect(toolbar(container).textContent).toBe('');
        });

        /**
         * A link, a numbered list and a code block carrying every attribute the library would parse
         * from them, plus a handler and a style that no mode keeps.
         */
        const ATTRIBUTED =
            '<p><a href="https://x.test" onclick="x()" target="_self" rel="opener" class="zz" ' +
            'title="Spokes" style="color:red">ok</a></p>' +
            '<ol start="3" type="a"><li><p>Truing</p></li></ol>' +
            '<pre><code class="language-js">tension()</code></pre>';

        /** The kit's trailing node adds an empty paragraph after a pasted code block. */
        const withoutTrailing = (html: string) => html.replace(/<p><\/p>$/, '');

        it('keeps a link’s own target, rel, class and title, a list’s start and a code class with no list', () => {
            const { handle } = mountEditor({ value: ATTRIBUTED });
            const editor = editorOf(handle);

            const seeded =
                '<p><a target="_self" rel="opener" class="zz" href="https://x.test" title="Spokes">ok</a></p>' +
                '<ol start="3" type="a"><li><p>Truing</p></li></ol>' +
                '<pre><code class="language-js">tension()</code></pre>';
            expect(editor.getHTML()).toBe(seeded);
            act(() => {
                editor.commands.setContent('');
            });
            paste(editor, ATTRIBUTED);
            expect(withoutTrailing(editor.getHTML())).toBe(seeded);
        });

        it('keeps only a link’s href, and no list or code attribute, with a list', () => {
            const { handle } = mountEditor({
                value: ATTRIBUTED,
                features: ['link', 'orderedList', 'codeBlock'],
            });
            const editor = editorOf(handle);

            const restricted =
                '<p><a target="_blank" rel="noreferrer noopener" href="https://x.test">ok</a></p>' +
                '<ol><li><p>Truing</p></li></ol>' +
                '<pre><code>tension()</code></pre>';
            expect(editor.getHTML()).toBe(restricted);
            act(() => {
                editor.commands.setContent('');
            });
            paste(editor, ATTRIBUTED);
            expect(withoutTrailing(editor.getHTML())).toBe(restricted);
            // A command cannot put one back either: the attributes are not in the schema.
            act(() => {
                editor.commands.selectAll();
                editor.commands.setLink({ href: 'https://y.test', target: '_self', class: 'zz' });
            });
            expect(editor.getHTML()).toContain(
                '<a target="_blank" rel="noreferrer noopener" href="https://y.test">',
            );
        });

        it('drops a script link and every handler pasted into a restricted editor', () => {
            const { handle } = mountEditor({ value: '', features: ['bold', 'link'] });
            const editor = editorOf(handle);

            paste(
                editor,
                '<p onclick="x()"><a href="javascript:alert(1)">bad</a> ' +
                    '<a href="https://x.test" onmouseover="y()">ok</a> ' +
                    '<strong onfocus="z()">tight</strong></p>',
            );

            expect(editor.getHTML()).toBe(
                '<p>bad <a target="_blank" rel="noreferrer noopener" href="https://x.test">ok</a> ' +
                    '<strong>tight</strong></p>',
            );
        });

        describe('the schema each list builds', () => {
            /** Per node and mark, the attributes it carries, so a kit that widens either fails. */
            const schemaOf = (editor: Editor) => ({
                nodes: Object.fromEntries(
                    Object.entries(editor.schema.nodes)
                        .map(([name, type]) => [name, Object.keys(type.spec.attrs ?? {}).sort()])
                        .sort(([a], [b]) => String(a).localeCompare(String(b))),
                ),
                marks: Object.fromEntries(
                    Object.entries(editor.schema.marks)
                        .map(([name, type]) => [name, Object.keys(type.spec.attrs ?? {}).sort()])
                        .sort(([a], [b]) => String(a).localeCompare(String(b))),
                ),
            });

            const SPINE = { doc: [], hardBreak: [], paragraph: [], text: [] };
            const heading = { heading: ['level'] };

            const SINGLE: readonly [string, object, object][] = [
                ['bold', {}, { bold: [] }],
                ['italic', {}, { italic: [] }],
                ['underline', {}, { underline: [] }],
                ['strike', {}, { strike: [] }],
                ['code', {}, { code: [] }],
                ['heading1', heading, {}],
                ['heading2', heading, {}],
                ['heading3', heading, {}],
                ['heading4', heading, {}],
                ['heading5', heading, {}],
                ['heading6', heading, {}],
                ['bulletList', { bulletList: [], listItem: [] }, {}],
                ['orderedList', { listItem: [], orderedList: [] }, {}],
                ['blockquote', { blockquote: [] }, {}],
                ['codeBlock', { codeBlock: [] }, {}],
                ['horizontalRule', { horizontalRule: [] }, {}],
                ['link', {}, { link: ['href'] }],
                ['clearFormatting', {}, {}],
            ];

            const sorted = (record: object) =>
                Object.fromEntries(Object.entries(record).sort(([a], [b]) => a.localeCompare(b)));

            it('holds the spine alone for an empty list', () => {
                const { handle } = mountEditor({ value: '', features: [] });
                expect(schemaOf(editorOf(handle))).toEqual({ nodes: SPINE, marks: {} });
            });

            it.each(SINGLE)('holds the spine and %s alone', (feature, nodes, marks) => {
                const { handle } = mountEditor({ value: '', features: [feature as never] });
                expect(schemaOf(editorOf(handle))).toEqual({
                    nodes: sorted({ ...SPINE, ...nodes }),
                    marks: sorted(marks),
                });
            });

            it('holds every feature for the full list, with only a heading’s level and a link’s href', () => {
                const { handle } = mountEditor({
                    value: '',
                    features: SINGLE.map(([feature]) => feature as never),
                });
                expect(schemaOf(editorOf(handle))).toEqual({
                    nodes: sorted(Object.assign({}, SPINE, ...SINGLE.map(([, nodes]) => nodes))),
                    marks: sorted(Object.assign({}, ...SINGLE.map(([, , marks]) => marks))),
                });
            });

            it('holds today’s schema, attributes and all, with no list', () => {
                const { handle } = mountEditor({ value: '' });
                expect(schemaOf(editorOf(handle))).toEqual({
                    nodes: {
                        blockquote: [],
                        bulletList: [],
                        codeBlock: ['language'],
                        doc: [],
                        hardBreak: [],
                        heading: ['level'],
                        horizontalRule: [],
                        listItem: [],
                        orderedList: ['start', 'type'],
                        paragraph: [],
                        text: [],
                    },
                    marks: {
                        bold: [],
                        code: [],
                        italic: [],
                        link: ['class', 'href', 'rel', 'target', 'title'],
                        strike: [],
                        underline: [],
                    },
                });
            });
        });

        /** A stored value that carries formatting the toolbar below does not offer. */
        const STORED =
            '<h2>Chain wear</h2><blockquote><p>Check the <s>old</s> <code>pin</code></p></blockquote>' +
            '<p>Done</p>';

        it('drops a stored value’s formatting on the first edit without preserve', () => {
            const onValueChange = vi.fn();
            const { handle } = mountEditor({ value: STORED, features: ['bold'], onValueChange });

            act(() => {
                editorOf(handle).commands.insertContent('X');
            });

            expect(String(onValueChange.mock.calls.at(-1)?.[0] ?? '')).not.toMatch(
                /<h2>|<blockquote>|<s>|<code>/,
            );
        });

        it('keeps what preserve names through the first edit, with no button for it', () => {
            const onValueChange = vi.fn();
            const { container, handle } = mountEditor({
                value: STORED,
                features: ['bold'],
                preserve: ['heading2', 'blockquote', 'strike', 'code'],
                onValueChange,
            });

            act(() => {
                editorOf(handle).commands.insertContent('X');
            });

            expect(onValueChange.mock.calls.at(-1)?.[0]).toBe(
                `<h2>X${STORED.slice('<h2>'.length)}`,
            );
            expect(buttonsOf(container)).toEqual(['rich-editor-bold']);
        });

        it('keeps a preserved heading level beside the toolbar’s own', () => {
            const { container, handle } = mountEditor({
                value: '<h3>Hubs</h3><h2>Rims</h2>',
                features: ['heading3'],
                preserve: ['heading2'],
            });

            expect(editorOf(handle).getHTML()).toBe('<h3>Hubs</h3><h2>Rims</h2>');
            expect(buttonsOf(container)).toEqual(['rich-editor-heading-3']);
        });

        it('does not answer the shortcut or the typed rule of what preserve keeps', () => {
            // The control first: with heading 2 as a feature, both make one.
            const control = mountEditor({ value: '<p>Spoke key</p>', features: ['heading2'] });
            const shown = editorOf(control.handle);
            press(shown, '2', { altKey: true, code: 'Digit2' });
            expect(shown.getHTML()).toContain('<h2>Spoke key</h2>');
            act(() => {
                shown.commands.setContent('');
            });
            typeText(shown, '## ');
            expect(shown.getHTML()).toContain('<h2></h2>');
            control.unmount();

            const { handle } = mountEditor({
                value: '<p>Spoke key</p>',
                features: ['bold'],
                preserve: ['heading2', 'blockquote'],
            });
            const editor = editorOf(handle);
            press(editor, '2', { altKey: true, code: 'Digit2' });
            expect(editor.getHTML()).toBe('<p>Spoke key</p>');
            act(() => {
                editor.commands.setContent('');
            });
            typeText(editor, '## ');
            typeText(editor, '> ');
            expect(editor.getHTML()).not.toMatch(/<h2>|<blockquote>/);
        });

        it('keeps a heading level of the feature list typed beside a preserved one', () => {
            const { handle } = mountEditor({
                value: '',
                features: ['heading3'],
                preserve: ['heading2'],
            });
            const editor = editorOf(handle);
            press(editor, '2', { altKey: true, code: 'Digit2' });
            expect(editor.getHTML()).not.toContain('<h2>');
            press(editor, '3', { altKey: true, code: 'Digit3' });
            expect(editor.getHTML()).toContain('<h3>');
        });

        it('does not autolink a typed URL under a link that preserve alone keeps', () => {
            const control = mountEditor({ value: '', features: ['link'] });
            act(() => {
                editorOf(control.handle).commands.insertContent('https://bikes.test ');
            });
            expect(editorOf(control.handle).getHTML()).toContain('<a ');
            control.unmount();

            const { handle } = mountEditor({
                value: '<p><a href="https://shop.test">Shop</a></p>',
                features: ['bold'],
                preserve: ['link'],
            });
            const editor = editorOf(handle);
            expect(editor.getHTML()).toContain('href="https://shop.test"');
            act(() => {
                editor.commands.setContent('');
                editor.commands.insertContent('https://bikes.test ');
            });
            expect(editor.getHTML()).not.toContain('<a ');
        });

        it('reads preserve once', () => {
            const preserve: RichEditorFeature[] = ['heading2'];
            const { handle, rerender } = mountEditor({ value: '', features: ['bold'], preserve });

            preserve.push('blockquote');
            rerender({ value: '', features: ['bold'], preserve: ['blockquote', 'strike'] });

            expect(editorOf(handle).schema.nodes.heading).toBeDefined();
            expect(editorOf(handle).schema.nodes.blockquote).toBeUndefined();
            expect(editorOf(handle).schema.marks.strike).toBeUndefined();
        });

        it('changes nothing with preserve and no features', () => {
            const { container, handle } = mountEditor({ value: '', preserve: ['heading2'] });

            expect(buttonsOf(container)).toEqual(TOOLS.map(([name]) => `rich-editor-${name}`));
            expect(editorOf(handle).schema.marks.underline).toBeDefined();
        });

        it('treats a preserve value that is not a list as none, and warns', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { handle } = mountEditor({
                value: STORED,
                features: ['bold'],
                preserve: null as never,
            });

            expect(editorOf(handle).schema.nodes.heading).toBeUndefined();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('`preserve`');
        });

        it('treats a features value that is not a list as not given, and warns', () => {
            const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
            const { container, handle } = mountEditor({ value: '', features: null as never });

            expect(buttonsOf(container)).toEqual(TOOLS.map(([name]) => `rich-editor-${name}`));
            expect(editorOf(handle).schema.marks.underline).toBeDefined();
            expect(warn).toHaveBeenCalledTimes(1);
            expect(String(warn.mock.calls[0]?.[0])).toContain('`features`');
        });

        it('drops formatting it does not allow', () => {
            const onValueChange = vi.fn();
            const { handle } = mountEditor({ value: '', features: ALLOWED, onValueChange });
            const editor = editorOf(handle);

            paste(editor, '<p><u>a</u></p><hr><h1>b</h1>');
            act(() => {
                editor.commands.insertContent('c');
            });

            const html = String(onValueChange.mock.calls.at(-1)?.[0] ?? '');
            expect(html).toContain('a');
            expect(html).toContain('b');
            expect(html).not.toMatch(/<u>|<hr>|<h1>/);
        });

        it('ignores the shortcut of a feature it does not allow', () => {
            // The control first: the default editor does bind the shortcut.
            const control = mountEditor({ value: '<p>Spoke key</p>' });
            act(() => {
                editorOf(control.handle).commands.selectAll();
            });
            press(editorOf(control.handle), 'u');
            expect(editorOf(control.handle).getHTML()).toContain('<u>');
            control.unmount();

            const { handle } = mountEditor({ value: '<p>Spoke key</p>', features: ALLOWED });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
            });
            press(editor, 'u');
            press(editor, '1', { altKey: true, code: 'Digit1' });

            expect(editor.getHTML()).not.toMatch(/<u>|<h1>/);
        });

        it('toggles a heading level and a quote', () => {
            const { container, handle } = mountEditor({
                value: '<p>Brake pads</p>',
                features: ALLOWED,
            });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.setTextSelection(3);
            });

            act(() => tool(container, 'heading-2').click());
            expect(tool(container, 'heading-2').getAttribute('aria-pressed')).toBe('true');
            expect(tool(container, 'heading-3').getAttribute('aria-pressed')).toBe('false');
            expect(editor.getHTML()).toContain('<h2>Brake pads</h2>');

            act(() => tool(container, 'blockquote').click());
            expect(tool(container, 'blockquote').getAttribute('aria-pressed')).toBe('true');
            expect(editor.getHTML()).toContain('<blockquote>');
        });

        it('removes formatting', () => {
            const { container, handle } = mountEditor({
                value: '<h2><strong>text</strong></h2>',
                features: ['bold', 'heading2', 'clearFormatting'],
            });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
            });

            const button = tool(container, 'clear-formatting');
            expect(button.getAttribute('aria-label')).toBe('Remove formatting');
            expect(button.getAttribute('aria-pressed')).toBeNull();
            act(() => button.click());

            // The kit's trailing node may add an empty paragraph after; the text is bare.
            expect(editor.getHTML()).toMatch(/^<p>text<\/p>(<p><\/p>)?$/);
        });

        it('draws no toolbar for an empty feature list', () => {
            const { container } = mountEditor({ value: '<p>Bench 3</p>', features: [] });

            expect(container.querySelector('[data-testid="rich-editor-toolbar"]')).toBeNull();
            expect(container.querySelector('[role="group"]')).toBeNull();
            expect(editableArea(container)).toBeInstanceOf(HTMLElement);
        });

        it('reads features once', () => {
            const { container, handle, rerender } = mountEditor({
                value: '<p>Bench 3</p>',
                features: ['bold'],
            });

            rerender({ value: '<p>Bench 3</p>', features: ['italic', 'underline'] });

            expect(buttonsOf(container)).toEqual(['rich-editor-bold']);
            expect(editorOf(handle).schema.marks.italic).toBeUndefined();
        });

        it('adds a consumer extension', async () => {
            const created = vi.fn();
            const { handle } = mountEditor({
                value: '<p>Bench 3</p>',
                extensions: [Extension.create({ name: 'workshopProbe', onCreate: created })],
            });
            // The library announces `create` on a timer after the build.
            await settle();

            expect(created).toHaveBeenCalledTimes(1);
            expect(
                editorOf(handle).extensionManager.extensions.map((extension) => extension.name),
            ).toContain('workshopProbe');
        });

        it('draws a consumer action after the built-ins', () => {
            const { container } = mountEditor({
                value: '<p>Bench 3</p>',
                toolbarActions: [action()],
            });

            const last = [...toolbar(container).querySelectorAll('button')].at(-1);
            expect(last?.getAttribute('data-action')).toBe('placeholder');
            expect(last?.getAttribute('data-testid')).toBe('rich-editor-action');
            expect(last?.getAttribute('aria-label')).toBe('Insert the customer’s name');
            expect(last?.getAttribute('type')).toBe('button');
            expect(last?.getAttribute('aria-pressed')).toBeNull();
            expect(last?.querySelector('[data-testid="glyph"]')).not.toBeNull();
            expect(separatorsOf(container)).toHaveLength(3);
        });

        it('runs an action with the editor', () => {
            const run = vi.fn();
            const { container, handle } = mountEditor({
                value: '<p>Bench 3</p>',
                toolbarActions: [action({ run })],
            });

            act(() =>
                container.querySelector<HTMLButtonElement>('[data-action="placeholder"]')!.click(),
            );

            expect(run).toHaveBeenCalledTimes(1);
            expect(run).toHaveBeenCalledWith(editorOf(handle));
        });

        it('presses an action that reports it is active', () => {
            const { container, handle } = mountEditor({
                value: '<p>Bench 3</p>',
                toolbarActions: [
                    action({
                        key: 'bold-too',
                        isActive: (editor) => editor.isActive('bold'),
                        run: (editor) => editor.chain().focus().toggleBold().run(),
                    }),
                ],
            });
            const button = () =>
                container.querySelector<HTMLButtonElement>('[data-action="bold-too"]')!;
            expect(button().getAttribute('aria-pressed')).toBe('false');

            act(() => {
                editorOf(handle).commands.selectAll();
            });
            act(() => button().click());

            expect(button().getAttribute('aria-pressed')).toBe('true');
            expect(button().getAttribute('data-active')).toBe('true');
        });

        it('disables an action that reports it', () => {
            const { container } = mountEditor({
                value: '<p>Bench 3</p>',
                toolbarActions: [action({ isDisabled: () => true })],
            });

            expect(
                container.querySelector<HTMLButtonElement>('[data-action="placeholder"]')!.disabled,
            ).toBe(true);
        });

        it('does not run an action without an editor', () => {
            const run = vi.fn();
            // The build effect runs inside `render`'s act, so the toolbar is never pressable
            // here before the editor exists (a server renders it, and nothing presses it there).
            // A destroyed editor is the reachable case.
            const { container, handle } = mountEditor({
                value: '<p>Bench 3</p>',
                toolbarActions: [action({ run })],
            });
            act(() => editorOf(handle).destroy());

            act(() =>
                container.querySelector<HTMLButtonElement>('[data-action="placeholder"]')!.click(),
            );

            expect(run).not.toHaveBeenCalled();
        });

        it('wraps a longer toolbar', () => {
            const plain = mountEditor({ value: '<p>Bench 3</p>' });
            const withActions = mountEditor({
                value: '<p>Bench 3</p>',
                toolbarActions: [action()],
            });
            const withFeatures = mountEditor({ value: '<p>Bench 3</p>', features: ALLOWED });

            const wrapsOf = (container: HTMLElement) =>
                toolbar(container).classList.contains('flex-wrap');
            expect(wrapsOf(plain.container)).toBe(false);
            expect(wrapsOf(withActions.container)).toBe(true);
            expect(wrapsOf(withFeatures.container)).toBe(true);
        });

        it('takes a live change of the actions', () => {
            const { container, rerender } = mountEditor({ value: '<p>Bench 3</p>' });

            rerender({ value: '<p>Bench 3</p>', toolbarActions: [action()] });

            expect(container.querySelector('[data-action="placeholder"]')).not.toBeNull();
        });

        it('draws only the actions for an empty feature list with actions', () => {
            const { container } = mountEditor({
                value: '<p>Bench 3</p>',
                features: [],
                toolbarActions: [action()],
            });

            expect(buttonsOf(container)).toEqual(['rich-editor-action']);
            expect(separatorsOf(container)).toHaveLength(0);
        });

        it('keeps one editor under StrictMode with features and extensions', () => {
            life.built = 0;
            life.destroyed = 0;
            const created = vi.fn();
            const handle: { current: Handle | null } = { current: null };
            const { container, unmount } = render(
                <StrictMode>
                    <RichEditor
                        ref={handle}
                        value="<p>Rim tape</p>"
                        features={['bold', 'heading2']}
                        extensions={[
                            Extension.create({ name: 'workshopProbe', onCreate: created }),
                        ]}
                    />
                </StrictMode>,
            );

            expect(life).toEqual({ built: 2, destroyed: 1 });
            expect(container.querySelectorAll('[contenteditable]')).toHaveLength(1);
            expect(buttonsOf(container)).toEqual(['rich-editor-bold', 'rich-editor-heading-2']);
            expect(editorOf(handle).schema.marks.italic).toBeUndefined();
            expect(
                editorOf(handle).extensionManager.extensions.map((extension) => extension.name),
            ).toContain('workshopProbe');

            unmount();
            expect(life).toEqual({ built: 2, destroyed: 2 });
        });
    });

    describe('invalid', () => {
        const box = (container: HTMLElement) =>
            container.querySelector<HTMLElement>('[data-slot="rich-editor"]')!;

        it('marks the box and the area invalid', () => {
            const { container, rerender } = mountEditor({ value: '<p>Bench 3</p>', invalid: true });

            expect(box(container).getAttribute('aria-invalid')).toBe('true');
            expect(editableArea(container).getAttribute('aria-invalid')).toBe('true');
            for (const rule of [
                'aria-invalid:border-destructive',
                'aria-invalid:ring-3',
                'aria-invalid:ring-destructive/20',
                'dark:aria-invalid:ring-destructive/40',
            ]) {
                expect(box(container).classList.contains(rule), rule).toBe(true);
            }

            rerender({ value: '<p>Bench 3</p>', invalid: false });
            expect(box(container).getAttribute('aria-invalid')).toBeNull();
            expect(editableArea(container).getAttribute('aria-invalid')).toBeNull();
        });

        it('wins over an aria-invalid from contentAttributes', () => {
            const { container } = mountEditor({
                value: '<p>Bench 3</p>',
                invalid: true,
                contentAttributes: { 'aria-invalid': 'false' },
            });

            expect(editableArea(container).getAttribute('aria-invalid')).toBe('true');
        });

        it('keeps an aria-invalid from contentAttributes on the area only', () => {
            const { container } = mountEditor({
                value: '<p>Bench 3</p>',
                contentAttributes: { 'aria-invalid': 'true' },
            });

            expect(editableArea(container).getAttribute('aria-invalid')).toBe('true');
            expect(box(container).getAttribute('aria-invalid')).toBeNull();
        });
    });

    describe('insertText', () => {
        beforeEach(shimRangeRects);

        it('inserts plain text at the caret', async () => {
            const { container, handle } = mountEditor({ value: '<p>Dear , thanks</p>' });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.setTextSelection(6);
            });

            act(() => handle.current!.insertText('{customer_name}'));
            act(() => handle.current!.insertText(' <b>now</b>'));

            expect(editor.getHTML()).toBe(
                '<p>Dear {customer_name} &lt;b&gt;now&lt;/b&gt;, thanks</p>',
            );
            expect(editor.state.selection.from).toBe(6 + '{customer_name} <b>now</b>'.length);
            await vi.waitFor(() => expect(document.activeElement).toBe(editableArea(container)), {
                timeout: 2000,
            });
        });

        it('does nothing for empty text', () => {
            const { handle } = mountEditor({ value: '<p>Rim tape</p>' });
            const editor = editorOf(handle);
            act(() => {
                editor.commands.selectAll();
            });
            const before = editor.state.selection.toJSON();

            act(() => handle.current!.insertText(''));

            expect(editor.getHTML()).toBe('<p>Rim tape</p>');
            expect(editor.state.selection.toJSON()).toEqual(before);
        });

        it('does nothing once the editor is destroyed', () => {
            const { handle } = mountEditor({ value: '<p>Rim tape</p>' });
            const live = handle.current!;
            act(() => editorOf(handle).destroy());

            expect(() => live.insertText('x')).not.toThrow();
        });
    });

    describe('the presets', () => {
        beforeEach(shimRangeRects);

        /** The presets' editor is built once their libraries arrive, a little after the mount. */
        async function mountWithPresets(props: Props) {
            const view = mountEditor(props);
            for (let tries = 0; tries < 40 && view.handle.current?.editor == null; tries += 1) {
                await settle();
            }
            return view;
        }

        const PRESETS = {
            mentions: { items: async () => [] },
            tables: true,
            upload: async () => ({ src: 'https://x.test/a.jpg' }),
        } as const;

        it('loads none of their libraries, and builds in the effect, when none is given', async () => {
            loaded.clear();
            const before = life.built;
            const { handle } = mountEditor({ value: '<p>Bench 3</p>' });
            // Built in the mount's own effect, synchronously: no wait for a library.
            expect(life.built).toBe(before + 1);
            expect(handle.current?.editor).not.toBeNull();
            await settle();
            expect([...loaded]).toEqual([]);
        });

        it('draws what it drew without them: the same toolbar, content class and no region', async () => {
            const { container } = mountEditor({ value: '' });
            await settle();
            const area = editableArea(container).className;
            expect(area).not.toContain('data-type=mention');
            expect(area).not.toContain('[&_th]');
            expect(area).not.toContain('[&_img]');
            expect(container.querySelector('[role="status"]')).toBeNull();
            expect(container.querySelector('[data-testid="rich-editor-table"]')).toBeNull();
            expect(editableArea(container).getAttribute('aria-expanded')).toBeNull();
        });

        it('loads each library only for its own prop', async () => {
            loaded.clear();
            const first = await mountWithPresets({ value: '', tables: true });
            expect([...loaded].sort()).toEqual(['./presetRuntime', '@tiptap/extension-table']);
            first.unmount();
            loaded.clear();
            await mountWithPresets({ value: '', mentions: PRESETS.mentions });
            expect([...loaded].sort()).toEqual([
                '@tiptap/extension-mention',
                '@tiptap/pm/state',
                '@tiptap/pm/view',
            ]);
        });

        it('builds one editor under StrictMode, and none when unmounted before the load', async () => {
            const before = life.built;
            const strict = render(
                <StrictMode>
                    <RichEditor value="" tables />
                </StrictMode>,
            );
            for (let tries = 0; tries < 40 && life.built === before; tries += 1) await settle();
            await settle();
            expect(life.built - before).toBe(1);
            strict.unmount();
            const after = life.built;
            const gone = mountEditor({ value: '', tables: true });
            gone.unmount();
            await settle();
            await settle();
            expect(life.built).toBe(after);
        });

        it('holds every node they add to its named attributes, with a feature list', async () => {
            const { handle } = await mountWithPresets({ value: '', features: [], ...PRESETS });
            const editor = editorOf(handle);
            const attrs = (name: string) =>
                Object.keys(editor.schema.nodes[name]?.spec.attrs ?? {}).sort();
            expect(Object.keys(editor.schema.nodes).sort()).toEqual([
                'doc',
                'hardBreak',
                'image',
                'mention',
                'paragraph',
                'table',
                'tableCell',
                'tableHeader',
                'tableRow',
                'text',
            ]);
            expect(Object.keys(editor.schema.marks)).toEqual([]);
            expect(attrs('mention')).toEqual(['id', 'label']);
            expect(attrs('image')).toEqual(['alt', 'src']);
            expect(attrs('table')).toEqual([]);
            expect(attrs('tableRow')).toEqual([]);
            expect(attrs('tableCell')).toEqual(['colspan', 'rowspan']);
            expect(attrs('tableHeader')).toEqual(['colspan', 'rowspan']);
        });

        it('holds them to the same attributes without a feature list', async () => {
            const { handle } = await mountWithPresets({ value: '', ...PRESETS });
            const editor = editorOf(handle);
            const attrs = (name: string) =>
                Object.keys(editor.schema.nodes[name]?.spec.attrs ?? {}).sort();
            expect(attrs('mention')).toEqual(['id', 'label']);
            expect(attrs('image')).toEqual(['alt', 'src']);
            expect(attrs('tableCell')).toEqual(['colspan', 'rowspan']);
            expect(Object.keys(editor.schema.marks.link?.spec.attrs ?? {}).sort()).toEqual([
                'class',
                'href',
                'rel',
                'target',
                'title',
            ]);
        });

        it('drops every hostile attribute pasted into the nodes they add', async () => {
            const { handle } = await mountWithPresets({
                value: '',
                features: ['bold', 'link'],
                ...PRESETS,
                // Every source is let through the paste, so the schema's own rule is read.
                allowImageSrc: () => true,
            });
            const editor = editorOf(handle);
            act(() => {
                editor.view.pasteHTML(
                    '<p><span data-type="mention" data-id="jb" data-label="Jonas Brandt" ' +
                        'data-mention-suggestion-char="!" onclick="x()" style="color:red" class="zz">@Jonas Brandt</span></p>' +
                        '<img src="javascript:alert(1)" onerror="x()">' +
                        '<img src="https://x.test/a.jpg" alt="Hub" style="width:1px" onload="y()">' +
                        '<table style="width:1px" onmouseover="z()"><tbody><tr>' +
                        '<td colspan="99999" rowspan="-4" style="background:url(javascript:x)" onclick="w()">' +
                        '<a href="javascript:alert(2)">Spokes</a></td></tr></tbody></table>',
                    new Event('paste') as ClipboardEvent,
                );
            });
            await settle();
            const html = editor.getHTML();
            expect(html).toContain(
                '<span data-type="mention" data-id="jb" data-label="Jonas Brandt">@Jonas Brandt</span>',
            );
            expect(html).toContain('<img src="https://x.test/a.jpg" alt="Hub">');
            expect(html).toContain('colspan="20"');
            expect(html).not.toMatch(/javascript:|on[a-z]+=|style=|class=|rowspan|suggestion-char/);
        });
    });

    describe('lifetime', () => {
        it('destroys the editor when it is unmounted', () => {
            const { handle, unmount } = mountEditor();
            const destroy = vi.spyOn(editorOf(handle), 'destroy');

            unmount();

            expect(destroy).toHaveBeenCalledTimes(1);
            expect(handle.current).toBeNull();
        });

        it('builds one live editor under StrictMode, and leaves none after unmount', () => {
            /*
             * StrictMode runs the build effect, its cleanup and the effect again. The build is
             * synchronous, so the first run builds an editor and its cleanup destroys it: what
             * shows is two built and one destroyed, with ONE editable area on the page.
             */
            life.built = 0;
            life.destroyed = 0;
            const handle: { current: Handle | null } = { current: null };
            const { container, unmount } = render(
                <StrictMode>
                    <RichEditor ref={handle} value="<p>Rim tape</p>" />
                </StrictMode>,
            );

            expect(life).toEqual({ built: 2, destroyed: 1 });
            expect(container.querySelectorAll('[contenteditable]')).toHaveLength(1);
            expect(handle.current?.editor?.isDestroyed).toBe(false);
            expect(editableArea(container).textContent).toBe('Rim tape');

            unmount();

            expect(life).toEqual({ built: 2, destroyed: 2 });
            expect(container.querySelectorAll('[contenteditable]')).toHaveLength(0);
        });

        it('reports edits of the live editor only, under StrictMode', () => {
            const onValueChange = vi.fn();
            const handle: { current: Handle | null } = { current: null };
            render(
                <StrictMode>
                    <RichEditor
                        ref={handle}
                        value="<p>Rim tape</p>"
                        onValueChange={onValueChange}
                    />
                </StrictMode>,
            );

            act(() => {
                editorOf(handle).commands.insertContent('X');
            });

            expect(onValueChange.mock.calls).toEqual([['<p>XRim tape</p>']]);
        });

        it('builds a fresh editor on a second mount and destroys each once', () => {
            life.built = 0;
            life.destroyed = 0;
            const first = mountEditor({ value: '<p>a</p>' });
            first.unmount();
            const second = mountEditor({ value: '<p>b</p>' });

            expect(life).toEqual({ built: 2, destroyed: 1 });
            expect(editableArea(second.container).textContent).toBe('b');

            second.unmount();
            expect(life).toEqual({ built: 2, destroyed: 2 });
        });
    });

    /*
     * The editor is built in an effect, and an effect never runs on a server. What a server
     * renders is the box, the toolbar and the empty host, which is real markup and is read as
     * such; the count is what holds the guard.
     */
    it('builds no editor, and renders its box and toolbar, where there is no document', () => {
        vi.stubGlobal('document', undefined);
        life.built = 0;

        const markup = renderToString(<RichEditor value="<p>Bench 3</p>" />);

        expect(life.built).toBe(0);
        expect(markup).toContain('data-slot="rich-editor"');
        expect(markup).toContain('data-testid="rich-editor-toolbar"');
        expect(markup).not.toContain('contenteditable');
        // A button disabled because there is no editor yet does not say a link cannot go here.
        const linkButton = /<button[^>]*data-testid="rich-editor-link"[^>]*>/.exec(markup);
        expect(linkButton).not.toBeNull();
        expect(linkButton![0]).toContain('disabled');
        expect(linkButton![0]).not.toContain('title=');
    });
});
